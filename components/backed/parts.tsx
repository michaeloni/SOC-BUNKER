// Pieces of a backer's own view (app/backed and the home page for backers). Data: lib/data/backed.ts.
import * as M from '../../public/js/dealmath.js';
import type { BackedShow } from '../../lib/data/backed';

const STATE = {
  coming: { label: 'Coming up', pill: 'p-info' },
  settled: { label: 'Settled', pill: 'p-ok' },
  cancelled: { label: 'Cancelled', pill: 'p-out' },
  missing: { label: 'Being updated', pill: 'p-out' },
} as const;

export function StatePill({ s, settledOn }: { s: BackedShow['state']; settledOn?: string }) {
  return <span className={`pill ${STATE[s].pill}`}>{s === 'settled' && settledOn ? `Settled ${settledOn}` : STATE[s].label}</span>;
}

/** "$1,660 – $2,340", or one number when the low and high ends are the same. */
export const range = (s: BackedShow) => (Math.round(s.low) === Math.round(s.high) ? M.money(s.low) : `${M.money(s.low)} – ${M.money(s.high)}`);

/** One line on the backer's home page. */
export function BackedRow({ s }: { s: BackedShow }) {
  const right =
    s.state === 'settled' && s.paid ? (
      <>
        <b>{M.money(s.paid.total)}</b>
        <small>paid to you</small>
      </>
    ) : s.state === 'coming' ? (
      <>
        <b>{range(s)}</b>
        <small>expected back</small>
      </>
    ) : null;
  return (
    <li>
      <a className="bk-show" href={`/backed/${s.id}`}>
        <span>
          <b>
            {s.name} <StatePill s={s.state} />
          </b>
          <span className="muted small">
            {[s.when, s.venue].filter(Boolean).join(' · ')}
            {s.state !== 'missing' && ` · You put in ${M.money(s.amount)}`}
          </span>
        </span>
        {right && <span className="bk-n num">{right}</span>}
      </a>
    </li>
  );
}
