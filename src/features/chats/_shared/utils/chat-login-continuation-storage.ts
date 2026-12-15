'use client';

/**
 * @file 게스트가 채팅방에서 로그인 시트를 연 채팅의 이어 열기 정보를 이 탭에 보관한다.
 *
 * 게스트가 만든 채팅은 이관돼야 계정에서 열리는데, 이관은 계정당 1회라 이미 이관한 계정에서는
 * 영구히 403이다. 턴이 없는 게스트 채팅은 같은 스토리와 시작 설정으로 새로 만든 회원 채팅과 내용이
 * 같으므로, 로그인 뒤 그 채팅을 새 회원 채팅으로 바꿔 연다. 그때 쓸 스토리 ID와 프롤로그를 남기며,
 * 자동 이관은 이 채팅을 싣지 않아 새 채팅과 겹치지 않게 한다.
 */

/** 채팅 ID별 이어 열기 정보를 담는 sessionStorage 키 */
export const CHAT_LOGIN_CONTINUATION_STORAGE_KEY =
  'manyak:chat-login-continuation';

/** 로그인 뒤 새 회원 채팅을 만들 때 쓰는 정보 */
export type ChatLoginContinuation = {
  /** 채팅의 스토리 ID */
  storyId: string;
  /** 게스트가 본 프롤로그. 같은 프롤로그의 시작 설정을 골라 새 채팅을 같은 장면으로 연다 */
  prologue: string;
};

type ChatLoginContinuations = Record<string, ChatLoginContinuation>;

/**
 * sessionStorage를 안전하게 얻는다. SSR이나 접근 차단 환경에서는 null이다.
 *
 * @returns 사용할 수 있는 sessionStorage 또는 null
 */
function getSessionStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * 저장된 원본 문자열을 채팅 ID별 이어 열기 정보로 파싱한다. 모양이 맞지 않는 항목은 버린다.
 *
 * @param raw sessionStorage에 저장된 문자열
 * @returns 채팅 ID를 키로 하는 이어 열기 정보
 */
export function parseChatLoginContinuations(
  raw: string | null,
): ChatLoginContinuations {
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }

    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, ChatLoginContinuation] => {
          const value: unknown = entry[1];

          return (
            !!value &&
            typeof value === 'object' &&
            typeof (value as ChatLoginContinuation).storyId === 'string' &&
            typeof (value as ChatLoginContinuation).prologue === 'string'
          );
        },
      ),
    );
  } catch {
    return {};
  }
}

/**
 * 이 탭의 이어 열기 정보를 모두 읽는다.
 *
 * @returns 채팅 ID를 키로 하는 이어 열기 정보
 */
function readAll(): ChatLoginContinuations {
  return parseChatLoginContinuations(
    getSessionStorage()?.getItem(CHAT_LOGIN_CONTINUATION_STORAGE_KEY) ?? null,
  );
}

/**
 * 이어 열기 정보를 덮어쓴다. 비면 키를 지운다.
 *
 * @param continuations 저장할 이어 열기 정보
 */
function writeAll(continuations: ChatLoginContinuations): void {
  const storage = getSessionStorage();

  if (!storage) {
    return;
  }

  if (Object.keys(continuations).length === 0) {
    storage.removeItem(CHAT_LOGIN_CONTINUATION_STORAGE_KEY);
  } else {
    storage.setItem(
      CHAT_LOGIN_CONTINUATION_STORAGE_KEY,
      JSON.stringify(continuations),
    );
  }
}

/**
 * 로그인 시트를 연 게스트 채팅의 이어 열기 정보를 남긴다.
 *
 * @param chatId 게스트 채팅 ID
 * @param continuation 새 회원 채팅을 만들 때 쓸 스토리 ID와 프롤로그
 */
export function saveChatLoginContinuation(
  chatId: string,
  continuation: ChatLoginContinuation,
): void {
  writeAll({ ...readAll(), [chatId]: continuation });
}

/**
 * 채팅의 이어 열기 정보를 읽는다.
 *
 * @param chatId 채팅 ID
 * @returns 이어 열기 정보, 없으면 null
 */
export function readChatLoginContinuation(
  chatId: string,
): ChatLoginContinuation | null {
  return readAll()[chatId] ?? null;
}

/**
 * 이어 열기 정보가 남은 채팅 ID 목록을 읽는다. 자동 이관이 이 채팅들을 빼는 데 쓴다.
 *
 * @returns 채팅 ID 목록
 */
export function readChatLoginContinuationIds(): string[] {
  return Object.keys(readAll());
}

/**
 * 채팅의 이어 열기 정보를 지운다(새 회원 채팅을 연 뒤).
 *
 * @param chatId 채팅 ID
 */
export function clearChatLoginContinuation(chatId: string): void {
  const { [chatId]: _removed, ...rest } = readAll();

  writeAll(rest);
}
