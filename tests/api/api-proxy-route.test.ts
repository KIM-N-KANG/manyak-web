import { beforeEach, describe, expect, it, vi } from 'vitest';

// route.ts는 `ensureFreshAccessToken`을 통해 backend-session → token-cookies →
// next/headers까지 전이 import한다. next/headers의 cookies()는 실제 Next.js 요청
// 스코프 밖에서 호출되면 예외를 던지므로, 이 모듈을 통째로 목킹해 프록시 핸들러를
// 요청 컨텍스트 없이 단위 테스트할 수 있게 한다.
const backendSessionMock = vi.hoisted(() => ({
  ensureFreshAccessToken: vi.fn(),
}));

vi.mock('@/lib/auth/backend-session', () => backendSessionMock);

import * as route from '@/app/api/[...path]/route';
import {
  APP_VERSION_HEADER,
  PLATFORM_HEADER,
  REQUEST_COUNTRY_HEADER,
} from '@/lib/web-client-headers';
import { APP_VERSION } from '@/observability/analytics/config';

const routeContext = (path: string[]) => ({
  params: Promise.resolve({ path }),
});

beforeEach(() => {
  vi.clearAllMocks();
  // 기본값: 게스트(세션 없음). 토큰 주입이 필요한 테스트에서만 개별 override.
  backendSessionMock.ensureFreshAccessToken.mockResolvedValue({
    status: 'guest',
  });
});

describe('api proxy route', () => {
  it('exposes dynamic node handlers', () => {
    expect(route.runtime).toBe('nodejs');
    expect(route.dynamic).toBe('force-dynamic');
    expect(typeof route.GET).toBe('function');
    expect(typeof route.POST).toBe('function');
    expect(typeof route.PUT).toBe('function');
    expect(typeof route.PATCH).toBe('function');
    expect(typeof route.DELETE).toBe('function');
  });

  it('forwards GET requests without body and preserves query strings', async () => {
    const originalFetch = globalThis.fetch;
    const previousApiBaseUrl = process.env.API_BASE_URL;
    let capturedRequest!: { url: unknown; init: RequestInit };

    process.env.API_BASE_URL = 'http://backend.test';
    globalThis.fetch = async (url, init) => {
      capturedRequest = { url, init: init ?? {} };

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    try {
      const response = await route.GET(
        new Request('http://localhost:3000/api/v1/stories?cursor=10', {
          headers: {
            host: 'localhost:3000',
            'x-request-id': 'test-request',
            cookie: 'manyak_session_access=abc',
          },
        }),
        routeContext(['v1', 'stories']),
      );

      expect(response.status).toBe(200);
      expect(await response.text()).toBe('{"ok":true}');
    } finally {
      globalThis.fetch = originalFetch;
      process.env.API_BASE_URL = previousApiBaseUrl;
    }

    expect(capturedRequest.url).toBe(
      'http://backend.test/api/v1/stories?cursor=10',
    );
    expect(capturedRequest.init.method).toBe('GET');
    expect(capturedRequest.init.body).toBeUndefined();
    expect(capturedRequest.init.cache).toBe('no-store');
    expect(new Headers(capturedRequest.init.headers).has('host')).toBe(false);
    expect(new Headers(capturedRequest.init.headers).get('x-request-id')).toBe(
      'test-request',
    );
    // 게스트는 Authorization을 주입하지 않는다(익명 패스스루).
    expect(new Headers(capturedRequest.init.headers).has('authorization')).toBe(
      false,
    );
    // BFF 세션 쿠키를 백엔드로 흘리지 않는다.
    expect(new Headers(capturedRequest.init.headers).has('cookie')).toBe(false);
  });

  it('웹 플랫폼과 웹 릴리스 버전 헤더를 싣고, 브라우저가 보낸 같은 이름의 값은 덮어쓴다', async () => {
    // 백엔드는 플랫폼이 web일 때만 Vercel 국가 헤더로 요청 국가를 남긴다.
    const originalFetch = globalThis.fetch;
    const previousApiBaseUrl = process.env.API_BASE_URL;
    let capturedInit!: RequestInit;

    process.env.API_BASE_URL = 'http://backend.test';
    globalThis.fetch = async (_url, init) => {
      capturedInit = init ?? {};

      return new Response(null, { status: 204 });
    };

    try {
      await route.POST(
        new Request('http://localhost:3000/api/v1/payments/orders', {
          method: 'POST',
          headers: {
            'x-manyak-platform': 'android',
            'x-manyak-app-version': '9.9.9',
            'x-vercel-ip-country': 'JP',
            'accept-language': 'ja-JP',
          },
          body: '{}',
        }),
        routeContext(['v1', 'payments', 'orders']),
      );
    } finally {
      globalThis.fetch = originalFetch;
      process.env.API_BASE_URL = previousApiBaseUrl;
    }

    const headers = new Headers(capturedInit.headers);

    expect(headers.get(PLATFORM_HEADER)).toBe('web');
    expect(headers.get(APP_VERSION_HEADER)).toBe(APP_VERSION);
    expect(headers.get(REQUEST_COUNTRY_HEADER)).toBe('JP');
    expect(headers.get('accept-language')).toBe('ja-JP');
  });

  it('백엔드 응답의 content-encoding과 content-length는 지우고 나머지 헤더는 그대로 넘긴다', async () => {
    const originalFetch = globalThis.fetch;
    const previousApiBaseUrl = process.env.API_BASE_URL;

    process.env.API_BASE_URL = 'http://backend.test';
    // Node fetch가 gzip 본문을 풀어 준 뒤의 응답처럼 본문은 평문이고 압축 헤더만 남아 있다.
    globalThis.fetch = async () =>
      new Response('{"ok":true}', {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Content-Encoding': 'gzip',
          'Content-Length': '31',
          'X-Request-Id': 'backend-request',
        },
      });

    try {
      const response = await route.GET(
        new Request('http://localhost:3000/api/v1/stories'),
        routeContext(['v1', 'stories']),
      );

      expect(response.headers.has('content-encoding')).toBe(false);
      expect(response.headers.has('content-length')).toBe(false);
      expect(response.headers.get('content-type')).toBe('application/json');
      expect(response.headers.get('x-request-id')).toBe('backend-request');
      expect(await response.text()).toBe('{"ok":true}');
    } finally {
      globalThis.fetch = originalFetch;
      process.env.API_BASE_URL = previousApiBaseUrl;
    }
  });

  it('forwards mutation bodies and maps proxy paths onto API_BASE_URL prefixes', async () => {
    const originalFetch = globalThis.fetch;
    const previousApiBaseUrl = process.env.API_BASE_URL;
    let capturedRequest!: { url: unknown; init: RequestInit };

    process.env.API_BASE_URL = 'http://backend.test/api/v1';
    globalThis.fetch = async (url, init) => {
      capturedRequest = { url, init: init ?? {} };

      return new Response('created', {
        status: 201,
        headers: { 'Content-Type': 'text/plain' },
      });
    };

    try {
      const response = await route.POST(
        new Request('http://localhost:3000/api/stories', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            host: 'localhost:3000',
            cookie: 'manyak_session_access=abc',
          },
          body: JSON.stringify({ title: '테스트' }),
        }),
        routeContext(['stories']),
      );

      expect(response.status).toBe(201);
      expect(await response.text()).toBe('created');
    } finally {
      globalThis.fetch = originalFetch;
      process.env.API_BASE_URL = previousApiBaseUrl;
    }

    expect(capturedRequest.url).toBe('http://backend.test/api/v1/stories');
    expect(capturedRequest.init.method).toBe('POST');
    expect(capturedRequest.init.cache).toBe('no-store');
    expect(new Headers(capturedRequest.init.headers).has('host')).toBe(false);
    expect(
      new TextDecoder().decode(capturedRequest.init.body as BufferSource),
    ).toBe('{"title":"테스트"}');
    // 게스트는 Authorization을 주입하지 않는다(익명 패스스루).
    expect(new Headers(capturedRequest.init.headers).has('authorization')).toBe(
      false,
    );
    // BFF 세션 쿠키를 백엔드로 흘리지 않는다.
    expect(new Headers(capturedRequest.init.headers).has('cookie')).toBe(false);
  });

  it('injects Authorization: Bearer for authenticated sessions', async () => {
    const originalFetch = globalThis.fetch;
    const previousApiBaseUrl = process.env.API_BASE_URL;
    let capturedRequest!: { url: unknown; init: RequestInit };

    backendSessionMock.ensureFreshAccessToken.mockResolvedValue({
      status: 'authenticated',
      accessToken: 'fresh-access-token',
    });
    process.env.API_BASE_URL = 'http://backend.test';
    globalThis.fetch = async (url, init) => {
      capturedRequest = { url, init: init ?? {} };

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    try {
      const response = await route.GET(
        new Request('http://localhost:3000/api/v1/stories', {
          headers: { host: 'localhost:3000' },
        }),
        routeContext(['v1', 'stories']),
      );

      expect(response.status).toBe(200);
    } finally {
      globalThis.fetch = originalFetch;
      process.env.API_BASE_URL = previousApiBaseUrl;
    }

    expect(backendSessionMock.ensureFreshAccessToken).toHaveBeenCalledTimes(1);
    expect(new Headers(capturedRequest.init.headers).get('authorization')).toBe(
      'Bearer fresh-access-token',
    );
  });

  it('세션이 만료되면 백엔드로 전달하지 않고 401과 만료 헤더로 즉시 응답한다', async () => {
    const originalFetch = globalThis.fetch;
    const previousApiBaseUrl = process.env.API_BASE_URL;
    let fetchCalled = false;

    backendSessionMock.ensureFreshAccessToken.mockResolvedValue({
      status: 'expired',
    });
    process.env.API_BASE_URL = 'http://backend.test';
    globalThis.fetch = async () => {
      fetchCalled = true;

      return new Response(null);
    };

    try {
      const response = await route.POST(
        new Request('http://localhost:3000/api/v1/stories', {
          method: 'POST',
          headers: { host: 'localhost:3000' },
          body: JSON.stringify({ title: '테스트' }),
        }),
        routeContext(['v1', 'stories']),
      );

      expect(response.status).toBe(401);
      expect(response.headers.get('x-manyak-session-expired')).toBe('1');
    } finally {
      globalThis.fetch = originalFetch;
      process.env.API_BASE_URL = previousApiBaseUrl;
    }

    // 만료된 회원의 요청이 익명으로 실행되면(특히 변경 요청) 게스트 콘텐츠로
    // 잘못 귀속되므로, 백엔드로 아예 전달하지 않는다.
    expect(fetchCalled).toBe(false);
  });

  it('일시 장애로 인증을 확보하지 못한 회원(degraded)의 요청은 전달하지 않고 503으로 응답한다', async () => {
    const originalFetch = globalThis.fetch;
    const previousApiBaseUrl = process.env.API_BASE_URL;
    let fetchCalled = false;

    backendSessionMock.ensureFreshAccessToken.mockResolvedValue({
      status: 'degraded',
    });
    process.env.API_BASE_URL = 'http://backend.test';
    globalThis.fetch = async () => {
      fetchCalled = true;

      return new Response(null);
    };

    try {
      const response = await route.GET(
        new Request('http://localhost:3000/api/v1/stories', {
          headers: { host: 'localhost:3000' },
        }),
        routeContext(['v1', 'stories']),
      );

      expect(response.status).toBe(503);
      await expect(response.json()).resolves.toBe(
        '일시적인 인증 오류입니다. 잠시 후 다시 시도해주세요.',
      );
      // 세션은 보존된 일시 실패이므로 능동 로그아웃 신호를 보내지 않는다.
      expect(response.headers.get('x-manyak-session-expired')).toBeNull();
    } finally {
      globalThis.fetch = originalFetch;
      process.env.API_BASE_URL = previousApiBaseUrl;
    }

    expect(fetchCalled).toBe(false);
  });

  it('백엔드가 access 토큰을 401로 거절하면 강제 재발급 후 새 토큰으로 한 번 재시도한다', async () => {
    const originalFetch = globalThis.fetch;
    const previousApiBaseUrl = process.env.API_BASE_URL;
    const capturedAuthorizations: (string | null)[] = [];
    const capturedBodies: string[] = [];

    backendSessionMock.ensureFreshAccessToken
      .mockResolvedValueOnce({
        status: 'authenticated',
        accessToken: 'rejected-access',
      })
      .mockResolvedValueOnce({
        status: 'authenticated',
        accessToken: 'refreshed-access',
      });
    process.env.API_BASE_URL = 'http://backend.test';
    globalThis.fetch = async (_url, init) => {
      const headers = new Headers(init?.headers);

      capturedAuthorizations.push(headers.get('authorization'));
      capturedBodies.push(new TextDecoder().decode(init?.body as BufferSource));

      return capturedAuthorizations.length === 1
        ? new Response('unauthorized', { status: 401 })
        : new Response('created', { status: 201 });
    };

    try {
      const response = await route.POST(
        new Request('http://localhost:3000/api/v1/stories', {
          method: 'POST',
          headers: { host: 'localhost:3000' },
          body: JSON.stringify({ title: '테스트' }),
        }),
        routeContext(['v1', 'stories']),
      );

      expect(response.status).toBe(201);
      expect(await response.text()).toBe('created');
    } finally {
      globalThis.fetch = originalFetch;
      process.env.API_BASE_URL = previousApiBaseUrl;
    }

    expect(backendSessionMock.ensureFreshAccessToken).toHaveBeenNthCalledWith(
      2,
      expect.any(Number),
      { forceRefresh: true },
    );
    expect(capturedAuthorizations).toEqual([
      'Bearer rejected-access',
      'Bearer refreshed-access',
    ]);
    // 버퍼링한 본문을 재시도에도 그대로 다시 보낸다.
    expect(capturedBodies).toEqual([
      '{"title":"테스트"}',
      '{"title":"테스트"}',
    ]);
  });

  it('백엔드 401 후 재발급이 확정 거절되면 재시도 없이 만료 헤더와 401로 응답한다', async () => {
    const originalFetch = globalThis.fetch;
    const previousApiBaseUrl = process.env.API_BASE_URL;
    let fetchCount = 0;

    backendSessionMock.ensureFreshAccessToken
      .mockResolvedValueOnce({
        status: 'authenticated',
        accessToken: 'rejected-access',
      })
      .mockResolvedValueOnce({ status: 'expired' });
    process.env.API_BASE_URL = 'http://backend.test';
    globalThis.fetch = async () => {
      fetchCount += 1;

      return new Response('unauthorized', { status: 401 });
    };

    try {
      const response = await route.GET(
        new Request('http://localhost:3000/api/v1/stories', {
          headers: { host: 'localhost:3000' },
        }),
        routeContext(['v1', 'stories']),
      );

      expect(response.status).toBe(401);
      expect(response.headers.get('x-manyak-session-expired')).toBe('1');
    } finally {
      globalThis.fetch = originalFetch;
      process.env.API_BASE_URL = previousApiBaseUrl;
    }

    expect(fetchCount).toBe(1);
  });

  it('백엔드 401 후 재발급이 일시 실패해 같은 토큰이 돌아오면 재시도하지 않고 401을 통과시킨다', async () => {
    const originalFetch = globalThis.fetch;
    const previousApiBaseUrl = process.env.API_BASE_URL;
    let fetchCount = 0;

    backendSessionMock.ensureFreshAccessToken.mockResolvedValue({
      status: 'authenticated',
      accessToken: 'same-access',
    });
    process.env.API_BASE_URL = 'http://backend.test';
    globalThis.fetch = async () => {
      fetchCount += 1;

      return new Response('unauthorized', { status: 401 });
    };

    try {
      const response = await route.GET(
        new Request('http://localhost:3000/api/v1/stories', {
          headers: { host: 'localhost:3000' },
        }),
        routeContext(['v1', 'stories']),
      );

      expect(response.status).toBe(401);
      expect(await response.text()).toBe('unauthorized');
      // 세션은 보존된 일시 실패이므로 능동 로그아웃 신호를 보내지 않는다.
      expect(response.headers.get('x-manyak-session-expired')).toBeNull();
    } finally {
      globalThis.fetch = originalFetch;
      process.env.API_BASE_URL = previousApiBaseUrl;
    }

    expect(fetchCount).toBe(1);
  });

  it('게스트 요청의 백엔드 401은 재발급 없이 그대로 통과시킨다', async () => {
    const originalFetch = globalThis.fetch;
    const previousApiBaseUrl = process.env.API_BASE_URL;

    process.env.API_BASE_URL = 'http://backend.test';
    globalThis.fetch = async () =>
      new Response('unauthorized', { status: 401 });

    try {
      const response = await route.GET(
        new Request('http://localhost:3000/api/v1/users/me', {
          headers: { host: 'localhost:3000' },
        }),
        routeContext(['v1', 'users', 'me']),
      );

      expect(response.status).toBe(401);
    } finally {
      globalThis.fetch = originalFetch;
      process.env.API_BASE_URL = previousApiBaseUrl;
    }

    expect(backendSessionMock.ensureFreshAccessToken).toHaveBeenCalledTimes(1);
  });

  it('returns 500 when API_BASE_URL is missing', async () => {
    const originalFetch = globalThis.fetch;
    const previousApiBaseUrl = process.env.API_BASE_URL;
    let fetchCalled = false;

    delete process.env.API_BASE_URL;
    globalThis.fetch = async () => {
      fetchCalled = true;

      return new Response(null);
    };

    try {
      const response = await route.GET(
        new Request('http://localhost:3000/api/stories'),
        routeContext(['stories']),
      );

      expect(response.status).toBe(500);
      expect(await response.json()).toBe('API_BASE_URL is not configured.');
    } finally {
      globalThis.fetch = originalFetch;
      process.env.API_BASE_URL = previousApiBaseUrl;
    }

    expect(fetchCalled).toBe(false);
  });
});
