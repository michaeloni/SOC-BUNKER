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

  // Partner splits come from the page (they're set on the show card, not in this form).
  let PARTNERS = [];
  try {
    PARTNERS = JSON.parse(document.getElementById('deal-partners')?.textContent || '[]');
  } catch {}

  // ---------- Read the form into a deal (same rules as the server's readForm) ----------
  function read() {
    const f = new FormData(form);
    const all = (k) => f.getAll(k).map(String);
    const n = M.num;
    const tierNames = all('tiers.name');
    const costNames = all('costs.name');
    const backerNames = all('backers.name');
    const artistNames = all('artists.name');
    return {
      artists: artistNames.map((name, i) => {
        const pay = all('artists.pay')[i] === 'flat' ? 'flat' : 'vs';
        return {
          name,
          role: all('artists.role')[i] || 'headliner',
          pay,
          fee: n(all('artists.fee')[i]),
          pct: pay === 'flat' ? 0 : n(all('artists.pct')[i]),
          bonus_at: pay === 'flat' ? 0 : n(all('artists.bonus_at')[i]),
          bonus_amount: pay === 'flat' ? 0 : n(all('artists.bonus_amount')[i]),
          deposit: n(all('artists.deposit')[i]),
        };
      }),
      ticket_fee_pct: n(f.get('ticket_fee_pct')),
      venue_door_pct: n(f.get('venue_door_pct')),
      tax_mode: f.get('tax_mode') === 'included' ? 'included' : 'on_top',
      tax_rate: n(f.get('tax_rate')),
      pool_shares: f.get('pool_shares') === '0' ? 0 : 1,
      capacity: n(f.get('capacity')),
      comps: n(f.get('comps')),
      venue_owes: n(f.get('venue_owes')),
      partners: PARTNERS,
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
    const bev = M.breakEvenView(d, be, beVip, sell.qty);
    const beShare = bev.share;

    setText('profit', M.money(sell.profit));
    out('profit').forEach((el) => (el.dataset.sign = sell.profit < 0 ? 'neg' : ''));
    setText('gross', M.money(sell.gross));
    setText('gross2', M.money(sell.gross));
    setText('net', M.money(sell.net));
    setText('artist', M.money(sell.artist));
    setText('qty', String(sell.qty));
    setText('versus', vs === null ? '—' : M.money(vs));
    setText('bePct', bev.value);
    setText('beText', bev.text);
    out('gauge').forEach((el) => {
      // A long gap so the dash pattern never repeats at the far end, and no arc at all at 0
      // (round caps would otherwise draw a dot at each end).
      el.setAttribute('stroke-dasharray', `${Math.min(1, beShare) * 100} 1000`);
      el.setAttribute('stroke-opacity', beShare > 0 ? '1' : '0');
      el.setAttribute('stroke', beShare <= 0.6 ? 'var(--accent)' : 'var(--amber)');
    });
    out('health').forEach(
      (el) => (el.innerHTML = M.health(d).map((h) => `<li><span class="tag ${pill(h.level)}">${esc(h.tag)}</span><span class="check-text"><b>${esc(h.title)}</b><span>${esc(h.text)}</span></span></li>`).join('')),
    );
    setText('costTotal', M.money(sell.fixedCost));
    setText('costTotal2', M.money(sell.fixedCost));

    // Artists: each row's pay at a sellout, and the totals.
    const rows = $$('[data-rows="artist"] [data-row="artist"]');
    rows.forEach((row, i) => {
      const a = d.artists[i];
      const r = sell.artists[i];
      if (!a || !r) return;
      row.querySelectorAll('[data-show-pay]').forEach((el) => (el.hidden = el.dataset.showPay !== a.pay));
      const fl = row.querySelector('[data-out="feeLabel"]');
      if (fl) fl.textContent = a.pay === 'flat' ? 'Fee' : 'Guarantee';
      const vp = a.pay === 'flat' || !a.fee ? null : M.versusPoint(d, i);
      const say = row.querySelector('[data-out="artistSay"]');
      if (say)
        say.innerHTML =
          a.pay === 'flat'
            ? `Gets <b>${M.money(r.pay)}</b> whatever sells.`
            : `At a sellout: <b>${M.money(r.pay)}</b> (${!a.fee ? `${a.pct}% of net` : r.usesPct ? `${a.pct}% of net beats the ${M.money(a.fee)} guarantee` : 'the guarantee'}${r.bonus ? `, plus the ${M.money(r.bonus)} bonus` : ''}).${vp !== null ? ` The % starts paying at ${M.money(vp)} of ticket sales.` : ''}`;
      // The header: billing number, name, role badge, and what they get at a sellout.
      const lead = M.leadIndex(d);
      const top = a.role === 'headliner' || a.role === 'co';
      if (i === lead) row.dataset.lead = 'true';
      else delete row.dataset.lead;
      if (top) row.dataset.top = 'true';
      else delete row.dataset.top;
      const set = (k, v) => {
        const el = row.querySelector(`[data-out="${k}"]`);
        if (el) el.textContent = v;
      };
      set('artistNo', String(i + 1));
      set('artistName', a.name.trim() || 'New artist');
      set('artistPay', M.money(r.pay));
      set('artistPayNote', a.pay === 'flat' ? 'flat fee' : 'at a sellout');
      const rp = row.querySelector('[data-out="artistRole"]');
      if (rp) {
        rp.textContent = (M.ROLES.find(([v]) => v === a.role) || [, 'Headliner'])[1];
        rp.className = `pill ${top ? 'p-ok' : 'p-out'}`;
      }
      // There is always at least one artist.
      const x = row.querySelector('[data-remove="artist"]');
      if (x) x.hidden = rows.length < 2;
    });
    setText('artistsTotal', M.money(sell.artist));
    setText('artistsDeposits', M.money(M.deposits(d)));
    setText('artistsLeft', M.money(sell.profit));
    out('artistsWarn').forEach((el) => (el.hidden = sell.artist <= sell.net));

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
    const al = M.artistLines(d, s);
    const total = d.tiers.reduce((a, t) => a + t.qty, 0);
    const steps = [
      ['Tickets sold', `${s.qty} of ${total}${d.comps ? ` · ${d.comps} comps` : ''}`],
      ['Gross', M.money(s.gross)],
      ...(s.tax ? [['Sales tax', M.money(-s.tax)]] : []),
      ['Expenses', M.money(-s.cost)],
      ['Net', M.money(s.net), true],
      ...al.lines.map(([l, v]) => [l, M.money(v)]),
      [al.deposit[0], M.money(al.deposit[1])],
      ...(s.venueOwes ? [['Venue balance', M.money(s.venueOwes)]] : []),
      [al.profitLabel, M.money(s.profit), true],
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
          .join('') +
          (s.partnerTotal > 0 ? `<div class="row"><span class="muted">Partners, out of the SOC Fund’s share</span><b class="num">${M.money(s.partnerTotal)}</b></div>` : '')),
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
    const cols = profits.map((p) => M.payouts(d, p));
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
        if (view === 'letter') pickLetter();
        if (note) note.textContent = 'Showing your unsaved changes. Save before you send it.';
      }
    } catch {}
    slot.removeAttribute('aria-busy');
  }
  // A deal with several artists has one letter each: show the one picked, and point Copy and Email at it.
  function pickLetter() {
    const pick = $('[data-letter-pick]');
    if (!pick) return;
    const i = pick.value;
    $$('[data-doc-slot="letter"] [data-doc="letter"]').forEach((el) => (el.hidden = el.dataset.artist !== i));
    const copy = $('[data-letter-copy]');
    if (copy) copy.dataset.copy = `#offer-email-${i}`;
    $$('[data-letter-mail]').forEach((el) => (el.hidden = el.dataset.letterMail !== i));
  }
  form.addEventListener('change', (e) => {
    if (e.target.matches?.('[data-letter-pick]')) pickLetter();
  });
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
  // Picking which artist's letter to look at changes nothing in the deal.
  const notPick = (e) => !e.target.matches?.('[data-letter-pick]');
  form.addEventListener('input', (e) => notPick(e) && changed());
  form.addEventListener('change', (e) => notPick(e) && changed());
  form.addEventListener('submit', () => delete root.dataset.dirty);
  // The save didn't go through (no signal, or the server said no): the changes are still unsaved.
  form.addEventListener('soc:save-failed', markDirty);

  fillFromContacts();
  draw();

  // ---------- Fill in from Contacts ----------
  // Venue details, the artist's agent and a backer's last terms. Rules:
  //  * only empty boxes are filled (a capacity of 0 counts as empty); anything already typed is kept, and a
  //    "Use saved details" button is offered instead;
  //  * a locked or settled deal is never filled in;
  //  * nothing is saved until Save, and each fill can be undone;
  //  * money terms (a backer's) only change when you press the button.
  function fillFromContacts() {
    const holder = $('[data-lookup]');
    if (!holder) return;
    let L;
    try {
      L = JSON.parse(holder.dataset.lookup);
    } catch {
      return;
    }
    const status = form.dataset.status;
    const frozen = status === 'locked' || status === 'settled';
    const key = (v) => String(v ?? '').trim().toLowerCase();
    const field = (name, scope = form) => scope.querySelector(`[name="${name}"]`);
    const isEmpty = (el) => !el.value.trim() || (el.name === 'capacity' && Number(el.value) === 0);
    const setVal = (el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const btn = (label, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn sm';
      b.textContent = label;
      b.addEventListener('click', onClick);
      return b;
    };
    const say = (note, parts) => {
      if (!note) return;
      note.replaceChildren(...parts.filter(Boolean).map((x) => (typeof x === 'string' ? document.createTextNode(x) : x)));
      note.hidden = parts.length === 0;
    };
    const link = (href, text) => {
      const a = document.createElement('a');
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = text;
      return a;
    };
    // Fill a set of {field: value} pairs: empty boxes now; differing ones only on "Use saved details".
    // Returns what it did, so the note can offer Undo.
    function apply(pairs, scope, force) {
      const before = [];
      const differ = [];
      for (const [name, v] of pairs) {
        const el = field(name, scope);
        if (!el || el.readOnly || el.disabled || v === '' || v === 0 || v == null) continue;
        if (String(el.value).trim() === String(v)) continue;
        if (force || isEmpty(el)) {
          before.push([el, el.value]);
          setVal(el, v);
        } else differ.push(name);
      }
      return { before, differ };
    }
    const undoBtn = (before, note) =>
      btn('Undo', () => {
        for (const [el, v] of before) setVal(el, v);
        say(note, []);
      });
    const LABEL = { venue_address: 'address', capacity: 'capacity', venue_terms: 'terms', 'artists.agent_name': 'agent', 'artists.agent_email': 'agent email' };
    const listOf = (names) => names.map((n) => LABEL[n] || n).join(', ');

    async function quickAdd(data, note, done) {
      const body = new FormData();
      for (const [k, v] of Object.entries(data)) body.append(k, v);
      say(note, ['Adding…']);
      try {
        const r = await fetch('/contacts/quick', { method: 'POST', body, credentials: 'same-origin', headers: { 'X-Requested-With': 'fetch' } });
        const j = await r.json();
        if (!j.ok) throw new Error(j.error || 'not saved');
        done(j);
        say(note, [`${j.existed ? 'Already in Contacts: ' : 'Added to Contacts: '}`, link(`/contacts/${j.id}`, j.name)]);
      } catch (e) {
        say(note, [`Couldn’t add to Contacts (${e.message}). Your deal is unchanged.`]);
      }
    }

    // ---- Venue ----
    const venueNote = $('[data-fill-note="venue"]');
    const VENUE_FIELDS = ['venue_address', 'capacity', 'venue_terms'];
    function venue(fromTyping) {
      const el = field('venue_name');
      if (!el || frozen) return say(venueNote, []);
      const name = el.value.trim();
      if (!name) return say(venueNote, []);
      const v = L.venues.find((x) => key(x.name) === key(name));
      if (v) {
        const pairs = [['venue_address', v.address], ['capacity', v.capacity], ['venue_terms', v.terms]];
        // On page load nothing is filled; it only points out saved details that differ.
        const { before, differ } = fromTyping ? apply(pairs, form, false) : { before: [], differ: [] };
        const parts = [];
        if (before.length) parts.push(`Filled in ${listOf(before.map(([e]) => e.name))} from Contacts. `, undoBtn(before, venueNote));
        if (differ.length)
          parts.push(
            `${parts.length ? ' ' : ''}${v.name}’s saved ${listOf(differ)} ${differ.length > 1 ? 'are' : 'is'} different. `,
            btn('Use saved details', () => {
              const r = apply(pairs, form, true);
              say(venueNote, [`Used ${v.name}’s saved details. `, undoBtn(r.before, venueNote)]);
            }),
          );
        return say(venueNote, parts);
      }
      if (!fromTyping) return say(venueNote, []);
      say(venueNote, [
        `${name} isn’t in Contacts yet. `,
        btn('Add to Contacts', () =>
          quickAdd(
            {
              name,
              kind: 'venue',
              address: field('venue_address')?.value ?? '',
              capacity: field('capacity')?.value ?? '',
              usual_terms: field('venue_terms')?.value ?? '',
              city: (field('city')?.value ?? '').split(',')[0].trim(),
            },
            venueNote,
            () => {
              L.venues.push({ name, address: field('venue_address')?.value ?? '', capacity: Number(field('capacity')?.value) || 0, terms: field('venue_terms')?.value ?? '' });
              addOption('venue-list', name);
            },
          ),
        ),
        ' It saves the name, address, capacity and terms you’ve typed.',
      ]);
    }

    // ---- Artist → agent (each artist row has its own) ----
    // Everyone in Contacts who represents this artist: agents (last talked to first), or managers if there's no agent.
    function agentsFor(artist) {
      const k = key(artist);
      if (!k) return [];
      const all = L.agents.filter((a) => a.covers.some((c) => key(c) === k));
      const agents = all.filter((a) => a.kind === 'agent');
      return agents.length ? agents : all;
    }
    const agentPairs = (a) => [['artists.agent_name', a.name], ['artists.agent_email', a.email]];
    function agent(row, fromTyping, changedName) {
      if (!row) return;
      const note = row.querySelector('[data-fill-note="agent"]');
      const artistEl = field('artists.name', row);
      if (!artistEl || frozen) return say(note, []);
      const artist = artistEl.value.trim();
      // Typing an agent's name that's in Contacts fills their email.
      if (changedName === 'agent_name') {
        const a = L.agents.find((x) => key(x.name) === key(field('artists.agent_name', row).value));
        if (a && a.email) {
          const { before } = apply([['artists.agent_email', a.email]], row, false);
          if (before.length) return say(note, [`Filled in ${a.name}’s email from Contacts. `, undoBtn(before, note)]);
        }
        return;
      }
      if (!artist) return say(note, []);
      const list = agentsFor(artist);
      // More than one agent for this artist: offer each as a button instead of picking for you.
      if (list.length > 1) {
        const cur = key(field('artists.agent_name', row).value);
        const picked = list.find((x) => key(x.name) === cur);
        const others = list.filter((x) => x !== picked);
        const names = listOf(others.map((x) => x.name));
        const parts = [picked ? `${names} ${others.length > 1 ? 'also represent' : 'also represents'} ${artist}. ` : `Contacts has ${list.length} agents for ${artist}. Pick one: `];
        for (const x of others)
          parts.push(
            btn(picked ? `Use ${x.name}` : x.name, () => {
              const r = apply(agentPairs(x), row, true);
              say(note, [`Used ${x.name}’s details. `, undoBtn(r.before, note)]);
            }),
          );
        return say(note, parts);
      }
      const a = list[0];
      if (a) {
        const pairs = agentPairs(a);
        const { before, differ } = fromTyping ? apply(pairs, row, false) : { before: [], differ: [] };
        const parts = [];
        if (before.length) parts.push(`Filled in ${listOf(before.map(([e]) => e.name))} from Contacts (${a.name} represents ${artist}). `, undoBtn(before, note));
        if (differ.length)
          parts.push(
            `${parts.length ? ' ' : ''}Contacts has ${a.name} as ${artist}’s agent. `,
            btn('Use saved details', () => {
              const r = apply(pairs, row, true);
              say(note, [`Used ${a.name}’s details. `, undoBtn(r.before, note)]);
            }),
          );
        return say(note, parts);
      }
      if (!fromTyping) return say(note, []);
      say(note, [
        `No agent saved for ${artist}. Type their name and email, then `,
        btn('Add agent to Contacts', () => {
          const n = field('artists.agent_name', row)?.value.trim();
          if (!n) return say(note, [`Type the agent’s name in the Agent box first.`]);
          const email = field('artists.agent_email', row)?.value.trim() ?? '';
          quickAdd({ name: n, kind: 'agent', email, covers: artist }, note, () => {
            L.agents.push({ name: n, email, kind: 'agent', covers: [artist] });
            addOption('agent-list', n);
          });
        }),
      ]);
    }

    // ---- Backers: last terms ----
    const TERMS = ['kind', 'value', 'max', 'min', 'risk'];
    function backer(card) {
      const note = card.querySelector('[data-fill-note="backer"]');
      const nameEl = card.querySelector('[name="backers.name"]');
      if (!note || !nameEl || status === 'settled' || nameEl.readOnly) return;
      const t = L.lastTerms[key(nameEl.value)];
      if (!t) return say(note, []);
      const els = Object.fromEntries(TERMS.map((k) => [k, card.querySelector(`[name="backers.${k}"]`)]));
      if (TERMS.some((k) => !els[k] || els[k].disabled || els[k].readOnly)) return say(note, []);
      const same = TERMS.every((k) => (k === 'kind' || k === 'risk' ? els[k].value === String(t[k]) : Number(els[k].value) === Number(t[k])));
      if (same) return say(note, []);
      const label = M.dealShort({ ...t, name: nameEl.value, pool: false }, false);
      say(note, [
        `Last time (${t.from}): ${label}. `,
        btn('Use last terms', () => {
          const before = TERMS.map((k) => [els[k], els[k].value]);
          for (const k of TERMS) setVal(els[k], t[k]);
          for (const k of ['kind', 'risk']) els[k].dispatchEvent(new Event('change', { bubbles: true }));
          say(note, [`Used ${nameEl.value.trim()}’s last terms. `, undoBtn(before, note)]);
        }),
      ]);
    }

    function addOption(listId, value) {
      const dl = document.getElementById(listId);
      if (!dl || [...dl.options].some((o) => key(o.value) === key(value))) return;
      const o = document.createElement('option');
      o.value = value;
      dl.appendChild(o);
    }

    // Typing: fill when the box matches a saved name exactly (a pick from the suggestions does), and
    // offer "Add to Contacts" once you leave a box with a new name.
    const exact = (name) =>
      name === 'venue_name' ? (v) => L.venues.some((x) => key(x.name) === key(v)) : name === 'artists.name' ? (v) => agentsFor(v).length > 0 : () => false;
    // Each box is handled once per value: leaving the box (to press Undo or a button in the note) fires
    // "change", and handling it again would redo the fill and swap the button out from under the click.
    const fresh = (el) => {
      const k = key(el.value);
      if (el.dataset.fillSeen === k) return false;
      el.dataset.fillSeen = k;
      return true;
    };
    form.addEventListener('input', (e) => {
      const el = e.target;
      if (!el.name || e.isTrusted === false) return;
      const row = el.closest('[data-row="artist"]');
      if ((el.name === 'venue_name' || el.name === 'artists.name') && exact(el.name)(el.value)) {
        if (fresh(el)) el.name === 'venue_name' ? venue(true) : agent(row, true);
      } else if (el.name === 'venue_name' || el.name === 'artists.name') {
        delete el.dataset.fillSeen;
        say(el.name === 'venue_name' ? venueNote : row?.querySelector('[data-fill-note="agent"]'), []);
      }
      if (el.name === 'backers.name' && fresh(el)) backer(el.closest('[data-row="backer"]'));
    });
    form.addEventListener('change', (e) => {
      const el = e.target;
      if (e.isTrusted === false || !['venue_name', 'artists.name', 'artists.agent_name', 'backers.name'].includes(el.name) || !fresh(el)) return;
      const row = el.closest('[data-row="artist"]');
      if (el.name === 'venue_name') venue(true);
      else if (el.name === 'artists.name') agent(row, true);
      else if (el.name === 'artists.agent_name') agent(row, true, 'agent_name');
      else backer(el.closest('[data-row="backer"]'));
    });
    // A backer added with "+ Add backer" gets its note too (the template has the placeholder).
    // On load: only point out differences, never fill.
    venue(false);
    $$('[data-row="artist"]').forEach((row) => agent(row, false));
    $$('[data-row="backer"]').forEach(backer);
  }
}
