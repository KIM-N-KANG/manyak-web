import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BackendAuthError,
  completeSocialAuthOnServer,
  CONSENT_TOKEN_HEADER,
  linkAccountOnServer,
  logoutOnServer,
  parseBackendErrorCode,
  reauthenticateOnServer,
  startSocialAuthOnServer,
} from '@/lib/auth/backend-client';
import { LINK_CODE_HEADER } from '@/lib/auth/link-header';
import { API_TIMEOUT_MS } from '@/lib/fetch-with-timeout';
import {
  ACCEPT_LANGUAGE_HEADER,
  APP_VERSION_HEADER,
  PLATFORM_HEADER,
  REQUEST_COUNTRY_HEADER,
} from '@/lib/web-client-headers';
import { DEVICE_ID_HEADER } from '@/observability/analytics/amplitude-identity';
import { APP_VERSION } from '@/observability/analytics/config';

const fetchMock = vi.fn();

beforeEach(() => {
  // 실제 환경(.env)의 API_BASE_URL은 /api를 포함하지 않는다. /api 접두사는
  // 경로 쪽에 있어야 하며(생성된 Orval 클라이언트와 동일), 여기서도 그 전제로 검증한다.
  vi.stubEnv('API_BASE_URL', 'https://backend.example.com');
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('startSocialAuthOnServer', () => {
  it('백엔드 요청에 기본 타임아웃을 적용한다', async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(
      (_url: string, options: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = options.signal;

          signal?.addEventListener('abort', () => {
            reject(signal.reason);
          });
        }),
    );

    try {
      const promise = startSocialAuthOnServer('google', 'id-token');
      const assertion = expect(promise).rejects.toMatchObject({
        name: 'TimeoutError',
      });

      await vi.advanceTimersByTimeAsync(API_TIMEOUT_MS - 1);

      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];

      expect(init.signal).toBeDefined();
      expect(init.signal?.aborted).toBe(false);

      await vi.advanceTimersByTimeAsync(1);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it('idToken을 /api/v1/auth/social/google로 POST하고 소셜 인증 응답을 반환한다', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ accessToken: 'a' }), { status: 200 }),
    );

    await expect(
      startSocialAuthOnServer('google', 'id-token'),
    ).resolves.toEqual({
      accessToken: 'a',
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(url).toBe('https://backend.example.com/api/v1/auth/social/google');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ idToken: 'id-token' });
  });

  it('kakao provider는 /api/v1/auth/social/kakao로 POST한다', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ accessToken: 'a' }), { status: 200 }),
    );

    await expect(startSocialAuthOnServer('kakao', 'id-token')).resolves.toEqual(
      { accessToken: 'a' },
    );

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(url).toBe('https://backend.example.com/api/v1/auth/social/kakao');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ idToken: 'id-token' });
  });

  it('deviceId를 주면 X-Manyak-Device-Id 헤더에 원문 그대로 담아 전송한다', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ accessToken: 'a' }), { status: 200 }),
    );

    // 서버가 pepper를 붙여 내부에서 해시하므로 클라이언트 측 가공(해시) 없이 원문이어야 한다.
    await startSocialAuthOnServer('google', 'id-token', 'raw-device-id-1234');

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);

    expect(headers.get(DEVICE_ID_HEADER)).toBe('raw-device-id-1234');
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('deviceId가 없으면 X-Manyak-Device-Id 헤더를 보내지 않는다', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ accessToken: 'a' }), { status: 200 }),
    );

    await startSocialAuthOnServer('google', 'id-token');

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);

    expect(headers.get(DEVICE_ID_HEADER)).toBeNull();
  });

  it('웹 플랫폼과 웹 릴리스 버전 헤더를 함께 보낸다', async () => {
    // 버전만 실으면 백엔드가 Android로 판정하므로 두 헤더는 항상 함께 가야 한다.
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ accessToken: 'a' }), { status: 200 }),
    );

    await startSocialAuthOnServer('google', 'id-token');

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);

    expect(headers.get(PLATFORM_HEADER)).toBe('web');
    expect(headers.get(APP_VERSION_HEADER)).toBe(APP_VERSION);
  });

  it('들어온 요청의 국가와 언어 헤더를 주면 담아 전송하고, 없으면 보내지 않는다', async () => {
    // 응답 본문은 한 번만 읽을 수 있어 호출마다 새 응답을 만든다.
    fetchMock.mockImplementation(
      async () =>
        new Response(JSON.stringify({ accessToken: 'a' }), { status: 200 }),
    );

    await startSocialAuthOnServer('google', 'id-token', undefined, {
      'x-vercel-ip-country': 'JP',
      'accept-language': 'ja-JP',
    });
    await startSocialAuthOnServer('google', 'id-token');

    const [, withForwarded] = fetchMock.mock.calls[0] as [string, RequestInit];
    const [, withoutForwarded] = fetchMock.mock.calls[1] as [
      string,
      RequestInit,
    ];
    const forwarded = new Headers(withForwarded.headers);

    expect(forwarded.get(REQUEST_COUNTRY_HEADER)).toBe('JP');
    expect(forwarded.get(ACCEPT_LANGUAGE_HEADER)).toBe('ja-JP');
    expect(
      new Headers(withoutForwarded.headers).has(REQUEST_COUNTRY_HEADER),
    ).toBe(false);
  });

  it('요청 body에는 idToken만 담는다', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ accessToken: 'a' }), { status: 200 }),
    );

    await startSocialAuthOnServer('google', 'id-token', 'raw-device-id');

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(JSON.parse(init.body as string)).toEqual({ idToken: 'id-token' });
  });

  it('실패 응답은 status와 응답 body를 담은 BackendAuthError를 던진다', async () => {
    fetchMock.mockResolvedValue(
      new Response('유효하지 않은 Google ID 토큰입니다.', { status: 401 }),
    );

    await expect(
      startSocialAuthOnServer('google', 'bad'),
    ).rejects.toMatchObject({
      status: 401,
      body: '유효하지 않은 Google ID 토큰입니다.',
    });
    await expect(
      startSocialAuthOnServer('google', 'bad'),
    ).rejects.toBeInstanceOf(BackendAuthError);
  });
});

describe('completeSocialAuthOnServer', () => {
  it('대기 코드는 헤더로만 보내고 동의 버전을 본문으로 POST한다', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ accessToken: 'a' }), { status: 200 }),
    );

    await expect(
      completeSocialAuthOnServer(
        'pending-code',
        { terms: 'v1.2', age14: '1' },
        'raw-device-id',
      ),
    ).resolves.toEqual({ accessToken: 'a' });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);

    expect(url).toBe('https://backend.example.com/api/v1/auth/social/complete');
    expect(init.method).toBe('POST');
    expect(headers.get(CONSENT_TOKEN_HEADER)).toBe('pending-code');
    expect(headers.get(DEVICE_ID_HEADER)).toBe('raw-device-id');
    expect(JSON.parse(init.body as string)).toEqual({
      terms: 'v1.2',
      age14: '1',
    });
    expect(url).not.toContain('pending-code');
    expect(init.body).not.toContain('pending-code');
  });

  it('deviceId가 없으면 X-Manyak-Device-Id 헤더를 보내지 않는다', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));

    await completeSocialAuthOnServer('pending-code', { terms: 'v1.2' });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(new Headers(init.headers).get(DEVICE_ID_HEADER)).toBeNull();
  });

  it('웹 클라이언트 식별 헤더와 요청 국가, 언어를 함께 보낸다', async () => {
    // 가입 운영 알림의 플랫폼, 국가, 언어가 이 요청의 헤더로 정해진다.
    fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));

    await completeSocialAuthOnServer(
      'pending-code',
      { terms: 'v1.2' },
      undefined,
      { 'x-vercel-ip-country': 'KR', 'accept-language': 'ko-KR' },
    );

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);

    expect(headers.get(PLATFORM_HEADER)).toBe('web');
    expect(headers.get(APP_VERSION_HEADER)).toBe(APP_VERSION);
    expect(headers.get(REQUEST_COUNTRY_HEADER)).toBe('KR');
    expect(headers.get(ACCEPT_LANGUAGE_HEADER)).toBe('ko-KR');
    expect(headers.get(CONSENT_TOKEN_HEADER)).toBe('pending-code');
  });
});

describe('logoutOnServer', () => {
  it('204 응답을 정상 처리한다', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(logoutOnServer('refresh')).resolves.toBeUndefined();
  });
});

describe('reauthenticateOnServer', () => {
  it('대문자 provider enum과 Bearer 헤더로 재인증을 요청하고 링크 코드를 반환한다', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ linkCode: 'code', expiresAt: '2026-08-01T10:00:00Z' }),
        { status: 201 },
      ),
    );

    // 요청 body의 provider는 백엔드 enum(대문자)이고, 경로 세그먼트만 소문자다.
    await expect(
      reauthenticateOnServer('access-token', 'google', 'id-token'),
    ).resolves.toMatchObject({ linkCode: 'code' });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);

    expect(url).toBe('https://backend.example.com/api/v1/auth/links/reauth');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({
      provider: 'GOOGLE',
      idToken: 'id-token',
    });
    expect(headers.get('Authorization')).toBe('Bearer access-token');
  });

  it('kakao는 KAKAO enum으로 변환해 보낸다', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ linkCode: 'code' }), { status: 201 }),
    );

    await reauthenticateOnServer('access-token', 'kakao', 'id-token');

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(JSON.parse(init.body as string)).toMatchObject({
      provider: 'KAKAO',
    });
  });

  it('재인증 실패(403)는 BackendAuthError를 던진다', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ code: 'REAUTH_FAILED' }), { status: 403 }),
    );

    await expect(
      reauthenticateOnServer('access-token', 'google', 'stale'),
    ).rejects.toMatchObject({ status: 403 });
  });
});

describe('linkAccountOnServer', () => {
  it('소문자 provider 경로와 X-Manyak-Link-Code 헤더로 연동을 요청한다', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 201 }));

    await expect(
      linkAccountOnServer('access-token', 'kakao', 'id-token', 'link-code'),
    ).resolves.toBeUndefined();

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);

    expect(url).toBe('https://backend.example.com/api/v1/auth/links/kakao');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ idToken: 'id-token' });
    expect(headers.get('Authorization')).toBe('Bearer access-token');
    // 링크 코드는 URL이 아니라 헤더로만 전달한다(스펙 §4-5).
    expect(headers.get(LINK_CODE_HEADER)).toBe('link-code');
    expect(url).not.toContain('link-code');
  });

  it('이미 연동된 계정(409)은 BackendAuthError로 status와 body를 전달한다', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ code: 'PROVIDER_ALREADY_LINKED' }), {
        status: 409,
      }),
    );

    await expect(
      linkAccountOnServer('access-token', 'kakao', 'id-token', 'link-code'),
    ).rejects.toMatchObject({
      status: 409,
      body: JSON.stringify({ code: 'PROVIDER_ALREADY_LINKED' }),
    });
  });
});

describe('parseBackendErrorCode', () => {
  it('BackendAuthError body의 code를 추출한다', () => {
    const error = new BackendAuthError(
      409,
      JSON.stringify({ code: 'PROVIDER_ALREADY_LINKED' }),
    );

    expect(parseBackendErrorCode(error)).toBe('PROVIDER_ALREADY_LINKED');
  });

  it('BackendAuthError가 아니거나 body가 JSON이 아니면 null이다', () => {
    expect(parseBackendErrorCode(new Error('x'))).toBeNull();
    expect(parseBackendErrorCode(new BackendAuthError(500, 'html'))).toBeNull();
    expect(parseBackendErrorCode(new BackendAuthError(500))).toBeNull();
    expect(
      parseBackendErrorCode(new BackendAuthError(409, JSON.stringify({}))),
    ).toBeNull();
  });
});
