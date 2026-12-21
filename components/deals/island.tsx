// A chunk of React markup written out as plain HTML that React then leaves alone.
// The Deal Desk editor is driven by public/js/deals.js, which rewrites numbers, clones row
// templates and swaps in the letter preview. If React hydrated that DOM it would see a page that
// changed under it and redraw everything (losing what was typed). The markup is still written once,
// as React components; only its hand-off to the page is plain HTML.
// `react-dom/server.edge` is used because Next.js blocks `react-dom/server` in server components.

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server.edge';

// React adds <link rel="preload"> hints for images; they aren't part of the markup, so they're dropped.
export const html = (node: ReactNode) => renderToStaticMarkup(<>{node}</>).replace(/<link rel="preload"[^>]*\/>/g, '');

export function Island({ children }: { children: ReactNode }) {
  return <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html(children) }} />;
}
