/** @file 스토리 제작과 채팅 시작의 게스트 로그인 게이팅 스펙(웹 사용자 모델, W-053).
 * 게스트는 제작 버튼에서 로그인 시트를 보고, 제작 주소로 바로 들어오면 로그인 화면으로 간다.
 * 상세에서 새 채팅을 시작하는 것은 게스트도 할 수 있다(QA STORY-GATE-01~04, 06, 10).
 */
import type { Page } from '@playwright/test';

import { APP_PATH } from '@/constants/app-path';
import { LOGIN_COPY } from '@/features/auth/_shared/constants/login';
import { buildLoginUrl } from '@/features/auth/_shared/utils/login-callback-url';
import { CREATED_CHAT_IDS_STORAGE_KEY } from '@/features/chats/_shared/utils/chat-id-storage';
import { GUEST_CHAT_IDS_STORAGE_KEY } from '@/features/chats/_shared/utils/guest-chat-storage';
import type { PendingCreationRequest } from '@/features/stories/_shared/utils/creation-request-storage';
import {
  CREATE_STORY_FAB_COPY,
  CREATION_PROGRESS_CARD_COPY,
} from '@/features/studio/menu/constants';
import { STORY_MODE_SELECT_COPY } from '@/features/studio/story/constants';

import { oneLine } from '../fixtures/copy';
import {
  seedPendingCreationRequests,
  seedStoryCompletionRequests,
} from '../fixtures/storage';
import { startChatFromDetail } from '../fixtures/story-detail';
import {
  expect,
  mockMemberSession,
  seedStoryIds,
  test,
} from '../fixtures/test';

const STORIES_BATCH = '**/api/v1/stories/batch';
const STORY_DETAIL = '**/api/v1/stories/s1';
const TAGS = '**/api/v1/stories/simple/tags';
const CREATE_CHAT = '**/api/v1/chats';
const CREATION_REQUEST = '**/api/v1/stories/simple/creation-requests/*';
const SESSION = '**/api/auth/session';

const story = {
  id: 's1',
  title: '용의 계곡',
  oneLineIntro: '한 줄 소개입니다',
  genres: ['판타지'],
  createdAt: '2026-06-01T00:00:00Z',
};

const loginSheet = (page: Page) =>
  page
    .getByRole('dialog')
    .getByRole('heading', { name: oneLine(LOGIN_COPY.title) });

/** 간편 제작 주소로 돌아오는 로그인 화면 주소다. */
const SIMPLE_LOGIN_URL = buildLoginUrl(APP_PATH.STUDIO.STORY.SIMPLE);

/**
 * 세션 응답을 붙잡아 회원인지 게스트인지 정해지지 않은 상태를 만든다. 먼저 목킹해 둔 세션으로 응답한다.
 *
 * @param page 대상 페이지
 * @returns 붙잡은 응답을 보내는 함수
 */
const holdSession = async (page: Page) => {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });

  await page.route(SESSION, async (route) => {
    await released;
    await route.fallback();
  });

  return () => release();
};

/**
 * 화면에 들어가 세션 조회가 나갈 때까지 기다린다. 조회는 하이드레이션 뒤에 나가므로 이때부터 버튼이 동작한다.
 *
 * @param page 대상 페이지
 * @param path 들어갈 주소
 */
const gotoUntilSessionRequest = async (page: Page, path: string) => {
  const sessionRequest = page.waitForRequest(SESSION);

  await page.goto(path);
  await sessionRequest;
};

const modeCard = (page: Page, title: string) =>
  page.getByRole('link', { name: new RegExp(title) });

test.describe('스토리 제작 게스트 로그인 게이트', () => {
  test('게스트가 제작 탭의 만들기 버튼을 누르면 이동하지 않고 로그인 시트를 연다 (STORY-GATE-01)', async ({
    page,
  }) => {
    await seedStoryIds(page, ['s1']);
    await page.route(STORIES_BATCH, async (route) => {
      await route.fulfill({ json: [story] });
    });

    await page.goto(APP_PATH.MAIN.STUDIO);
    await page
      .getByRole('link', { name: CREATE_STORY_FAB_COPY.accessibleLabel })
      .click();

    await expect(loginSheet(page)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${APP_PATH.MAIN.STUDIO}$`));
  });

  test('게스트가 제작 방식 선택에서 간편 제작을 고르면 이동하지 않고 로그인 시트를 연다 (STORY-GATE-02)', async ({
    page,
  }) => {
    await gotoUntilSessionRequest(page, APP_PATH.STUDIO.STORY.SELECT);
    await modeCard(page, STORY_MODE_SELECT_COPY.simple.title).click();

    await expect(loginSheet(page)).toBeVisible();
    await expect(page).toHaveURL(
      new RegExp(`${APP_PATH.STUDIO.STORY.SELECT}$`),
    );
  });

  test('게스트가 간편 제작 주소로 바로 들어오면 제작 화면 없이 로그인 화면으로 간다 (STORY-GATE-03)', async ({
    page,
  }) => {
    let tagsRequestCount = 0;

    await page.route(TAGS, async (route) => {
      tagsRequestCount += 1;
      await route.fulfill({ json: [] });
    });

    await page.goto(APP_PATH.STUDIO.STORY.SIMPLE);

    await expect(page).toHaveURL(
      (url) => `${url.pathname}${url.search}` === SIMPLE_LOGIN_URL,
    );
    await expect(page.getByText('키워드를 선택해주세요')).toHaveCount(0);
    expect(tagsRequestCount).toBe(0);
  });

  test('게스트도 상세에서 새 채팅을 시작해 채팅방에 들어가되, 그 채팅은 채팅 목록 서재에 남는다 (STORY-GATE-04)', async ({
    page,
  }) => {
    let createChatCount = 0;

    await page.route(STORY_DETAIL, async (route) => {
      await route.fulfill({ json: { ...story, startSettings: [] } });
    });
    await page.route(CREATE_CHAT, async (route) => {
      createChatCount += 1;
      await route.fulfill({
        status: 201,
        json: { id: 'c-guest', storyId: 's1' },
      });
    });

    await page.goto('/stories/s1');
    await startChatFromDetail(page);

    await expect(page).toHaveURL(/\/chats\/c-guest$/);
    expect(createChatCount).toBe(1);
    // 게스트 목록은 지속 저장소의 식별자로 복원한다.
    expect(
      await page.evaluate(
        ([listKey, tabKey]) => [
          window.localStorage.getItem(listKey),
          window.sessionStorage.getItem(tabKey),
        ],
        [CREATED_CHAT_IDS_STORAGE_KEY, GUEST_CHAT_IDS_STORAGE_KEY] as const,
      ),
    ).toEqual([JSON.stringify(['c-guest']), null]);
  });

  test('게스트가 초안 카드에서 이어서 만들기를 누르면 로그인 화면으로 가고, 로그인 뒤 간편 제작에서 그 초안을 이어 연다 (STORY-GATE-06)', async ({
    page,
  }) => {
    const draft: PendingCreationRequest = {
      stage: 'KEYWORD_DRAFT',
      requestId: '11111111-1111-4111-8111-111111111111',
      snapshot: {
        selectedGenreTagIds: [1],
        customGenreTags: [],
        protagonist: {
          name: '',
          gender: null,
          selectedTagIds: [],
          customTags: [],
        },
        supportingCharacters: [],
      },
    };

    await seedPendingCreationRequests(page, [draft]);

    await page.goto(APP_PATH.MAIN.STUDIO);
    await expect(
      page.getByText(CREATION_PROGRESS_CARD_COPY.draftTitle),
    ).toBeVisible();
    await page
      .getByRole('button', { name: CREATION_PROGRESS_CARD_COPY.resume })
      .click();

    await expect(page).toHaveURL(
      (url) => `${url.pathname}${url.search}` === SIMPLE_LOGIN_URL,
    );
    await expect(page.getByText('키워드를 선택해주세요')).toHaveCount(0);

    // 같은 탭에서 로그인을 마치고 간편 제작으로 돌아오면 누른 초안을 이어서 연다.
    await mockMemberSession(page);
    await page.goto(APP_PATH.STUDIO.STORY.SIMPLE);
    await expect(page.getByRole('button', { name: '판타지' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('세션을 확인하기 전에 누른 만들기 버튼은 이동하지 않고, 게스트로 확정되면 로그인 시트를 연다 (STORY-GATE-10)', async ({
    page,
  }) => {
    // 목록은 세션을 기다리지만 완성 중 카드가 있으면 만들기 버튼이 먼저 보인다.
    await seedStoryCompletionRequests(page, [
      {
        stage: 'STORY_COMPLETION',
        requestId: 'completion-1',
        generationRequest: {
          requestId: 'generation-1',
          genreTagIds: [1],
          protagonist: { featureTagIds: [2] },
        },
        generationResult: { simpleCreationId: 1001, storylines: [] },
        selectedStoryline: { id: 101 },
        completionRequest: {
          requestId: 'completion-1',
          simpleCreationId: 1001,
          storylineId: 101,
        },
      },
    ]);
    await page.route(CREATION_REQUEST, async (route) => {
      await route.fulfill({
        json: { stage: 'STORY_COMPLETION', status: 'PENDING', result: null },
      });
    });

    const releaseSession = await holdSession(page);

    await gotoUntilSessionRequest(page, APP_PATH.MAIN.STUDIO);
    await page
      .getByRole('link', { name: CREATE_STORY_FAB_COPY.accessibleLabel })
      .click();
    // 이동이 일어났다면 주소가 바뀔 시간을 준 뒤, 아직 시트도 이동도 없는지 본다.
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(new RegExp(`${APP_PATH.MAIN.STUDIO}$`));
    await expect(loginSheet(page)).toHaveCount(0);

    releaseSession();

    await expect(loginSheet(page)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${APP_PATH.MAIN.STUDIO}$`));
  });

  test('세션을 확인하기 전에 고른 제작 방식은 이동하지 않고, 게스트로 확정되면 로그인 시트를 연다 (STORY-GATE-10)', async ({
    page,
  }) => {
    const releaseSession = await holdSession(page);

    await gotoUntilSessionRequest(page, APP_PATH.STUDIO.STORY.SELECT);
    await modeCard(page, STORY_MODE_SELECT_COPY.simple.title).click();
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(
      new RegExp(`${APP_PATH.STUDIO.STORY.SELECT}$`),
    );
    await expect(loginSheet(page)).toHaveCount(0);

    releaseSession();

    await expect(loginSheet(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(loginSheet(page)).toHaveCount(0);
    await expect(page).toHaveURL(
      new RegExp(`${APP_PATH.STUDIO.STORY.SELECT}$`),
    );
  });

  test('세션을 확인하기 전에 고른 제작 방식은 회원으로 확정되면 다시 누르지 않아도 열린다 (STORY-GATE-10)', async ({
    page,
  }) => {
    await page.route(TAGS, async (route) => {
      await route.fulfill({ json: [] });
    });
    await mockMemberSession(page);

    const releaseSession = await holdSession(page);

    await gotoUntilSessionRequest(page, APP_PATH.STUDIO.STORY.SELECT);
    await modeCard(page, STORY_MODE_SELECT_COPY.simple.title).click();
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(
      new RegExp(`${APP_PATH.STUDIO.STORY.SELECT}$`),
    );

    releaseSession();

    await expect(page).toHaveURL(
      new RegExp(`${APP_PATH.STUDIO.STORY.SIMPLE}$`),
    );
    await expect(loginSheet(page)).toHaveCount(0);
  });
});
