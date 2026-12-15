import { describe, expect, it } from 'vitest';

import {
  APP_VERSION_HEADER,
  createWebClientHeaders,
  PLATFORM_HEADER,
  REQUEST_COUNTRY_HEADER,
} from '@/lib/web-client-headers';
import { APP_VERSION } from '@/observability/analytics/config';

describe('createWebClientHeaders', () => {
  it('웹 플랫폼과 웹 릴리스 버전 헤더를 함께 설정한다', () => {
    const headers = createWebClientHeaders();

    expect(headers.get(PLATFORM_HEADER)).toBe('web');
    expect(headers.get(APP_VERSION_HEADER)).toBe(APP_VERSION);
  });

  it('브라우저가 보낸 같은 이름의 헤더는 덮어쓴다', () => {
    // 브라우저 값이 넘어가면 플랫폼이나 버전을 꾸밀 수 있다.
    const headers = createWebClientHeaders({
      [PLATFORM_HEADER]: 'android',
      [APP_VERSION_HEADER]: '9.9.9',
    });

    expect(headers.get(PLATFORM_HEADER)).toBe('web');
    expect(headers.get(APP_VERSION_HEADER)).toBe(APP_VERSION);
  });

  it('나머지 기존 헤더와 요청 국가 헤더는 그대로 둔다', () => {
    const headers = createWebClientHeaders(
      new Headers({
        'Content-Type': 'application/json',
        [REQUEST_COUNTRY_HEADER]: 'JP',
      }),
    );

    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get(REQUEST_COUNTRY_HEADER)).toBe('JP');
  });

  it('넘겨받은 헤더 객체를 바꾸지 않고 새 헤더를 만든다', () => {
    const source = new Headers({ 'x-request-id': 'r-1' });

    createWebClientHeaders(source);

    expect(source.has(PLATFORM_HEADER)).toBe(false);
  });
});
