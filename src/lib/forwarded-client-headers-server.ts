import { headers } from 'next/headers';

import {
  FORWARDED_CLIENT_HEADER_NAMES,
  type ForwardedClientHeaders,
} from '@/lib/web-client-headers';

/**
 * 서버(BFF)에서 현재 요청의 국가와 언어 헤더를 읽는다.
 *
 * OAuth 콜백처럼 BFF 프록시를 거치지 않고 백엔드를 직접 부르는 인증 요청은 들어온 헤더가
 * 그대로 넘어가지 않으므로, 가입 운영 알림에 필요한 헤더만 여기서 읽어 직접 싣는다.
 * 값은 가공하지 않고 원문 그대로 담는다.
 *
 * @returns 값이 있는 헤더만 담은 객체
 */
export async function readForwardedClientHeadersOnServer(): Promise<ForwardedClientHeaders> {
  const store = await headers();
  const forwarded: ForwardedClientHeaders = {};

  for (const name of FORWARDED_CLIENT_HEADER_NAMES) {
    const value = store.get(name);

    if (value) {
      forwarded[name] = value;
    }
  }

  return forwarded;
}
