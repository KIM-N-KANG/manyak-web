'use client';

import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';

import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';

import { getMeQueryKey, useMe } from '@/api/generated/endpoints/auth/auth';
import { useFork } from '@/api/generated/endpoints/chats/chats';
import { getGetTrialsQueryKey } from '@/api/generated/endpoints/credits/credits';
import { getGetMyChatsQueryKey } from '@/api/generated/endpoints/users/users';
import type { ChatTurnResponse } from '@/api/generated/models';
import { ConfirmAlertDialog } from '@/components/common/confirm-alert-dialog';
import { FadeStateSwitch } from '@/components/common/fade-state-switch';
import { ListStatus } from '@/components/common/list-status';
import { PageLoadingSpinner } from '@/components/common/page-loading-spinner';
import { RetryListStatus } from '@/components/common/retry-list-status';
import { Button } from '@/components/ui/button';
import { APP_PATH } from '@/constants/app-path';
import { TOAST_MESSAGE } from '@/constants/toast-message';
import { LoginRequiredSheet } from '@/features/auth/_shared/components/login-required-sheet';
import { useMemberAccess } from '@/features/auth/_shared/hooks/use-member-access';
import { resolvePaymentRequiredReason } from '@/features/auth/_shared/utils/guest-limit-error';
import { getTrialRemaining } from '@/features/auth/_shared/utils/guest-trial';
import { CHATS_BATCH_QUERY_KEY } from '@/features/chats/list/hooks/use-created-chats';
import { CreditShortageSheet } from '@/features/my/_shared/components/credit-shortage-sheet';
import { useCreditPolicy } from '@/hooks/use-credit-policy';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { useTrials } from '@/hooks/use-trials';
import { leaveLayers } from '@/lib/history-layers';
import { track, useTrackOnView } from '@/observability/analytics';

import {
  CHAT_CHOICES_ENABLED_STORAGE_KEY,
  CHAT_FORK_COPY,
  CHAT_REALTIME_IMAGE_ENABLED_STORAGE_KEY,
  CHAT_REGENERATE_COPY,
  CHAT_TURN_EDIT_COPY,
  DEFAULT_REALTIME_IMAGE_ENABLED,
} from '../constants';
import { useChatChoices } from '../hooks/use-chat-choices';
import { useChatChoicesHint } from '../hooks/use-chat-choices-hint';
import { useChatComposer } from '../hooks/use-chat-composer';
import { useChatDetail } from '../hooks/use-chat-detail';
import {
  type ChatInputMode,
  useChatInputMode,
} from '../hooks/use-chat-input-mode';
import { useChatLoginContinuation } from '../hooks/use-chat-login-continuation';
import { useChatModel } from '../hooks/use-chat-model';
import { type GenerationKind, useChatStream } from '../hooks/use-chat-stream';
import { useChatTour } from '../hooks/use-chat-tour';
import { useRealtimeImageNudge } from '../hooks/use-realtime-image-nudge';
import { useStoredToggle } from '../hooks/use-stored-toggle';
import {
  clearChatLoginDraft,
  readChatLoginDraft,
  saveChatLoginDraft,
} from '../utils/chat-login-draft-storage';
import { calcChatTurnCost } from '../utils/chat-turn-cost';
import {
  recordCompletedTurn,
  shouldOpenRealtimeImageNudge,
} from '../utils/realtime-image-nudge';
import { shouldGenerateChoices } from '../utils/should-generate-choices';
import { ChatRoomHeader } from './header/chat-room-header';
import { ChatInput } from './input/chat-input';
import { ChatMessages } from './messages/chat-messages';
import { ChatTour } from './tour/chat-tour';

type ChatRoomProps = {
  chatId: string;
};

/**
 * 채팅방 화면의 오케스트레이터. 상세 조회, 생성 스트림, 컴포저, 선택지, 투어와 각종 시트를 한곳에서 잇는다.
 *
 * @remarks
 * - 전송, 재생성, 입력 수정은 `canUseChat` 을 먼저 통과한다. 생성은 회원 전용이라 게스트는 로그인 시트를 열고,
 *   회원은 아는 잔액 부족(이프 부족 시트)을 본다. 서버의 402도 `handlePaymentRequired` 가 같은 시트로 보낸다.
 *   포크와 사용자가 직접 요청한 선택지 생성도 게스트면 로그인 시트만 연다.
 * - 재생성, 입력 수정, 포크와 작성 중 입력을 덮는 선택지 채우기는 확인 창을 거친다. 입력 수정 확인 창은 뒤에
 *   이어진 턴이 있을 때만 위험색이다.
 * - 스트림이 끝나면 `handleStreamCompleted` 가 편집기 정리, 로그인 초안 삭제, 체험과 잔액 무효화, 상세 재조회,
 *   실시간 이미지 안내, 목록 쿼리 선조회, 선택지 생성을 이 순서로 처리한다.
 * - 게스트가 보내려 하면 보내려던 입력을 로그인 초안으로 저장하고, 로그인 뒤 다시 들어오면 첫 렌더에서 읽어
 *   컴포저에 되살린 다음 저장본을 지운다.
 * - 회원이 들어왔을 때 마지막 턴의 선택지가 비어 있으면 진행 중인 생성이 없을 때 한 번 생성한다.
 */
export function ChatRoom({ chatId }: ChatRoomProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { status: sessionStatus } = useSession();
  const trials = useTrials();
  const policy = useCreditPolicy();
  const { isMember, isGuest, isRestricted } = useMemberAccess();
  const { data: meData } = useMe({ query: { enabled: isMember } });
  const creditBalance =
    meData?.status === 200 ? meData.data.creditBalance : undefined;
  const [loginOpen, setLoginOpen] = useState(false);
  const [creditShortageOpen, setCreditShortageOpen] = useState(false);
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const lastSubmitted = useRef<string | null>(null);
  /**
   * 생성 요청의 402를 사유별 시트로 보낸다. 게스트 체험 한도면 방금 보낸 입력을 로그인 초안으로 저장하고
   * 로그인 시트를 열며, 이프 부족이면 충전 안내 시트를 연다. 사유를 가리지 못하면 실패 토스트를 띄운다.
   *
   * @param error 스트림 요청이 던진 402 에러
   */
  const handlePaymentRequired = (error: unknown) => {
    if (
      resolvePaymentRequiredReason(error, sessionStatus) === 'guest-trial-limit'
    ) {
      if (lastSubmitted.current !== null)
        saveChatLoginDraft(chatId, lastSubmitted.current);

      setLoginOpen(true);

      return;
    }

    if (
      resolvePaymentRequiredReason(error, sessionStatus) ===
      'insufficient-credit'
    ) {
      setCreditShortageOpen(true);

      return;
    }

    toast.error(TOAST_MESSAGE.RESPONSE_STREAM_FAILED);
  };
  const {
    storyId,
    storyTitle,
    prologue,
    turns,
    suggestedInputs,
    model: chatModel,
    longResponse: chatLongResponse,
    generatingTurn,
    isLoading,
    isError,
    isForbidden,
    refetch,
    reload,
  } = useChatDetail(chatId);

  useDocumentTitle(storyTitle);

  /**
   * 로그인 시트를 연다. 턴이 없는 게스트 채팅이면 로그인한 계정이 이 채팅을 열지 못할 때(이관 1회 제한)
   * 같은 스토리로 새 회원 채팅을 만들어 이어 열 수 있도록 스토리와 프롤로그를 이 탭에 남긴다.
   */
  const openLogin = () => {
    if (isGuest && storyId && turns.length === 0) {
      loginContinuation.remember({ storyId, prologue });
    }

    setLoginOpen(true);
  };

  const { enabled: choicesEnabled, setEnabled: setChoicesEnabled } =
    useStoredToggle(CHAT_CHOICES_ENABLED_STORAGE_KEY, true);
  const { enabled: realtimeImageEnabled, setEnabled: setRealtimeImageEnabled } =
    useStoredToggle(
      CHAT_REALTIME_IMAGE_ENABLED_STORAGE_KEY,
      DEFAULT_REALTIME_IMAGE_ENABLED,
    );
  const {
    models,
    modelCode,
    turnCost,
    select: selectModel,
    longResponse,
    setLongResponse,
  } = useChatModel(chatId, chatModel, chatLongResponse, {
    isMember: sessionStatus === 'authenticated',
    fallbackTurnCost: policy?.chatTurnCost,
    onGuestSelect: openLogin,
  });
  const [realtimeImageNudgeRequested, setRealtimeImageNudgeRequested] =
    useState(false);
  const { choicesStatus, generate: generateChoicesForTurn } = useChatChoices(
    chatId,
    refetch,
  );
  /**
   * 사용자가 직접 요청한 선택지 생성(토글 켜기, 다시 시도)을 시작한다. 생성은 회원 전용이라 게스트면 로그인 시트를 연다.
   *
   * @param turnId 선택지를 만들 턴 ID
   */
  const requestChoices = (turnId: number) => {
    if (isGuest) {
      openLogin();

      return;
    }

    void generateChoicesForTurn(turnId);
  };
  const [editing, setEditing] = useState<{
    turnId: number;
    draft: string;
  } | null>(null);
  /**
   * 생성이 저장된 뒤 화면과 캐시를 맞춘다. 상세를 다시 받은 뒤에야 마지막 턴의 선택지 생성 여부를 판정할 수 있어
   * 재조회를 기다린다.
   *
   * @param source 끝난 생성의 종류. 입력 수정만 편집기를 닫고, 전송만 실시간 이미지 안내 집계에 들어간다
   */
  const handleStreamCompleted = async (source: GenerationKind) => {
    // 완료된 입력 수정만 편집기를 닫는다. 실패하면 고치던 입력이 편집기에 남아 다시 보낼 수 있다.
    if (source === 'edit') setEditing(null);

    lastSubmitted.current = null;
    clearChatLoginDraft(chatId);
    void queryClient.invalidateQueries({ queryKey: getGetTrialsQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getMeQueryKey() });

    const result = await refetch();

    if (
      source === 'send' &&
      shouldOpenRealtimeImageNudge(recordCompletedTurn(), realtimeImageEnabled)
    ) {
      setRealtimeImageNudgeRequested(true);
    }

    // 목록 화면은 지금 구독자가 없어 낡음 표시만으로는 돌아온 순간 옛 순서가 먼저 그려진다.
    // 여기서 미리 받아 두면 돌아왔을 때 방금 대화한 채팅이 이미 맨 위에 있다.
    void queryClient.invalidateQueries({
      queryKey: [CHATS_BATCH_QUERY_KEY],
      refetchType: 'all',
    });
    void queryClient.invalidateQueries({
      queryKey: getGetMyChatsQueryKey(),
      refetchType: 'all',
    });

    const detail = result.data?.status === 200 ? result.data.data : undefined;
    const lastTurn = (detail?.turns as ChatTurnResponse[] | undefined)?.at(-1);

    if (
      lastTurn?.id != null &&
      shouldGenerateChoices({
        enabled: choicesEnabled,
        isStreaming: false,
        lastTurn,
      })
    ) {
      void generateChoicesForTurn(lastTurn.id);
    }
  };

  const {
    streamingTurn,
    isStreaming,
    send,
    regenerate,
    edit,
    replacingTurnId,
  } = useChatStream({
    chatId,
    turns,
    generatingTurn,
    onCompleted: handleStreamCompleted,
    onPaymentRequired: handlePaymentRequired,
    reload,
    onUnsent: (text) => composer.restoreDraft(text),
    realtimeImage: realtimeImageEnabled,
  });

  const realtimeImageNudge = useRealtimeImageNudge(
    realtimeImageNudgeRequested,
    isStreaming,
  );

  const tour = useChatTour({
    chatId,
    isReady: !isLoading && !isError && !isForbidden,
    turnCount: turns.length,
    isStreaming,
    isLoginOpen: loginOpen,
  });

  const showsChoicesHint = useChatChoicesHint({
    isReady: !isLoading && !isError && !isForbidden,
    turnCount: turns.length,
  });

  /**
   * 아는 잔액이 이번 턴 비용에 못 미치는지. 잔액·정책·체험 중 하나라도 모르면 막지 않는다.
   * 판단은 서버(402) 몫이고, 여기서 막는 것은 확실히 모자랄 때 왕복을 줄이는 것뿐이다.
   */
  const isCreditShort = () => {
    if (creditBalance === undefined) return false;

    const cost = calcChatTurnCost({
      turnCost,
      modelCode,
      chatImageCost: policy?.chatImageCost,
      withRealtimeImage: realtimeImageEnabled,
      turnRemaining: getTrialRemaining(trials, 'chatTurn'),
      imageRemaining: getTrialRemaining(trials, 'chatImage'),
    });
    const required = cost.discounted ?? cost.full;

    return required !== undefined && creditBalance < required;
  };

  /**
   * 생성을 시작해도 되는지 확인하고, 막히면 해당 시트를 연다. 게스트, 회원 판정 전, 아는 잔액 부족 순으로 본다.
   *
   * @param onGuest 게스트라 로그인 시트를 열기 전에만 호출된다(입력을 초안으로 저장하는 데 쓴다)
   * @returns 진행해도 되면 true, 게스트이거나 회원으로 판정되지 않았거나 잔액이 모자라면 false
   */
  const canUseChat = (onGuest?: () => void) => {
    // 생성은 회원 전용이다. 서버 체험 설정과 상관없이 게스트는 로그인부터 받는다.
    if (isGuest) {
      onGuest?.();
      openLogin();

      return false;
    }

    // 세션 판정 전이나 필수 동의 전에는 열지 않는다.
    if (!isMember) return false;

    // 서버도 402로 막지만, 그 뒤에 되돌리면 보낸 모습이 잠깐 보였다 사라진다. 아는 잔액으로
    // 먼저 걸러 컴포저를 건드리지 않는다. 잔액은 시트가 열리며 다시 읽는다.
    if (isCreditShort()) {
      setCreditShortageOpen(true);

      return false;
    }

    return true;
  };

  const [regenerateTarget, setRegenerateTarget] =
    useState<ChatTurnResponse | null>(null);

  const guardedRegenerate = (turn: ChatTurnResponse) => {
    track('client_chat_regenerateButton_clicked', {
      chat_id: chatId,
      turn_number: turns.length,
    });

    if (!canUseChat()) {
      return;
    }

    setRegenerateTarget(turn);
  };

  const confirmRegenerate = () => {
    if (regenerateTarget && !isStreaming) void regenerate(regenerateTarget);

    setRegenerateTarget(null);
  };

  const turnNumberOf = (turn: ChatTurnResponse) => turns.indexOf(turn) + 1;
  const editingTurn = editing
    ? turns.find((turn) => turn.id === editing.turnId)
    : undefined;
  // 확인 창에 알릴, 고친 턴 뒤에 이어진 턴 수. 닫히는 동안 문구가 바뀌지 않게 열림과 따로 둔다.
  const [editConfirm, setEditConfirm] = useState({
    open: false,
    laterCount: 0,
  });
  const closeEditConfirm = () =>
    setEditConfirm((prev) => ({ ...prev, open: false }));

  const handleEdit = (turn: ChatTurnResponse) => {
    if (turn.id == null) return;

    track('client_chat_editButton_clicked', {
      chat_id: chatId,
      turn_number: turnNumberOf(turn),
    });
    setEditing({ turnId: turn.id, draft: turn.userInput ?? '' });
  };

  const startEdit = () => {
    if (editing && editingTurn) void edit(editingTurn, editing.draft.trim());
  };

  const submitEdit = () => {
    if (!editingTurn || isStreaming || !canUseChat()) return;

    setEditConfirm({
      open: true,
      laterCount: turns.length - turnNumberOf(editingTurn),
    });
  };

  const editor =
    editing && editingTurn
      ? {
          ...editing,
          onChange: (draft: string) => setEditing({ ...editing, draft }),
          onCancel: () => setEditing(null),
          onSubmit: submitEdit,
        }
      : null;

  const [forkTarget, setForkTarget] = useState<ChatTurnResponse | null>(null);
  const forkChat = useFork({
    mutation: {
      onSuccess: (response) => {
        const forkedChatId =
          response.status === 201 ? response.data.id : undefined;

        if (!forkedChatId) return;

        void queryClient.invalidateQueries({
          queryKey: getGetMyChatsQueryKey(),
          refetchType: 'all',
        });
        // 확인 창을 닫으며 남은 히스토리 더미를 먼저 소비한다. 뒤로가기는 원래 채팅으로 돌아온다.
        leaveLayers(() => router.push(APP_PATH.CHAT_ROOM(forkedChatId)));
      },
      onError: () => toast.error(TOAST_MESSAGE.CHAT_FORK_FAILED),
    },
  });

  const handleFork = (turn: ChatTurnResponse) => {
    track('client_chat_forkButton_clicked', {
      chat_id: chatId,
      turn_number: turnNumberOf(turn),
    });

    // 포크는 회원 전용이다(게스트 요청은 서버가 401로 거절한다).
    if (sessionStatus === 'unauthenticated') {
      openLogin();

      return;
    }

    setForkTarget(turn);
  };

  const confirmFork = () => {
    if (forkTarget?.id != null) {
      forkChat.mutate({ chatId, data: { turnId: forkTarget.id } });
    }

    setForkTarget(null);
  };

  const { mode, changeMode } = useChatInputMode();
  const [initialDraft] = useState(() => readChatLoginDraft(chatId));

  useEffect(() => {
    clearChatLoginDraft(chatId);
  }, [chatId]);

  const suggestions =
    turns.length === 0
      ? suggestedInputs
      : choicesEnabled
        ? (turns.at(-1)?.choices ?? [])
        : [];
  const suggestionSourceTurnId =
    turns.length === 0 ? undefined : (turns.at(-1)?.id ?? undefined);

  const composer = useChatComposer({
    chatId,
    turnCount: turns.length,
    isStreaming,
    inputMode: mode,
    suggestions,
    suggestionSourceTurnId,
    canSend: () =>
      canUseChat(() => saveChatLoginDraft(chatId, composer.serializeDraft())),
    initialDraft,
    onSend: (text, source, selection) => {
      lastSubmitted.current = text;

      void send(text, source, selection);
    },
  });

  const loginContinuation = useChatLoginContinuation({
    chatId,
    isMember,
    isGuest,
    isRestricted,
    isForbidden,
    refetchDetail: refetch,
    getDraft: composer.serializeDraft,
  });

  const chargeForCreditShortage = () => {
    saveChatLoginDraft(chatId, composer.serializeDraft());
    leaveLayers(() => router.push(APP_PATH.MY_CREDITS));
  };

  const [pendingFill, setPendingFill] = useState<{
    text: string;
    position: number;
    sourceTurnId?: number;
  } | null>(null);

  const handleFillChoice = (
    text: string,
    position: number,
    sourceTurnId?: number,
  ) => {
    if (composer.hasDraft) {
      setPendingFill({ text, position, sourceTurnId });

      return;
    }

    composer.fillChoice(text, position, sourceTurnId);
  };

  const confirmFillChoice = () => {
    if (pendingFill) {
      composer.fillChoice(
        pendingFill.text,
        pendingFill.position,
        pendingFill.sourceTurnId,
      );
    }

    setPendingFill(null);
  };

  const handleChoicesEnabledChange = (next: boolean) => {
    if (next === choicesEnabled) {
      return;
    }

    track('client_chat_choicesToggle_clicked', {
      chat_id: chatId,
      enabled: next,
    });
    setChoicesEnabled(next);

    const lastTurn = turns.at(-1);

    if (
      next &&
      lastTurn?.id != null &&
      shouldGenerateChoices({ enabled: next, isStreaming, lastTurn })
    ) {
      requestChoices(lastTurn.id);
    }
  };

  const generateMissingChoicesOnEntry = useEffectEvent(() => {
    const lastTurn = turns.at(-1);

    if (
      isMember &&
      generatingTurn === null &&
      lastTurn?.id != null &&
      shouldGenerateChoices({ enabled: choicesEnabled, isStreaming, lastTurn })
    ) {
      void generateChoicesForTurn(lastTurn.id);
    }
  });

  useEffect(() => {
    if (!isLoading && isMember) generateMissingChoicesOnEntry();
  }, [isLoading, isMember]);

  const handleRetryChoices = () => {
    const lastTurn = turns.at(-1);

    if (lastTurn?.id != null) {
      requestChoices(lastTurn.id);
    }
  };

  const handleModeChange = (nextMode: ChatInputMode) => {
    if (nextMode !== mode) {
      track('client_chat_inputMode_selected', {
        chat_id: chatId,
        mode: nextMode,
      });
    }

    composer.convertTo(nextMode);
    changeMode(nextMode);
  };

  useTrackOnView('client_chat_viewed', { chat_id: chatId });

  useEffect(() => {
    if (isError) {
      track('client_chat_loadError_shown', { chat_id: chatId });
    }
  }, [isError, chatId]);

  let stateKey: string;
  let content: ReactNode;

  if (isLoading) {
    stateKey = 'loading';
    content = <PageLoadingSpinner aria-label="채팅을 불러오는 중" />;
  } else if (loginContinuation.isPending) {
    // 로그인 전 게스트 채팅을 계정으로 확인하고 새 회원 채팅으로 바꿔 여는 동안에는 차단 화면과 게스트로 받은 화면을 보이지 않는다.
    stateKey = 'loading';
    content = <PageLoadingSpinner aria-label="채팅을 불러오는 중" />;
  } else if (loginContinuation.isFailed) {
    stateKey = 'error';
    content = (
      <RetryListStatus
        title="채팅을 불러오지 못했어요"
        onRetry={loginContinuation.retry}
      />
    );
  } else if (isForbidden) {
    stateKey = 'forbidden';
    content = (
      <ListStatus
        title="지금 계정에서는 볼 수 없어요"
        description="스토리와 채팅을 이미 한 번 옮긴 계정이라 옮기지 못했어요">
        <Button
          nativeButton={false}
          variant="outline"
          size="lg"
          render={<Link href={APP_PATH.MAIN.CHATS} />}>
          채팅 목록으로 가기
        </Button>
      </ListStatus>
    );
  } else if (isError) {
    stateKey = 'error';
    content = (
      <RetryListStatus
        title="채팅을 불러오지 못했어요"
        onRetry={() => {
          track('client_chat_retryButton_clicked', { chat_id: chatId });
          refetch();
        }}
      />
    );
  } else {
    stateKey = 'content';
    content = (
      <>
        <ChatRoomHeader
          chatId={chatId}
          storyId={storyId}
          storyTitle={storyTitle}
          turnCount={turns.length}
          hidden={isHeaderHidden && !tour.isOpen}
          models={models}
          modelCode={modelCode}
          onModelSelect={selectModel}
          longResponse={longResponse}
          onLongResponseChange={setLongResponse}
        />
        <div className="flex min-h-0 flex-1 flex-col">
          <ChatMessages
            prologue={prologue}
            turns={turns}
            suggestedInputs={suggestedInputs}
            streamingTurn={streamingTurn}
            replacingTurnId={replacingTurnId}
            editor={editor}
            turnActionsDisabled={
              isStreaming || forkChat.isPending || forkChat.isSuccess
            }
            choicesEnabled={choicesEnabled}
            choicesStatus={choicesStatus}
            showsChoicesHint={showsChoicesHint}
            onSendChoice={composer.sendChoice}
            onFillChoice={handleFillChoice}
            onRegenerate={guardedRegenerate}
            onEdit={handleEdit}
            onFork={handleFork}
            onRetryChoices={handleRetryChoices}
            onCharacterImageZoom={() =>
              track('client_chat_characterImage_clicked', { chat_id: chatId })
            }
            onBackgroundTap={() => setIsHeaderHidden((hidden) => !hidden)}
          />
        </div>
        <ChatInput
          mode={mode}
          onModeChange={handleModeChange}
          composer={composer}
          isStreaming={isStreaming}
          realtimeImageEnabled={realtimeImageEnabled}
          turnCost={turnCost}
          modelCode={modelCode}
          longResponse={longResponse}
          onRealtimeImageEnabledChange={setRealtimeImageEnabled}
          realtimeImageNudgeOpen={realtimeImageNudge.isOpen}
          onRealtimeImageNudgeClose={realtimeImageNudge.close}
          choicesEnabled={choicesEnabled}
          onChoicesEnabledChange={handleChoicesEnabledChange}
          isMember={sessionStatus === 'authenticated'}
        />
        <ConfirmAlertDialog
          open={pendingFill !== null}
          onOpenChange={(open) => {
            if (!open) {
              setPendingFill(null);
            }
          }}
          onConfirm={confirmFillChoice}
          title="작성 중인 내용을 바꿀까요?"
          description="지금 작성 중인 내용은 사라져요"
          cancelLabel="그대로 두기"
          confirmLabel="바꾸기"
        />
        <ConfirmAlertDialog
          open={regenerateTarget !== null}
          onOpenChange={(open) => {
            if (!open) setRegenerateTarget(null);
          }}
          onConfirm={confirmRegenerate}
          title={CHAT_REGENERATE_COPY.confirm.title}
          description={CHAT_REGENERATE_COPY.confirm.description}
          cancelLabel={CHAT_REGENERATE_COPY.confirm.cancel}
          confirmLabel={CHAT_REGENERATE_COPY.confirm.confirm}
          confirmVariant="default"
        />
        <ConfirmAlertDialog
          open={editConfirm.open}
          onOpenChange={(open) => {
            if (!open) closeEditConfirm();
          }}
          onConfirm={() => {
            closeEditConfirm();
            startEdit();
          }}
          title={CHAT_TURN_EDIT_COPY.confirm.title}
          description={CHAT_TURN_EDIT_COPY.confirm.description(
            editConfirm.laterCount,
          )}
          cancelLabel={CHAT_TURN_EDIT_COPY.confirm.cancel}
          confirmLabel={CHAT_TURN_EDIT_COPY.confirm.confirm}
          // 뒤의 대화가 사라질 때만 위험색이다. 마지막 턴은 재생성처럼 응답만 바뀐다.
          confirmVariant={
            editConfirm.laterCount > 0 ? 'destructive' : 'default'
          }
        />
        <ConfirmAlertDialog
          open={forkTarget !== null}
          onOpenChange={(open) => {
            if (!open) setForkTarget(null);
          }}
          onConfirm={confirmFork}
          title={CHAT_FORK_COPY.confirm.title}
          description={CHAT_FORK_COPY.confirm.description}
          cancelLabel={CHAT_FORK_COPY.confirm.cancel}
          confirmLabel={CHAT_FORK_COPY.confirm.confirm}
          confirmVariant="default"
        />
        <LoginRequiredSheet open={loginOpen} onOpenChange={setLoginOpen} />
        <CreditShortageSheet
          open={creditShortageOpen}
          onOpenChange={setCreditShortageOpen}
          trigger="chat_turn"
          onCharge={chargeForCreditShortage}
        />
        {tour.isOpen && (
          <ChatTour
            inputMode={mode}
            onStepView={tour.handleStepView}
            onComplete={tour.handleComplete}
            onSkip={tour.handleSkip}
          />
        )}
      </>
    );
  }

  return (
    <FadeStateSwitch
      stateKey={stateKey}
      className="relative flex h-full min-h-0 flex-col [--chat-header-height:--spacing(14)]">
      {content}
    </FadeStateSwitch>
  );
}
