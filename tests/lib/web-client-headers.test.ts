import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// 들어온 브라우저 요청의 헤더. 기본은 요청 범위 밖(Next가 예외를 던짐)이다.
const nextHeadersMock = vi.hoisted(() => ({ headers: vi.fn() }));

vi.mock('next/headers', () => nextHeadersMock);

import { startSocialAuthOnServer } from '@/lib/auth/backend-client';
import {
  fetchSharedChatForMetadata,
  fetchStoryThumbnailForMetadata,
} from '@/lib/shares/backend-share-client';
import {
  fetchHomeOnServer,
  fetchOriginalStoryOnServer,
} from '@/lib/stories/backend-story-client';

const fetchMock = vi.fn();

/** 백엔드로 간 n번째 요청의 헤더를 돌려준다. */
const sentHeaders = (index = 0) =>
  new Headers(
    (fetchMock.mock.calls[index] as [string, RequestInit])[1].headers,
  );

beforeEach(() => {
  vi.stubEnv('API_BASE_URL', 'https://backend.example.com');
  vi.stubEnv('NEXT_PUBLIC_APP_VERSION', '0.10.7');
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => new Response('{}', { status: 200 }));
  nextHeadersMock.headers.mockReset();
  nextHeadersMock.headers.mockRejectedValue(
    new Error('headers was called outside a request scope'),
  );
});

/** 들어온 브라우저 요청의 헤더를 [values]로 둔다. */
const incomingRequest = (values: Record<string, string>) =>
  nextHeadersMock.headers.mockResolvedValue(new Headers(values));

const BROWSER_REQUEST = {
  'x-vercel-ip-country': 'JP',
  'accept-language': 'ja-JP,ja;q=0.9,ko;q=0.8',
  cookie: 'authjs.session-token=secret',
  'user-agent': 'Mozilla/5.0',
  'x-forwarded-for': '203.0.113.7',
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('서버에서 백엔드를 직접 부르는 요청의 웹 플랫폼과 버전 헤더', () => {
  it('인증 요청은 X-Manyak-Platform: web과 웹 릴리스 버전을 함께 싣는다', async () => {
    await startSocialAuthOnServer('google', 'id-token');

    expect(sentHeaders().get('X-Manyak-Platform')).toBe('web');
    expect(sentHeaders().get('X-Manyak-App-Version')).toBe('0.10.7');
    expect(sentHeaders().get('Content-Type')).toBe('application/json');
  });

  it('공유 메타데이터와 스토리 썸네일 조회도 두 헤더를 싣는다', async () => {
    await fetchSharedChatForMetadata('share-id');
    await fetchStoryThumbnailForMetadata('story-id');

    for (const index of [0, 1]) {
      expect(sentHeaders(index).get('X-Manyak-Platform')).toBe('web');
      expect(sentHeaders(index).get('X-Manyak-App-Version')).toBe('0.10.7');
    }
  });

  it('공개 스토리 조회와 오리지널 스토리 상세 조회도 두 헤더를 싣는다', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.includes('filter=original')
        ? new Response(
            JSON.stringify({ items: [{ id: 'original-1' }], nextCursor: null }),
            { status: 200 },
          )
        : new Response('{}', { status: 200 }),
    );

    await fetchHomeOnServer();
    await fetchOriginalStoryOnServer('original-1');

    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(3);
    fetchMock.mock.calls.forEach((_, index) => {
      expect(sentHeaders(index).get('X-Manyak-Platform')).toBe('web');
      expect(sentHeaders(index).get('X-Manyak-App-Version')).toBe('0.10.7');
    });
  });

  it('빌드 버전이 주입되지 않은 환경도 버전 헤더를 빼지 않고 dev로 싣는다', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_VERSION', undefined);

    await startSocialAuthOnServer('google', 'id-token');

    expect(sentHeaders().get('X-Manyak-Platform')).toBe('web');
    expect(sentHeaders().get('X-Manyak-App-Version')).toBe('dev');
  });
});

describe('서버에서 백엔드를 직접 부르는 요청의 국가와 언어 헤더', () => {
  it('인증 요청은 들어온 요청의 국가와 Accept-Language만 넘기고 쿠키 등 다른 브라우저 헤더는 넘기지 않는다', async () => {
    incomingRequest(BROWSER_REQUEST);

    await startSocialAuthOnServer('google', 'id-token');

    expect(sentHeaders().get('x-vercel-ip-country')).toBe('JP');
    expect(sentHeaders().get('accept-language')).toBe(
      'ja-JP,ja;q=0.9,ko;q=0.8',
    );
    expect(sentHeaders().has('cookie')).toBe(false);
    expect(sentHeaders().has('user-agent')).toBe(false);
    expect(sentHeaders().has('x-forwarded-for')).toBe(false);
    expect(sentHeaders().get('X-Manyak-Platform')).toBe('web');
  });

  it('들어온 요청에 값이 없으면 국가와 언어 헤더를 싣지 않는다', async () => {
    incomingRequest({ 'x-vercel-ip-country': '', cookie: 'a=b' });

    await startSocialAuthOnServer('google', 'id-token');

    expect(sentHeaders().has('x-vercel-ip-country')).toBe(false);
    expect(sentHeaders().has('accept-language')).toBe(false);
  });

  it('요청 범위 밖에서 불려도 요청은 그대로 보내고 국가와 언어만 뺀다', async () => {
    await startSocialAuthOnServer('google', 'id-token');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sentHeaders().has('x-vercel-ip-country')).toBe(false);
    expect(sentHeaders().get('X-Manyak-App-Version')).toBe('0.10.7');
  });

  it('공유 메타데이터, 썸네일과 오리지널 스토리 상세 조회도 국가와 언어를 넘긴다', async () => {
    incomingRequest(BROWSER_REQUEST);
    fetchMock.mockImplementation(async (url: string) =>
      url.includes('filter=original')
        ? new Response(
            JSON.stringify({ items: [{ id: 'original-2' }], nextCursor: null }),
            { status: 200 },
          )
        : new Response('{}', { status: 200 }),
    );

    await fetchSharedChatForMetadata('share-id');
    await fetchStoryThumbnailForMetadata('story-id');
    await fetchOriginalStoryOnServer('original-2');

    const detailCalls = fetchMock.mock.calls
      .map((call, index) => ({ url: call[0] as string, index }))
      .filter(({ url }) => !url.includes('filter=original'));

    expect(detailCalls).toHaveLength(3);

    for (const { index } of detailCalls) {
      expect(sentHeaders(index).get('x-vercel-ip-country')).toBe('JP');
      expect(sentHeaders(index).get('accept-language')).toBe(
        'ja-JP,ja;q=0.9,ko;q=0.8',
      );
      expect(sentHeaders(index).has('cookie')).toBe(false);
    }
  });

  it('재검증 캐시를 쓰는 공개 목록 조회는 들어온 요청을 읽지 않아 정적 렌더링을 유지한다', async () => {
    incomingRequest(BROWSER_REQUEST);

    await fetchHomeOnServer();

    expect(nextHeadersMock.headers).not.toHaveBeenCalled();
    expect(sentHeaders().has('x-vercel-ip-country')).toBe(false);
    expect(sentHeaders().get('X-Manyak-Platform')).toBe('web');
  });
});
