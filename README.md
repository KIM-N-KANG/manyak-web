<!-- ① 히어로: 로고 제목, 한 줄 소개, 플랫폼 전환 줄, 링크 배지, 상태 배지, 대표 화면 -->
<div align="center">

<h1><img src="docs/readme/logo.svg" alt="마냑" height="72"></h1>

**나만의 스토리를 만들고 채팅으로 이어가는 AI 스토리챗**

**Web** &nbsp;&nbsp;|&nbsp;&nbsp; [Android](https://github.com/KIM-N-KANG/manyak-android) &nbsp;&nbsp;|&nbsp;&nbsp; [iOS](https://github.com/KIM-N-KANG/manyak-ios)

[![Web](https://img.shields.io/badge/Web-manyak.app-05A66B?style=for-the-badge&logo=googlechrome&logoColor=white)](https://manyak.app)
[![Google Play](https://img.shields.io/badge/Google_Play-Download-414141?style=for-the-badge&logo=googleplay&logoColor=white)](https://play.google.com/store/apps/details?id=app.manyak)
![App Store](https://img.shields.io/badge/App_Store-Coming_soon-0D96F6?style=for-the-badge&logo=appstore&logoColor=white)

[![E2E](https://github.com/KIM-N-KANG/manyak-web/actions/workflows/playwright.yml/badge.svg?branch=dev)](https://github.com/KIM-N-KANG/manyak-web/actions/workflows/playwright.yml)
[![Version](https://img.shields.io/github/v/tag/KIM-N-KANG/manyak-web?sort=semver&label=version&style=flat-square&color=05A66B)](https://github.com/KIM-N-KANG/manyak-web/tags)
[![Last commit](https://img.shields.io/github/last-commit/KIM-N-KANG/manyak-web/dev?style=flat-square)](https://github.com/KIM-N-KANG/manyak-web/commits/dev)
![AI·SW Maestro](https://img.shields.io/badge/AI%C2%B7SW_Maestro-17th-1F2937?style=flat-square)

<img src="docs/readme/screen-home.png" alt="홈" width="22%">&nbsp;
<img src="docs/readme/screen-create.png" alt="스토리 만들기" width="22%">&nbsp;
<img src="docs/readme/screen-detail.png" alt="스토리 상세" width="22%">&nbsp;
<img src="docs/readme/screen-chat.png" alt="채팅" width="22%">

</div>

<!-- ② 소개: 2~3문장과 프로젝트 정보 표 -->

## 소개

키워드를 고르면 AI가 스토리와 주변 인물 이미지를 만들고, 사용자는 그 스토리 속 인물과 채팅으로 이야기를 이어갑니다. 대화에 따라 인물의 표정과 장소가 바뀌는 실시간 이미지를 지원합니다. 이 레포지토리는 모바일 웹과 PWA로 제공하는 웹 클라이언트입니다.

| 항목 | 내용                             |
| ---- | -------------------------------- |
| 기간 | 2026.06 ~ 운영 중                |
| 소속 | AI·SW마에스트로 17기, 팀 김앤강  |
| 배포 | [manyak.app](https://manyak.app) |

<!-- ③ 아키텍처: stack-diagram 그림 -->

## 아키텍처

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/architecture-dark.png">
  <img src="docs/readme/architecture.png" alt="마냑 웹 아키텍처: 사용자가 브라우저의 React 앱을 쓰고, TanStack Query가 Next.js BFF 프록시를 거쳐 OCI의 마냑 API를 부른다. API는 마냑 AI를 호출한다." width="100%">
</picture>

<!-- ④ 기술 스택: 분류별 배지 표 -->

## 기술 스택

| Category          | Stack                                                                                                                                                                                                                                                                                                                                  |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language          | ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)                                                                                                                                                                                                                        |
| Framework         | ![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=nextdotjs&logoColor=white) ![React](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB)                                                                                                                       |
| Data Fetching     | ![TanStack Query](https://img.shields.io/badge/TanStack_Query-FF4154?style=flat-square&logo=reactquery&logoColor=white) ![Orval](https://img.shields.io/badge/Orval-6A1B9A?style=flat-square) ![Zod](https://img.shields.io/badge/Zod-3E67B1?style=flat-square&logo=zod&logoColor=white)                                               |
| Client Storage    | ![Dexie](https://img.shields.io/badge/Dexie-1E3A8A?style=flat-square)                                                                                                                                                                                                                                                                  |
| Styling           | ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white) ![shadcn/ui](https://img.shields.io/badge/shadcn/ui-000000?style=flat-square&logo=shadcnui&logoColor=white) ![Motion](https://img.shields.io/badge/Motion-0055FF?style=flat-square&logo=framer&logoColor=white) |
| Authentication    | ![Auth.js](https://img.shields.io/badge/Auth.js-7C3AED?style=flat-square)                                                                                                                                                                                                                                                              |
| Push Notification | ![FCM](https://img.shields.io/badge/FCM-DD2C00?style=flat-square&logo=firebase&logoColor=white)                                                                                                                                                                                                                                        |
| Error Monitoring  | ![Sentry](https://img.shields.io/badge/Sentry-362D59?style=flat-square&logo=sentry&logoColor=white)                                                                                                                                                                                                                                    |
| Product Analytics | ![Amplitude](https://img.shields.io/badge/Amplitude-1E61F0?style=flat-square)                                                                                                                                                                                                                                                          |
| Testing           | ![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white) ![Playwright](https://img.shields.io/badge/Playwright-2EAD33?style=flat-square)                                                                                                                                                    |
| CI/CD             | ![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white) ![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)                                                                                                         |
| Deployment        | ![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)                                                                                                                                                                                                                                    |

<!-- ⑤ 폴더 구조: 트리와 구조 규칙 -->

## 폴더 구조

```text
manyak-web/
├── src/
│   ├── app/                  # App Router. 라우트 그룹별로 feature를 감싸는 얇은 페이지
│   │   ├── (main)/           # 하단 탭 (홈, 채팅, 제작, 탐색, 마이)
│   │   ├── (story)/ (chat)/  # 스토리 생성, 상세, 수정과 채팅방
│   │   ├── (my)/ (auth)/     # 마이 하위 화면, 로그인
│   │   ├── (share)/ ...      # 공유 열람, 공지, 알림, 약관
│   │   └── api/[...path]/    # 백엔드로 요청을 넘기는 BFF 프록시
│   ├── features/             # 도메인 > 라우트 유닛 > components, hooks, utils
│   │   └── stories/ studio/ chats/ my/ auth/ shares/ notices/ ...
│   ├── api/                  # Orval 생성 코드(generated)와 요청 인스턴스(mutator)
│   ├── components/           # 공용 UI(shadcn/ui 기반), 레이아웃, 프로바이더
│   ├── hooks/ lib/           # 공용 훅, 인증, 푸시, 쿼리 클라이언트
│   ├── observability/        # Amplitude, Sentry 래퍼
│   └── constants/            # 라우트 경로, 사이트 문구
├── tests/                    # Vitest 단위 테스트. src 구조를 그대로 따름
├── e2e/                      # Playwright E2E 스펙, 픽스처, 화면 캡처
├── tools/orval/              # API 코드 생성 보조 스크립트
├── .agents/skills/           # 코딩 에이전트 스킬 원본
└── AGENTS.md                 # 에이전트 작업 규칙
```

- 도메인 폴더 바로 아래에는 라우트 유닛과 `_shared`만 둡니다. 다른 도메인이 쓰는 코드는 소유 도메인의 `_shared`에 둡니다.
- `src/api/generated`는 직접 고치지 않고 `pnpm api:generate`로 다시 만듭니다.
- 분석과 오류 수집 SDK는 `src/observability` 래퍼로만 씁니다.

<!-- ⑥ 브랜치 전략: 브랜치 그림과 표 -->

## 브랜치 전략

Git Flow를 바탕으로 `develop` 대신 `dev`를 쓰고, 핫픽스도 `release` 브랜치로 처리합니다.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/branch-strategy-dark.png">
  <img src="docs/readme/branch-strategy.png" alt="브랜치 전략: 기능 브랜치는 dev에서 갈라져 dev로 squash 머지한다. release 브랜치는 dev에서 갈라져 main과 dev에 머지 커밋으로 합쳐지고, main 머지 커밋에 버전 태그를 단다. 핫픽스 release 브랜치는 main에서 갈라져 main과 dev에 합쳐진다." width="100%">
</picture>

| 브랜치                      | 분기 기준              | 머지 대상     | 머지 방식                                      | 배포                                     |
| --------------------------- | ---------------------- | ------------- | ---------------------------------------------- | ---------------------------------------- |
| `main`                      |                        |               |                                                | [manyak.app](https://manyak.app)         |
| `dev`                       |                        |               |                                                | [dev.manyak.app](https://dev.manyak.app) |
| `{tag}/KNK-123-short-title` | `dev`                  | `dev`         | Squash                                         |                                          |
| `release/vX.Y.Z`            | `dev`, 핫픽스는 `main` | `main`, `dev` | Merge commit. `main` 머지 커밋에 `vX.Y.Z` 태그 |                                          |

- `{tag}`는 작업 종류입니다: `feat`, `fix`, `docs`, `design`, `cicd`, `refactor`, `chore`. 핫픽스는 `hotfix` 태그 대신 `main`에서 분기한 `release` 브랜치로 처리합니다.
- 커밋 메시지는 `[KNK-123] Feat: 설명`처럼 Jira 키를 앞에 붙입니다.
- `vX.Y.Z` 태그를 푸시하면 GitHub Actions가 릴리스 Docker 이미지를 GHCR에 발행합니다. 운영 서빙은 Vercel이 맡습니다.

<!-- ⑦ 시작하기: 요구사항, 실행, 환경 변수, 스크립트 -->

## 시작하기

**요구사항**: Node.js 20.9 이상, pnpm 12, `API_BASE_URL`로 지정한 백엔드 서버(공용 개발 서버 사용 가능)

```bash
pnpm install
cp .env.example .env.local   # API_BASE_URL 채우기
pnpm dev                     # http://localhost:3000
```

| 환경 변수      | 설명                                                                   |
| -------------- | ---------------------------------------------------------------------- |
| `API_BASE_URL` | 백엔드 API 주소. 프록시 라우트와 `pnpm api:generate`가 읽음. 서버 전용 |

로그인, 분석, 푸시에 쓰는 나머지 키는 [`.env.example`](.env.example)에 있습니다.

| 명령                | 설명                                      |
| ------------------- | ----------------------------------------- |
| `pnpm dev`          | 개발 서버                                 |
| `pnpm build`        | 프로덕션 빌드                             |
| `pnpm test`         | Vitest 단위 테스트                        |
| `pnpm test:e2e`     | Playwright E2E (프로덕션 빌드, 3100 포트) |
| `pnpm typecheck`    | 타입 검사                                 |
| `pnpm lint`         | ESLint                                    |
| `pnpm api:generate` | OpenAPI 스펙으로 API 코드 생성            |

<!-- ⑧ 문서: 레포지토리 안 문서와 하네스 링크. 하네스는 절대 URL -->

## 문서

| 문서                                                                                                    | 내용                                           |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| [AGENTS.md](AGENTS.md)                                                                                  | 코드 컨벤션, 레이아웃 규칙, 에이전트 작업 규칙 |
| [.agents/skills](.agents/skills)                                                                        | 브랜치, 커밋, PR, 릴리스, 리뷰 스킬            |
| [기능 스펙](https://github.com/KIM-N-KANG/knk-harness/blob/dev/docs/spec/AGENTS.md)                     | 도메인별 사용자 스토리, 화면, 구현 설계, 검증  |
| [웹 플랫폼 기반](https://github.com/KIM-N-KANG/knk-harness/blob/dev/docs/platform/CLIENT/WEB/AGENTS.md) | 웹 공통 기술 규칙과 배포                       |

<!-- ⑨ 관련 레포지토리: 세 클라이언트 README에 같은 표 -->

## 관련 레포지토리

| 레포지토리                                                     | 설명                                 |
| -------------------------------------------------------------- | ------------------------------------ |
| [manyak-android](https://github.com/KIM-N-KANG/manyak-android) | Android 앱 (Kotlin, Jetpack Compose) |
| [manyak-ios](https://github.com/KIM-N-KANG/manyak-ios)         | iOS 앱 (Swift, SwiftUI)              |
| [manyak-server](https://github.com/KIM-N-KANG/manyak-server)   | API 서버 (Kotlin, Spring Boot)       |
| [manyak-ai](https://github.com/KIM-N-KANG/manyak-ai)           | AI 서버 (Python, FastAPI)            |
| [knk-harness](https://github.com/KIM-N-KANG/knk-harness)       | 기능 스펙과 에이전트 공통 하네스     |
