'use client';

import Link from 'next/link';

import { LogoHeader } from '@/components/layout/logo-header';
import { useTrackOnView } from '@/observability/analytics';

import type { LegalDocument } from '../types';

type LegalViewEvent = 'client_terms_viewed' | 'client_privacy_viewed';

type LegalDocumentViewProps = {
  doc: LegalDocument;
  /** 현재 판 열람 이벤트. 이전 판 주소는 현재 판 열람 지표에 섞이지 않도록 넘기지 않는다. */
  viewEvent?: LegalViewEvent;
};

function TrackLegalView({ event }: { event: LegalViewEvent }) {
  useTrackOnView(event);

  return null;
}

export function LegalDocumentView({ doc, viewEvent }: LegalDocumentViewProps) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      {viewEvent ? <TrackLegalView event={viewEvent} /> : null}
      <LogoHeader />
      <main className="min-h-0 flex-1 scroll-fade-b overflow-y-auto overscroll-contain p-4">
        <article className="flex flex-col gap-8">
          <header className="flex flex-col gap-1">
            <h1 className="text-xl font-bold">{doc.title}</h1>
            <p className="text-sm text-foreground-secondary">
              시행일 {doc.effectiveDate} · {doc.version}
            </p>
            {doc.previousVersions ? (
              <p className="text-sm text-foreground-secondary">
                {doc.previousVersions.lead}{' '}
                {doc.previousVersions.links.map((link, index) => (
                  <span key={link.href}>
                    {index > 0 ? ', ' : null}
                    <Link
                      href={link.href}
                      className="underline underline-offset-2">
                      {link.label}
                    </Link>
                  </span>
                ))}
              </p>
            ) : null}
          </header>
          {doc.intro ? (
            <p className="whitespace-pre-line">{doc.intro}</p>
          ) : null}
          {doc.sections.map((section) => (
            <section key={section.heading} className="flex flex-col gap-2">
              <h2 className="text-lg font-bold">{section.heading}</h2>
              {section.blocks.map((block, index) =>
                block.type === 'paragraph' ? (
                  <p
                    key={`${section.heading}-${index}`}
                    className="whitespace-pre-line">
                    {block.text}
                  </p>
                ) : (
                  <ul
                    key={`${section.heading}-${index}`}
                    className="flex list-disc flex-col pl-5">
                    {block.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ),
              )}
            </section>
          ))}
        </article>
      </main>
    </div>
  );
}
