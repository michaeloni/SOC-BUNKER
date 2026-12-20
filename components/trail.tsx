// The show trail at the top of Tour radar, Deal Desk and Promo kit pages that belong to a show.
// Same markup as showTrail() in src/shows/index.tsx.

import type { Trail } from '../lib/data/shows';

const NAMES = { radar: 'Tour radar', deal: 'Deal Desk', promo: 'Promo kit' } as const;

export function ShowTrail({ t }: { t: Trail }) {
  return (
    <div className="trail">
      <p className="crumbs trail-crumbs">
        <a href="/">Shows</a>
        <span aria-hidden="true">›</span>
        <a className="show-chip" href={`/shows/${t.id}`}>
          {t.label}
        </a>
        <span aria-hidden="true">›</span>
        <span className="here">{NAMES[t.here]}</span>
      </p>
      <nav className="trail-switch" aria-label="This show in other tools">
        {t.items.map((i) => (
          <a key={i.key} href={i.href} aria-current={i.key === t.here ? 'page' : undefined}>
            {i.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
