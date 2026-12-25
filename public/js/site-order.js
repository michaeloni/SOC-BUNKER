// Change the order: drag with a finger or the mouse, move with the keyboard, or pick one and use the buttons.
// The new order goes into the form's hidden box; saving is an ordinary save (lib/saves/siteOrder.ts).
// Loaded by PageScript on /site/shows/<id>/order.

const $ = (s) => document.querySelector(s);
const form = $('#order-form');
const grid = $('#order');
const box = form.elements.order;
const start = box.value;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const HOLD = 260; // ms a finger rests on a photo before it lifts
const cells = () => [...grid.querySelectorAll('[data-id]')];
const el = (id) => grid.querySelector(`[data-id="${id}"]`);
let ids = start.split(',');
let saving = false;

// The line after the first 12.
const line = document.createElement('li');
line.className = 'order-line';
line.setAttribute('aria-hidden', 'true');
line.textContent = 'Behind “Show all”';
const first = Number(grid.dataset.first);
if (ids.length > first) grid.append(line);

// ---------- Showing an order ----------

/** Puts every tile where `ids` says. While something is moving only the look changes (CSS order); taking a tile out of
 *  the page and putting it back would make an iPhone let go of it. */
function place(slide = true) {
  const was = slide && !calm.matches ? new Map(cells().map((c) => [c, [c.offsetLeft, c.offsetTop]])) : null;
  ids.forEach((id, i) => {
    const c = el(id);
    c.style.order = i * 2;
    c.querySelector('.order-n').textContent = i + 1;
    c.classList.toggle('past', i >= first);
  });
  line.style.order = first * 2 - 1;
  for (const [c, [l, t]] of was ?? []) {
    const [x, y] = [l - c.offsetLeft, t - c.offsetTop];
    if (x || y) c.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
  }
}
/** Makes the look the real order, so Tab and screen readers follow it. */
function settle() {
  const on = document.activeElement;
  for (const id of ids) grid.append(el(id));
  if (on && grid.contains(on)) on.focus({ preventScroll: true });
  box.value = ids.join(',');
  const moved = box.value !== start;
  $('[data-order-state]').textContent = moved ? 'Not saved yet' : 'No changes';
  bar();
}
function moveTo(id, to) {
  const next = ids.filter((x) => x !== id);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, id);
  if (next.join() === ids.join()) return false;
  ids = next;
  place();
  return true;
}
const say = (t) => ($('#order-say').textContent = t);
const spot = (id) => `${el(id).dataset.name}, place ${ids.indexOf(id) + 1} of ${ids.length}`;

// ---------- Picking one, and the buttons ----------

let picked = null;
function pick(id) {
  picked = id;
  for (const c of cells()) c.querySelector('button').setAttribute('aria-pressed', String(c.dataset.id === id));
  bar();
}
function bar() {
  const move = $('.order-move');
  move.hidden = !picked;
  if (!picked) return;
  const at = ids.indexOf(picked);
  $('[data-move-name]').textContent = el(picked).dataset.name;
  $('[data-move-to]').value = at + 1;
  $('[data-move="first"]').disabled = $('[data-move="-1"]').disabled = at === 0;
  $('[data-move="1"]').disabled = at === ids.length - 1;
}
/** Keeps the tile in view, clear of the bar at the bottom and the header at the top. */
function show(id) {
  const r = el(id).getBoundingClientRect();
  const low = $('.order-bar').getBoundingClientRect().top - 12;
  const by = r.bottom > low ? r.bottom - low : r.top < 96 ? r.top - 96 : 0;
  if (by) scrollBy({ top: by, behavior: calm.matches ? 'auto' : 'smooth' });
}
function jump(to) {
  if (moveTo(picked, to)) settle();
  bar();
  say(spot(picked));
  show(picked);
}
form.addEventListener('click', (e) => {
  const b = e.target.closest('[data-move]');
  if (b) return jump(b.dataset.move === 'first' ? 0 : ids.indexOf(picked) + Number(b.dataset.move));
  const c = e.target.closest('[data-id]');
  if (c && !quiet) pick(picked === c.dataset.id ? null : c.dataset.id);
});
$('[data-move-to]').addEventListener('focus', (e) => e.target.select());
$('[data-move-to]').addEventListener('change', (e) => {
  const n = parseInt(e.target.value, 10);
  if (n > 0) jump(n - 1);
  else bar();
});

// ---------- Dragging. Mouse: anywhere on the tile. Finger: the handle at once, or hold the photo. ----------

let drag = null;
let quiet = false; // a drop isn't also a click

function lift() {
  const g = drag;
  const r = g.el.getBoundingClientRect();
  Object.assign(g, { on: true, dx: g.x - r.left, dy: g.y - r.top });
  g.ghost = g.el.cloneNode(true);
  g.ghost.className = 'order-ghost';
  g.ghost.removeAttribute('data-id');
  g.ghost.setAttribute('aria-hidden', 'true');
  g.ghost.style.cssText = `width:${r.width}px;height:${r.height}px`;
  document.body.append(g.ghost);
  g.el.classList.add('hole');
  document.documentElement.classList.add('ordering');
  pick(null);
  navigator.vibrate?.(10);
  follow();
  g.raf = requestAnimationFrame(auto);
}
function follow() {
  const g = drag;
  g.ghost.style.left = `${g.x - g.dx}px`;
  g.ghost.style.top = `${g.y - g.dy}px`;
  const b = grid.getBoundingClientRect();
  const [x, y] = [g.x - b.left, g.y - b.top];
  // offsetLeft and offsetTop don't count the slide, so tiles don't flicker back and forth under the finger.
  const to = cells().find((c) => c !== g.el && x >= c.offsetLeft && x <= c.offsetLeft + c.offsetWidth && y >= c.offsetTop && y <= c.offsetTop + c.offsetHeight);
  if (to) moveTo(g.el.dataset.id, ids.indexOf(to.dataset.id));
}
/** Near the top or the bottom the page scrolls along. */
function auto() {
  if (!drag?.on) return;
  const top = 100;
  const low = $('.order-bar').getBoundingClientRect().top - 60;
  const v = drag.y < top ? drag.y - top : drag.y > low ? drag.y - low : 0;
  if (v) {
    scrollBy(0, Math.max(-16, Math.min(16, v / 4)));
    follow();
  }
  drag.raf = requestAnimationFrame(auto);
}
function drop(keep) {
  const g = drag;
  if (!g) return;
  clearTimeout(g.timer);
  drag = null;
  if (!g.on) return;
  cancelAnimationFrame(g.raf);
  g.ghost.remove();
  g.el.classList.remove('hole');
  document.documentElement.classList.remove('ordering');
  if (!keep) {
    ids = g.from;
    place();
  }
  quiet = true;
  setTimeout(() => (quiet = false), 60);
  settle();
  say(spot(g.el.dataset.id));
}
grid.addEventListener('pointerdown', (e) => {
  const c = e.target.closest('[data-id]');
  if (!c || e.button || drag || held) return;
  drag = { el: c, id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, from: [...ids], now: e.pointerType === 'mouse' || !!e.target.closest('.order-grip') };
  if (!drag.now) drag.timer = setTimeout(() => drag && !drag.on && lift(), HOLD);
});
addEventListener('pointermove', (e) => {
  const g = drag;
  if (!g || e.pointerId !== g.id) return;
  g.x = e.clientX;
  g.y = e.clientY;
  if (g.on) return follow();
  if (Math.hypot(g.x - g.x0, g.y - g.y0) <= 6) return;
  if (g.now) return lift();
  // The finger moved before the hold was over: they're scrolling.
  clearTimeout(g.timer);
  drag = null;
});
addEventListener('pointerup', (e) => drag?.id === e.pointerId && drop(true));
addEventListener('pointercancel', (e) => drag?.id === e.pointerId && drop(false));
grid.addEventListener('touchmove', (e) => drag?.on && e.preventDefault(), { passive: false });
grid.addEventListener('contextmenu', (e) => e.pointerType !== 'mouse' && e.preventDefault());
grid.addEventListener('dragstart', (e) => e.preventDefault());

// ---------- The keyboard: Space picks up, arrows move, Space puts down, Escape puts back ----------

let held = null; // { id, from }
const across = () => {
  const c = cells().sort((a, b) => a.style.order - b.style.order);
  return c.filter((x) => x.offsetTop === c[0].offsetTop).length;
};
function letGo(keep) {
  const h = held;
  held = null;
  el(h.id).classList.remove('held');
  if (!keep) {
    ids = h.from;
    place();
  }
  settle();
  say(keep ? `Put down. ${spot(h.id)}.` : `Put back. ${spot(h.id)}.`);
}
grid.addEventListener('keydown', (e) => {
  const c = e.target.closest('[data-id]');
  if (!c || drag) return;
  const { id } = c.dataset;
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -across(), ArrowDown: across(), Home: -Infinity, End: Infinity }[e.key];
  if (e.key === ' ') {
    e.preventDefault();
    if (held) return letGo(true);
    pick(null);
    held = { id, from: [...ids] };
    c.classList.add('held');
    say(`Picked up. ${spot(id)}. Arrow keys move it.`);
  } else if (step) {
    e.preventDefault();
    const to = Math.max(0, Math.min(ids.length - 1, ids.indexOf(id) + step));
    if (held) {
      moveTo(id, to);
      say(spot(id));
      show(id);
    } else {
      el(ids[to]).querySelector('button').focus({ preventScroll: true });
      show(ids[to]);
    }
  } else if (held && (e.key === 'Escape' || e.key === 'Tab')) {
    if (e.key === 'Escape') e.preventDefault();
    letGo(e.key === 'Tab');
  }
});
// The browser clicks a button when Space comes back up; here Space has done its work already.
grid.addEventListener('keyup', (e) => e.key === ' ' && e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (drag?.on) drop(false);
  else if (picked) pick(null);
});

// ---------- Leaving ----------

// Enter in the Place box moves the photo; it doesn't save.
$('[data-move-to]').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  e.target.blur();
});
form.addEventListener('submit', () => {
  if (held) letGo(true);
  saving = true;
});
form.addEventListener('soc:save-failed', () => (saving = false));
addEventListener('beforeunload', (e) => {
  if (!saving && box.value !== start) e.preventDefault();
});

place(false);
settle();
