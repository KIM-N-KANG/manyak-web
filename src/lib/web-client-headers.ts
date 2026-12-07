/**
 * 웹에서 백엔드로 가는 요청의 플랫폼과 버전 헤더.
 *
 * 백엔드는 플랫폼 헤더 없이 버전 헤더만 오면 Android로 판정하고, 강제 업데이트(426)는 Android와 iOS만
 * 판정한다(하네스 ACCOUNT 백엔드 4-1-18, 4-2-1). 그래서 두 헤더는 반드시 함께 싣는다.
 * 버전은 next.config가 package.json에서 주입하는 웹 릴리스 버전이고, Sentry release와 같은 값이다.
 */
export const WEB_PLATFORM_HEADER = 'X-Manyak-Platform';
export const WEB_APP_VERSION_HEADER = 'X-Manyak-App-Version';

/**
 * 헤더에 웹 플랫폼과 버전을 넣는다. 같은 이름의 값이 있으면 덮어써 브라우저가 붙인 값을 쓰지 않는다.
 *
 * @param init 기존 요청 헤더
 * @returns 두 헤더를 넣은 새 헤더
 */
export const withWebClientHeaders = (init?: HeadersInit): Headers => {
  const headers = new Headers(init);

  headers.set(WEB_PLATFORM_HEADER, 'web');
  headers.set(
    WEB_APP_VERSION_HEADER,
    process.env.NEXT_PUBLIC_APP_VERSION || 'dev',
  );

  return headers;
};
