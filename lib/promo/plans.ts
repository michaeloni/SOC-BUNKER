// Promo plans: named promo timelines. A step is counted in days from the show (negative = before).
// Each promo kit follows one plan (promo.plan_id); none picked means the default plan. Steps keep their key
// when a plan is edited, so a show's ticks (promo_checks "step:<key>") stay on the right step.
// Edited on /promo/plans (lib/saves/promoPlans.ts).

import { TIMELINE, tagify, type Step } from './content';

export type Plan = { id: number; name: string; steps: Step[]; is_default: number; updated_by: string; updated_at: string };

const KEY = /^[a-z0-9-]{1,35}$/;

/** Steps as stored or as sent from the form: tidy, sorted by day, every one with a usable key. */
export function cleanSteps(raw: unknown): Step[] {
  const list = Array.isArray(raw) ? raw : [];
  const seen = new Set<string>();
  const out: Step[] = [];
  for (const r of list.slice(0, 60)) {
    const title = String(r?.title ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!title) continue;
    const offset = Math.max(-365, Math.min(60, Math.round(Number(r?.offset) || 0)));
    let key = String(r?.key ?? '');
    if (!KEY.test(key) || seen.has(key)) {
      const base = (tagify(title) || 'step').slice(0, 24);
      key = base;
      for (let i = 2; seen.has(key); i++) key = `${base}-${i}`;
    }
    seen.add(key);
    out.push({ key, offset, title, text: String(r?.text ?? '').replace(/\r\n/g, '\n').trim().slice(0, 600) });
  }
  return out.sort((a, b) => a.offset - b.offset);
}

export async function loadPlans(db: D1Database): Promise<Plan[]> {
  const r = await db
    .prepare('SELECT id, name, steps_json, is_default, updated_by, updated_at FROM promo_plans ORDER BY is_default DESC, name COLLATE NOCASE')
    .all<{ id: number; name: string; steps_json: string; is_default: number; updated_by: string; updated_at: string }>();
  return r.results.map(({ steps_json, ...p }) => {
    let steps: unknown = [];
    try {
      steps = JSON.parse(steps_json);
    } catch {}
    return { ...p, steps: cleanSteps(steps) };
  });
}

/** The plan a kit follows: its own pick if it still exists, else the default. With no plans at all, the built-in timeline. */
export function planFor(plans: Plan[], planId: number | null | undefined): { plan: Plan | null; steps: Step[] } {
  const plan = plans.find((p) => p.id === planId) ?? plans.find((p) => p.is_default) ?? plans[0] ?? null;
  return { plan, steps: plan ? plan.steps : TIMELINE };
}

/** "3 days before", "show day", "1 day after". */
export function whenText(offset: number): string {
  if (offset === 0) return 'show day';
  const n = Math.abs(offset);
  return `${n} ${n === 1 ? 'day' : 'days'} ${offset < 0 ? 'before' : 'after'}`;
}
