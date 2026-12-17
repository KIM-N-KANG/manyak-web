import { describe, expect, it } from 'vitest';

import { getPreviousDate } from '@/features/legal/utils/get-previous-date';

describe('getPreviousDate', () => {
  it('같은 달 안에서는 하루를 뺀다', () => {
    expect(getPreviousDate('2026-12-18')).toBe('2026-12-17');
  });

  it('달과 해가 바뀌는 날짜를 넘긴다', () => {
    expect(getPreviousDate('2027-01-01')).toBe('2026-12-31');
    expect(getPreviousDate('2027-03-01')).toBe('2027-02-28');
    expect(getPreviousDate('2028-03-01')).toBe('2028-02-29');
  });

  it('날짜 형식이 아니면 입력 뒤에 전날을 붙여 그대로 둔다', () => {
    expect(getPreviousDate('YYYY-MM-DD')).toBe('YYYY-MM-DD 전날');
  });
});
