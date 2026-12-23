// Home page for owners and crew: the next show, what's due this week, the SOC Fund and the shows themselves.
// Read-only. The Shows board is app/shows/page.tsx (loadBoard in ./shows).
// "Due" comes from contacts' follow-up dates and promo timeline steps (counted from the show's date, not stored).

import { SHOW_SQL, stageOf, nextStep, daysBetween, type ShowRow, type Stage } from './shows';
import { coverage } from './radar';
import { poolBalance } from './deals';
import { loadPlans, planFor } from '../promo/plans';
import { addDays, todayCentral } from '../radar/flags';
import { fmtDate } from '../format';
import { coverMap } from './files';

export type HomeShow = {
  id: number;
  title: string;
  date: string;
  where: string;
  stage: Stage;
  pill: { label: string; cls: string };
  badge: string;
  next: string;
  sample: boolean;
  /** The cover flyer's address, if the show has one. */
  img?: string;
};
export type DueItem = { date: string; title: string; where: string; href: string; kind: 'contact' | 'promo'; late: boolean };

const PILL: Record<string, { label: string; cls: string }> = {
  draft: { label: 'Draft offer', cls: 'p-out' },
  sent: { label: 'Offer sent', cls: 'p-info' },
  booked: { label: 'Booked', cls: 'p-hold' },
  promo: { label: 'Promo', cls: 'p-ok' },
  settled: { label: 'Settled', cls: 'p-out' },
};

/** The countdown on a card: "Tonight", "Tomorrow", "25 days", "To settle" for a booked show that's been. Nothing when
 * there's no date (the line under the card says Date TBC) or for an unbooked show already past. Never repeats the status. */
function badgeFor(s: ShowRow, today: string): string {
  if (s.status === 'settled' || !s.date) return '';
  const n = daysBetween(today, s.date);
  if (n < 0) return s.status === 'locked' ? 'To settle' : '';
  return n === 0 ? 'Tonight' : n === 1 ? 'Tomorrow' : `${n} days`;
}

export async function loadHome(db: D1Database) {
  const today = todayCentral();
  const weekEnd = addDays(today, 7);
  const lateFrom = addDays(today, -7);
  const [shows, cover, promo, ticks, contacts, plans, balance, fund, settledCount, covers] = await Promise.all([
    db.prepare(`${SHOW_SQL} ORDER BY e.date`).all<ShowRow>(),
    coverage(db),
    db.prepare('SELECT event_id, plan_id FROM promo').all<{ event_id: number; plan_id: number | null }>(),
    db.prepare("SELECT event_id, key FROM promo_checks WHERE key LIKE 'step:%'").all<{ event_id: number; key: string }>(),
    db
      .prepare("SELECT id, name, org, follow_up FROM contacts WHERE follow_up IS NOT NULL AND follow_up != '' AND follow_up <= ? ORDER BY follow_up")
      .bind(weekEnd)
      .all<{ id: number; name: string; org: string; follow_up: string }>(),
    loadPlans(db),
    poolBalance(db),
    db
      .prepare('SELECT l.label, l.amount, l.at, e.name AS event_name FROM pool_ledger l LEFT JOIN events e ON e.id = l.event_id ORDER BY l.at DESC, l.id DESC LIMIT 2')
      .all<{ label: string; amount: number; at: string; event_name: string | null }>(),
    db.prepare("SELECT COUNT(*) AS n FROM events WHERE status = 'settled'").first<{ n: number }>(),
    coverMap(db),
  ]);

  // Two groups. Coming up: booked shows, ones still to settle first, then soonest first. In the works: offers, soonest
  // dated first, then undated, then any whose date has passed. Settled shows live on the Shows board, not here.
  const upNow: HomeShow[] = [];
  const upLater: HomeShow[] = [];
  const dated: HomeShow[] = [];
  const undated: HomeShow[] = [];
  const stale: HomeShow[] = [];
  for (const s of shows.results) {
    const stage = stageOf(s);
    if (!stage || stage === 'settled') continue;
    const h: HomeShow = {
      id: s.id,
      title: s.name || s.artist || 'Untitled show',
      date: s.date,
      where: s.venue_name || s.city.replace(/, TX$/, '') || 'Venue not set',
      stage,
      pill: stage === 'offer' && s.own_show ? { label: 'Planning', cls: 'p-out' } : PILL[stage === 'offer' ? s.status : stage] ?? PILL.draft,
      badge: badgeFor(s, today),
      next: nextStep(s, cover.get(s.artist.toLowerCase()), today),
      sample: !!s.is_sample,
      img: covers.get(s.id),
    };
    if (stage !== 'offer') (s.date && s.date < today ? upNow : upLater).push(h);
    else (!s.date ? undated : s.date < today ? stale : dated).push(h);
  }
  const comingUp = [...upNow, ...upLater];
  const inWorks = [...dated, ...undated, ...stale];
  const all = [...comingUp, ...inWorks];

  // The next booked show still to come; with none, the closest show still being offered (dated first, then undated).
  const nextRow = shows.results.find((s) => s.status === 'locked' && s.date && s.date >= today);
  const openRows = shows.results.filter((s) => (s.status === 'draft' || s.status === 'sent') && (!s.date || s.date >= today));
  const openRow = nextRow ? undefined : openRows.find((s) => s.date) ?? openRows[0];
  const featured = nextRow ?? openRow;
  const nextShow = featured ? all.find((h) => h.id === featured.id) ?? null : null;

  // Due this week: contact follow-ups, and promo steps on booked shows not yet ticked (late ones from the last week too).
  const due: DueItem[] = contacts.results.map((c) => ({
    date: c.follow_up,
    title: `Follow up with ${c.name}`,
    where: c.org ? `Contacts · ${c.org}` : 'Contacts',
    href: `/contacts/${c.id}`,
    kind: 'contact',
    late: c.follow_up < today,
  }));
  const planOf = new Map(promo.results.map((r) => [r.event_id, r.plan_id]));
  const ticked = new Set(ticks.results.map((t) => `${t.event_id}|${t.key}`));
  for (const s of shows.results) {
    if (s.status !== 'locked' || !s.date || s.date < today) continue;
    for (const st of planFor(plans, planOf.get(s.id)).steps) {
      const d = addDays(s.date, st.offset);
      if (d < lateFrom || d > weekEnd || ticked.has(`${s.id}|step:${st.key}`)) continue;
      due.push({
        date: d,
        title: `${st.title} for ${s.name || s.artist}`,
        where: 'Promo kit',
        href: `/promo/${s.id}?tab=timeline`,
        kind: 'promo',
        late: d < today,
      });
    }
  }
  // One line per show for promo steps: "Halo Drift: 3 promo steps", dated by the earliest one.
  const byShow = new Map<string, DueItem[]>();
  for (const d of due) if (d.kind === 'promo') byShow.set(d.href, [...(byShow.get(d.href) ?? []), d]);
  for (const [href, list] of byShow) {
    if (list.length < 2) continue;
    list.sort((a, b) => a.date.localeCompare(b.date));
    const late = list.filter((d) => d.late).length;
    const show = list[0].title.split(' for ').slice(1).join(' for ');
    for (const d of list) due.splice(due.indexOf(d), 1);
    due.push({
      date: list[0].date,
      title: late ? `${show}: ${list.length} promo steps, ${late} late` : `${show}: ${list.length} promo steps`,
      where: 'Promo kit',
      href,
      kind: 'promo',
      late: late > 0,
    });
  }
  due.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));

  return {
    today,
    shows: all,
    comingUp,
    inWorks,
    nextShow,
    nextBooked: !!nextRow,
    nextDays: featured?.date ? daysBetween(today, featured.date) : null,
    due,
    fund: { balance, recent: fund.results, settled: settledCount?.n ?? 0 },
  };
}

/** "today", "tomorrow", "late, Mon, Dec 21" or "Wed, Dec 23" for a due line. */
export function dueWhen(date: string, today: string): string {
  if (date === today) return 'due today';
  if (date === addDays(today, 1)) return 'tomorrow';
  const d = fmtDate(date).replace(/, \d{4}$/, '');
  return date < today ? `late, was ${d}` : d;
}

/** Good morning / afternoon / evening, Austin time. */
export function greeting(now = new Date()): string {
  const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }).format(now));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
