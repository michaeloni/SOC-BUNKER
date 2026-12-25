// The site: sends photos and clips from this device, in pieces, straight on through a bad signal.
// Each file: POST /site/uploads/start, then its pieces to /site/uploads/<id>/part/<n>, then /finish (lib/saves/site.ts).
// Also redraws the uploads while the converter is busy. Loaded by PageScript on /site, /site/<id> and a show's page.

const FILES_AT_ONCE = 3;
const PIECES_AT_ONCE = 4; // over all files together
const WAITS = [1, 2, 4, 8, 15, 30, 30, 30]; // seconds before each new try of one piece

const $ = (id) => document.getElementById(id);
const items = []; // { file, state: 'waiting' | 'sending' | 'sent' | 'already' | 'stopped', sent, live: Map, error }
let lock = null;

// ---------- Talking to BUNKER ----------

class Stop extends Error {}

const pause = (s) => new Promise((r) => setTimeout(r, s * 1000));
const online = () => navigator.onLine === false ? new Promise((r) => addEventListener('online', r, { once: true })) : null;

/** One request. XMLHttpRequest because fetch can't say how much of a piece has gone up. */
function post(url, body, type, onSent) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', url);
    x.setRequestHeader('Content-Type', type);
    x.setRequestHeader('X-Requested-With', 'XMLHttpRequest'); // Cloudflare's login wall then answers 401, not a login page
    x.timeout = 180_000;
    if (onSent) x.upload.onprogress = (e) => onSent(e.loaded);
    x.onload = () => {
      let data = null;
      try {
        data = JSON.parse(x.responseText);
      } catch {}
      resolve({ status: x.status, data });
    };
    x.onerror = x.ontimeout = () => reject(new Error('no answer'));
    x.send(body);
  });
}

/** Keeps trying through dropped signals and server hiccups. Throws Stop when trying again can't help. */
async function send(url, body, type = 'application/json', onSent) {
  for (let i = 0; ; i++) {
    let r = null;
    try {
      r = await post(url, body, type, onSent);
    } catch {}
    if (r?.status === 200 && r.data) return r.data;
    onSent?.(0);
    if (r && (r.status === 401 || r.status === 403 || (r.status === 200 && !r.data))) throw new Stop('You were signed out. Reload the page and pick the same files; it carries on where it stopped.');
    if (r && r.status >= 400 && r.status < 500) throw Object.assign(new Stop(r.data?.error || 'This file couldn’t be sent.'), { gone: r.data?.gone, refused: true });
    if (r?.status === 503 && r.data?.error) throw new Stop(r.data.error);
    if (i >= WAITS.length) throw new Stop('The signal kept dropping.');
    note(r ? 'BUNKER isn’t answering. Trying again…' : 'No signal. It carries on by itself once you’re back.');
    await online();
    await pause(WAITS[i]);
  }
}

/** Same file, same fingerprint: its size, first and last 256 KB. Reading a whole 4 GB clip would take minutes. */
async function fingerprint(file) {
  const edge = 256 * 1024;
  const bytes = await new Blob([String(file.size), file.slice(0, edge), file.slice(-edge)]).arrayBuffer();
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------- Sending ----------

let slots = PIECES_AT_ONCE;
const queue = [];
const slot = () => (slots > 0 ? (slots--, Promise.resolve()) : new Promise((r) => queue.push(r)));
const free = () => (queue.length ? queue.shift()() : slots++);

async function sendFile(it, again = true) {
  const { file } = it;
  let print;
  try {
    print = await fingerprint(file);
  } catch {
    throw new Stop('This file couldn’t be read. Pick it again.');
  }
  const up = await send('/site/uploads/start', JSON.stringify({ name: file.name, size: file.size, print, show: Number($('send')?.dataset.show) || undefined }));
  if (up.already) return 'already';
  const have = new Set(up.have);
  const size = (n) => Math.min(up.part, file.size - up.part * (n - 1));
  const todo = [];
  it.sent = 0;
  for (let n = 1; n <= Math.ceil(file.size / up.part); n++) have.has(n) ? (it.sent += size(n)) : todo.push(n);
  let failed = null;
  await Promise.all(
    todo.map(async (n) => {
      await slot();
      try {
        if (failed) return;
        const piece = file.slice(up.part * (n - 1), up.part * n);
        await send(`/site/uploads/${up.id}/part/${n}`, piece, 'application/octet-stream', (x) => {
          it.live.set(n, Math.min(x, size(n)));
          draw();
        });
        note('');
        it.sent += size(n);
      } catch (e) {
        failed ??= e;
      } finally {
        it.live.delete(n);
        free();
        draw();
      }
    }),
  );
  if (failed) {
    if (failed.gone && again) return sendFile(it, false); // the old upload is gone: start this file over, once
    throw failed;
  }
  await send(`/site/uploads/${up.id}/finish`, '{}');
  return 'sent';
}

async function work() {
  for (;;) {
    const it = items.find((x) => x.state === 'waiting');
    if (!it) return;
    it.state = 'sending';
    draw();
    try {
      it.state = await sendFile(it);
      it.sent = it.file.size;
      redraw();
    } catch (e) {
      it.state = 'stopped';
      it.refused = !!e.refused; // the same file would only be refused again
      it.error = e instanceof Stop ? e.message : 'This file couldn’t be sent.';
      it.sent = 0;
      if (!(e instanceof Stop)) console.error(e);
    }
    draw();
  }
}

let workers = 0;
function go() {
  while (workers < FILES_AT_ONCE && items.filter((x) => x.state === 'waiting').length > 0 && workers < items.length) {
    workers++;
    work().finally(() => {
      workers--;
      if (!workers) finished();
    });
  }
  began ||= performance.now();
  stayAwake();
  draw();
}

function add(files) {
  // A new round: forget the finished ones, keep the ones that still need a decision.
  if (!workers) items.splice(0, items.length, ...items.filter((x) => x.state === 'stopped'));
  for (const file of files) items.push({ file, state: 'waiting', sent: 0, live: new Map(), error: '' });
  if (files.length) go();
}

const sending = () => items.some((x) => x.state === 'waiting' || x.state === 'sending');

/** A locked phone stops sending, so keep the screen on while it's going. */
async function stayAwake() {
  if (!sending() || lock || document.visibilityState !== 'visible') return;
  try {
    lock = (await navigator.wakeLock?.request('screen')) ?? null;
    lock?.addEventListener('release', () => (lock = null));
  } catch {}
}

function finished() {
  if (sending()) return go();
  began = 0;
  note('');
  lock?.release();
  draw();
  redraw();
}

// ---------- What it shows ----------

let began = 0;
let noteText = '';
let drawing = 0;
const note = (t) => {
  noteText = t;
  draw();
};
const mb = (n) => (n >= 1e9 ? `${(n / 2 ** 30).toFixed(1)} GB` : n >= 1e7 ? `${Math.round(n / 2 ** 20)} MB` : `${Math.max(0.1, n / 2 ** 20).toFixed(1)} MB`);
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text ?? '' });

function draw() {
  drawing ||= requestAnimationFrame(() => {
    drawing = 0;
    paint();
  });
}

function paint() {
  const box = $('send-now');
  if (!box) return;
  const going = items.filter((x) => x.state !== 'stopped');
  const done = going.filter((x) => x.state === 'sent' || x.state === 'already').length;
  const all = going.reduce((n, x) => n + x.file.size, 0);
  const sent = going.reduce((n, x) => n + Math.min(x.file.size, x.sent + [...x.live.values()].reduce((a, b) => a + b, 0)), 0);
  const stopped = items.filter((x) => x.state === 'stopped');
  const out = [];

  if (going.length) {
    const again = going.filter((x) => x.state === 'already').length;
    const head = el('div', 'send-head');
    if (sending()) {
      head.append(el('b', '', `Sending ${Math.min(done + 1, going.length)} of ${going.length}`), el('span', 'num muted', `${mb(sent)} of ${mb(all)}`));
    } else {
      const fresh = done - again;
      const words = [fresh && (fresh === 1 ? 'Sent.' : `All ${fresh} sent.`), again && (again === 1 ? `${fresh ? 'One was' : 'That one is'} already here.` : `${again} were already here.`)];
      head.append(el('b', '', words.filter(Boolean).join(' ')));
    }
    out.push(head);
    if (sending()) {
      const bar = el('div', 'track');
      const b = el('b', '');
      b.style.width = `${all ? (sent / all) * 100 : 0}%`;
      bar.append(b);
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-valuenow', String(Math.round(all ? (sent / all) * 100 : 0)));
      bar.setAttribute('aria-label', 'Sent so far');
      out.push(bar, el('p', 'small muted', noteText || 'Keep this page open until it’s done.'));
    } else if (done > again) out.push(el('p', 'small muted', 'You can close this page now. Converting carries on by itself.'));
  }
  box.firstElementChild?.matches('.send-going') || box.replaceChildren(el('div', 'send-going'), el('ul', 'send-stopped'));
  const [top, list] = box.children;
  top.replaceChildren(...out);
  box.hidden = !out.length && !stopped.length;
  // Its buttons are only drawn again when the list changed, so a tap never lands on a button that just went away.
  const now = stopped.map((it) => it.file.name + it.error).join('|');
  if (list.dataset.now === now) return;
  list.dataset.now = now;
  list.replaceChildren(...stopped.map(stoppedRow));
}

function stoppedRow(it) {
  const li = el('li', '');
  const text = el('span', '');
  text.append(el('b', '', it.file.name), el('small', 'neg', it.error));
  const again = el('button', 'btn sm', 'Try again');
  again.type = 'button';
  again.onclick = () => {
    Object.assign(it, { state: 'waiting', error: '' });
    go();
  };
  const x = el('button', 'btn sm ghost', 'Dismiss');
  x.type = 'button';
  x.setAttribute('aria-label', `Dismiss ${it.file.name}`);
  x.onclick = () => {
    items.splice(items.indexOf(it), 1);
    draw();
  };
  li.append(text, ...(it.refused ? [] : [again]), x);
  return li;
}

// ---------- Redrawing the uploads while the converter works ----------

let timer = 0;
let loading = false;
async function redraw() {
  clearTimeout(timer);
  if (loading) return;
  loading = true;
  try {
    const r = await fetch(location.href, { credentials: 'same-origin' });
    const page = new DOMParser().parseFromString(await r.text(), 'text/html');
    const now = page.getElementById('site-media');
    const old = $('site-media');
    // Never swap a clip out from under someone watching it.
    if (r.ok && now && old && !old.querySelector('video') && !document.querySelector('dialog[open]')) {
      window.Idiomorph.morph(old, now, { morphStyle: 'outerHTML' });
      // A show's page counts them and lists the credits beside the photos.
      for (const id of ['site-count', 'site-credits']) if ($(id) && page.getElementById(id)) window.Idiomorph.morph($(id), page.getElementById(id), { morphStyle: 'outerHTML' });
    }
  } catch {}
  loading = false;
  later();
}
function later() {
  clearTimeout(timer);
  if ($('site-media')?.hasAttribute('data-busy') && document.visibilityState === 'visible') timer = setTimeout(redraw, 3000);
}

// ---------- Starting up ----------

document.addEventListener('change', (e) => {
  if (e.target.id !== 'send-files') return;
  add([...e.target.files]);
  e.target.value = ''; // so the same files can be picked again
});
const card = () => $('send');
for (const type of ['dragenter', 'dragover', 'dragleave', 'drop']) {
  document.addEventListener(type, (e) => {
    if (!card() || !e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault(); // a file dropped beside the card doesn't replace the page
    card().classList.toggle('over', type === 'dragenter' || type === 'dragover');
    if (type === 'drop') add([...e.dataTransfer.files]);
  });
}
document.addEventListener('visibilitychange', () => {
  stayAwake();
  later();
});
document.addEventListener('soc:updated', later);
addEventListener('beforeunload', (e) => {
  if (sending()) e.preventDefault();
});
later();
