/**
 * 웹에서 백엔드로 가는 요청의 플랫폼과 버전 헤더.
 *
 * 백엔드는 플랫폼 헤더 없이 버전 헤더만 오면 Android로 판정하고, 강제 업데이트(426)는 Android와 iOS만
 * 판정한다(하네스 ACCOUNT 백엔드 4-1-18, 4-2-1). 그래서 두 헤더는 반드시 함께 싣는다.
 * 버전은 next.config가 package.json에서 주입하는 웹 릴리스 버전이고, Sentry release와 같은 값이다.
 */
import { headers as incomingHeaders } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';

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

/**
 * 서버 쪽 직접 호출이 들어온 브라우저 요청에서 넘기는 헤더. 운영 알림과 이용 통계의 국가, 언어에 쓴다.
 * BFF 프록시는 브라우저 헤더를 복사하므로 따로 넘기지 않는다. 쿠키 등 다른 브라우저 헤더는 넘기지 않는다.
 */
const FORWARDED_REQUEST_HEADERS = [
  'x-vercel-ip-country',
  'accept-language',
] as const;

/**
 * 웹 플랫폼과 버전 헤더에 더해, 들어온 브라우저 요청의 국가와 언어 헤더를 값이 있을 때만 넣는다.
 * 요청 범위 밖(빌드, 백그라운드 작업)이면 국가와 언어만 빼고 요청은 그대로 보낸다.
 * 들어온 요청을 읽으면 그 렌더링이 동적이 되므로 재검증 캐시를 쓰는 조회에는 쓰지 않는다.
 *
 * @param init 기존 요청 헤더
 * @returns 웹 헤더와 넘길 브라우저 헤더를 넣은 새 헤더
 */
export const withForwardedClientHeaders = async (
  init?: HeadersInit,
): Promise<Headers> => {
  const headers = withWebClientHeaders(init);
  let incoming: Headers;

  try {
    incoming = await incomingHeaders();
  } catch (error) {
    // 정적 렌더링 중 Next가 동적 전환을 알리려고 던지는 예외는 삼키지 않는다.
    unstable_rethrow(error);

    return headers;
  }

  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = incoming.get(name);

    if (value) {
      headers.set(name, value);
    }
  }

  return headers;
};
