// Loading, saving and checking Deal Desk events.

import { allSettings } from '../db';

export type Tier = { name: string; qty: number; price: number; vip: boolean; sold: number };
export type Cost = { name: string; budget: number; actual: number; paid_by: string; receipt: boolean };
export type BackerKind = 'pro' | 'pct' | 'fixed' | 'flat';
export type Backer = {
  name: string;
  pool: boolean;
  amount: number;
  kind: BackerKind;
  value: number;
  max: number;
  min: number;
  risk: 'share' | 'first';
  note: string;
};
export type ArtistRole = 'headliner' | 'co' | 'support' | 'dj';
export type Artist = {
  name: string;
  role: ArtistRole;
  pay: 'vs' | 'flat';
  /** The guarantee, or the flat fee. */
  fee: number;
  pct: number;
  bonus_at: number;
  bonus_amount: number;
  deposit: number;
  agent_name: string;
  agent_email: string;
};
export type Status = 'draft' | 'sent' | 'locked' | 'settled' | 'cancelled';

export type EventRow = {
  id: number;
  name: string;
  artist: string;
  follows: string;
  date: string;
  city: string;
  doors: string;
  set_time: string;
  lineup: string;
  age_policy: string;
  venue_name: string;
  venue_address: string;
  capacity: number;
  venue_terms: string;
  buyer: string;
  agent_name: string;
  agent_email: string;
  guarantee: number;
  artist_pct: number;
  bonus_at: number;
  bonus_amount: number;
  deposit: number;
  ticket_fee_pct: number;
  /** The venue's cut of ticket money after sales tax (a door split), %. */
  venue_door_pct: number;
  /** 1 = a show we throw ourselves: no artist offer or agent. */
  own_show: number;
  tax_mode: 'on_top' | 'included';
  tax_rate: number;
  pool_shares: number;
  tiers_json: string;
  costs_json: string;
  backers_json: string;
  artists_json: string;
  comps: number;
  venue_owes: number;
  notes: string;
  status: Status;
  locked_json: string | null;
  locked_at: string | null;
  locked_by: string | null;
  settled_json: string | null;
  settled_at: string | null;
  settled_by: string | null;
  is_sample: number;
  created_by: string;
  created_at: string;
  updated_at: string;
};

/** An event with its rows unpacked: the shape dealmath.js works on. */
export type Deal = Omit<EventRow, 'tiers_json' | 'costs_json' | 'backers_json' | 'artists_json'> & {
  /** Partner splits on this show (show_access), loaded by getDeal; payouts() takes them out of the SOC Fund's share. */
  partners?: { id: number; split_kind: '' | 'pct' | 'flat'; split_value: number }[];
  tiers: Tier[];
  costs: Cost[];
  backers: Backer[];
  artists: Artist[];
};

/** A deal saved before the artist list: its one artist, from the single-artist columns. Same as dealmath's artistsOf. */
export function legacyArtists(d: Pick<Deal, 'artist' | 'guarantee' | 'artist_pct' | 'bonus_at' | 'bonus_amount' | 'deposit' | 'agent_name' | 'agent_email'>): Artist[] {
  return [
    {
      name: d.artist || '',
      role: 'headliner',
      pay: 'vs',
      fee: Number(d.guarantee) || 0,
      pct: Number(d.artist_pct) || 0,
      bonus_at: Number(d.bonus_at) || 0,
      bonus_amount: Number(d.bonus_amount) || 0,
      deposit: Number(d.deposit) || 0,
      agent_name: d.agent_name ?? '',
      agent_email: d.agent_email ?? '',
    },
  ];
}

/** The artist the deal is named for: the first headliner or co-headliner, else the first on the bill. */
export function leadOf(list: Artist[]): number {
  const i = list.findIndex((a) => a.role === 'headliner' || a.role === 'co');
  return i < 0 ? 0 : i;
}

/** Keeps the single-artist columns equal to the lead artist, for everything that reads one name. */
export function mirrorLead(d: Deal): Deal {
  const list = d.artists?.length ? d.artists : legacyArtists(d);
  const a = list[leadOf(list)];
  return {
    ...d,
    artists: list,
    artist: a.name,
    guarantee: a.fee,
    artist_pct: a.pay === 'flat' ? 0 : a.pct,
    bonus_at: a.pay === 'flat' ? 0 : a.bonus_at,
    bonus_amount: a.pay === 'flat' ? 0 : a.bonus_amount,
    deposit: a.deposit,
    agent_name: a.agent_name,
    agent_email: a.agent_email,
  };
}

export const STATUS_INFO: Record<Status, { label: string; pill: string }> = {
  draft: { label: 'Draft', pill: 'p-out' },
  sent: { label: 'Offer sent', pill: 'p-info' },
  locked: { label: 'Offer locked', pill: 'p-hold' },
  settled: { label: 'Settled', pill: 'p-ok' },
  cancelled: { label: 'Cancelled', pill: 'p-bad' },
};

export function unpack(e: EventRow): Deal {
  const { tiers_json, costs_json, backers_json, artists_json, ...rest } = e;
  let artists: Artist[] = [];
  try {
    artists = JSON.parse(artists_json ?? '[]');
  } catch {}
  return {
    ...rest,
    tiers: JSON.parse(tiers_json),
    costs: JSON.parse(costs_json),
    backers: (JSON.parse(backers_json) as Backer[]).map((b) => (b.pool ? { ...b, name: FUND } : b)),
    artists: Array.isArray(artists) && artists.length ? artists : legacyArtists(rest),
  };
}

export async function getDeal(db: D1Database, id: number): Promise<Deal | null> {
  const e = await db.prepare('SELECT * FROM events WHERE id = ?').bind(id).first<EventRow>();
  if (!e) return null;
  const partners = await db
    .prepare("SELECT id, split_kind, split_value FROM show_access WHERE event_id = ? AND part = 'partner' AND split_kind IN ('pct', 'flat') ORDER BY id")
    .bind(id)
    .all<{ id: number; split_kind: 'pct' | 'flat'; split_value: number }>();
  return { ...unpack(e), partners: partners.results };
}

/** The offer fields that freeze when the offer is locked. */
export const OFFER_FIELDS = [
  'guarantee',
  'artist_pct',
  'bonus_at',
  'bonus_amount',
  'deposit',
  'ticket_fee_pct',
  'venue_door_pct',
  'tax_mode',
  'tax_rate',
  'capacity',
] as const;

export const TEXT_FIELDS = [
  'name',
  'artist',
  'follows',
  'date',
  'city',
  'doors',
  'set_time',
  'lineup',
  'age_policy',
  'venue_name',
  'venue_address',
  'venue_terms',
  'buyer',
  'agent_name',
  'agent_email',
  'notes',
] as const;

type FormVal = string | File;
const num = (v: FormVal | null | undefined, lo = 0, hi = 1e9): number => {
  const x = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, ''));
  if (!Number.isFinite(x)) return 0;
  return Math.min(hi, Math.max(lo, Math.round(x * 100) / 100));
};
const str = (v: FormVal | null | undefined, max = 300) => String(v ?? '').trim().slice(0, max);

/** Reads the editor form into a deal. Rows come as repeated fields in order, e.g. tiers.name. */
export function readForm(f: FormData, prev: Deal): Deal {
  const d: Deal = structuredClone(prev);
  for (const k of TEXT_FIELDS) if (f.has(k)) (d as any)[k] = str(f.get(k), k === 'notes' ? 4000 : 300);
  if (f.has('guarantee')) d.guarantee = num(f.get('guarantee'));
  if (f.has('artist_pct')) d.artist_pct = num(f.get('artist_pct'), 0, 100);
  if (f.has('bonus_at')) d.bonus_at = Math.round(num(f.get('bonus_at')));
  if (f.has('bonus_amount')) d.bonus_amount = num(f.get('bonus_amount'));
  if (f.has('deposit')) d.deposit = num(f.get('deposit'));
  if (f.has('ticket_fee_pct')) d.ticket_fee_pct = num(f.get('ticket_fee_pct'), 0, 100);
  if (f.has('venue_door_pct')) d.venue_door_pct = num(f.get('venue_door_pct'), 0, 100);
  if (f.has('own_show')) d.own_show = f.get('own_show') === '1' ? 1 : 0;
  if (f.has('tax_mode')) d.tax_mode = f.get('tax_mode') === 'included' ? 'included' : 'on_top';
  if (f.has('tax_rate')) d.tax_rate = num(f.get('tax_rate'), 0, 100);
  if (f.has('capacity')) d.capacity = Math.round(num(f.get('capacity')));
  if (f.has('pool_shares')) d.pool_shares = f.get('pool_shares') === '1' ? 1 : 0;
  if (f.has('comps')) d.comps = Math.round(num(f.get('comps')));
  if (f.has('venue_owes')) d.venue_owes = num(f.get('venue_owes'), -1e9, 1e9);

  if (f.has('artists.name')) {
    const all = (k: string) => f.getAll(`artists.${k}`);
    const rows: Artist[] = all('name').map((nm, i) => {
      const role = String(all('role')[i] ?? 'headliner');
      const pay = all('pay')[i] === 'flat' ? 'flat' : 'vs';
      return {
        name: str(nm, 120),
        role: (['headliner', 'co', 'support', 'dj'].includes(role) ? role : 'headliner') as ArtistRole,
        pay,
        fee: num(all('fee')[i]),
        pct: pay === 'flat' ? 0 : num(all('pct')[i], 0, 100),
        bonus_at: pay === 'flat' ? 0 : Math.round(num(all('bonus_at')[i])),
        bonus_amount: pay === 'flat' ? 0 : num(all('bonus_amount')[i]),
        deposit: num(all('deposit')[i]),
        agent_name: str(all('agent_name')[i], 120),
        agent_email: str(all('agent_email')[i], 200),
      };
    });
    // A row with nothing in it is a slip; there is always at least one artist.
    const kept = rows.filter((a) => a.name || a.fee || a.pct || a.deposit);
    d.artists = kept.length ? kept : rows.slice(0, 1);
  }
  if (f.has('tiers.name')) {
    const names = f.getAll('tiers.name');
    d.tiers = names.map((nm, i) => ({
      name: str(nm, 80) || `Tier ${i + 1}`,
      qty: Math.round(num(f.getAll('tiers.qty')[i])),
      price: num(f.getAll('tiers.price')[i]),
      vip: f.getAll('tiers.vip')[i] === '1',
      sold: Math.round(num(f.getAll('tiers.sold')[i])),
    }));
  }
  if (f.has('costs.name')) {
    const names = f.getAll('costs.name');
    d.costs = names
      .map((nm, i) => ({
        name: str(nm, 80),
        budget: num(f.getAll('costs.budget')[i]),
        actual: num(f.getAll('costs.actual')[i]),
        paid_by: str(f.getAll('costs.paid_by')[i], 80),
        receipt: f.getAll('costs.receipt')[i] === '1',
      }))
      .filter((c) => c.name || c.budget || c.actual);
  }
  if (f.has('backers.name')) {
    const names = f.getAll('backers.name');
    d.backers = names.map((nm, i) => {
      const kind = String(f.getAll('backers.kind')[i] ?? 'pro');
      return {
        name: str(nm, 80) || 'Backer',
        pool: f.getAll('backers.pool')[i] === '1',
        amount: num(f.getAll('backers.amount')[i]),
        kind: (['pro', 'pct', 'fixed', 'flat'].includes(kind) ? kind : 'pro') as BackerKind,
        value: num(f.getAll('backers.value')[i]),
        max: num(f.getAll('backers.max')[i]),
        min: num(f.getAll('backers.min')[i]),
        risk: f.getAll('backers.risk')[i] === 'first' ? 'first' : 'share',
        note: str(f.getAll('backers.note')[i], 300),
      };
    });
    // Exactly one SOC Fund row, always first.
    const pool = d.backers.filter((b) => b.pool);
    d.backers = [pool[0] ?? defaultPool(0), ...d.backers.filter((b) => !b.pool)];
  }
  return mirrorLead(d);
}

/** What the SOC's own money is called everywhere people see it. Inside the code and database it's still "pool". */
export const FUND = 'SOC Fund';

export function defaultPool(amount: number): Backer {
  return { name: FUND, pool: true, amount, kind: 'pro', value: 0, max: 0, min: 0, risk: 'share', note: '' };
}

/** Starting values for a new event, taken from Settings. */
export async function newDealDefaults(db: D1Database) {
  const s = Object.fromEntries((await allSettings(db)).map((x) => [x.key, x.value]));
  const fee = Number(s['money.ticket_platform_fee'] ?? 0) + Number(s['money.card_fee'] ?? 0);
  return {
    tax_mode: s['money.tax_mode'] === 'included' ? 'included' : 'on_top',
    tax_rate: Number(s['money.sales_tax_rate'] ?? 8.25),
    pool_shares: s['pool.counts_as_backer'] === '0' ? 0 : 1,
    ticket_fee_pct: Math.round(fee * 100) / 100,
    backerKind: (s['pool.default_terms'] === 'fixed_return' ? 'fixed' : 'pro') as BackerKind,
    fixedReturn: Number(s['pool.fixed_return_pct'] ?? 10),
    capPct: Number(s['pool.return_cap_pct'] ?? 100),
  };
}

/** A fresh event with the shop defaults. Used by New event and by Touring near us's "Send to Deal Desk". */
export function blankDeal(def: Awaited<ReturnType<typeof newDealDefaults>>, over: Partial<Deal> = {}): Deal {
  return mirrorLead({
    name: 'New event',
    artist: '',
    follows: '',
    date: '',
    city: 'Austin, TX',
    doors: '',
    set_time: '',
    lineup: '',
    age_policy: '21+',
    venue_name: '',
    venue_address: '',
    capacity: 0,
    venue_terms: '',
    buyer: '',
    agent_name: '',
    agent_email: '',
    guarantee: 0,
    artist_pct: 85,
    bonus_at: 0,
    bonus_amount: 0,
    deposit: 0,
    ticket_fee_pct: def.ticket_fee_pct,
    venue_door_pct: 0,
    own_show: 0,
    tax_mode: def.tax_mode as Deal['tax_mode'],
    tax_rate: def.tax_rate,
    pool_shares: def.pool_shares,
    tiers: [{ name: 'Tier 1', qty: 100, price: 20, vip: false, sold: 0 }],
    costs: DEFAULT_COSTS.map((name) => ({ name, budget: 0, actual: 0, paid_by: '', receipt: false })),
    backers: [defaultPool(0)],
    comps: 0,
    venue_owes: 0,
    notes: '',
    ...over,
  } as unknown as Deal);
}

export const DEFAULT_COSTS = ['Security', 'Door staff', 'Hospitality', 'Promo', 'Support DJs', 'Insurance', 'Wristbands', 'Photo and video', 'Contingency'];

/** Turns a deal back into database columns. */
export function columns(deal: Deal) {
  const d = mirrorLead(deal);
  return {
    name: d.name,
    artist: d.artist,
    follows: d.follows,
    date: d.date,
    city: d.city,
    doors: d.doors,
    set_time: d.set_time,
    lineup: d.lineup,
    age_policy: d.age_policy,
    venue_name: d.venue_name,
    venue_address: d.venue_address,
    capacity: d.capacity,
    venue_terms: d.venue_terms,
    buyer: d.buyer,
    agent_name: d.agent_name ?? '',
    agent_email: d.agent_email ?? '',
    guarantee: d.guarantee,
    artist_pct: d.artist_pct,
    bonus_at: d.bonus_at,
    bonus_amount: d.bonus_amount,
    deposit: d.deposit,
    ticket_fee_pct: d.ticket_fee_pct,
    venue_door_pct: d.venue_door_pct ?? 0,
    own_show: d.own_show ? 1 : 0,
    tax_mode: d.tax_mode,
    tax_rate: d.tax_rate,
    pool_shares: d.pool_shares,
    tiers_json: JSON.stringify(d.tiers),
    costs_json: JSON.stringify(d.costs),
    backers_json: JSON.stringify(d.backers),
    artists_json: JSON.stringify(d.artists),
    comps: d.comps,
    venue_owes: d.venue_owes,
    notes: d.notes,
  };
}

export function updateStatement(db: D1Database, id: number, d: Deal): D1PreparedStatement {
  const cols = columns(d);
  const keys = Object.keys(cols);
  return db
    .prepare(
      `UPDATE events SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?`,
    )
    .bind(...Object.values(cols), id);
}

export function insertStatement(db: D1Database, d: Omit<Deal, 'id'> | Deal, createdBy: string, sample = false): D1PreparedStatement {
  const cols = { ...columns(d as Deal), created_by: createdBy, is_sample: sample ? 1 : 0 };
  const keys = Object.keys(cols);
  return db
    .prepare(`INSERT INTO events (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`)
    .bind(...Object.values(cols));
}

/** Short list of what changed, for the change log. */
export function diffSummary(a: Deal, b: Deal): string[] {
  const out: string[] = [];
  const fields: [keyof Deal, string][] = [
    ['name', 'name'],
    ['artist', 'artist'],
    ['date', 'date'],
    ['venue_name', 'venue'],
    ['capacity', 'capacity'],
    ['guarantee', 'guarantee'],
    ['artist_pct', 'artist %'],
    ['bonus_at', 'bonus trigger'],
    ['bonus_amount', 'bonus'],
    ['deposit', 'deposit'],
    ['ticket_fee_pct', 'per-ticket costs'],
    ['venue_door_pct', 'venue % of tickets'],
    ['own_show', 'our own show'],
    ['tax_mode', 'tax'],
    ['tax_rate', 'tax rate'],
    ['pool_shares', 'SOC Fund shares profit'],
    ['comps', 'comps'],
    ['venue_owes', 'venue balance'],
  ];
  for (const [k, label] of fields) if (String(a[k]) !== String(b[k])) out.push(`${label} ${a[k] || '—'} → ${b[k] || '—'}`);
  if (JSON.stringify(a.tiers) !== JSON.stringify(b.tiers)) out.push('tickets');
  if (JSON.stringify(a.costs) !== JSON.stringify(b.costs)) out.push('costs');
  if (JSON.stringify(a.backers) !== JSON.stringify(b.backers)) out.push('backers');
  if (JSON.stringify(a.artists) !== JSON.stringify(b.artists)) out.push('artists');
  if (a.notes !== b.notes) out.push('notes');
  // Everything else that's stored (follows, doors, lineup, address, buyer…): name it so it still saves.
  const ca = columns(a) as Record<string, unknown>;
  const cb = columns(b) as Record<string, unknown>;
  const named = new Set<string>([...fields.map(([k]) => String(k)), 'tiers_json', 'costs_json', 'backers_json', 'artists_json', 'notes', 'agent_name', 'agent_email']);
  for (const k of Object.keys(cb)) if (!named.has(k) && String(ca[k] ?? '') !== String(cb[k] ?? '')) out.push(k.replace(/_/g, ' '));
  return out;
}

/** Applies the posted form to a deal, keeping whatever is frozen. */
export function applyForm(f: FormData, prev: Deal): Deal {
  const next = readForm(f, prev);
  if (prev.status === 'locked') {
    for (const k of OFFER_FIELDS) (next as any)[k] = prev[k];
    // Ticket tiers are part of the offer: only the sold counts can change.
    next.tiers = prev.tiers.map((t, i) => ({ ...t, sold: next.tiers[i]?.sold ?? t.sold }));
    // Budgets are frozen; actual costs, who paid and receipts can change. New costs start with no budget.
    next.costs = next.costs.map((c, i) => (i < prev.costs.length ? { ...c, name: prev.costs[i].name, budget: prev.costs[i].budget } : { ...c, budget: 0 }));
    // The artists and their pay are part of the offer; only who their agent is can change.
    next.artists = prev.artists.map((a, i) => ({ ...a, agent_name: next.artists[i]?.agent_name ?? a.agent_name, agent_email: next.artists[i]?.agent_email ?? a.agent_email }));
    return mirrorLead(next);
  }
  return next;
}

/** Ledger lines written before the SOC Fund rename still say "pool"; show them with the new name. */
export function fundLabel(label: string): string {
  return label.replace('Pool money into the event', 'SOC Fund money into the event').replace('back to the pool', 'back to the SOC Fund');
}
