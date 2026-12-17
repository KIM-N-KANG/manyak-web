import type { Metadata } from 'next';

import { LegalDocumentView } from '@/features/legal/components/legal-document-view';
import { privacyContentV1_14 } from '@/features/legal/content/privacy-v1-14-content';

// 이전 판은 현재 판과 검색 결과가 겹치지 않도록 색인하지 않는다.
export const metadata: Metadata = {
  title: `${privacyContentV1_14.title} ${privacyContentV1_14.version}`,
  robots: { index: false },
};

export default function PrivacyV1_14Page() {
  return <LegalDocumentView doc={privacyContentV1_14} />;
}
