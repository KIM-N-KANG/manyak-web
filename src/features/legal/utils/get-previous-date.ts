const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * `YYYY-MM-DD` 날짜의 전날을 같은 형식으로 반환한다.
 * 이전 판의 적용 종료일을 새 판 시행일에서 계산할 때 쓴다.
 * 날짜 형식이 아니면(시행일 자리 표시 등) 계산하지 않고 `{입력} 전날`을 반환한다.
 */
export function getPreviousDate(date: string): string {
  const match = DATE_PATTERN.exec(date);

  if (!match) return `${date} 전날`;

  const [, year, month, day] = match;
  const previous = new Date(
    Date.UTC(Number(year), Number(month) - 1, Number(day) - 1),
  );

  return previous.toISOString().slice(0, 10);
}
