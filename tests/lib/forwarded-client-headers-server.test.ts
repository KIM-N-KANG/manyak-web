import { beforeEach, describe, expect, it, vi } from 'vitest';

// vi.mock 팩토리가 참조하는 값은 호이스팅 TDZ를 피하려 vi.hoisted로 선언한다.
const headerStoreMock = vi.hoisted(() => ({
  get: vi.fn(),
}));

vi.mock('next/headers', () => ({
  headers: async () => headerStoreMock,
}));

import { readForwardedClientHeadersOnServer } from '@/lib/forwarded-client-headers-server';

const stubIncomingHeaders = (values: Record<string, string>) => {
  headerStoreMock.get.mockImplementation(
    (name: string) => values[name.toLowerCase()] ?? null,
  );
};

beforeEach(() => {
  headerStoreMock.get.mockReset();
});

describe('readForwardedClientHeadersOnServer', () => {
  it('요청의 국가와 언어 헤더를 원문 그대로 읽는다', async () => {
    stubIncomingHeaders({
      'x-vercel-ip-country': 'JP',
      'accept-language': 'ja-JP,ja;q=0.9',
    });

    await expect(readForwardedClientHeadersOnServer()).resolves.toEqual({
      'x-vercel-ip-country': 'JP',
      'accept-language': 'ja-JP,ja;q=0.9',
    });
  });

  it('쿠키와 주소 같은 다른 헤더는 옮기지 않는다', async () => {
    stubIncomingHeaders({
      cookie: 'session=secret',
      'x-forwarded-for': '203.0.113.1',
      'user-agent': 'Mozilla/5.0',
      'accept-language': 'ko-KR',
    });

    await expect(readForwardedClientHeadersOnServer()).resolves.toEqual({
      'accept-language': 'ko-KR',
    });
  });

  it('값이 없거나 비어 있는 헤더는 키를 두지 않는다', async () => {
    stubIncomingHeaders({ 'x-vercel-ip-country': '' });

    await expect(readForwardedClientHeadersOnServer()).resolves.toEqual({});
  });
});
