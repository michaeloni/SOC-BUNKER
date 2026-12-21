// Touring near us flag rules, kept in one place so the screen, the digest and the help agree.
// Weeks are counted from the Monday of this week (Austin time) to the show's local date.

export type RadarArtist = { id: number; name: string; note: string; top: number; tm_id: string; sg_id: string; active: number };
export type RadarDate = {
  id: number;
  artist_id: number;
  artist: string;
  date: string;
  city: string;
  state: string;
  venue: string;
  source: string;
  url: string;
  status: 'open' | 'pipeline' | 'passed' | 'cancelled';
  event_id: number | null;
  note: string;
  prev_date: string | null;
  prev_venue: string | null;
  changed_at: string | null;
};

export type FlagKey = 'act' | 'coming' | 'late' | 'later' | 'past' | 'texas-run' | 'texas-only' | 'changed' | 'sxsw' | 'cancelled';

export const FLAG_INFO: Record<FlagKey, { label: string; pill: string; text: string }> = {
  act: { label: 'Act now', pill: 'p-ok', text: 'Austin date 6 to 10 weeks out. Find the agent and send an offer.' },
  coming: { label: 'Coming up', pill: 'p-info', text: 'Austin date 10 to 16 weeks out. It moves to Act now when it enters the window.' },
  late: { label: 'Late', pill: 'p-hold', text: 'Austin date under 6 weeks out. Only worth it if we already know the agent.' },
  later: { label: 'Later', pill: 'p-out', text: 'Austin date more than 16 weeks out.' },
  past: { label: 'Past', pill: 'p-out', text: 'The show date has gone by.' },
  'texas-run': { label: 'Texas run', pill: 'p-info', text: 'Also in Houston, Dallas or San Antonio within 3 days. Pitch two nights.' },
  'texas-only': { label: 'Texas only', pill: 'p-out', text: 'In Texas with no Austin stop. Kept for the Texas expansion later.' },
  changed: { label: 'Changed', pill: 'p-hold', text: 'The date or venue moved in the last 14 days.' },
  sxsw: { label: 'SXSW', pill: 'p-info', text: 'In Austin during SXSW.' },
  cancelled: { label: 'Cancelled', pill: 'p-bad', text: 'The show was cancelled.' },
};

export type Rules = { actMin: number; actMax: number; sxswStart: string; sxswEnd: string };

const DAY = 86400000;
const OTHER_TX = /houston|dallas|san antonio/i;

export const isAustin = (d: { city: string }) => /austin/i.test(d.city);
export const isTexas = (d: { state: string; city: string }) => d.state.trim().toUpperCase() === 'TX' || isAustin(d);

/** Today's date in Austin, YYYY-MM-DD. */
export function todayCentral(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

const toDay = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The Monday of the week that holds `iso`. */
export function mondayOf(iso: string): string {
  const t = toDay(iso);
  const dow = (new Date(t).getUTCDay() + 6) % 7; // Monday = 0
  return isoDay(t - dow * DAY);
}

export function weeksOut(date: string, today: string): number {
  return (toDay(date) - toDay(mondayOf(today))) / (7 * DAY);
}

export function addDays(iso: string, n: number): string {
  return isoDay(toDay(iso) + n * DAY);
}

/** Every flag that applies to one date. The first one is the main flag used for sorting and filters. */
export function flagsFor(d: RadarDate, all: RadarDate[], today: string, r: Rules): FlagKey[] {
  const out: FlagKey[] = [];
  if (d.status === 'cancelled') out.push('cancelled');
  const w = weeksOut(d.date, today);
  const past = d.date < today;
  if (isAustin(d)) {
    if (past) out.push('past');
    else if (w < r.actMin) out.push('late');
    else if (w <= r.actMax) out.push('act');
    else if (w <= 16) out.push('coming');
    else out.push('later');
    const t = toDay(d.date);
    const run = all.some(
      (o) => o.id !== d.id && o.artist_id === d.artist_id && o.status !== 'cancelled' && OTHER_TX.test(o.city) && Math.abs(toDay(o.date) - t) <= 3 * DAY,
    );
    if (run) out.push('texas-run');
    if (d.date >= r.sxswStart && d.date <= r.sxswEnd) out.push('sxsw');
  } else {
    if (past) out.push('past');
    else if (isTexas(d)) {
      const austin = all.some((o) => o.artist_id === d.artist_id && isAustin(o) && o.status !== 'cancelled');
      if (!austin) out.push('texas-only');
    }
  }
  if (d.changed_at && Date.parse(d.changed_at) > Date.now() - 14 * DAY) out.push('changed');
  if (!out.length) out.push('later');
  return out;
}

export const SWEEP_SOURCES: { key: string; label: string; hint: string; url?: string }[] = [
  { key: 'axs', label: 'AXS', hint: 'AEG shows, like United Heritage Hall and Moody Amphitheater.', url: 'https://www.axs.com/' },
  { key: 'dice', label: 'DICE', hint: 'Search Austin. A lot of smaller rap and electronic shows sell here.', url: 'https://dice.fm/' },
  { key: 'posh', label: 'Posh', hint: 'Austin parties and afterparties.', url: 'https://posh.vip/' },
  { key: 'instagram', label: 'Instagram tour posts', hint: 'Check the tour posts of the artists marked Top.' },
];

export const SOURCES = ['manual', 'ticketmaster', 'seatgeek', 'axs', 'dice', 'posh', 'instagram', 'other'] as const;
export const SOURCE_LABEL: Record<string, string> = {
  manual: 'Added by hand',
  ticketmaster: 'Ticketmaster',
  seatgeek: 'SeatGeek',
  axs: 'AXS',
  dice: 'DICE',
  posh: 'Posh',
  instagram: 'Instagram',
  other: 'Other',
};
