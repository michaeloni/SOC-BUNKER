// Pieces of a partner's own view (app/partner and the home page for partners). Data: lib/data/partner.ts.
import * as M from '../../public/js/dealmath.js';
import type { PartnerShow } from '../../lib/data/partner';

export function statusPill(s: PartnerShow) {
  if (s.status === 'settled') return { label: s.settledOn ? `Settled ${s.settledOn}` : 'Settled', pill: 'p-ok' };
  if (s.status === 'cancelled') return { label: 'Cancelled', pill: 'p-out' };
  if (s.status === 'locked') return { label: 'Booked', pill: 'p-info' };
  return { label: 'In the works', pill: 'p-hold' };
}

/** Their split in a few words for a list: "40%", "$800 set payout", or the settled amount. */
export function splitShort(s: PartnerShow) {
  if (s.settlement) return { v: M.money(s.settlement.yours), k: 'your split' };
  if (s.split.kind === 'pct') return { v: `${M.num(s.split.value)}%`, k: 'of the profit after backers' };
  if (s.split.kind === 'flat') return { v: M.money(s.split.value), k: 'set payout' };
  return { v: 'Not set', k: 'your split' };
}

export function PartnerRow({ s }: { s: PartnerShow }) {
  const st = statusPill(s);
  const sp = splitShort(s);
  return (
    <li>
      <a className="bk-show" href={`/partner/${s.id}`}>
        <span>
          <b>
            {s.name} <span className={`pill ${st.pill}`}>{s.status === 'settled' ? 'Settled' : st.label}</span>
          </b>
          <span className="muted small">
            {[s.when, s.venue].filter(Boolean).join(' · ')} · Promo kit: {s.canEdit ? 'you can edit' : 'view only'}
          </span>
        </span>
        <span className="bk-n num">
          <b>{sp.v}</b>
          <small>{sp.k}</small>
        </span>
      </a>
    </li>
  );
}
