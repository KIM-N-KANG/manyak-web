'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';

import {
  type QueryObserverResult,
  useQueryClient,
} from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import {
  getGetChatDetailQueryOptions,
  useCreateChat,
} from '@/api/generated/endpoints/chats/chats';
import { getGetStoryDetailQueryOptions } from '@/api/generated/endpoints/stories/stories';
import { getGetMyChatsQueryKey } from '@/api/generated/endpoints/users/users';
import { APP_PATH } from '@/constants/app-path';
import { removeCreatedChatId } from '@/features/chats/_shared/utils/chat-id-storage';
import {
  type ChatLoginContinuation,
  clearChatLoginContinuation,
  readChatLoginContinuation,
  saveChatLoginContinuation,
} from '@/features/chats/_shared/utils/chat-login-continuation-storage';
import { FetchError } from '@/lib/custom-fetch';

import { saveChatLoginDraft } from '../utils/chat-login-draft-storage';

type UseChatLoginContinuationParams = {
  /** 지금 채팅방의 채팅 ID */
  chatId: string;
  /** 필수 동의까지 마친 회원으로 판정됐는지 */
  isMember: boolean;
  /** 게스트로 확정됐는지 */
  isGuest: boolean;
  /** 이용이 제한돼 회원이 될 수 없는 계정인지 */
  isRestricted: boolean;
  /** 상세 조회가 403(게스트 채팅을 계정에서 열 수 없음)인지 */
  isForbidden: boolean;
  /** 채팅 상세를 다시 조회한다. 게스트로 받아 둔 상세를 계정으로 다시 확인하는 데 쓴다 */
  refetchDetail: () => Promise<QueryObserverResult<unknown, unknown>>;
  /** 지금 입력창의 입력을 전송 형식으로 돌려준다. 새 채팅의 입력창으로 옮긴다 */
  getDraft: () => string;
};

/**
 * 게스트가 로그인 시트를 열었던 채팅을 로그인 뒤 계정에서 열 수 없으면, 같은 스토리와 시작 설정으로
 * 회원 채팅을 새로 만들어 그 채팅방으로 바꿔 여는 훅.
 *
 * 게스트 채팅은 이관돼야 계정에서 열리는데, 이관은 계정당 1회라 이미 이관한 계정에서는 403이 풀리지
 * 않는다. 이어 열기 정보는 턴이 없는 게스트 채팅에만 남기고 자동 이관이 그 채팅을 빼므로, 회원 상세의
 * 403은 이관을 기다릴 필요 없이 확정이다. 로그인은 OAuth 복귀로 채팅방을 새로 열기도 하고(팝업 로그인과
 * 가입 동의처럼) 화면을 떠나지 않고 세션만 바꾸기도 하므로, 회원이 되면 상세를 계정으로 다시 확인한다.
 * 시작 설정은 게스트가 본 프롤로그와 같은 것을 고르고, 없으면 서버 기본을 쓴다.
 *
 * @param params 채팅 ID, 회원, 게스트와 이용 제한 판정, 403 여부, 상세 재조회와 입력 읽기 함수
 * @returns 다음 멤버를 담은 객체
 * - `remember`: 로그인 시트를 열 때 이어 열기 정보를 남긴다
 * - `isPending`: 확인하거나 새 채팅을 만드는 중이라 채팅방 대신 로딩을 보여야 하는지
 * - `isFailed`: 새 채팅을 만들지 못했는지
 * - `retry`: 실패한 뒤 다시 시도한다
 */
export function useChatLoginContinuation({
  chatId,
  isMember,
  isGuest,
  isRestricted,
  isForbidden,
  refetchDetail,
  getDraft,
}: UseChatLoginContinuationParams) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { mutateAsync: createChat } = useCreateChat();
  const [continuation, setContinuation] = useState(() =>
    readChatLoginContinuation(chatId),
  );
  const [isFailed, setIsFailed] = useState(false);
  const hasStartedRef = useRef(false);

  /** 계정에서 이 채팅이 열리면 이어 열기를 접는다. 다른 탭의 이관으로 이미 옮겨진 경우다. */
  const dismiss = () => {
    clearChatLoginContinuation(chatId);
    setContinuation(null);
  };

  const continueAsMember = async () => {
    if (!continuation) return;

    try {
      // 화면을 떠나지 않고 회원이 됐으면 상세는 게스트로 받은 것이라, 계정으로 다시 확인한다.
      if (!isForbidden) {
        const result = await refetchDetail();

        if (result.status === 'success') {
          dismiss();

          return;
        }

        if (
          !(result.error instanceof FetchError && result.error.status === 403)
        ) {
          throw result.error;
        }
      }

      const story = await queryClient.fetchQuery(
        getGetStoryDetailQueryOptions(continuation.storyId),
      );
      const startSettingId = story.data.startSettings?.find(
        (setting) => (setting.prologue ?? '') === continuation.prologue,
      )?.id;
      const created = await createChat({
        data: { storyId: continuation.storyId, startSettingId },
      });
      const newChatId = created.data.id;

      if (!newChatId) throw new Error('새 채팅 ID가 없다.');

      const draft = getDraft();

      if (draft.trim()) saveChatLoginDraft(newChatId, draft);

      clearChatLoginContinuation(chatId);
      // 이 게스트 채팅은 새 회원 채팅으로 바뀌었으므로 로그아웃 뒤 게스트 서재에도 남기지 않는다.
      removeCreatedChatId(chatId);
      void queryClient.invalidateQueries({ queryKey: getGetMyChatsQueryKey() });
      await queryClient.prefetchQuery(getGetChatDetailQueryOptions(newChatId));
      router.replace(APP_PATH.CHAT_ROOM(newChatId));
    } catch {
      setIsFailed(true);
    }
  };

  const startContinuation = useEffectEvent(() => {
    void continueAsMember();
  });

  useEffect(() => {
    if (!isMember || !continuation || hasStartedRef.current) return;

    hasStartedRef.current = true;
    startContinuation();
  }, [isMember, continuation]);

  // 403이 회원 동의 조회보다 먼저 와도 차단 화면을 잠깐 보이지 않도록, 게스트가 아니면 기다린다.
  // 이용이 제한된 계정은 기다려도 회원이 되지 않으므로 차단 화면에 맡긴다.
  const isActive =
    continuation !== null &&
    !isGuest &&
    !isRestricted &&
    (isMember || isForbidden);

  return {
    remember: (next: ChatLoginContinuation) => {
      saveChatLoginContinuation(chatId, next);
      setContinuation(next);
    },
    isPending: isActive && !isFailed,
    isFailed: isActive && isFailed,
    retry: () => {
      setIsFailed(false);
      void continueAsMember();
    },
  };
}
