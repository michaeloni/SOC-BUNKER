/** @jsxImportSource hono/jsx */
// Deal Desk routes: the event list, the editor, locking, settling, letters,
// statements and the pool ledger. Owners and crew can use it.

import { Hono } from 'hono';
import type { Context } from 'hono';
import type { AppEnv } from '../lib/types';
import { requireCap } from '../lib/auth';
import { render, flash, takeFlash } from '../lib/page';
import { logStatement } from '../lib/db';
import { FlashBanner } from '../views/parts';
import { poolBalance } from '../../lib/data/deals';
import * as M from '../../public/js/dealmath.js';
import {
  STATUS_INFO,
  getDeal,
  readForm,
  updateStatement,
  insertStatement,
  diffSummary,
  newDealDefaults,
  blankDeal,
  defaultPool,
  DEFAULT_COSTS,
  OFFER_FIELDS,
  type Deal,
  type EventRow,
} from './store';
import { lucySample } from './sample';
import { Editor, fmtDate, type View } from './editor';
import { showTrail } from '../shows';
import { LetterDoc, letterEmail, StatementsDoc } from './print';

const deals = new Hono<AppEnv>();
deals.use('*', requireCap('tools'));

const TOOL = 'deal-desk';
const VIEWS: View[] = ['offer', 'settle', 'backers', 'letter', 'statements'];
const isOwner = (c: Context<AppEnv>) => c.get('user').role === 'owner';
const who = (c: Context<AppEnv>) => c.get('user').email;

const editorHelp = {
  title: 'Deal Desk',
  guide: '/help/deal-desk/build-an-offer',
  body: (
    <>
      <p>
        <b>Offer</b>: the show, the venue, the tickets and the artist deal. The numbers at the top update as you type.
      </p>
      <p>
        <b>Settlement</b>: on the night, enter tickets sold and what each cost really was. It tells you what to pay the
        artist and who gets what.
      </p>
      <p>
        <b>Pool and backers</b>: who puts money in and what they get back. Each backer can have their own deal.
      </p>
      <p>
        Nothing is saved until you press <b>Save</b>. <b>Lock offer</b> freezes the deal terms once the artist agrees.
      </p>
      <p>
        <a href="/help/deal-desk/health-checks">What the health checks mean</a> ·{' '}
        <a href="/help/deal-desk/math">How the math works</a>
      </p>
    </>
  ),
};

deals.post('/new', async (c) => {
  const d = blankDeal(await newDealDefaults(c.env.DB));
  const r = await insertStatement(c.env.DB, d, who(c)).run();
  const id = r.meta.last_row_id;
  await logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'event', entityId: id, action: 'create', summary: 'Started a new event', eventId: String(id) }).run();
  return c.redirect(`/deals/${id}`, 303);
});

deals.post('/sample', async (c) => {
  const existing = await c.env.DB.prepare('SELECT id FROM events WHERE is_sample = 1 LIMIT 1').first<{ id: number }>();
  if (existing) return c.redirect(`/deals/${existing.id}`, 303);
  const r = await insertStatement(c.env.DB, lucySample() as unknown as Deal, who(c), true).run();
  const id = r.meta.last_row_id;
  await logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'event', entityId: id, action: 'create', summary: 'Loaded the practice event', eventId: String(id) }).run();
  return c.redirect(`/deals/${id}`, 303);
});

// ---------- Pool ledger ----------

function ledgerStatement(db: D1Database, e: { eventId: number | null; label: string; detail?: string; amount: number; kind: string; by: string }) {
  return db
    .prepare('INSERT INTO pool_ledger (event_id, label, detail, amount, kind, created_by) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(e.eventId, e.label, e.detail ?? '', Math.round(e.amount * 100) / 100, e.kind, e.by);
}

deals.post('/pool/entry', async (c) => {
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
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'pool', action: 'add', summary: `Pool ledger: ${label} ${M.money2(amount)}` }),
  ]);
  flash(c, 'ok', 'Added to the ledger.');
  return c.redirect('/deals/pool', 303);
});

// ---------- One event ----------

async function load(c: Context<AppEnv>): Promise<Deal | null> {
  const id = Number(c.req.param('id'));
  return Number.isInteger(id) ? getDeal(c.env.DB, id) : null;
}

deals.get('/:id{[0-9]+}', async (c) => {
  const d = await load(c);
  if (!d) return c.notFound();
  const q = c.req.query('view') as View;
  const view = VIEWS.includes(q) ? q : 'offer';
  return render(
    c,
    { title: d.name || 'Untitled event', nav: 'deal-desk', help: editorHelp, scripts: ['/js/deals.js'] },
    <>
      {await showTrail(c.env.DB, d.id, 'deal')}
      <FlashBanner flash={takeFlash(c)} />
      <Editor
        d={d}
        view={view}
        canUnlock={isOwner(c)}
        letter={<LetterDoc d={d} org={c.env.ORG_NAME} email={letterEmail(d, c.env.ORG_NAME)} />}
        statements={<StatementsDoc d={d} org={c.env.ORG_NAME} />}
      />
      {(d.status === 'draft' || d.status === 'sent') && (
        <details class="card danger-zone">
          <summary>Delete this event</summary>
          <form method="post" action={`/deals/${d.id}/delete`} class="btns mt">
            <p class="faint">Only drafts can be deleted. The change log keeps a note that it existed.</p>
            <button class="btn danger" type="submit" data-confirm="Delete this event? This can’t be undone." data-confirm-ok="Delete" data-danger>
              Delete event
            </button>
          </form>
        </details>
      )}
    </>,
  );
});

/** Applies the posted form to a deal, keeping whatever is frozen. */
function applyForm(f: FormData, prev: Deal): Deal {
  const next = readForm(f, prev);
  if (prev.status === 'locked') {
    for (const k of OFFER_FIELDS) (next as any)[k] = prev[k];
    // Ticket tiers are part of the offer: only the sold counts can change.
    next.tiers = prev.tiers.map((t, i) => ({ ...t, sold: next.tiers[i]?.sold ?? t.sold }));
    // Budgets are frozen; actual costs, who paid and receipts can change. New costs start with no budget.
    next.costs = next.costs.map((c, i) => (i < prev.costs.length ? { ...c, name: prev.costs[i].name, budget: prev.costs[i].budget } : { ...c, budget: 0 }));
  }
  return next;
}

function backTo(c: Context<AppEnv>, id: number, f?: FormData) {
  const v = String(f?.get('view') ?? '');
  return c.redirect(`/deals/${id}${VIEWS.includes(v as View) && v !== 'offer' ? `?view=${v}` : ''}`, 303);
}

deals.post('/:id{[0-9]+}/save', async (c) => {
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
});

deals.post('/:id{[0-9]+}/lock', async (c) => {
  const prev = await load(c);
  if (!prev) return c.notFound();
  const f = await c.req.formData();
  if (prev.status !== 'draft' && prev.status !== 'sent') {
    flash(c, 'err', 'Only a draft or sent offer can be locked.');
    return backTo(c, prev.id, f);
  }
  const d = applyForm(f, prev);
  const problems: string[] = [];
  if (!d.tiers.some((t) => t.qty > 0 && t.price > 0)) problems.push('add at least one ticket tier with a quantity and price');
  if (!d.guarantee && !d.artist_pct) problems.push('set a guarantee or an artist %');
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
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'event', entityId: prev.id, action: 'lock', summary: `${d.name}: offer locked (${M.money(d.guarantee)} vs ${d.artist_pct}%)`, eventId: String(prev.id) }),
  ];
  if (pool > 0) stmts.push(ledgerStatement(c.env.DB, { eventId: prev.id, label: 'Pool money into the event', detail: d.name, amount: -pool, kind: 'funding', by: who(c) }));
  await c.env.DB.batch(stmts);
  flash(c, 'ok', `Offer locked.${pool > 0 ? ` ${M.money(pool)} from the pool is recorded in the ledger.` : ''}`);
  return backTo(c, prev.id, f);
});

deals.post('/:id{[0-9]+}/unlock', async (c) => {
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
});

function lockedPool(d: Deal): number {
  try {
    const snap = JSON.parse(d.locked_json ?? '{}');
    return (snap.backers ?? []).find((b: any) => b.pool)?.amount ?? 0;
  } catch {
    return 0;
  }
}

deals.post('/:id{[0-9]+}/settle', async (c) => {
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
    ledgerStatement(c.env.DB, { eventId: prev.id, label: 'Settlement: back to the pool', detail: d.name, amount: poolBack, kind: 'settlement', by: who(c) }),
    logStatement(c.env.DB, { actor: who(c), tool: TOOL, entity: 'event', entityId: prev.id, action: 'settle', summary: `${d.name}: settled, profit ${M.money(s.profit)}, artist due ${M.money(s.due)}`, eventId: String(prev.id) }),
  ]);
  flash(c, 'ok', `Settled. ${M.money(poolBack)} back to the pool is recorded in the ledger.`);
  return c.redirect(`/deals/${prev.id}?view=settle`, 303);
});

deals.post('/:id{[0-9]+}/reopen', async (c) => {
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
});

deals.post('/:id{[0-9]+}/sent', async (c) => {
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
});

deals.post('/:id{[0-9]+}/delete', async (c) => {
  const prev = await load(c);
  if (!prev) return c.notFound();
  if (prev.status !== 'draft' && prev.status !== 'sent') {
    flash(c, 'err', 'Only drafts can be deleted.');
    return backTo(c, prev.id);
  }
  await c.env.DB.batch([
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
  flash(c, 'ok', `Deleted ${prev.name}.`);
  return c.redirect('/deals', 303);
});

// ---------- Offer letter and statements ----------

// The old printable pages now live in the editor's tabs.
deals.get('/:id{[0-9]+}/letter', (c) => c.redirect(`/deals/${c.req.param('id')}?view=letter`, 301));
deals.get('/:id{[0-9]+}/statement', (c) => c.redirect(`/deals/${c.req.param('id')}?view=statements`, 301));

/** The letter or statements drawn from what's in the form right now, saved or not (nothing is stored). */
deals.post('/:id{[0-9]+}/preview/:doc{letter|statements}', async (c) => {
  const prev = await load(c);
  if (!prev) return c.notFound();
  const d = prev.status === 'settled' || prev.status === 'cancelled' ? prev : applyForm(await c.req.formData(), prev);
  const org = c.env.ORG_NAME;
  return c.html(c.req.param('doc') === 'letter' ? <LetterDoc d={d} org={org} email={letterEmail(d, org)} /> : <StatementsDoc d={d} org={org} />);
});

export default deals;
