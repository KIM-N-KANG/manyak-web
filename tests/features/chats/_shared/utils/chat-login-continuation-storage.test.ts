import { describe, expect, it } from 'vitest';

import { parseChatLoginContinuations } from '@/features/chats/_shared/utils/chat-login-continuation-storage';

describe('parseChatLoginContinuations', () => {
  it('저장값이 없으면 빈 객체를 반환한다', () => {
    expect(parseChatLoginContinuations(null)).toEqual({});
    expect(parseChatLoginContinuations('')).toEqual({});
  });

  it('채팅 ID별 스토리 ID와 프롤로그를 읽는다', () => {
    const raw = JSON.stringify({
      c1: { storyId: 's1', prologue: '안개 낀 계곡 앞에 섰다.' },
      c2: { storyId: 's2', prologue: '' },
    });

    expect(parseChatLoginContinuations(raw)).toEqual({
      c1: { storyId: 's1', prologue: '안개 낀 계곡 앞에 섰다.' },
      c2: { storyId: 's2', prologue: '' },
    });
  });

  it('모양이 맞지 않는 항목은 버린다', () => {
    const raw = JSON.stringify({
      c1: { storyId: 's1', prologue: '프롤로그' },
      c2: { storyId: 2, prologue: '프롤로그' },
      c3: { storyId: 's3' },
      c4: null,
      c5: '문자열',
    });

    expect(parseChatLoginContinuations(raw)).toEqual({
      c1: { storyId: 's1', prologue: '프롤로그' },
    });
  });

  it('객체가 아니거나 깨진 JSON이면 빈 객체를 반환한다', () => {
    expect(parseChatLoginContinuations('[1, 2]')).toEqual({});
    expect(parseChatLoginContinuations('"c1"')).toEqual({});
    expect(parseChatLoginContinuations('{깨짐')).toEqual({});
  });
});
