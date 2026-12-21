// Deal Desk editor in the browser: live numbers as you type, tabs, adding and
// removing rows, and a warning before leaving with unsaved changes.
// The math is the same file the server uses: dealmath.js.
import * as M from './dealmath.js';

// React can swap the whole editor for a fresh copy after this file has run: it redraws the page in the
// browser when something (often a browser extension) changed it before React finished loading. The new
// copy has none of the handlers, so typing wouldn't update the numbers and "+ Add" would do nothing.
// So bind whichever editor is on the page now, and again whenever it's replaced.
let bound = null;
function boot() {
  const form = document.getElementById('deal');
  if (form && form !== bound) {
    bound = form;
    try {
      init(form);
    } catch (err) {
      // Say so on the page instead of failing silently, so the problem can be reported.
      console.error(err);
      const note = document.createElement('div');
      note.className = 'flash flash-err';
      note.textContent = `The live numbers and + Add buttons didn’t start (${err && err.message ? err.message : err}). Reload the page; if it happens again, send a screenshot of this.`;
      form.prepend(note);
    }
  }
}
boot();
new MutationObserver(boot).observe(document.body, { childList: true, subtree: true });

// Ask before leaving with unsaved changes. Set up once, whatever editor is on the page.
window.addEventListener('beforeunload', (e) => {
  if (document.documentElement.dataset.dirty && document.getElementById('deal')) e.preventDefault();
});

function init(form) {
  const $ = (sel, el = form) => el.querySelector(sel);
  const $$ = (sel, el = form) => [...el.querySelectorAll(sel)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SHARES = [0.4, 0.6, 0.8, 1];

  // If React had to redraw the page in the browser (a browser extension changing the page can cause that),
  // the blank rows in each <template> end up as real form fields: they'd be saved as empty tiers, costs and
  // backers, and "+ Add" would copy nothing. Put them back inside the template where they belong.
  for (const t of form.querySelectorAll('template[data-tpl]')) {
    while (t.firstChild) t.content.appendChild(t.firstChild);
  }

  // ---------- Read the form into a deal (same rules as the server's readForm) ----------
  function read() {
    const f = new FormData(form);
    const all = (k) => f.getAll(k).map(String);
    const n = M.num;
    const tierNames = all('tiers.name');
    const costNames = all('costs.name');
    const backerNames = all('backers.name');
    return {
      guarantee: n(f.get('guarantee')),
      artist_pct: n(f.get('artist_pct')),
      bonus_at: n(f.get('bonus_at')),
      bonus_amount: n(f.get('bonus_amount')),
      deposit: n(f.get('deposit')),
      ticket_fee_pct: n(f.get('ticket_fee_pct')),
      tax_mode: f.get('tax_mode') === 'included' ? 'included' : 'on_top',
      tax_rate: n(f.get('tax_rate')),
      pool_shares: f.get('pool_shares') === '0' ? 0 : 1,
      capacity: n(f.get('capacity')),
      comps: n(f.get('comps')),
      venue_owes: n(f.get('venue_owes')),
      tiers: tierNames.map((name, i) => ({
        name: name || `Tier ${i + 1}`,
        qty: n(all('tiers.qty')[i]),
        price: n(all('tiers.price')[i]),
        vip: all('tiers.vip')[i] === '1',
        sold: n(all('tiers.sold')[i]),
      })),
      costs: costNames.map((name, i) => ({
        name,
        budget: n(all('costs.budget')[i]),
        actual: n(all('costs.actual')[i]),
      })),
      backers: backerNames.map((name, i) => ({
        name: name || 'New backer',
        pool: all('backers.pool')[i] === '1',
        amount: n(all('backers.amount')[i]),
        kind: all('backers.kind')[i] || 'pro',
        value: n(all('backers.value')[i]),
        max: n(all('backers.max')[i]),
        min: n(all('backers.min')[i]),
        risk: all('backers.risk')[i] === 'first' ? 'first' : 'share',
      })),
    };
  }

  const out = (key) => $$(`[data-out="${key}"]`);
  const setText = (key, v) => out(key).forEach((el) => (el.textContent = v));
  const pill = (level) => (level === 'ok' ? 'p-ok' : level === 'hold' ? 'p-hold' : 'p-bad');

  // ---------- Draw every number ----------
  function draw() {
    const d = read();
    const sell = M.run(d);
    const be = M.breakEven(d);
    const beVip = M.breakEven(d, true);
    const vs = M.versusPoint(d);
    const s = M.settle(d);
    const fund = M.funding(d);
    const beShare = be === null ? 1 : be / Math.max(1, sell.qty);

    setText('profit', M.money(sell.profit));
    out('profit').forEach((el) => (el.dataset.sign = sell.profit < 0 ? 'neg' : ''));
    setText('gross', M.money(sell.gross));
    setText('gross2', M.money(sell.gross));
    setText('net', M.money(sell.net));
    setText('artist', M.money(sell.artist));
    setText('qty', String(sell.qty));
    setText('versus', vs === null ? '—' : M.money(vs));
    setText('bePct', be === null ? 'Never' : M.pct(beShare));
    setText('beText', be === null ? 'A sellout doesn’t cover it' : `Ticket ${be} of ${sell.qty} · ${beVip ?? '—'} with VIP sold out`);
    out('gauge').forEach((el) => {
      el.setAttribute('stroke-dasharray', `${Math.min(1, beShare) * 100} 100`);
      el.setAttribute('stroke', beShare <= 0.6 ? 'var(--accent)' : 'var(--amber)');
    });
    out('health').forEach(
      (el) => (el.innerHTML = M.health(d).map((h) => `<li><span class="tag ${pill(h.level)}">${esc(h.tag)}</span><span class="check-text"><b>${esc(h.title)}</b><span>${esc(h.text)}</span></span></li>`).join('')),
    );
    setText('costTotal', M.money(sell.fixedCost));
    setText('costTotal2', M.money(sell.fixedCost));

    const profits = SHARES.map((f) => M.profitAtShare(d, f));
    const max = Math.max(1, ...profits.map(Math.abs));
    out('bars').forEach(
      (el) =>
        (el.innerHTML = profits
          .map(
            (p, i) =>
              `<div class="bar-col"><span class="num bar-v${p < 0 ? ' neg' : ''}">${M.money(p)}</span><div class="bar${p < 0 ? ' neg' : i === 3 ? ' on' : ''}" style="height:${(Math.abs(p) / max) * 82}%"></div></div>`,
          )
          .join('')),
    );

    // Tier and cost rows: gross per row, and mirror names into the settlement tables.
    $$('[data-rows="tier"] [data-row]').forEach((row, i) => {
      const t = d.tiers[i];
      if (t) row.querySelector('[data-out="tierGross"]').textContent = M.money(t.qty * t.price);
    });
    $$('[data-rows="sold"] [data-row]').forEach((row, i) => {
      const t = d.tiers[i];
      if (!t) return;
      row.querySelector('[data-out="soldName"]').textContent = t.name;
      row.querySelector('[data-out="soldOf"]').textContent = String(t.qty);
      row.querySelector('[data-out="soldGross"]').textContent = M.money(t.sold * t.price);
    });
    $$('[data-rows="actual"] [data-row]').forEach((row, i) => {
      const c = d.costs[i];
      if (c) row.querySelector('[data-out="actualName"]').textContent = c.name || 'New cost';
    });

    // Settlement.
    setText('due', M.money(s.due));
    setText('sProfitPill', `${M.money(s.profit)} profit`);
    const total = d.tiers.reduce((a, t) => a + t.qty, 0);
    const steps = [
      ['Tickets sold', `${s.qty} of ${total}${d.comps ? ` · ${d.comps} comps` : ''}`],
      ['Gross', M.money(s.gross)],
      ...(s.tax ? [['Sales tax', M.money(-s.tax)]] : []),
      ['Expenses', M.money(-s.cost)],
      ['Net', M.money(s.net), true],
      [`Artist (${s.usesPct ? `${d.artist_pct}% of net` : 'guarantee'}${s.bonus ? ' + bonus' : ''})`, M.money(s.artist)],
      ['Deposit already paid', M.money(-d.deposit)],
      ...(s.venueOwes ? [['Venue balance', M.money(s.venueOwes)]] : []),
      ['Profit after the artist', M.money(s.profit), true],
    ];
    out('steps').forEach(
      (el) =>
        (el.innerHTML = steps
          .map(([l, v, b]) => `<div class="row"><span class="muted">${esc(l)}</span><span class="num${b ? ' strong' : ''}">${esc(v)}</span></div>`)
          .join('')),
    );
    const pmax = Math.max(1, ...s.payouts.map((p) => p.total));
    out('payouts').forEach(
      (el) =>
        (el.innerHTML = d.backers
          .map((b, i) => {
            const t = s.payouts[i]?.total ?? 0;
            return `<div class="row"><span class="who"><span class="av">${esc(b.name.slice(0, 2).toUpperCase())}</span><span>${esc(b.name)}<small>${esc(
              M.dealShort(b, !!d.pool_shares),
            )} · ${M.money(b.amount)} in</small></span></span><b class="num">${M.money(t)}</b></div><div class="track"><b style="width:${(t / pmax) * 100}%;${
              b.pool ? '' : 'background:var(--line2)'
            }"></b></div>`;
          })
          .join('')),
    );

    // Pool and backers.
    setText('fundNeeded', M.money(fund.needed));
    setText('fundCovered', M.money(fund.covered));
    setText('fundMissing', M.money(fund.missing));
    $$('[data-rows="backer"] [data-row="backer"]').forEach((card, i) => {
      const b = d.backers[i];
      if (!b) return;
      card.querySelector('[data-out="backerTitle"]').textContent = b.pool ? 'SOC Fund' : b.name;
      card.querySelector('[data-out="backerSentence"]').textContent = M.dealSentence(b, !!d.pool_shares);
      const label = card.querySelector('[data-out="valueLabel"]');
      if (label) label.textContent = b.kind === 'flat' ? 'Bonus ($)' : b.kind === 'fixed' ? 'Return on money in (%)' : 'Their % of profit';
      card.querySelectorAll('[data-show-kind]').forEach((el) => (el.hidden = !el.dataset.showKind.split(' ').includes(b.kind)));
    });
    const cols = profits.map((p) => M.waterfall(d, p));
    out('whatif').forEach(
      (el) =>
        (el.innerHTML = d.backers
          .map(
            (b, i) =>
              `<tr><th scope="row">${esc(b.name)}</th><td data-label="Puts in" class="r num">${M.money(b.amount)}</td>${SHARES.map((f, k) => {
                const v = cols[k][i]?.total ?? 0;
                return `<td data-label="${M.pct(f)} sold" class="r num${v < b.amount ? ' neg' : ''}">${M.money(v)}</td>`;
              }).join('')}</tr>`,
          )
          .join('')),
    );
  }

  // ---------- Tabs without a page load ----------
  const viewInput = $('[data-view-input]');
  function show(view) {
    $$('[data-view-panel]').forEach((p) => (p.hidden = p.dataset.viewPanel !== view));
    $$('[data-view-tab]').forEach((a) => {
      const on = a.dataset.viewTab === view;
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
      const dot = a.querySelector('.dot');
      if (on && !dot) a.insertAdjacentHTML('afterbegin', '<span class="dot"></span>');
      if (!on && dot) dot.remove();
    });
    if (viewInput) viewInput.value = view;
    if (view === 'letter' || view === 'statements') refreshDoc(view);
  }

  // ---------- Offer letter and statements ----------
  // They show what's saved. With unsaved changes, ask the server to draw them from the form as it
  // is now (nothing is stored), so the letter always matches what's on screen.
  const docNotes = {};
  async function refreshDoc(view) {
    const slot = $(`[data-doc-slot="${view}"]`);
    const note = slot?.closest('[data-view-panel]')?.querySelector('[data-doc-note]');
    if (!slot) return;
    if (note && !(view in docNotes)) docNotes[view] = note.textContent;
    if (!document.documentElement.dataset.dirty) {
      if (note) note.textContent = docNotes[view];
      return;
    }
    slot.setAttribute('aria-busy', 'true');
    try {
      const res = await fetch(`/deals/${form.action.match(/deals\/(\d+)/)[1]}/preview/${view}`, { method: 'POST', body: new FormData(form) });
      if (res.ok) {
        slot.innerHTML = await res.text();
        if (note) note.textContent = 'Showing your unsaved changes. Save before you send it.';
      }
    } catch {}
    slot.removeAttribute('aria-busy');
  }
  $$('[data-view-tab]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      show(a.dataset.viewTab);
      history.replaceState(null, '', a.dataset.viewTab === 'offer' ? location.pathname : `?view=${a.dataset.viewTab}`);
    }),
  );

  // ---------- Add and remove rows ----------
  // A ticket tier has a row on Offer and a matching row on Settlement; so does a cost.
  const pairs = { tier: 'sold', cost: 'actual' };
  // A template's row is normally in .content. If React had to redraw the page in the browser (a browser
  // extension changing the page can cause that), the row sits directly inside <template> instead. Take either.
  const tpl = (name) => {
    const t = $(`template[data-tpl="${name}"]`);
    const src = t.content.childNodes.length ? t.content : t;
    const out = document.createDocumentFragment();
    src.childNodes.forEach((n) => out.appendChild(document.importNode(n, true)));
    return out;
  };
  $$('[data-add]').forEach((b) =>
    b.addEventListener('click', () => {
      const kind = b.dataset.add;
      $(`[data-rows="${kind}"]`).appendChild(tpl(kind));
      if (pairs[kind]) $(`[data-rows="${pairs[kind]}"]`)?.appendChild(tpl(pairs[kind]));
      changed();
      const rows = $$(`[data-rows="${kind}"] [data-row="${kind}"]`);
      rows[rows.length - 1]?.querySelector('input:not([type=hidden])')?.focus();
    }),
  );
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-remove]');
    if (!b) return;
    const kind = b.dataset.remove;
    const row = b.closest('[data-row]');
    const i = $$(`[data-rows="${kind}"] [data-row="${kind}"]`).indexOf(row);
    row.remove();
    if (pairs[kind]) $$(`[data-rows="${pairs[kind]}"] [data-row]`)[i]?.remove();
    changed();
  });

  // ---------- Unsaved changes ----------
  // <html data-dirty> tells app.js to ask before a link leaves the page.
  const root = document.documentElement;
  const note = $('[data-dirty-note]');
  function markDirty() {
    if (root.dataset.dirty) return;
    root.dataset.dirty = '1';
    if (note) note.textContent = 'Unsaved changes';
    $('[data-savebar]')?.classList.add('dirty');
  }
  function changed() {
    draw();
    markDirty();
  }
  form.addEventListener('input', changed);
  form.addEventListener('change', changed);
  form.addEventListener('submit', () => delete root.dataset.dirty);
  // The save didn't go through (no signal, or the server said no): the changes are still unsaved.
  form.addEventListener('soc:save-failed', markDirty);

  draw();
}
