// Deal Desk saves: new and practice events, saving, locking, settling, reopening, marking sent, deleting
// and the pool ledger entry. The pages are in app/deals. Owners and crew can use it.

import { flash, type Ctx } from '../actions';
import { logStatement } from '../db';
import { poolBalance } from '../data/deals';
import * as M from '../../public/js/dealmath.js';
import {
  STATUS_INFO,
  getDeal,
  applyForm,
  updateStatement,
  insertStatement,
  diffSummary,
  newDealDefaults,
  blankDeal,
  defaultPool,
  DEFAULT_COSTS,
  type Deal,
  type EventRow,
} from '../deals/store';
import { lucySample } from '../deals/sample';
import { cleanBody, fromTemplate } from '../deals/templates';

const TOOL = 'deal-desk';
const VIEWS = ['offer', 'settle', 'backers', 'letter', 'statements'];
const isOwner = (c: Ctx) => c.get('user').role === 'owner';
const who = (c: Ctx) => c.get('user').email;
/** "Michael Oni, SONSOFCRISIS": the person starting the deal is its buyer until someone changes it. */
export const buyerFor = (c: Ctx) => {
  const name = (c.get('user').name ?? '').trim();
  const org = (c.env.ORG_NAME ?? '').trim();
  return name ? [name, org].filter(Boolean).join(', ') : '';
};

/** A blank event, or one started from a deal template (form field "template" = its id). */
export const newEvent = async (c: Ctx) => {
  const f = await c.req.formData().catch(() => null);
  const tid = Number(f?.get('template') ?? 0);
  const t = tid > 0 ? await c.env.DB.prepare('SELECT id, name, body_json FROM deal_templates WHERE id = ?').bind(tid).first<{ id: number; name: string; body_json: string }>() : null;
  let body: unknown = {};
  if (t) {
    try {
      body = JSON.parse(t.body_json);
    } catch {}
  }
  // "Your own show": no artist offer, so no headliner deal to fill in; acts are added as they're booked.
  const own = f?.get('own') === '1';
  const d = blankDeal(await newDealDefaults(c.env.DB), {
    ...(t ? fromTemplate(cleanBody(body)) : {}),
    buyer: buyerFor(c),
    ...(own
      ? {
          own_show: 1,
          name: 'New show',
          artist_pct: 0,
          artists: [{ name: '', role: 'headliner' as const, pay: 'flat' as const, fee: 0, pct: 0, bonus_at: 0, bonus_amount: 0, deposit: 0, agent_name: '', agent_email: '' }],
        }
      : {}),
  });
  const r = await insertStatement(c.env.DB, d, who(c)).run();
  const id = r.meta.last_row_id;
  const summary = own ? 'Started our own show' : t ? `Started a new event from the template “${t.name}”` : 'Started a new event';
  await c.env.DB.batch([
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'event', entityId: id, action: 'create', summary, eventId: String(id) }),
    ...(t ? [c.env.DB.prepare('UPDATE deal_templates SET uses = uses + 1 WHERE id = ?').bind(t.id)] : []),
  ]);
  if (t) flash(c, 'ok', `Started from “${t.name}”. Add the artist, their pay, the date and who’s backing it.`);
  return c.redirect(`/deals/${id}`, 303);
};

export const sample = async (c: Ctx) => {
  const existing = await c.env.DB.prepare('SELECT id FROM events WHERE is_sample = 1 LIMIT 1').first<{ id: number }>();
  if (existing) return c.redirect(`/deals/${existing.id}`, 303);
  const r = await insertStatement(c.env.DB, lucySample() as unknown as Deal, who(c), true).run();
  const id = r.meta.last_row_id;
  await logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'event', entityId: id, action: 'create', summary: 'Loaded the practice event', eventId: String(id) }).run();
  return c.redirect(`/deals/${id}`, 303);
};

// ---------- Pool ledger ----------

function ledgerStatement(db: D1Database, e: { eventId: number | null; label: string; detail?: string; amount: number; kind: string; by: string }) {
  return db
    .prepare('INSERT INTO pool_ledger (event_id, label, detail, amount, kind, created_by) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(e.eventId, e.label, e.detail ?? '', Math.round(e.amount * 100) / 100, e.kind, e.by);
}

export const poolEntry = async (c: Ctx) => {
  if (!isOwner(c)) return c.redirect('/no-access?why=role', 302);
  const f = await c.req.formData();
  const label = String(f.get('label') ?? '').trim().slice(0, 120);
  const amount = parseFloat(String(f.get('amount') ?? '').replace(/[^0-9.\-]/g, ''));
  if (!label || !Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 1e7) {
    flash(c, 'err', 'Give the line a name and an amount that isn’t zero.');
    return c.redirect('/deals/pool', 303);
  }
  await c.env.DB.batch([
    ledgerStatement(c.env.DB, { eventId: null, label, detail: String(f.get('detail') ?? '').trim().slice(0, 300), amount, kind: 'manual', by: who(c) }),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'pool', action: 'add', summary: `Fund ledger: ${label} ${M.money2(amount)}` }),
  ]);
  flash(c, 'ok', 'Added to the ledger.');
  return c.redirect('/deals/pool', 303);
};

// ---------- One event ----------

async function load(c: Ctx): Promise<Deal | null> {
  const id = Number(c.req.param('id'));
  return Number.isInteger(id) ? getDeal(c.env.DB, id) : null;
}

function backTo(c: Ctx, id: number, f?: FormData) {
  const v = String(f?.get('view') ?? '');
  return c.redirect(`/deals/${id}${VIEWS.includes(v) && v !== 'offer' ? `?view=${v}` : ''}`, 303);
}

export const save = async (c: Ctx) => {
  const prev = await load(c);
  if (!prev) return c.notFound();
  const f = await c.req.formData();
  if (prev.status === 'settled' || prev.status === 'cancelled') {
    flash(c, 'err', 'This event is settled. Reopen the settlement to change it.');
    return backTo(c, prev.id, f);
  }
  const next = applyForm(f, prev);
  const changes = diffSummary(prev, next);
  if (changes.length) {
    await c.env.DB.batch([
      updateStatement(c.env.DB, prev.id, next),
      logStatement(c.env.DB, {
        actor: who(c),
        tool: TOOL,
        entity: 'event',
        entityId: prev.id,
        action: 'update',
        summary: `${next.name}: ${changes.join(', ').slice(0, 400)}`,
        eventId: String(prev.id),
      }),
    ]);
    flash(c, 'ok', 'Saved.');
  } else flash(c, 'ok', 'No changes to save.');
  return backTo(c, prev.id, f);
};

export const lock = async (c: Ctx) => {
  const prev = await load(c);
  if (!prev) return c.notFound();
  const f = await c.req.formData();
  if (prev.status !== 'draft' && prev.status !== 'sent') {
    flash(c, 'err', 'Only a draft or sent offer can be locked.');
    return backTo(c, prev.id, f);
  }
  const d = applyForm(f, prev);
  const problems: string[] = [];
  // Our own show can be free and can have acts who play for nothing; an artist offer can't.
  if (!d.own_show && !d.tiers.some((t) => t.qty > 0 && t.price > 0)) problems.push('add at least one ticket tier with a quantity and price');
  const unpaid = d.own_show ? [] : d.artists.filter((a) => !a.fee && !(a.pay === 'vs' && a.pct));
  if (unpaid.length) problems.push(d.artists.length > 1 ? `set the pay for ${unpaid.map((a) => a.name || 'every artist').join(', ')}` : 'set a guarantee or an artist %');
  if (problems.length) {
    await updateStatement(c.env.DB, prev.id, d).run();
    flash(c, 'err', `Saved, but not locked yet: ${problems.join(' and ')}.`);
    return backTo(c, prev.id, f);
  }
  const pool = d.backers.find((b) => b.pool)?.amount ?? 0;
  const snap = JSON.stringify({ ...d, sellout: M.run(d), breakEven: M.breakEven(d) });
  const stmts = [
    updateStatement(c.env.DB, prev.id, d),
    c.env.DB
      .prepare(
        "UPDATE events SET status = 'locked', locked_json = ?, locked_at = strftime('%Y-%m-%dT%H:%M:%SZ','now'), locked_by = ? WHERE id = ?",
      )
      .bind(snap, who(c), prev.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'event', entityId: prev.id, action: 'lock', summary: `${d.name}: offer locked (${d.artists.map((a) => (d.artists.length > 1 ? `${a.name}: ` : '') + M.artistDeal(a)).join('; ')})`, eventId: String(prev.id) }),
  ];
  if (pool > 0) stmts.push(ledgerStatement(c.env.DB, { eventId: prev.id, label: 'SOC Fund money into the event', detail: d.name, amount: -pool, kind: 'funding', by: who(c) }));
  await c.env.DB.batch(stmts);
  flash(c, 'ok', `Offer locked.${pool > 0 ? ` ${M.money(pool)} from the SOC Fund is recorded in the ledger.` : ''}`);
  return backTo(c, prev.id, f);
};

export const unlock = async (c: Ctx) => {
  const prev = await load(c);
  if (!prev) return c.notFound();
  if (!isOwner(c)) return c.redirect('/no-access?why=role', 302);
  if (prev.status !== 'locked') return backTo(c, prev.id);
  const pool = lockedPool(prev);
  const stmts = [
    c.env.DB.prepare("UPDATE events SET status = 'draft', locked_json = NULL, locked_at = NULL, locked_by = NULL WHERE id = ?").bind(prev.id),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'event', entityId: prev.id, action: 'unlock', summary: `${prev.name}: offer unlocked`, eventId: String(prev.id) }),
  ];
  if (pool > 0) stmts.push(ledgerStatement(c.env.DB, { eventId: prev.id, label: 'Reversal: offer unlocked', detail: prev.name, amount: pool, kind: 'reversal', by: who(c) }));
  await c.env.DB.batch(stmts);
  flash(c, 'ok', 'Offer unlocked. It’s a draft again.');
  return backTo(c, prev.id);
};

function lockedPool(d: Deal): number {
  try {
    const snap = JSON.parse(d.locked_json ?? '{}');
    return (snap.backers ?? []).find((b: any) => b.pool)?.amount ?? 0;
  } catch {
    return 0;
  }
}

export const settle = async (c: Ctx) => {
  const prev = await load(c);
  if (!prev) return c.notFound();
  const f = await c.req.formData();
  if (prev.status !== 'locked') {
    flash(c, 'err', 'Lock the offer before settling.');
    return backTo(c, prev.id, f);
  }
  const d = applyForm(f, prev);
  if (!d.tiers.some((t) => t.sold > 0)) {
    await updateStatement(c.env.DB, prev.id, d).run();
    flash(c, 'err', 'Saved, but not settled: enter the tickets sold first.');
    return c.redirect(`/deals/${prev.id}?view=settle`, 303);
  }
  const s = M.settle(d);
  const poolBack = s.payouts[d.backers.findIndex((b) => b.pool)]?.total ?? 0;
  const snap = JSON.stringify({ ...d, result: s });
  await c.env.DB.batch([
    updateStatement(c.env.DB, prev.id, d),
    c.env.DB
      .prepare(
        "UPDATE events SET status = 'settled', settled_json = ?, settled_at = strftime('%Y-%m-%dT%H:%M:%SZ','now'), settled_by = ? WHERE id = ?",
      )
      .bind(snap, who(c), prev.id),
    ledgerStatement(c.env.DB, { eventId: prev.id, label: 'Settlement: back to the SOC Fund', detail: d.name, amount: poolBack, kind: 'settlement', by: who(c) }),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'event', entityId: prev.id, action: 'settle', summary: `${d.name}: settled, profit ${M.money(s.profit)}, artist due ${M.money(s.due)}`, eventId: String(prev.id) }),
  ]);
  flash(c, 'ok', `Settled. ${M.money(poolBack)} back to the SOC Fund is recorded in the ledger.`);
  return c.redirect(`/deals/${prev.id}?view=settle`, 303);
};

export const reopen = async (c: Ctx) => {
  const prev = await load(c);
  if (!prev) return c.notFound();
  if (!isOwner(c)) return c.redirect('/no-access?why=role', 302);
  if (prev.status !== 'settled') return backTo(c, prev.id);
  let back = 0;
  try {
    const snap = JSON.parse(prev.settled_json ?? '{}');
    const i = (snap.backers ?? []).findIndex((b: any) => b.pool);
    back = snap.result?.payouts?.[i]?.total ?? 0;
  } catch {}
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE events SET status = 'locked', settled_json = NULL, settled_at = NULL, settled_by = NULL WHERE id = ?").bind(prev.id),
    ledgerStatement(c.env.DB, { eventId: prev.id, label: 'Reversal: settlement reopened', detail: prev.name, amount: -back, kind: 'reversal', by: who(c) }),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'event', entityId: prev.id, action: 'reopen', summary: `${prev.name}: settlement reopened`, eventId: String(prev.id) }),
  ]);
  flash(c, 'ok', 'Settlement reopened. Lock it again when the numbers are right.');
  return c.redirect(`/deals/${prev.id}?view=settle`, 303);
};

export const sent = async (c: Ctx) => {
  const prev = await load(c);
  if (!prev) return c.notFound();
  const f = await c.req.formData().catch(() => undefined);
  if (prev.status === 'draft') {
    // Sent from the Offer letter tab, the form carries any unsaved edits: save them with it.
    const next = f && f.has('name') ? applyForm(f, prev) : prev;
    const changes = diffSummary(prev, next);
    await c.env.DB.batch([
      ...(changes.length ? [updateStatement(c.env.DB, prev.id, next)] : []),
      c.env.DB.prepare("UPDATE events SET status = 'sent' WHERE id = ?").bind(prev.id),
      logStatement(c.env.DB, {
        actor: who(c),
        tool: TOOL,
        entity: 'event',
        entityId: prev.id,
        action: 'sent',
        summary: `${prev.name}: offer marked as sent${changes.length ? ` (also saved: ${changes.join(', ').slice(0, 300)})` : ''}`,
        eventId: String(prev.id),
      }),
    ]);
    flash(c, 'ok', changes.length ? 'Saved and marked as sent.' : 'Marked as sent.');
  }
  return backTo(c, prev.id, f);
};

export const remove = async (c: Ctx) => {
  const prev = await load(c);
  if (!prev) return c.notFound();
  if (prev.status !== 'draft' && prev.status !== 'sent') {
    flash(c, 'err', 'Only drafts can be deleted.');
    return backTo(c, prev.id);
  }
  const files = await c.env.DB.prepare('SELECT r2_key FROM show_files WHERE event_id = ?').bind(prev.id).all<{ r2_key: string }>();
  // Its promo kit and flyers go with it. Pool ledger lines stay (they're money history; for a draft, locking and
  // unlocking net to zero), just no longer tied to the deleted event.
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM promo_checks WHERE event_id = ?').bind(prev.id),
    c.env.DB.prepare('DELETE FROM promo_links WHERE event_id = ?').bind(prev.id),
    c.env.DB.prepare('DELETE FROM promo WHERE event_id = ?').bind(prev.id),
    c.env.DB.prepare('DELETE FROM show_access WHERE event_id = ?').bind(prev.id),
    c.env.DB.prepare('DELETE FROM show_files WHERE event_id = ?').bind(prev.id),
    c.env.DB.prepare('UPDATE pool_ledger SET event_id = NULL WHERE event_id = ?').bind(prev.id),
    c.env.DB.prepare('DELETE FROM events WHERE id = ?').bind(prev.id),
    logStatement(c.env.DB, {
      actor: who(c),
      tool: TOOL,
      entity: 'event',
      entityId: prev.id,
      action: 'delete',
      summary: `Deleted event: ${prev.name}`,
      oldValue: JSON.stringify(prev).slice(0, 8000),
      eventId: String(prev.id),
    }),
  ]);
  if (c.env.FILES && files.results.length) await c.env.FILES.delete(files.results.map((x) => x.r2_key));
  flash(c, 'ok', `Deleted ${prev.name}.`);
  return c.redirect('/deals', 303);
};

// ---------- Offer letter and statements ----------

// The old printable pages now live in the editor's tabs.
export const letter = (c: Ctx) => c.redirect(`/deals/${c.req.param('id')}?view=letter`, 301);
export const statement = (c: Ctx) => c.redirect(`/deals/${c.req.param('id')}?view=statements`, 301);

