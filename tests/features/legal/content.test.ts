import { describe, expect, it } from 'vitest';

import { SITE_CONTACT_EMAIL } from '@/constants/site';
import {
  PRIVACY_EFFECTIVE_DATE,
  privacyContent,
} from '@/features/legal/content/privacy-content';
import { privacyContentV1_14 } from '@/features/legal/content/privacy-v1-14-content';
import {
  PRIVACY_V1_15_EFFECTIVE_DATE,
  privacyContentV1_15,
} from '@/features/legal/content/privacy-v1-15-content';
import { termsContent } from '@/features/legal/content/terms-content';
import type { LegalDocument } from '@/features/legal/types';
import { getPreviousDate } from '@/features/legal/utils/get-previous-date';
import { PUSH_CONSENT_NOTICE_COPY } from '@/features/my/_shared/constants/push-copy';

function collectText(doc: LegalDocument): string {
  return doc.sections
    .flatMap((section) => [
      section.heading,
      ...section.blocks.flatMap((block) =>
        block.type === 'paragraph' ? [block.text] : block.items,
      ),
    ])
    .join('\n');
}

describe('법적 문서 콘텐츠', () => {
  it('약관은 확정된 시행일·버전과 주요 조항을 갖는다', () => {
    expect(termsContent.title).toBe('서비스 이용약관');
    expect(termsContent.effectiveDate).toBe('2026-12-14');
    expect(termsContent.version).toBe('v1.6');

    const headings = termsContent.sections.map((section) => section.heading);

    for (const required of [
      '제1조 (목적)',
      '제3조 (운영자와 이용 자격)',
      '제6조 (게스트 데이터와 회원 전환)',
      '제8조 (이프 및 보상)',
      '제8조의2 (유상 이프의 구매, 청약철회와 환불)',
      '제10조 (콘텐츠의 권리와 공개)',
      '제11조 (AI 생성 콘텐츠와 평가 데이터)',
      '제14조 (책임의 범위)',
      '제15조 (준거법 및 분쟁 해결)',
      '제16조 (문의처)',
    ]) {
      expect(headings).toContain(required);
    }
  });

  it('약관은 실제 운영 주체·대상·로그인·이프 정책을 고지한다', () => {
    const text = collectText(termsContent);

    expect(text).toContain(
      '나그네랩(대표 강경현, 사업자등록번호 202-04-55303)이 운영합니다',
    );
    expect(text).not.toContain('사업자 등록을 하지 않은');
    expect(text).not.toContain('사이드 프로젝트');
    expect(text).toContain('만 14세 이상');
    expect(text).toContain('Google, Kakao 또는 Apple');
    expect(text).toContain('웹, Android 앱과 iOS 앱을 통해 제공하는');
    expect(text).toContain('계정당 1회');
    expect(text).not.toContain('유상 구매 기능을 제공하지 않습니다');
    expect(text).toContain('부여일로부터 30일, 유상 이프는 적립일로부터 5년');
    expect(text).not.toContain('{{');
  });

  it('약관은 유상 이프의 구매, 청약철회, 환불과 미성년자 취소 조건을 고지한다', () => {
    const text = collectText(termsContent);

    expect(text).toContain(
      '"보상 이프"와 회원이 대금을 지급하고 구매하는 "유상 이프"',
    );
    expect(text).toContain(
      '그로블은 통신판매중개자이고 유상 이프의 판매자는 운영자',
    );
    expect(text).not.toContain(
      'Android 앱에서는 유상 이프를 구매할 수 없습니다',
    );
    expect(text).toContain('보너스 이프는 기본 이프와 함께 하나의 구매분');
    expect(text).toContain(
      '7일 이내이고 해당 구매분의 이프를 전혀 사용하지 않은 경우',
    );
    expect(text).toContain(
      '구매분의 이프를 일부라도 사용한 경우에는 청약을 철회할 수 없습니다',
    );
    expect(text).toContain('관련 법령에 따라 청약철회나 환불이 인정되는 경우');
    expect(text).toContain('적립일로부터 3개월 이내');
    expect(text).toContain('요청을 받은 날부터 3영업일 이내');
    expect(text).toContain('만 19세 미만 회원이 법정대리인의 동의 없이');
    expect(text).toContain('탈퇴 전에 환불을 요청해야 합니다');
    expect(text).toContain('보너스를 포함한 적립 총량으로 나눈 값');
    expect(text).toContain('종료 후 30일 이상 환불 요청을 받습니다');
    expect(text).toContain('잘못 낸 대금을 환급합니다');
    expect(text).toContain(
      '상품별 가격(원)과 적립되는 이프 수량은 구매 전에 이프 충전 화면에 표시',
    );
    expect(text).toContain('만료일이 가까운 것부터 사용됩니다');
    expect(text).toContain('알 수 있었던 날부터 30일 이내에 청약을 철회');
    expect(text).toContain(
      '결제일부터 7일(이프가 그보다 늦게 적립된 경우 적립일부터 7일)이 지났거나',
    );
    expect(text).not.toContain('제4항의 기간');
    expect(text).not.toContain('무료·시험적 서비스의 특성상');
  });

  it('약관은 앱 결제 경로, 앱 가격, 앱 구매분의 청약철회를 고지하고 부정 환불 조항은 v1.7로 미룬다', () => {
    const text = collectText(termsContent);

    expect(text).toContain(
      '웹에서는 그로블(운영 주체 리에종)의 결제창에서, Android 앱에서는 Google Play 결제로, iOS 앱에서는 App Store 결제로 결제합니다',
    );
    expect(text).toContain(
      '청약철회와 환불의 요건은 결제 경로와 관계없이 같고, 요청 절차만 결제 경로에 따라 다릅니다',
    );
    expect(text).toContain(
      '앱에서는 앱 마켓 수수료가 반영되어 웹과 가격이 다를 수 있습니다',
    );
    expect(text).not.toContain('웹보다 높은 가격');
    expect(text).not.toContain('웹의 이프 충전 화면에 표시된 가격으로 구매');
    expect(text).toContain(
      '그로블, Google Play 또는 App Store에서 결제 완료를 확인한 뒤 이프를 적립합니다',
    );
    expect(text).toContain(
      'Google Play 또는 App Store의 환불 절차로 요청하거나 문의처(제16조) 이메일로 요청할 수 있습니다',
    );
    expect(text).toContain(
      '해당 앱 마켓에 대금 지급의 정지나 취소를 요청하는 등 「전자상거래 등에서의 소비자보호에 관한 법률」에 따른 조치를 합니다',
    );
    expect(text).toContain(
      '앱 마켓의 환불 처리는 해당 앱 마켓의 정책을 따릅니다',
    );
    expect(text).toContain(
      '해당 구매분의 이프 중 남은 이프를 잔액에서 회수합니다',
    );
    expect(text).not.toContain('앱 마켓의 환불 정책을 부정하게 이용한 경우');
    expect(text).not.toContain('부당하게 환불받은 금액');
    expect(text).not.toContain('부정 환불');
    expect(text).toContain(
      '앱에서 잘못 낸 대금은 아래 앱 구매분의 청약철회와 환불 절차로 환급합니다',
    );
  });

  it('약관은 개정 공지의 간주 동의와 시행 전 구매분의 경과 규정을 둔다', () => {
    const text = collectText(termsContent);

    expect(text).toContain('개정 전후 내용을 비교하여');
    expect(text).toContain(
      '회원에게는 서비스 화면의 알림 등으로 따로 알립니다',
    );
    expect(text).toContain('적용일 전날까지 거부 의사를 표시하지 않으면');
    expect(text).toContain('개정 약관에 동의한 것으로 봅니다');
    expect(text).toContain(
      '이 약관 시행 전에 구매한 유상 이프에도 이 약관을 적용합니다',
    );
  });

  it('약관은 콘텐츠 공개·AI 평가·책임 범위를 좁혀 고지한다', () => {
    const text = collectText(termsContent);

    expect(text).toContain(
      '브라우저에는 해당 콘텐츠를 다시 불러오기 위한 공개 식별자',
    );
    expect(text).toContain('검색 엔진에 노출될 수 있고');
    expect(text).toContain('평가 데이터 구성, 평가 지표 생성');
    expect(text).toContain('자체 AI 모델을 훈련하는 데에는 사용하지 않습니다');
    expect(text).toContain('식별 가능한 홍보 목적으로');
    expect(text).toContain('사전에 동의를 받습니다');
    expect(text).toContain('운영자의 고의 또는 중대한 과실');
    expect(text).not.toContain('손해를 배상할 책임이 없습니다');
  });

  it('개인정보 처리방침은 시행일·버전과 법정 항목을 갖는다', () => {
    expect(privacyContent.title).toBe('개인정보 처리방침');
    expect(privacyContent.effectiveDate).toBe(PRIVACY_EFFECTIVE_DATE);
    expect(privacyContent.version).toBe('v1.16');
    expect(collectText(privacyContent)).toContain(
      `이 방침은 ${PRIVACY_EFFECTIVE_DATE}부터 시행합니다.`,
    );
    expect(collectText(privacyContent)).toContain(
      `v1.16 (${PRIVACY_EFFECTIVE_DATE} 시행): 채팅 중 인물 이미지 생성에 이용자가 올린 사진을 쓰지 않게 되어 OpenAI 이전 항목과 AI 처리 설명에서 해당 내용 삭제, 올린 사진은 공개 게시물 검수에만 보낸다는 점 명시`,
    );
    expect(collectText(privacyContent)).toContain(
      `v1.15 (${PRIVACY_V1_15_EFFECTIVE_DATE} 시행): 실제 처리에 맞춰 OpenAI의 위탁 업무에 채팅 응답 생성과 공개 게시물 검수`,
    );
    expect(collectText(privacyContent)).toContain(
      'v1.14 (2026-12-16 시행): 운영 중인 AI 기능에 쓰는 Google LLC(Gemini API), Anthropic과 TypeSafe의 처리위탁과 국외 이전 고지',
    );
    expect(collectText(privacyContent)).toContain('v1.13 (2026-12-14 시행)');
    expect(collectText(privacyContent)).toContain(
      'Slack 운영 알림의 위탁과 국외 이전 범위를 가입, 결제와 환불, 신고, 검수 보류로 확대, IP 주소 기반 접속 국가 추정 추가, 결제 주문과 스토리 제출본에 요청 정보(플랫폼, 국가 코드, 언어 코드, 앱 또는 웹 버전) 저장 추가',
    );
    expect(collectText(privacyContent)).not.toContain('확인 필요');
    expect(collectText(privacyContent)).not.toContain('시행일 미정');
    expect(collectText(privacyContent)).not.toContain('2027-01-07');

    const headings = privacyContent.sections.map((section) => section.heading);

    for (const required of [
      '1. 개인정보처리자와 적용 범위',
      '2. 처리하는 개인정보 항목과 수집 방법',
      '3. 개인정보의 처리 목적',
      '4. 개인정보의 처리 및 보유 기간',
      '5. 개인정보의 제3자 제공과 이용자 공개',
      '6. 개인정보 처리업무의 위탁',
      '7. 개인정보의 국외 이전',
      '8. 이용자의 권리와 행사 방법',
      '9. 개인정보의 파기 절차 및 방법',
      '10. 개인정보의 안전성 확보 조치',
      '11. 쿠키·브라우저 저장소와 앱 단말 저장',
      '12. 행태정보의 수집 및 맞춤형 광고',
      '13. 광고성 정보의 수신 동의 (선택)',
      '14. AI 처리와 평가 데이터 활용',
      '15. 만 14세 미만 아동의 개인정보',
      '16. 자동화된 결정에 관한 사항',
      '17. 개인정보 보호책임자와 열람청구 접수',
      '18. 권익침해 구제기관',
      '19. 개인정보 처리방침의 변경',
    ]) {
      expect(headings).toContain(required);
    }

    expect(collectText(privacyContent)).not.toContain('{{');
  });

  it('개인정보 처리방침은 웹·Android의 실제 수집 항목과 저장 방식을 고지한다', () => {
    const text = collectText(privacyContent);

    expect(text).toContain('로그인 제공자(Google·Kakao와 Apple)');
    expect(text).toContain(
      '소셜 프로필 이름과 사진은 회원 프로필로 저장하지 않습니다',
    );
    expect(text).toContain('Sentry가 표본 수집하는 오류 맥락');
    expect(text).toContain(
      'privacy@amplitude.com): 기기 식별자, 로그인한 경우 회원 공개 식별자',
    );
    expect(text).not.toContain('회원 공개 식별자 또는 기기 식별자 해시');
    expect(text).toContain('마스킹된 화면 구조·클릭·스크롤');
    expect(text).toContain('Android Keystore로 암호화한 로그인 토큰');
    expect(text).toContain(
      '광고 식별자(AAID) 외에 연락처, 위치, 카메라와 마이크 권한을 요청하지 않습니다',
    );
  });

  it('개인정보 처리방침은 앱 푸시와 광고성 정보 수신 동의를 별도로 고지한다', () => {
    const text = collectText(privacyContent);

    expect(text).toContain('푸시 등록 토큰');
    expect(text).toContain('광고성 정보 수신 동의 여부와 동의 일시');
    expect(text).toContain('명시적 사전 동의');
    expect(text).toContain('기기의 알림 권한 허용과 별개');
    expect(text).toContain('오후 9시부터 다음 날 오전 8시');
    expect(text).toContain('동의를 철회하거나 회원을 탈퇴할 때까지');
    expect(text).toContain('전송자, 의사 표시 일시, 처리 내용');
    expect(text).toContain('동의일부터 2년마다');
  });

  it('개인정보 처리방침은 웹 브라우저 푸시와 브라우저 저장 항목을 Android와 함께 고지한다', () => {
    const text = collectText(privacyContent);

    expect(text).toContain('알림 정보(Android 앱, iOS 앱과 웹 브라우저)');
    expect(text).toContain('웹 브라우저(홈 화면 설치본 포함)의 푸시 알림');
    expect(text).toContain('"[선택] 광고성 알림 수신 동의"');
    expect(text).toContain('앱·웹 화면에서 전송자, 의사 표시 일시, 처리 내용');
    expect(text).toContain('웹 푸시 등록 토큰');
    expect(text).toContain('앱·웹 로그아웃 시 해당 기기(브라우저)의 토큰');
    expect(text).not.toContain('알림 정보(Android 앱):');
  });

  it('개인정보 처리방침은 삭제·피드백·로그·백업 보유기간을 구체적으로 고지한다', () => {
    const text = collectText(privacyContent);

    expect(text).toContain('삭제일부터 1년 후 관련 하위 콘텐츠와 함께 파기');
    expect(text).toContain(
      '피드백 본문·이메일·전달 사본(서비스 데이터베이스, Google Forms·Sheets): 제출일부터 1년 후 파기',
    );
    expect(text).toContain('OpenSearch에서 14일 보관 후 삭제');
    expect(text).not.toContain('CloudWatch에서 30일');
    expect(text).toContain('최대 7일 동안 복구 제한 상태');
    expect(text).not.toContain('탈퇴 시 지체 없이 파기합니다');
  });

  it('개인정보 처리방침은 유상 이프 결제 정보와 거래기록 보존 기간을 고지한다', () => {
    const text = collectText(privacyContent);

    expect(text).not.toContain('유상 결제 기능이 없으므로');
    expect(text).toContain('유상 이프 구매 정보: 주문 공개 식별자');
    expect(text).toContain('판매자인 운영자에게 제공하는 휴대전화번호');
    expect(text).toContain('카드번호 등 결제수단 정보는 받지 않습니다');
    expect(text).toContain(
      '판매자가 수집하도록 설정한 경우의 주문자명과 이메일',
    );
    expect(text).toContain(
      'Kakao 공유, 그로블 결제창, App Store와 Google Play 결제, 외부 웹사이트',
    );
    expect(text).toContain(
      '그로블의 판매 관리 화면에서 주문을 확인할 때 그로블로부터 제공받고',
    );
    expect(text).toContain('유상 이프의 결제 확인과 적립, 청약철회와 환불');
    expect(text).toContain('같은 법 시행령 제6조');
    expect(text).toContain('대금결제 및 재화 등의 공급에 관한 기록은 5년');
    expect(text).toContain('소비자의 불만 또는 분쟁처리에 관한 기록은 3년');
    expect(text).toContain(
      '회원 탈퇴 후에도 이 기간 동안 다른 정보와 분리하여 보관',
    );
    expect(text).toContain('주문 공개 식별자를 그로블 결제창 주소에 담아 전달');
    expect(text).toContain(
      '통신판매중개자로서 자체 개인정보 처리방침에 따라 결제 정보를 처리하므로 수탁자에 포함하지 않습니다',
    );
    expect(text).toContain(
      '보존해야 하는 거래기록은 다른 정보와 분리하여 제4항의 기간 동안 보관',
    );
  });

  it('개인정보 처리방침은 문의처 이메일 요청의 수집, 보관과 Gmail 국외 이전을 고지한다', () => {
    const text = collectText(privacyContent);

    expect(text).toContain(
      '이메일 문의와 요청 정보: 문의처 이메일로 권리 행사',
    );
    expect(text).toContain('이용자가 문의처로 이메일을 보낼 때 수집됩니다');
    expect(text).toContain(
      '청약철회와 환불 요청은 위 계약 또는 청약철회 등에 관한 기록으로 5년',
    );
    expect(text).toContain('처리 완료일부터 1년 보관한 후 Gmail에서 파기');
    expect(text).toContain(
      '확인을 마친 뒤 지체 없이 파기하고 처리 결과만 보관',
    );
    expect(text).toContain('문의처 이메일의 수신과 보관');
    expect(text).toContain(
      'Gmail 수신과 보관 / 이용자가 이메일을 보낼 때 전송',
    );
  });

  it('개인정보 처리방침은 실제 수탁자와 국외 이전 항목을 고지한다', () => {
    const text = collectText(privacyContent);

    for (const processor of [
      'Oracle Corporation (Oracle Cloud Infrastructure)',
      'Vercel, Inc.',
      'Cloudflare, Inc.',
      'OpenAI, L.L.C.',
      'Hangzhou DeepSeek Artificial Intelligence Co., Ltd.',
      'Langfuse GmbH',
      'Amplitude, Inc.',
      'Functional Software, Inc. (Sentry)',
      'Slack Technologies, LLC',
      'Google LLC (Google Forms·Sheets, Gmail, Google Cloud Pub/Sub, Firebase, Gemini API)',
      'Apple Inc.: iOS 앱 푸시 알림 전달',
      'Anthropic, PBC: 채팅 대화 요약 생성',
      'TypeSafe AI, Inc.: 채팅 중 인물 이미지 선택',
      'Anthropic, PBC (미국, privacy@anthropic.com)',
      'TypeSafe AI, Inc. (미국, privacy@typesafe.ai)',
    ]) {
      expect(text).toContain(processor);
    }

    expect(text).toContain('제28조의8제1항제3호');
    expect(text).toContain('일본 리전 저장');
    expect(text).toContain('기능 요청 시 API 전송');
    expect(text).toContain('기본 API 악용 방지 로그 최대 30일');
    expect(text).toContain('privacy@deepseek.com');
    expect(text).toContain(
      '스토리라인·채팅·선택지 생성, 대화 요약과 공개 게시물 검수(대체 경로)',
    );
    expect(text).toContain('OpenAI, DeepSeek 또는 Google Gemini API');
    expect(text).toContain('이미지 파일과 주소는 보내지 않음');
    expect(text).toContain('회원 ID·이메일·기기 ID는 보내지 않음');
    expect(text).toContain('미국 등 Google이 시설을 운영하는 국가');
  });

  it('개인정보 처리방침은 일본 오사카 리전의 서버와 R2 저장을 국외 이전으로 고지한다', () => {
    const text = collectText(privacyContent);

    expect(text).toContain(
      'Oracle Corporation (Oracle Cloud Infrastructure): 일본 오사카 리전의 서버',
    );
    expect(text).toContain(
      'Oracle Corporation (일본, oracle.com/kr/legal/privacy)',
    );
    expect(text).toContain('서비스 이용 시 네트워크 전송과 상시 저장');
    expect(text).toContain('이미지 파일과 데이터베이스 백업 저장, CDN 운영');
    expect(text).toContain('아시아 태평양 지역(R2 저장)');
    expect(text).toContain(
      '서비스 접속 시 네트워크 전송과 상시 저장, 이용자가 문의처로 이메일을 보낼 때 전송 / 네트워크 정보는',
    );
    expect(text).toContain(
      '이미지 파일은 제4항 보유기간 종료 시까지, 데이터베이스 백업은 최대 7일',
    );
    expect(text).toContain('서버와 데이터베이스 운영, 웹 호스팅');
    expect(text).not.toContain('회원 탈퇴 또는 제4항 보유기간');
    expect(text).toContain('Vercel, Inc. (일본(오사카 리전에서 처리), 미국');
    expect(text).not.toContain('Amazon Web Services');
    expect(text).not.toContain('한국 리전');
  });

  it('개인정보 처리방침은 AI 평가 활용과 외부 제공자 훈련 조건을 구분한다', () => {
    const text = collectText(privacyContent);

    expect(text).toContain('평가 데이터 구성, 평가 지표 생성');
    expect(text).toContain('자체 AI 모델을 훈련하지 않습니다');
    expect(text).toContain(
      'API 입력·출력은 기본적으로 OpenAI 모델 훈련에 사용되지 않습니다',
    );
    expect(text).toContain(
      'DeepSeek는 제공자 정책에 따라 입력을 모델 최적화·훈련에 사용할 수 있으며',
    );
    expect(text).toContain('AI 평가 활용 제외');
    expect(text).not.toContain('AI 모델의 학습·개선');
  });

  it('개인정보 처리방침은 Meta 픽셀과 이용자 통제 수단을 고지한다', () => {
    const text = collectText(privacyContent);

    expect(text).toContain('Meta Platforms, Inc.');
    expect(text).toContain('Meta 픽셀');
    expect(text).toContain('광고 성과 측정');
    expect(text).toContain('채팅 메시지나 스토리 자유입력 원문은');
    expect(text).toContain('서드 파티 쿠키·추적을 차단');
  });

  it('개인정보 처리방침은 Android 앱 Meta SDK의 광고 식별자 수집과 거부 방법을 고지한다', () => {
    const text = collectText(privacyContent);

    expect(text).toContain('Android 앱에서는 Meta SDK');
    expect(text).toContain('광고 식별자(AAID), 앱 설치와 앱 실행 이벤트');
    expect(text).toContain(
      '앱에 포함된 Meta SDK가 암호화된 통신으로 Meta에 직접 전송',
    );
    expect(text).toContain(
      '설정 > Google > 광고에서 광고 ID를 삭제하거나 재설정',
    );
    expect(text).not.toContain('광고 ID 수집 SDK가 구현되어 있지 않습니다');
  });

  it('개인정보 처리방침은 연령 제한과 자동화된 결정 비적용을 고지한다', () => {
    const text = collectText(privacyContent);

    expect(text).toContain('서비스는 만 14세 이상만 이용할 수 있으며');
    expect(text).toContain(
      '만 14세 미만 아동의 개인정보를 의도적으로 수집하지 않습니다',
    );
    expect(text).toContain(
      '권리 또는 의무에 중대한 영향을 미치는 결정을 완전히 자동화하여 내리지 않습니다',
    );
  });

  it('약관은 2026-12-04 운영자 변경에 따른 기존 계약의 승계와 시행 전 구매분 경과 규정을 유지한다', () => {
    const text = collectText(termsContent);

    expect(text).toContain('나그네랩(대표 강경현, 이하 "운영자")');
    expect(text).toContain(
      '이 약관은 2026-12-14부터 시행합니다. 다만 운영자를 나그네랩으로 바꾸는 제1조, 제3조, 제16조와 다음 문단의 승계 규정은 2026-12-04부터 시행하며, 그날부터 이 약관 시행 전까지는 v1.4 약관의 같은 조항을 이 약관의 해당 조항으로 갈음합니다.',
    );
    expect(text).toContain(
      '2026-12-04 전에 개인 운영자 강동우(팀명 "김앤강")와 맺은 이용계약',
    );
    expect(text).toContain('v1.6 (2026-12-14 시행, v1.5 내용 포함)');
    expect(text).toContain(
      'v1.5 (제1조, 제3조, 제16조와 운영자 승계 규정은 2026-12-04 시행, 나머지는 단독으로 시행하지 않고 v1.6에 합쳐 2026-12-14 시행)',
    );
    expect(text).not.toContain('2026-12-25');
    expect(text).not.toContain('2027-01-07');
    expect(text).toContain('같은 날 나그네랩이 이어받습니다');
    expect(text).toContain('마이 화면 하단에서 확인할 수 있습니다');
  });

  it('개인정보 처리방침은 사업자 나그네랩을 처리자와 보호책임자로 고지하고 이전 거부 방법을 안내한다', () => {
    const text = collectText(privacyContent);

    expect(privacyContent.intro).toContain('나그네랩(대표 강경현');
    expect(text).toContain('개인정보처리자: 나그네랩(대표 강경현)');
    expect(text).toContain(
      '개인정보 보호책임자·열람청구 담당자: 강경현(나그네랩 대표)',
    );
    expect(text).toContain('전송자: 마냑 운영자 나그네랩');
    expect(text).toContain('같은 날 위의 나그네랩으로 이전됩니다');
    expect(text).toContain(
      '주소: 경기도 용인시 기흥구 구갈로60번길 9-1, 7층 7053호(구갈동, 라파빌딩)',
    );
    expect(text).toContain('전화번호: 0507-1356-6089');
    expect(text).toContain('2026-12-03까지 마이 > 회원 탈퇴로 탈퇴하거나');
    expect(text).not.toContain('사업자 정보는 별도로');
    expect(text).not.toContain('개인 사이드 프로젝트');
  });

  it('개인정보 처리방침은 Kakao 이메일 필수 동의를 고지하고 수집하지 않는 성별, 출생연도 항목을 뺀다', () => {
    const text = collectText(privacyContent);

    expect(text).toContain('Kakao 로그인은 이메일(필수 동의)을 제공받습니다');
    expect(text).toContain('Google과 Apple 로그인은 제공되는 경우 이메일을');
    expect(text).not.toContain('선택 프로필 정보: 가입 후');
    expect(text).not.toContain('선택 정보(성별, 출생연도)');
    expect(text).not.toContain('성별과 출생연도는 선택 항목이며');
    expect(text).toContain(
      '서비스에서 수집하지 않는 선택 프로필 정보(성별, 출생연도)의 항목, 목적과 보유기간 삭제',
    );
    expect(text).toContain(
      'Kakao 로그인의 성별과 연령대(선택 동의) 처리 항목 삭제',
    );

    const currentBody = text
      .split('\n')
      .filter((line) => !line.startsWith('v1.'))
      .join('\n');

    expect(currentBody).not.toContain('연령대');
  });

  it('개인정보 처리방침은 Apple 로그인과 앱 결제의 처리 항목, 보유기간과 전달 정보를 고지한다', () => {
    const text = collectText(privacyContent);

    expect(text).toContain(
      '나의 이메일 가리기를 선택하면 Apple이 만든 중계 이메일 주소',
    );
    expect(text).toContain('Apple이 발급한 갱신 토큰을 암호화하여 저장합니다');
    expect(text).toContain(
      'Apple 갱신 토큰: 회원 탈퇴 처리 시 Apple에 토큰 철회를 요청하고 지체 없이 파기',
    );
    expect(text).toContain('결제 경로(그로블, Google Play, App Store)');
    expect(text).toContain(
      'Google Play 구매 토큰을 되돌릴 수 없게 변환한 해시값, App Store 거래 ID',
    );
    expect(text).toContain(
      'Google Play 구매 토큰 원문: Google Play에 소비 처리를 마치거나 더 이상 소비할 필요가 없어지면 지체 없이 파기',
    );
    expect(text).toContain(
      'App Store 결제에는 회원 공개 식별자를, Google Play 결제에는 회원 공개 식별자를 되돌릴 수 없게 변환한 해시값',
    );
    expect(text).toContain('그 범위에서는 수탁자에 포함하지 않습니다');
    expect(text).toContain('Google Cloud Pub/Sub를 통한 서버 전달');
    expect(text).toContain(
      '서버가 받으면 즉시, 서버로 전달되지 않으면 최대 7일 후 삭제',
    );
  });

  it('개인정보 처리방침은 iOS 앱의 적용, 단말 저장, 푸시와 앱 오류 수집을 고지한다', () => {
    const text = collectText(privacyContent);

    expect(privacyContent.intro).toContain(
      '마냑 웹, Android 앱과 iOS 앱 이용자',
    );
    expect(text).toContain('적용 서비스: 마냑 웹 서비스, Android 앱과 iOS 앱');
    expect(text).toContain(
      '이 기기에서만 쓸 수 있게 Keychain에 저장한 로그인 토큰',
    );
    expect(text).toContain('iOS 앱은 알림 외의 권한을 요청하지 않습니다');
    expect(text).toContain(
      'iOS 앱은 광고 식별자(IDFA)를 수집하지 않고 앱 추적 허용을 요청하지 않습니다',
    );
    expect(text).toContain(
      'iOS 앱은 Meta SDK와 광고 식별자를 사용하지 않습니다',
    );
    expect(text).toContain(
      '앱 오류 정보: Android와 iOS 앱에서 Firebase Crashlytics가 수집하는',
    );
    expect(text).toContain('Firebase Crashlytics 앱 오류 수집');
    expect(text).toContain('iOS 앱의 앱 공급업체 식별자(IDFV)');
    expect(text).toContain('전달되지 않으면 최대 28일 후 삭제');
    expect(text).toContain('Apple Inc. (미국, apple.com/legal/privacy)');
    expect(text).toContain(
      '기기에 남는 Keychain 로그인 토큰은 앱을 다시 설치해 처음 실행할 때 지웁니다',
    );
    expect(text).toContain(
      '웹과 iOS 앱은 로그인 후 필수 동의 시트 마지막의 "[선택] 광고성 알림 수신 동의"',
    );
  });

  it('개인정보 처리방침은 운영 알림의 Slack 위탁, 국외 이전 항목과 접속 국가 추정을 고지한다', () => {
    const text = collectText(privacyContent);

    expect(text).toContain(
      '서비스 운영 알림(가입, 결제와 환불, 피드백, 신고, 검수 보류)과 이용 통계를 위한 IP 주소 기반 접속 국가 추정. 국가 코드만 산출하고 IP 주소는 따로 저장하지 않음',
    );
    expect(text).toContain(
      '자동 생성·수집 정보: IP 주소, IP 주소로 추정한 국가 코드, 요청의 Accept-Language 헤더에서 추출한 언어 코드',
    );
    expect(text).toContain(
      '주문과 제출본의 요청 정보: 결제 주문과 스토리 제출본에 그 요청의 플랫폼, 국가 코드, 언어 코드, 앱 또는 웹 버전을 함께 저장(IP 주소는 저장하지 않음)',
    );
    expect(text).toContain(
      '주문과 제출본의 요청 정보(플랫폼, 국가 코드, 언어 코드, 앱 또는 웹 버전): 해당 주문과 제출본의 보유기간을 따름. 주문은 위 유상 이프 구매와 환불 기록의 기간, 제출본은 제출본과 함께 삭제(승인본은 스토리 삭제나 회원 탈퇴 때, 대기본, 반려본, 실패본은 제출본 취소, 스토리 삭제나 회원 탈퇴 때)',
    );
    expect(text).toContain(
      'Slack 운영 알림 사본(가입, 결제와 환불, 피드백, 신고, 검수 보류): 전송일부터 1년 후 Slack에서 파기',
    );
    expect(text).toContain(
      'Slack Technologies, LLC: 운영 알림(새 피드백, 가입, 결제와 환불, 신고, 검수 보류)',
    );
    expect(text).toContain(
      'Slack Technologies, LLC (미국, privacy@slack.com): 닉네임 앞 12자, 가입 수단과 재가입 여부, 상품, 이프 수량, 결제 금액, 결제와 환불 상태, 피드백 본문, 신고 사유와 스토리 제목 앞 20자, 검수 보류의 제출 종류, 사유와 시도 횟수, 플랫폼(결제는 주문에 저장한 요청 플랫폼, 없으면 결제 채널로 정한 플랫폼), 국가 코드(결제는 스토어가 알려준 결제 국가, 없으면 요청 국가), 요청의 Accept-Language 헤더에서 추출한 언어 코드, 앱 또는 웹 버전, 관리자 화면 링크(링크 주소에 회원, 주문, 스토리 또는 제출본의 공개 식별자가 포함되며 알림 본문에는 공개 식별자를 싣지 않음) / 운영 알림 / 해당 사건 직후 전송 / 전송일부터 1년',
    );

    const slackTransfer = text
      .split('\n')
      .find((line) => line.startsWith('Slack Technologies, LLC (미국'));

    expect(slackTransfer).not.toContain('이메일');
    expect(slackTransfer).not.toContain('결제 채널, 상품');
  });

  it('법적 문서의 문의처는 공식 문의 이메일과 같다', () => {
    const texts = [collectText(termsContent), collectText(privacyContent)];

    for (const text of texts) {
      expect(text).toContain(SITE_CONTACT_EMAIL);
      expect(text).not.toContain('manyak.help');
    }

    expect(collectText(privacyContent)).toContain(
      '문의처 이메일(contact@manyak.app)의 Gmail 전달',
    );
  });

  it('광고 동의 처리 결과 통지의 전송자는 처리방침 13항의 전송자와 같다', () => {
    expect(collectText(privacyContent)).toContain(
      `전송자: ${PUSH_CONSENT_NOTICE_COPY.sender}.`,
    );
  });

  it('모든 섹션은 최소 한 개의 콘텐츠 블록을 갖는다', () => {
    for (const doc of [termsContent, privacyContent]) {
      for (const section of doc.sections) {
        expect(section.blocks.length).toBeGreaterThan(0);
      }
    }
  });
  it('개인정보 처리방침은 이용자가 올린 사진을 공개 게시물 검수에만 보낸다고 고지한다', () => {
    const text = collectText(privacyContent);

    expect(text).toContain(
      '생성된 이미지, 이용자가 올린 표지와 인물 사진, 이미지 저장 경로',
    );
    expect(text).toContain(
      'OpenAI, L.L.C.: 스토리 구성, 채팅 응답과 인물 이미지 등 AI 콘텐츠 생성, 공개 게시물 검수',
    );
    expect(text).not.toContain(
      '채팅 중 인물 이미지를 만들 때는 이용자가 올린 인물 사진을 원본으로 OpenAI API에 보내 편집합니다.',
    );
    expect(text).toContain(
      '최근 대화를 TypeSafe API에 보냅니다. 공개를 신청한 스토리의 제작 내용과 이용자가 올린 사진은 OpenAI API로 검수하고, 실패하면 DeepSeek API로 대신 검수합니다.',
    );
    expect(collectText(privacyContentV1_15)).toContain(
      '채팅 중 인물 이미지를 만들 때는 이용자가 올린 인물 사진을 원본으로 OpenAI API에 보내 편집합니다.',
    );
  });

  it('개인정보 처리방침 현재 판은 v1.15, v1.14 이전 판 주소로 연결하고 이전 판 본문은 게시 당시 그대로 둔다', () => {
    expect(privacyContent.previousVersions?.lead).toBe('이전 처리방침 보기:');
    expect(privacyContent.previousVersions?.links).toEqual([
      {
        label: `v1.15 (${PRIVACY_V1_15_EFFECTIVE_DATE} ~ ${getPreviousDate(PRIVACY_EFFECTIVE_DATE)})`,
        href: '/privacy/v1.15',
      },
      {
        label: `v1.14 (2026-12-16 ~ ${getPreviousDate(PRIVACY_V1_15_EFFECTIVE_DATE)})`,
        href: '/privacy/v1.14',
      },
    ]);
    expect(collectText(privacyContent)).toContain(
      '텍스트·이미지 생성, 공개 게시물 검수(이용자가 올린 사진은 공개 게시물 검수에만 보냄)',
    );

    expect(privacyContentV1_15.version).toBe('v1.15');
    expect(privacyContentV1_15.effectiveDate).toBe(
      PRIVACY_V1_15_EFFECTIVE_DATE,
    );
    expect(collectText(privacyContentV1_15)).toContain(
      '텍스트·이미지 생성(채팅 중 인물 이미지를 만들 때 이용자가 올린 인물 사진을 원본으로 편집), 공개 게시물 검수',
    );
    expect(collectText(privacyContentV1_15)).not.toContain('v1.16');

    expect(privacyContentV1_14.effectiveDate).toBe('2026-12-16');
    expect(privacyContentV1_14.version).toBe('v1.14');
    expect(privacyContentV1_14.previousVersions).toBeUndefined();
    expect(collectText(privacyContentV1_14)).toContain(
      '이 방침은 2026-12-16부터 시행합니다.',
    );
    expect(collectText(privacyContentV1_14)).toContain(
      '선택 프로필 정보: 가입 후 이용자가 직접 입력하는 성별과 출생연도(선택)',
    );
    expect(collectText(privacyContentV1_14)).not.toContain('v1.15');
  });
});
