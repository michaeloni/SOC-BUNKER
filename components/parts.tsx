// Small shared pieces for Next.js pages. Card, FlashBanner and so on:
// same markup, so app.css and app.js treat them the same.

import type { ReactNode } from 'react';
import { ago, formatExact } from '../lib/format';
import type { Flash } from '../lib/flash';

/** A word with a hover tip (dotted underline). The tip box is drawn by public/js/app.js. */
export function Term({ tip, children }: { tip: string; children: ReactNode }) {
  return (
    <span className="term" tabIndex={0} data-tip={tip}>
      {children}
    </span>
  );
}

export function Card(p: { title?: ReactNode; className?: string; id?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className={`card ${p.className ?? ''}`} id={p.id}>
      {(p.title || p.action) && (
        <div className="chead">
          {p.title && <h3>{p.title}</h3>}
          {p.action}
        </div>
      )}
      {p.children}
    </section>
  );
}

const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The message after a save. With JavaScript on it becomes a pop-up (see app.js); without, it shows as a banner.
 * app.js lifts the banner out before React starts, so it's written as plain HTML that React leaves alone
 * (otherwise React sees the page changed under it and redraws everything).
 */
export function FlashBanner({ flash }: { flash: Flash }) {
  if (!flash) return null;
  const undo = flash.undo
    ? `<form method="post" action="${esc(flash.undo.action)}" class="flash-undo">${Object.entries(flash.undo.fields ?? {})
        .map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`)
        .join('')}<button class="btn sm">${esc(flash.undo.label ?? 'Undo')}</button></form>`
    : '';
  const html =
    `<div class="flash ${flash.kind === 'ok' ? 'flash-ok' : 'flash-err'}" role="${flash.kind === 'err' ? 'alert' : 'status'}" data-toast="${flash.kind}"` +
    `${flash.field ? ` data-field="${esc(flash.field)}"` : ''}><span class="flash-text">${esc(flash.text)}</span>${undo}</div>`;
  return <div className="flash-slot" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />;
}

/** "3 hours ago" style dates, with the exact time on hover. */
export function When({ iso }: { iso: string | null }) {
  if (!iso) return <span className="faint">Never</span>;
  return (
    <time dateTime={iso} title={formatExact(iso)}>
      {ago(iso)}
    </time>
  );
}
