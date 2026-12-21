// Deal templates: the shape of a show you do again and again (tickets, costs, fees, venue, the kind of
// artist deal), without anything that belongs to one night. Saved from any deal; New event can start from one.
// Never kept: event name, date, times, artist names, guarantees, fees, bonuses, deposits, agents, backers,
// tickets sold, actual costs, the venue balance and notes. So old numbers can't slip into a new offer.

import type { Artist, ArtistRole, Deal } from './store';

export type TemplateBody = {
  tiers: { name: string; qty: number; price: number; vip: boolean }[];
  costs: { name: string; budget: number }[];
  ticket_fee_pct: number;
  tax_mode: 'on_top' | 'included';
  tax_rate: number;
  pool_shares: number;
  capacity: number;
  venue_name: string;
  venue_address: string;
  venue_terms: string;
  city: string;
  age_policy: string;
  artists: { role: ArtistRole; pay: 'vs' | 'flat'; pct: number }[];
};

export type DealTemplate = { id: number; name: string; body: TemplateBody; uses: number; created_by: string; created_at: string };

const num = (v: unknown, lo = 0, hi = 1e9) => {
  const x = Number(v);
  return Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x * 100) / 100)) : 0;
};
const str = (v: unknown, max = 300) => String(v ?? '').trim().slice(0, max);
const ROLES: ArtistRole[] = ['headliner', 'co', 'support', 'dj'];

/** Reads a stored (or just-made) template body, keeping only what a template may hold. */
export function cleanBody(raw: unknown): TemplateBody {
  const b = (raw ?? {}) as Record<string, any>;
  const artists = (Array.isArray(b.artists) ? b.artists : []).slice(0, 20).map((a: any) => {
    const pay = a?.pay === 'flat' ? 'flat' : 'vs';
    return { role: (ROLES.includes(a?.role) ? a.role : 'headliner') as ArtistRole, pay, pct: pay === 'flat' ? 0 : num(a?.pct, 0, 100) } as TemplateBody['artists'][number];
  });
  return {
    tiers: (Array.isArray(b.tiers) ? b.tiers : []).slice(0, 40).map((t: any, i: number) => ({ name: str(t?.name, 80) || `Tier ${i + 1}`, qty: Math.round(num(t?.qty)), price: num(t?.price), vip: !!t?.vip })),
    costs: (Array.isArray(b.costs) ? b.costs : []).slice(0, 60).map((c: any) => ({ name: str(c?.name, 80), budget: num(c?.budget) })).filter((c: { name: string; budget: number }) => c.name || c.budget),
    ticket_fee_pct: num(b.ticket_fee_pct, 0, 100),
    tax_mode: b.tax_mode === 'included' ? 'included' : 'on_top',
    tax_rate: num(b.tax_rate, 0, 100),
    pool_shares: b.pool_shares === 0 || b.pool_shares === '0' ? 0 : 1,
    capacity: Math.round(num(b.capacity)),
    venue_name: str(b.venue_name),
    venue_address: str(b.venue_address),
    venue_terms: str(b.venue_terms),
    city: str(b.city),
    age_policy: str(b.age_policy, 40),
    artists: artists.length ? artists : [{ role: 'headliner', pay: 'vs', pct: 85 }],
  };
}

/** The template part of a deal. */
export function toTemplate(d: Deal): TemplateBody {
  return cleanBody({
    ...d,
    tiers: d.tiers.map((t) => ({ name: t.name, qty: t.qty, price: t.price, vip: t.vip })),
    costs: d.costs.map((c) => ({ name: c.name, budget: c.budget })),
    artists: d.artists.map((a) => ({ role: a.role, pay: a.pay, pct: a.pct })),
  });
}

/** What a new event takes from a template: goes into blankDeal(defaults, over). */
export function fromTemplate(body: TemplateBody): Partial<Deal> {
  const b = cleanBody(body);
  const artists: Artist[] = b.artists.map((a) => ({ name: '', role: a.role, pay: a.pay, fee: 0, pct: a.pct, bonus_at: 0, bonus_amount: 0, deposit: 0, agent_name: '', agent_email: '' }));
  return {
    tiers: b.tiers.map((t) => ({ ...t, sold: 0 })),
    costs: b.costs.map((c) => ({ name: c.name, budget: c.budget, actual: 0, paid_by: '', receipt: false })),
    ticket_fee_pct: b.ticket_fee_pct,
    tax_mode: b.tax_mode,
    tax_rate: b.tax_rate,
    pool_shares: b.pool_shares,
    capacity: b.capacity,
    venue_name: b.venue_name,
    venue_address: b.venue_address,
    venue_terms: b.venue_terms,
    ...(b.city ? { city: b.city } : {}),
    ...(b.age_policy ? { age_policy: b.age_policy } : {}),
    artists,
  };
}

/** One line for the New event picker: "6 ticket tiers · 9 costs ($2,250) · Cheer Up Charlies · Headliner on guarantee vs 85%". */
export function templateSummary(b: TemplateBody): string {
  const costs = b.costs.reduce((s, c) => s + c.budget, 0);
  const role: Record<ArtistRole, string> = { headliner: 'Headliner', co: 'Co-headliner', support: 'Support', dj: 'DJ' };
  const acts = b.artists.map((a) => `${role[a.role]} on ${a.pay === 'flat' ? 'a flat fee' : `guarantee vs ${a.pct}%`}`).join(' + ');
  return [
    `${b.tiers.length} ticket ${b.tiers.length === 1 ? 'tier' : 'tiers'} (${b.tiers.reduce((s, t) => s + t.qty, 0)} tickets)`,
    `${b.costs.length} ${b.costs.length === 1 ? 'cost' : 'costs'} ($${Math.round(costs).toLocaleString('en-US')})`,
    b.venue_name || 'no venue',
    acts,
  ].join(' · ');
}

export async function loadTemplates(db: D1Database): Promise<DealTemplate[]> {
  const r = await db
    .prepare('SELECT id, name, body_json, uses, created_by, created_at FROM deal_templates ORDER BY uses DESC, name COLLATE NOCASE')
    .all<{ id: number; name: string; body_json: string; uses: number; created_by: string; created_at: string }>();
  return r.results.map((t) => {
    let body: unknown = {};
    try {
      body = JSON.parse(t.body_json);
    } catch {}
    return { id: t.id, name: t.name, body: cleanBody(body), uses: t.uses, created_by: t.created_by, created_at: t.created_at };
  });
}
