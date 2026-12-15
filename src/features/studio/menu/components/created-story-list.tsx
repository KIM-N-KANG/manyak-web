'use client';

import { type MouseEvent, type ReactNode, useEffect } from 'react';

import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { EmptyListNotice } from '@/components/common/empty-list-notice';
import { FadeStateSwitch } from '@/components/common/fade-state-switch';
import { RetryListStatus } from '@/components/common/retry-list-status';
import { APP_PATH } from '@/constants/app-path';
import { TOAST_MESSAGE } from '@/constants/toast-message';
import { LoginRequiredSheet } from '@/features/auth/_shared/components/login-required-sheet';
import { useLoginGate } from '@/features/auth/_shared/hooks/use-login-gate';
import { useMemberAccess } from '@/features/auth/_shared/hooks/use-member-access';
import { CreateTutorialDialog } from '@/features/stories/_shared/components/create-tutorial-dialog';
import { STORY_LIST_ERROR_TITLE } from '@/features/stories/_shared/constants/story-list';
import { useCreateTutorial } from '@/features/stories/_shared/hooks/use-create-tutorial';
import { takeStoryCompletionRequest } from '@/features/stories/_shared/utils/creation-request-storage';
import { DRAFT_CARD_LIMIT } from '@/features/stories/_shared/utils/draft-card-limit';
import { clearDraftResumeIntent } from '@/features/stories/_shared/utils/draft-resume-intent';
import { mergeDraftCards } from '@/features/stories/_shared/utils/merge-draft-cards';
import { useDelayedLoading } from '@/hooks/use-delayed-loading';
import { leaveLayers } from '@/lib/history-layers';
import { cn } from '@/lib/utils';
import { track } from '@/observability/analytics';

import { CREATED_STORY_LIST_COPY } from '../constants';
import { useCreatedStories } from '../hooks/use-created-stories';
import { useCreationRecords } from '../hooks/use-pending-creation-request';
import { useStoryDrafts } from '../hooks/use-story-drafts';
import { useStorySubmissions } from '../hooks/use-story-submissions';
import { CreateStoryFab } from './create-story-fab';
import { CreatedStoryCard } from './created-story-card';
import { CreatedStoryListSkeleton } from './created-story-list-skeleton';
import {
  CreationProgressCard,
  ServerDraftCard,
} from './creation-progress-card';
import { SubmissionCard } from './submission-card';

/**
 * 제작 탭 목록. 진행 중 구역(기기 안 초안, 서버 초안, 검수 제출본)과 내 스토리 구역(완성 중, 만든 스토리)을 조립한다.
 *
 * @remarks
 * - 기기 안 초안과 서버 초안은 하나로 합쳐 같은 초안이 두 번 보이지 않게 한다.
 * - 완성 중 레코드의 스토리가 목록에 나타나면 그 카드는 숨기고, 기기 안 레코드를 지운다(부수 효과).
 * - 목록, 초안, 제출본 중 하나라도 불러오는 중이면 진행 중 구역과 스토리를 비우고, 지연된 뒤에만 골격을 보인다.
 *   완성 중 카드가 있으면 골격 대신 그 카드를 계속 보인다.
 * - 제작은 회원 전용이라 게스트가 만들기 버튼을 누르면 이동 대신 로그인 시트를 연다. 로그인하면 이 목록으로 돌아온다.
 *   세션을 확인하기 전에 누르면 확인이 끝난 뒤 시트를 열거나 이동한다.
 * - 회원이 초안 상한에 닿았으면 만들기 버튼이 이동 대신 오류 토스트를 띄운다.
 * - 완성 중 카드가 보이면 간편 제작 첫 진입 안내의 완성 중 단계를 띄운다.
 */
export function CreatedStoryList() {
  const router = useRouter();
  const { isMember } = useMemberAccess();
  const { canEnter, isLoginOpen, setIsLoginOpen } = useLoginGate();
  const { stories, isLoading, isError, isEmpty, refetch } = useCreatedStories();
  const local = useCreationRecords();
  const submissionList = useStorySubmissions();
  const { submissions } = submissionList;
  const serverDrafts = useStoryDrafts(local.pending);
  const draftItems = mergeDraftCards(
    local.pending ?? [],
    serverDrafts.cards,
    local.completions,
  );
  const completionRecords = local.completions ?? [];
  const isDraftsLoading = local.isLoading || serverDrafts.isLoading;
  const isListLoading =
    isLoading || isDraftsLoading || submissionList.isLoading;
  const showSkeleton = useDelayedLoading(isListLoading);
  const shouldReduceMotion = useReducedMotion();
  const isStoryListed = (storyId: string | null | undefined) =>
    typeof storyId === 'string' &&
    !isLoading &&
    !isError &&
    stories.some((story) => story.id === storyId);
  const visibleCompletionRecords = completionRecords.filter(
    (record) => !isStoryListed(record.createdStoryId),
  );
  const tutorial = useCreateTutorial(
    visibleCompletionRecords.length > 0 ? 'completing' : null,
  );
  const completedRequestIds = completionRecords
    .filter((record) => isStoryListed(record.createdStoryId))
    .map((record) => record.requestId)
    .join(',');

  useEffect(() => {
    for (const requestId of completedRequestIds.split(',')) {
      if (requestId) takeStoryCompletionRequest(requestId);
    }
  }, [completedRequestIds]);

  const progressSubmissions = isListLoading
    ? []
    : submissions.filter((submission) => submission.status !== 'APPROVED');
  const progressCount =
    (isListLoading ? 0 : draftItems.length) + progressSubmissions.length;
  const listedStories = !isListLoading && !isError ? stories : [];
  const storySectionCount =
    visibleCompletionRecords.length + listedStories.length;

  const rowMotion = {
    initial: shouldReduceMotion ? false : { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: shouldReduceMotion ? 0 : 0.2, ease: 'easeOut' },
  } as const;

  const openModeSelect = () => {
    if (isMember && !isDraftsLoading && draftItems.length >= DRAFT_CARD_LIMIT) {
      toast.error(TOAST_MESSAGE.STORY_DRAFT_CARD_LIMIT_REACHED);

      return;
    }

    // 새로 만들기는 초안을 이어 열지 않는다. 게스트가 초안 재개에서 로그인을 그만둬 남은 재개 의도를 지운다.
    clearDraftResumeIntent();
    router.push(APP_PATH.STUDIO.STORY.SELECT);
  };

  const handleCreateClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    track('client_storyList_createButton_clicked', { source: 'fab' });

    if (canEnter(openModeSelect)) openModeSelect();
  };

  const showsEmptyNotice =
    isEmpty &&
    draftItems.length === 0 &&
    visibleCompletionRecords.length === 0 &&
    submissions.length === 0;

  let stateKey: string;
  let content: ReactNode;

  if (showSkeleton && visibleCompletionRecords.length === 0) {
    stateKey = 'skeleton';
    content = <CreatedStoryListSkeleton />;
  } else if (isListLoading && visibleCompletionRecords.length === 0) {
    stateKey = 'pending';
    content = null;
  } else if (isError || local.isError) {
    stateKey = 'error';
    content = (
      <RetryListStatus
        title={STORY_LIST_ERROR_TITLE}
        onRetry={() => {
          local.retry();
          void refetch();
        }}
      />
    );
  } else {
    stateKey = 'list';
    content = showsEmptyNotice ? (
      <EmptyListNotice>{CREATED_STORY_LIST_COPY.emptyTitle}</EmptyListNotice>
    ) : null;
  }

  return (
    <>
      <ul className="relative flex shrink-0 flex-col not-empty:pb-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {progressCount > 0 ? (
            <m.li
              key="section-progress"
              layout={shouldReduceMotion ? false : 'position'}
              {...rowMotion}>
              <StudioSectionTitle
                title={CREATED_STORY_LIST_COPY.progressSection}
                count={progressCount}
              />
            </m.li>
          ) : null}
          {(isListLoading ? [] : draftItems).map((item) => (
            <m.li
              key={`creation-${item.source === 'server' ? item.card.draftId : item.record.requestId}`}
              layout={shouldReduceMotion ? false : 'position'}
              {...rowMotion}>
              {item.source === 'server' ? (
                <ServerDraftCard card={item.card} />
              ) : (
                <CreationProgressCard
                  record={item.record}
                  hiddenServerDraftId={item.hiddenServerDraftId}
                />
              )}
            </m.li>
          ))}
          {progressSubmissions.map((submission) =>
            submission.status === 'APPROVED' ? null : (
              <m.li
                key={`submission-${submission.submissionId}`}
                layout={shouldReduceMotion ? false : 'position'}
                {...rowMotion}>
                <SubmissionCard
                  submission={{ ...submission, status: submission.status }}
                />
              </m.li>
            ),
          )}
          {storySectionCount > 0 ? (
            <m.li
              key="section-stories"
              layout={shouldReduceMotion ? false : 'position'}
              {...rowMotion}>
              <StudioSectionTitle
                title={CREATED_STORY_LIST_COPY.storySection}
                count={storySectionCount}
                isFollowing={progressCount > 0}
              />
            </m.li>
          ) : null}
          {visibleCompletionRecords.map((record) => (
            <m.li
              key={`creation-${record.requestId}`}
              layout={shouldReduceMotion ? false : 'position'}
              {...rowMotion}>
              <CreationProgressCard record={record} />
            </m.li>
          ))}
          {listedStories.map((story, index) => (
            <m.li
              key={story.id}
              layout={shouldReduceMotion ? false : 'position'}
              {...rowMotion}>
              <CreatedStoryCard story={story} position={index} />
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
      <section className="flex min-h-0 flex-1 flex-col">
        <FadeStateSwitch
          stateKey={stateKey}
          className="flex min-h-0 flex-1 flex-col">
          {content}
        </FadeStateSwitch>
      </section>
      {stateKey === 'list' ? (
        <CreateStoryFab onCreate={handleCreateClick} />
      ) : null}
      <LoginRequiredSheet open={isLoginOpen} onOpenChange={setIsLoginOpen} />
      {tutorial.stage !== null && (
        <CreateTutorialDialog
          stage={tutorial.stage}
          onPrimary={() => {
            leaveLayers(() => router.replace(APP_PATH.MAIN.STORIES));
            tutorial.handlePrimary();
          }}
          onSecondary={tutorial.handleSecondary}
        />
      )}
    </>
  );
}

type StudioSectionTitleProps = {
  title: string;
  count: number;
  /** 앞 구역 바로 뒤에 오면 위 여백을 넓혀 구역을 가른다. */
  isFollowing?: boolean;
};

function StudioSectionTitle({
  title,
  count,
  isFollowing = false,
}: StudioSectionTitleProps) {
  return (
    <h2
      className={cn(
        'flex items-center gap-1.5 px-4 pb-1 text-lg leading-7 font-semibold',
        isFollowing ? 'pt-6' : 'pt-2',
      )}>
      {title}
      <span className="text-sm font-medium text-foreground-secondary">
        {count}
      </span>
    </h2>
  );
}
