import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
});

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
