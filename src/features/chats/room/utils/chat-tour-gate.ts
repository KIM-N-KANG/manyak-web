type ChatTourGateParams = {
  isReady: boolean;
  turnCount: number;
  isStreaming: boolean;
  seen: boolean;
  /** 로그인 시트가 열려 있는지. 게스트의 전송 시도가 시트에 붙잡힌 상태라 투어를 겹쳐 열지 않는다. */
  isLoginOpen: boolean;
};

/**
 * 채팅 화면 안내 투어의 자동 노출 조건을 판정한다.
 * 프롤로그와 첫 추천만 있는 초기 상태(턴 0개, 스트리밍 아님)에서
 * 아직 투어를 보지 않은 사용자에게만 연다. 로그인 시트가 열려 있으면 게스트의 전송 시도가
 * 시트에 붙잡혀 있어 열지 않는다. 시트가 닫히면 다시 판정하고, 열람 표시는 실제로 열 때만 남는다.
 *
 * @param params 로딩 완료 여부, 턴 수, 스트리밍 여부, 열람 여부, 로그인 시트 열림 여부
 * @returns 자동으로 투어를 열어야 하면 true
 */
export function shouldAutoOpenChatTour({
  isReady,
  turnCount,
  isStreaming,
  seen,
  isLoginOpen,
}: ChatTourGateParams): boolean {
  return isReady && turnCount === 0 && !isStreaming && !seen && !isLoginOpen;
}
