/** @jsxImportSource hono/jsx */
// The "Shows › show › tool" trail at the top of the Deal Desk, Promo kit and radar date pages.
// The Shows board and each show's page are Next.js pages now (app/page.tsx, app/shows/);
// their data is lib/data/shows.ts. This file goes when the last of those three tools moves.

import { getShow, shortDate } from '../../lib/data/shows';

export type TrailHere = 'radar' | 'deal' | 'promo';

/** "Shows › 2hollis, Feb 27 › Deal Desk", plus a row to jump to the same show in the other tools. */
export async function showTrail(db: D1Database, eventId: number, here: TrailHere) {
  const s = await getShow(db, eventId);
  if (!s) return null;
  const label = `${s.artist || s.name}, ${shortDate(s.date)}`;
  const items: { key: TrailHere; label: string; href: string | null }[] = [
    { key: 'radar', label: 'Radar date', href: s.radar_id ? `/radar/dates/${s.radar_id}` : null },
    { key: 'deal', label: 'Deal', href: `/deals/${s.id}` },
    { key: 'promo', label: 'Promo', href: `/promo/${s.id}` },
  ];
  const names: Record<TrailHere, string> = { radar: 'Tour radar', deal: 'Deal Desk', promo: 'Promo kit' };
  return (
    <div class="trail">
      <p class="crumbs trail-crumbs">
        <a href="/">Shows</a>
        <span aria-hidden="true">›</span>
        <a class="show-chip" href={`/shows/${s.id}`}>
          {label}
        </a>
        <span aria-hidden="true">›</span>
        <span class="here">{names[here]}</span>
      </p>
      <nav class="trail-switch" aria-label="This show in other tools">
        {items
          .filter((i) => i.href)
          .map((i) => (
            <a href={i.href!} aria-current={i.key === here ? 'page' : undefined}>
              {i.label}
            </a>
          ))}
      </nav>
    </div>
  );
}
