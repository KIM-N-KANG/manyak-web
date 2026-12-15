'use client';

import { useEffect, useRef, useState } from 'react';

import { useSession } from 'next-auth/react';

import { useMemberAccess } from './use-member-access';

/**
 * 회원 전용 화면으로 가는 버튼에서 게스트에게 이동 대신 로그인 시트를 띄우는 훅.
 *
 * 세션을 확인하기 전에 누르면 게스트인지 아직 모르므로, 이동을 붙잡아 두었다가 로그인한 세션이면 그대로 실행하고
 * 게스트로 확정되면 로그인 시트를 연다. 다시 누르면 마지막 이동만 남고, 화면을 떠나면 실행하지 않는다.
 *
 * @returns 다음 멤버를 담은 객체
 * - `canEnter`: 지금 이동해도 되면 true를 돌려준다. false면 시트를 열었거나 넘겨받은 이동을 붙잡은 것이다
 * - `isLoginOpen`, `setIsLoginOpen`: 로그인 시트의 열림 상태
 */
export function useLoginGate() {
  const { status } = useSession();
  const { isGuest } = useMemberAccess();
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const heldEnterRef = useRef<(() => void) | null>(null);
  const isAuthenticated = status === 'authenticated';

  // 세션이 정해지면 붙잡은 상태를 렌더 중에 풀고 게스트에게만 시트를 연다. 이동은 아래 effect가 실행한다.
  if (isHolding && (isGuest || isAuthenticated)) {
    setIsHolding(false);

    if (isGuest) setIsLoginOpen(true);
  }

  useEffect(() => {
    if (!isGuest && !isAuthenticated) return;

    const enter = heldEnterRef.current;

    // 게스트의 이동은 버린다. 남겨 두면 시트에서 로그인한 뒤 누르지 않은 이동이 일어난다.
    heldEnterRef.current = null;

    if (isAuthenticated) enter?.();
  }, [isGuest, isAuthenticated]);

  return {
    canEnter: (enter: () => void) => {
      if (isAuthenticated) return true;

      if (isGuest) {
        setIsLoginOpen(true);
      } else {
        heldEnterRef.current = enter;
        setIsHolding(true);
      }

      return false;
    },
    isLoginOpen,
    setIsLoginOpen,
  };
}
