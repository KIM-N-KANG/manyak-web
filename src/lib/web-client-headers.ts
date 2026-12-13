/**
 * @file 웹 BFF가 백엔드로 보내는 요청에 싣는 클라이언트 식별 헤더.
 * 백엔드는 `X-Manyak-Platform`으로 요청 플랫폼을 판정하고, 이 헤더 없이 `X-Manyak-App-Version`만
 * 있으면 Android로 판정하므로 두 헤더는 항상 함께 싣는다. 백엔드는 플랫폼이 `web`일 때만
 * `x-vercel-ip-country`로 요청 국가를 남기고, `Accept-Language`로 요청 언어를 남긴다
 * (하네스 ACCOUNT BACKEND 4-2-1, BACKEND 2-OBSERVABILITY).
 */
import { APP_VERSION } from '@/observability/analytics/config';

/** 요청 플랫폼 헤더. */
export const PLATFORM_HEADER = 'X-Manyak-Platform';

/** 요청 클라이언트의 릴리스 버전 헤더. */
export const APP_VERSION_HEADER = 'X-Manyak-App-Version';

/** Vercel이 판정한 요청 국가 코드 헤더. */
export const REQUEST_COUNTRY_HEADER = 'x-vercel-ip-country';

/** 브라우저의 요청 언어 헤더. 백엔드는 첫 항목의 언어 부분을 운영 알림의 언어로 남긴다. */
export const ACCEPT_LANGUAGE_HEADER = 'accept-language';

/**
 * BFF 프록시를 거치지 않는 서버 호출이 들어온 요청에서 옮겨 싣는 헤더 이름.
 * 쿠키, 주소, User-Agent 같은 다른 브라우저 헤더는 옮기지 않는다.
 */
export const FORWARDED_CLIENT_HEADER_NAMES = [
  REQUEST_COUNTRY_HEADER,
  ACCEPT_LANGUAGE_HEADER,
] as const;

/** 들어온 요청에서 옮겨 실을 헤더 이름과 원문 값. 값이 없는 헤더는 키를 두지 않는다. */
export type ForwardedClientHeaders = Partial<
  Record<(typeof FORWARDED_CLIENT_HEADER_NAMES)[number], string>
>;

/** 웹 BFF 요청의 플랫폼 값. */
export const WEB_PLATFORM = 'web';

/**
 * 기존 헤더를 복사하고 웹 플랫폼과 웹 릴리스 버전 헤더를 설정한 새 헤더를 만든다.
 * 기존 헤더에 같은 이름이 있으면 덮어써, 브라우저가 보낸 값이 백엔드로 넘어가지 않게 한다.
 *
 * @param init 복사할 기존 헤더
 * @returns 웹 클라이언트 식별 헤더가 설정된 새 헤더
 */
export function createWebClientHeaders(init?: HeadersInit): Headers {
  const headers = new Headers(init);

  headers.set(PLATFORM_HEADER, WEB_PLATFORM);
  headers.set(APP_VERSION_HEADER, APP_VERSION);

  return headers;
}
