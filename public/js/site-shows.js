// The site's shows: copies a show's photos and clips from the site, a few at a time, helps tick them for a credit, and
// moves the cover. Loaded by PageScript on /site, a show's page and its cover page. Copying works without it, one press at a time.

const pause = (s) => new Promise((r) => setTimeout(r, s * 1000));

// ---------- Copying (forms with data-copy; the server is copyFiles in lib/saves/siteShows.ts) ----------

let going = false;
async function copyAll() {
  if (going) return;
  going = true;
  for (let form; (form = document.querySelector('form[data-copy]:not([data-done])')); ) {
    const text = form.querySelector('[data-copy-text]');
    const bar = form.querySelector('.track b');
    const button = form.querySelector('button');
    button.hidden = true;
    let tries = 0;
    for (;;) {
      let r = null;
      try {
        const a = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body: '{}' });
        if (a.ok) r = await a.json();
      } catch {}
      if (r && !r.error) {
        tries = 0;
        text.textContent = r.left ? `Copying ${r.total - r.left} of ${r.total}. Keep this page open.` : 'All copied.';
        bar.style.width = `${((r.total - r.left) / r.total) * 100}%`;
        if (!r.left) break;
        continue;
      }
      if (++tries > 3) {
        text.textContent = r?.error || 'BUNKER didn’t answer. What was copied is safe.';
        button.hidden = false;
        going = false;
        return;
      }
      await pause(tries * 2);
    }
    form.dataset.done = '';
  }
  going = false;
  // Show what came in, unless something is being sent from this page.
  if (document.querySelector('form[data-copy][data-done]') && !document.querySelector('#send-now .send-head')) location.reload();
}

document.addEventListener('submit', (e) => {
  if (!e.target.matches('form[data-copy]')) return;
  e.preventDefault();
  copyAll();
});

// ---------- Ticking photos and clips for a credit ----------

const boxes = () => [...document.querySelectorAll('#credit input[name=m]')];
function count() {
  const n = boxes().filter((b) => b.checked).length;
  const t = document.querySelector('[data-picked]');
  if (t) t.textContent = n ? `, ${n} ticked` : '';
}
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.matches?.('#credit .credit-bar input')) return;
  e.preventDefault();
  e.target.form.requestSubmit(e.target.form.querySelector('.credit-bar button'));
});
document.addEventListener('change', (e) => e.target.matches?.('#credit input[name=m]') && count());
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-tick]');
  if (!b) return;
  for (const x of boxes()) x.checked = b.dataset.tick === 'all' || (b.dataset.tick === 'missing' && x.hasAttribute('data-missing'));
  count();
});
const begin = () => {
  count();
  copyAll();
};
document.addEventListener('soc:updated', begin); // app.js swaps pages in without loading this file again
begin();

// ---------- The cover: which part of it phones show ----------

const slider = () => document.querySelector('.cover-form [name=at]');
const cut = () => document.querySelector('.cover-pics')?.style.setProperty('--at', slider().value);
document.addEventListener('input', (e) => e.target === slider() && cut());
let pulling = null;
document.addEventListener('pointerdown', (e) => {
  const box = e.target.closest?.('[data-cover-drag]');
  if (!box || e.button) return;
  const side = box.closest('.cover-pics').dataset.way;
  const r = box.getBoundingClientRect();
  const part = Number(box.closest('.cover-pics').style.getPropertyValue('--part'));
  pulling = { id: e.pointerId, side, from: side === 'x' ? r.left : r.top, long: side === 'x' ? r.width : r.height, part };
  box.setPointerCapture(e.pointerId);
  pull(e);
});
/** Puts the middle of the bright part under the finger. */
function pull(e) {
  const g = pulling;
  if (g?.id !== e.pointerId || g.part >= 1) return;
  const at = ((g.side === 'x' ? e.clientX : e.clientY) - g.from) / g.long;
  slider().value = Math.round(Math.max(0, Math.min(1, (at - g.part / 2) / (1 - g.part))) * 100);
  cut();
}
document.addEventListener('pointermove', pull);
for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => (pulling = null));
