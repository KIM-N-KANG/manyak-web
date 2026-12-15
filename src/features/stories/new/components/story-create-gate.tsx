'use client';

import { useEffect, useState } from 'react';

import { useRouter } from 'next/navigation';

import { PageLoadingSpinner } from '@/components/common/page-loading-spinner';
import { APP_PATH } from '@/constants/app-path';
import { useMemberAccess } from '@/features/auth/_shared/hooks/use-member-access';
import { buildLoginUrl } from '@/features/auth/_shared/utils/login-callback-url';

import { STORY_CREATE_GATE_COPY } from '../constants';
import { StoryCreateFunnel } from './story-create-funnel';

/**
 * 간편 제작 화면의 회원 확인 게이트. 회원이면 제작 퍼널을 열고, 게스트면 로그인으로 보낸 뒤 같은 주소로
 * 돌아오게 한다. 확인 중과 로그인 화면으로 넘어가는 동안에는 스피너를 보인다.
 *
 * 게이트는 진입만 판정한다. 회원으로 연 퍼널은 그 뒤 세션 재조회가 게스트로 답해도 닫지 않아 입력을 잃지
 * 않게 하고, 저장 위치는 진입 때 정한 그대로 두며 생성 요청은 퍼널이 로그인 시트로 막는다.
 */
export function StoryCreateGate() {
  const { isMember, isGuest } = useMemberAccess();
  const router = useRouter();
  const [hasEntered, setHasEntered] = useState(false);

  // 회원으로 한 번 들어온 사실을 렌더 중에 기록한다. 이후 회원 판정이 풀려도 퍼널을 유지하는 기준이다.
  if (isMember && !hasEntered) {
    setHasEntered(true);
  }

  // 스토리라인 생성과 완성이 회원 전용이라 게스트는 퍼널을 열지 않고 로그인 화면으로 보낸다.
  useEffect(() => {
    if (isGuest && !hasEntered) {
      router.replace(buildLoginUrl(APP_PATH.STUDIO.STORY.SIMPLE));
    }
  }, [isGuest, hasEntered, router]);

  if (isMember || hasEntered) {
    return <StoryCreateFunnel />;
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageLoadingSpinner aria-label={STORY_CREATE_GATE_COPY.checking} />
    </div>
  );
}
