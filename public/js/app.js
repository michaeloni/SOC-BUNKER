// BUNKER front-end: colour mode, phone menu, help panel. No build step.
(() => {
  const root = document.documentElement;

  // Colour mode: remembered in a cookie so the server draws the right mode next time.
  // The switch crossfades the whole page (View Transitions where the browser has them,
  // a short colour transition otherwise). Reduced motion: instant.
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const apply = (m) => {
    root.dataset.mode = m;
    document.cookie = `soc-mode=${m}; path=/; max-age=31536000; samesite=lax`;
    document.querySelectorAll('[data-theme-toggle]').forEach((b) =>
      b.setAttribute('aria-label', m === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'),
    );
  };
  const setMode = (m) => {
    if (calm.matches) return apply(m);
    if (document.startViewTransition) {
      // The crossfade is only decoration. A browser can abort or never run it (it then logs
      // "Transition was aborted"), so the mode is set anyway shortly after, and the errors are dropped.
      const t = document.startViewTransition(() => apply(m));
      [t.ready, t.finished, t.updateCallbackDone].forEach((p) => p.catch(() => {}));
      setTimeout(() => root.dataset.mode !== m && apply(m), 350);
      return;
    }
    root.classList.add('theme-anim');
    apply(m);
    setTimeout(() => root.classList.remove('theme-anim'), 400);
  };
  // Delegated, like the rest: React may swap these buttons for fresh copies after this file runs.
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-theme-toggle]')) setMode(root.dataset.mode === 'dark' ? 'light' : 'dark');
  });

  // Cards fade in once per screen. After that (and on any redraw of the same screen) they don't.
  try {
    sessionStorage.setItem('soc-last-path', location.pathname);
  } catch {}
  setTimeout(() => root.classList.add('settled'), 700);

  // Phone menu.
  document.addEventListener('click', (e) => {
    const menuBtn = e.target.closest('[data-menu]');
    const side = document.getElementById('side');
    if (!menuBtn || !side) return;
    const open = side.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });

  // Help panel, filters, confirm, print and copy. All delegated, so they keep working on
  // parts of the page that were swapped in after a save.
  const panel = () => document.getElementById('help-panel');
  // The help panel slides in from the right and back out. Closing waits for the slide, but never longer than 300ms,
  // so it still closes if the browser cuts the animation short. Reduced motion: no slide.
  const openHelp = () => {
    const p = panel();
    if (!p) return;
    p.classList.remove('out');
    if (!p.open) p.showModal();
  };
  const closeHelp = () => {
    const p = panel();
    if (!p || !p.open || p.classList.contains('out')) return;
    if (calm.matches) return p.close();
    p.classList.add('out');
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      p.removeEventListener('animationend', onEnd);
      if (p.classList.contains('out')) {
        p.classList.remove('out');
        p.close();
      }
    };
    const onEnd = (e) => { if (e.target === p) end(); };
    p.addEventListener('animationend', onEnd);
    setTimeout(end, 300);
  };
  // Escape: slide out too, instead of the dialog's instant close.
  document.addEventListener('cancel', (e) => {
    if (e.target === panel()) {
      e.preventDefault();
      closeHelp();
    }
  }, true);
  const flashBtn = (b) => {
    const was = b.textContent;
    b.textContent = 'Copied';
    setTimeout(() => (b.textContent = was), 1600);
  };
  const copyText = async (b, text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const t = document.createElement('textarea');
      t.value = text;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    flashBtn(b);
  };

  // ---------- Asking first ----------
  // A styled box in place of the browser's confirm(). data-confirm holds the question, and
  // whatever follows the first "? " becomes the line under it. data-confirm-ok names the
  // button; data-danger makes it red. Without <dialog> support we fall back to confirm().
  function ask({ title, text = '', ok = 'OK', cancel = 'Cancel', danger = false }) {
    if (typeof HTMLDialogElement !== 'function') return Promise.resolve(window.confirm([title, text].filter(Boolean).join(' ')));
    return new Promise((resolve) => {
      const d = document.createElement('dialog');
      d.className = 'confirm';
      d.setAttribute('aria-labelledby', 'confirm-title');
      d.innerHTML = `<h2 id="confirm-title"></h2><p></p><div class="confirm-btns"><button type="button" class="btn" data-no></button><button type="button" class="btn ${danger ? 'danger-solid' : 'pri'}" data-yes></button></div>`;
      d.querySelector('h2').textContent = title;
      const p = d.querySelector('p');
      if (text) p.textContent = text;
      else p.remove();
      d.querySelector('[data-no]').textContent = cancel;
      d.querySelector('[data-yes]').textContent = ok;
      let settled = false;
      const end = (v) => {
        if (settled) return;
        settled = true;
        if (d.open) d.close();
        d.remove();
        resolve(v);
      };
      const finish = (v) => {
        if (settled || d.classList.contains('out')) return;
        d.classList.add('out');
        setTimeout(() => end(v), calm.matches ? 0 : 140);
      };
      d.addEventListener('click', (e) => {
        if (e.target.closest('[data-yes]')) finish(true);
        else if (e.target.closest('[data-no]') || e.target === d) finish(false);
      });
      d.addEventListener('cancel', (e) => {
        e.preventDefault();
        finish(false);
      });
      // If the browser closes it some other way, treat that as Cancel.
      d.addEventListener('close', () => end(false));
      document.body.appendChild(d);
      d.showModal();
      d.querySelector(danger ? '[data-no]' : '[data-yes]').focus();
    });
  }
  window.socAsk = ask;

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-confirm]');
    if (!b) return;
    if (b.dataset.confirmed) {
      delete b.dataset.confirmed;
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    const q = b.dataset.confirm;
    const cut = q.indexOf('? ');
    ask({
      title: cut > -1 ? q.slice(0, cut + 1) : q,
      text: cut > -1 ? q.slice(cut + 2) : '',
      ok: b.dataset.confirmOk || 'OK',
      danger: b.hasAttribute('data-danger'),
    }).then((yes) => {
      if (!yes || !b.isConnected) return;
      b.dataset.confirmed = '1';
      b.click();
    });
  }, true);

  // Leaving a page with unsaved changes (the Deal Desk marks <html data-dirty>) by a link in the
  // app asks first in the same box. Closing the tab still gets the browser's own warning.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || !root.dataset.dirty || e.defaultPrevented || a.target || a.hasAttribute('download')) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const to = new URL(a.href, location.href);
    if (to.origin !== location.origin || (to.pathname === location.pathname && to.search === location.search)) return;
    if (a.hasAttribute('data-view-tab')) return;
    e.preventDefault();
    ask({ title: 'Leave without saving?', text: 'Your changes on this page aren’t saved yet.', ok: 'Leave', cancel: 'Stay', danger: true }).then((yes) => {
      if (!yes) return;
      delete root.dataset.dirty;
      location.assign(to.href);
    });
  });

  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-help-open]')) return openHelp();
    if (t.closest('[data-help-close]') || t === panel()) return closeHelp();
    if (t.closest('[data-print]')) return window.print();
    const pd = t.closest('[data-print-doc]');
    if (pd) return printDoc(pd.dataset.printDoc);
    const c = t.closest('[data-copy]');
    if (c) {
      const el = document.querySelector(c.dataset.copy);
      if (el) copyText(c, el.value ?? el.textContent);
      return;
    }
    const ct = t.closest('[data-copy-text]');
    if (ct) return copyText(ct, ct.dataset.copyText);
    const x = t.closest('[data-toast-close]');
    if (x) return dismiss(x.closest('.toast'));
  });

  // Print one paper (the offer letter, the statements) on its own, without the app around it.
  function printDoc(name) {
    const src = document.querySelector(`[data-doc-slot="${name}"]`);
    if (!src) return;
    const box = document.createElement('div');
    box.id = 'print-root';
    box.innerHTML = src.innerHTML;
    box.querySelectorAll('textarea').forEach((x) => x.remove());
    // Only what's showing gets printed (a deal with several artists has one letter each; one shows at a time).
    box.querySelectorAll('[hidden]').forEach((x) => x.remove());
    document.body.appendChild(box);
    root.classList.add('printing');
    const done = () => {
      root.classList.remove('printing');
      box.remove();
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    window.print();
  }

  // Tab rows that scroll sideways on a phone: bring the current tab into view.
  const showCurrentTab = () =>
    document.querySelectorAll('.seg').forEach((row) => {
      const on = row.querySelector('[aria-current]');
      if (!on || row.scrollWidth <= row.clientWidth) return;
      const r = on.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft - (row.clientWidth - on.offsetWidth) / 2;
      row.scrollLeft = Math.max(0, r);
    });
  showCurrentTab();
  document.addEventListener('soc:updated', showCurrentTab);

  // Filters that apply as soon as you pick.
  document.addEventListener('change', (e) => {
    const s = e.target.closest('select[data-autosubmit]');
    if (s && s.form) s.form.requestSubmit ? s.form.requestSubmit() : s.form.submit();
  });

  // ---------- Chips (Promo kit → Partner crews) ----------
  // Enter or a comma turns the typed text into a chip; × or Backspace on an empty box removes one.
  // The hidden "partners" field always holds the chips, comma separated, which is what gets saved.
  const chipSync = (box) => {
    const h = box.querySelector('input[name=partners]');
    h.value = [...box.querySelectorAll('.chip-t')].map((t) => t.textContent).join(', ');
    h.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const chipAdd = (box, text) => {
    const inp = box.querySelector('.chip-in');
    for (const n of text.split(',').map((s) => s.trim()).filter(Boolean)) {
      if ([...box.querySelectorAll('.chip-t')].some((t) => t.textContent.toLowerCase() === n.toLowerCase())) continue;
      const c = document.createElement('span');
      c.className = 'chip';
      // A crew already in Contacts (the suggestions list) links to it; a new one offers "Add to Contacts".
      const known = [...box.querySelectorAll('datalist option')].find((o) => o.value.toLowerCase() === n.toLowerCase());
      const t = document.createElement(known ? 'a' : 'span');
      t.className = 'chip-t';
      t.textContent = known ? known.value : n;
      if (known) { t.href = '/contacts/' + known.dataset.id; t.target = '_blank'; t.rel = 'noopener'; t.title = 'Open in Contacts (new tab)'; }
      else c.classList.add('chip-new');
      const add = document.createElement('a');
      if (!known) {
        add.className = 'chip-add';
        add.href = '/contacts/new?kind=collective&name=' + encodeURIComponent(n);
        add.target = '_blank';
        add.rel = 'noopener';
        add.title = add.ariaLabel = 'Add ' + n + ' to Contacts';
        add.textContent = '+';
      }
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'chip-x';
      x.setAttribute('aria-label', 'Remove ' + n);
      x.textContent = '×';
      c.append(...(known ? [t, x] : [t, add, x]));
      box.insertBefore(c, inp);
    }
    inp.value = '';
    chipSync(box);
  };
  document.addEventListener('keydown', (e) => {
    const inp = e.target.closest && e.target.closest('[data-chips] .chip-in');
    if (!inp) return;
    const box = inp.closest('[data-chips]');
    if ((e.key === 'Enter' || e.key === ',') && inp.value.trim()) { e.preventDefault(); chipAdd(box, inp.value); }
    else if (e.key === ',') e.preventDefault();
    else if (e.key === 'Backspace' && !inp.value) {
      const last = [...box.querySelectorAll('.chip')].pop();
      if (last) { last.remove(); chipSync(box); }
    }
  });
  document.addEventListener('input', (e) => {
    const inp = e.target.closest && e.target.closest('[data-chips] .chip-in');
    if (!inp) return;
    const box = inp.closest('[data-chips]');
    // Picking a suggestion makes the chip straight away.
    const picked = !e.inputType || e.inputType === 'insertReplacementText';
    if (inp.value.includes(',') || (picked && [...box.querySelectorAll('datalist option')].some((o) => o.value === inp.value))) chipAdd(box, inp.value);
  });
  document.addEventListener('click', (e) => {
    const x = e.target.closest('[data-chips] .chip-x');
    const box = e.target.closest('[data-chips]');
    if (!box) return;
    if (x) { const b = x.closest('[data-chips]'); x.closest('.chip').remove(); chipSync(b); b.querySelector('.chip-in').focus(); }
    else if (e.target === box) box.querySelector('.chip-in').focus();
  });

  // ---------- Pop-up messages ----------
  // The server sends the message after a save as a banner (.flash[data-toast]). With
  // JavaScript on, it becomes a pop-up: OK ones fade after a few seconds, errors stay until closed.
  const tray = () => {
    let t = document.getElementById('toasts');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toasts';
      t.className = 'toasts';
      t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    return t;
  };
  function dismiss(el) {
    if (!el || el.dataset.leaving) return;
    el.dataset.leaving = '1';
    el.classList.add('out');
    setTimeout(() => el.remove(), calm.matches ? 0 : 220);
  }
  function toast(kind, content, ms) {
    const el = document.createElement('div');
    el.className = `toast toast-${kind}`;
    el.setAttribute('role', kind === 'err' ? 'alert' : 'status');
    if (typeof content === 'string') {
      const s = document.createElement('span');
      s.className = 'flash-text';
      s.textContent = content;
      el.appendChild(s);
    } else el.append(...content);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'toast-x';
    x.setAttribute('aria-label', 'Close');
    x.dataset.toastClose = '';
    x.textContent = '×';
    el.appendChild(x);
    const t = tray();
    while (t.children.length >= 3) t.firstElementChild.remove();
    t.appendChild(el);
    const wait = ms ?? (kind === 'err' ? 0 : el.querySelector('.flash-undo') ? 7000 : 3200);
    if (wait) {
      let timer = setTimeout(() => dismiss(el), wait);
      el.addEventListener('mouseenter', () => clearTimeout(timer));
      el.addEventListener('mouseleave', () => (timer = setTimeout(() => dismiss(el), 1500)));
      el.addEventListener('focusin', () => clearTimeout(timer));
    }
    return el;
  }
  // Turn a server banner into a pop-up, and point at the field it names.
  function fromBanner(b, form) {
    if (!b) return;
    const kind = b.dataset.toast === 'err' ? 'err' : 'ok';
    toast(kind, [...b.childNodes]);
    const name = b.dataset.field;
    if (kind === 'err' && name) {
      const scope = form && form.isConnected ? form : document.getElementById('main');
      const f = scope?.querySelector(`[name="${CSS.escape(name)}"]`);
      if (f) {
        f.setAttribute('aria-invalid', 'true');
        f.addEventListener('input', () => f.removeAttribute('aria-invalid'), { once: true });
        f.focus();
      }
    }
    b.remove();
  }
  document.querySelectorAll('.flash[data-toast]').forEach((b) => fromBanner(b));
  try {
    const stashed = sessionStorage.getItem('soc-toast');
    if (stashed) {
      sessionStorage.removeItem('soc-toast');
      const d = document.createElement('div');
      d.innerHTML = stashed;
      fromBanner(d.firstElementChild);
    }
  } catch {}

  // ---------- Saving without a page reload ----------
  // Every form that posts is sent in the background. The server answers as it always has
  // (a redirect to the updated page); we fetch that page and morph only what changed into
  // this one, so scroll, focus and anything typed in other boxes stay put. If the answer is a
  // different page, we go there. Without JavaScript, or with data-full on a form, forms post normally.
  const canMorph = () => !!(window.fetch && window.DOMParser && window.Idiomorph);

  // Remember what's typed but not yet saved in the other forms, to put back after the morph.
  function typedElsewhere(except) {
    const out = [];
    const seen = new Map();
    document.querySelectorAll('#main form').forEach((f) => {
      const key = f.id ? `#${f.id}` : `@${f.getAttribute('action') || ''}`;
      const n = seen.get(key) || 0;
      seen.set(key, n + 1);
      if (f === except) return;
      const idx = new Map();
      for (const el of f.elements) {
        if (!el.name || el.type === 'hidden' || el.type === 'submit' || el.type === 'button') continue;
        const i = idx.get(el.name) || 0;
        idx.set(el.name, i + 1);
        const tick = el.type === 'checkbox' || el.type === 'radio';
        const changed = tick
          ? el.checked !== el.defaultChecked
          : el.tagName === 'SELECT'
            ? [...el.options].some((o) => o.selected !== o.defaultSelected)
            : el.value !== el.defaultValue;
        if (changed) out.push({ key, n, name: el.name, i, tick, value: el.value, checked: el.checked });
      }
    });
    return out;
  }
  function putBack(list) {
    if (!list.length) return;
    const forms = new Map();
    const seen = new Map();
    document.querySelectorAll('#main form').forEach((f) => {
      const key = f.id ? `#${f.id}` : `@${f.getAttribute('action') || ''}`;
      const n = seen.get(key) || 0;
      seen.set(key, n + 1);
      forms.set(`${key}|${n}`, f);
    });
    for (const x of list) {
      const f = forms.get(`${x.key}|${x.n}`);
      const el = f && [...f.elements].filter((e) => e.name === x.name)[x.i];
      if (!el) continue;
      if (x.tick) el.checked = x.checked;
      else el.value = x.value;
    }
  }

  const sending = new WeakSet();
  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (e.defaultPrevented || !(form instanceof HTMLFormElement)) return;
    // A button can send the form somewhere else (formaction), as the Deal Desk's Lock buttons do.
    const btn = e.submitter;
    const method = (btn?.getAttribute('formmethod') || form.getAttribute('method') || 'get').toLowerCase();
    if (method !== 'post') return;
    if (form.hasAttribute('data-full') || form.target || btn?.getAttribute('formtarget') || !canMorph()) return;
    const action = new URL(btn?.getAttribute('formaction') || form.getAttribute('action') || location.href, location.href);
    if (action.origin !== location.origin) return;
    e.preventDefault();
    if (sending.has(form)) return;
    const inToast = form.closest('.toast');
    if (inToast) dismiss(inToast);

    let body;
    try {
      body = new FormData(form, btn);
    } catch {
      body = new FormData(form);
      if (btn && btn.name) body.append(btn.name, btn.value);
    }
    sending.add(form);
    form.setAttribute('aria-busy', 'true');
    if (btn) btn.disabled = true;
    const done = () => {
      sending.delete(form);
      form.removeAttribute('aria-busy');
      if (btn && btn.isConnected) btn.disabled = false;
    };

    let res;
    try {
      res = await fetch(action, { method: 'POST', body, credentials: 'same-origin', headers: { 'X-Requested-With': 'fetch' } });
    } catch {
      done();
      form.dispatchEvent(new CustomEvent('soc:save-failed', { bubbles: true }));
      toast('err', 'Couldn’t save. Check your signal and try again. What you typed is still here.');
      return;
    }
    const type = res.headers.get('content-type') || '';
    if (!res.ok || !type.includes('text/html')) {
      done();
      if (res.ok) return location.assign(res.url);
      form.dispatchEvent(new CustomEvent('soc:save-failed', { bubbles: true }));
      toast('err', res.status === 403
        ? 'That didn’t save: you may have been signed out. Reload the page and try again.'
        : `That didn’t save (error ${res.status}). Try again, or reload the page.`);
      return;
    }
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    const url = new URL(res.url || action.href);
    const banner = doc.querySelector('.flash[data-toast]');

    // A different page (a new item, a list after archiving): go there, and show the message on arrival.
    if (url.pathname !== location.pathname || !doc.getElementById('main')) {
      try {
        if (banner) sessionStorage.setItem('soc-toast', banner.outerHTML);
      } catch {}
      done();
      location.assign(url.href);
      return;
    }

    banner?.remove();
    // After an error, keep what was typed in this form too, so it can be fixed rather than retyped.
    const kept = typedElsewhere(banner && banner.dataset.toast === 'err' ? null : form);
    Idiomorph.morph(document.getElementById('main'), doc.getElementById('main'), { morphStyle: 'outerHTML', restoreFocus: true });
    const oldPanel = panel();
    const newPanel = doc.getElementById('help-panel');
    if (oldPanel && newPanel && !oldPanel.open) Idiomorph.morph(oldPanel, newPanel);
    putBack(kept);
    if (doc.title) document.title = doc.title;
    if (url.href !== location.href) history.replaceState(history.state, '', url.href);
    done();
    if (banner) fromBanner(banner, form);
    if (banner && banner.dataset.toast === 'err') form.dispatchEvent(new CustomEvent('soc:save-failed', { bubbles: true }));
    document.dispatchEvent(new CustomEvent('soc:updated'));
  });

  // Keyboard: "/" jumps to a search box marked data-hotkey="/", "l" to the log-a-touch note.
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.key === '/') {
      const el = document.querySelector('[data-hotkey="/"]');
      if (el) { e.preventDefault(); el.focus(); }
    } else if (e.key === 'l' || e.key === 'L') {
      const el = document.querySelector('#log [name=note]');
      if (el) { e.preventDefault(); el.scrollIntoView({ block: 'center' }); el.focus(); }
    }
  });
})();

// Pop-up menus made from <details class="pick-menu"> (New event): close on a click outside or Escape.
document.addEventListener('click', (e) => {
  for (const m of document.querySelectorAll('details.pick-menu[open]')) if (!m.contains(e.target)) m.open = false;
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const m of document.querySelectorAll('details.pick-menu[open]')) {
    m.open = false;
    m.querySelector('summary')?.focus();
  }
});

// Hover tips. Anything with data-tip (an empty data-tip uses the aria-label), plus icon-only buttons, shows a short
// note: after a short pause on hover, at once on keyboard focus, or on a phone after press-and-hold (gone on release).
(() => {
  const ICONS = '.ibtn[aria-label]:not(.menu-btn), button.x[aria-label]';
  const SEL = '[data-tip], ' + ICONS;
  let box = null, on = null, timer = 0, held = false;
  const text = (el) => el.getAttribute('data-tip') || el.getAttribute('aria-label') || '';
  const hide = () => {
    clearTimeout(timer);
    if (on) on.removeAttribute('aria-describedby');
    on = null;
    if (box) box.hidden = true;
  };
  const show = (el) => {
    const t = text(el);
    if (!t || !el.isConnected) return;
    if (!box) {
      box = document.createElement('div');
      box.className = 'tipbox';
      box.id = 'tipbox';
      box.setAttribute('role', 'tooltip');
      document.body.appendChild(box);
    }
    box.textContent = t;
    box.hidden = false;
    box.classList.remove('below');
    const r = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const pad = 8;
    let top = r.top - b.height - 10;
    if (top < pad) { top = r.bottom + 10; box.classList.add('below'); }
    const mid = r.left + r.width / 2;
    const left = Math.min(Math.max(pad, mid - b.width / 2), innerWidth - b.width - pad);
    box.style.top = top + scrollY + 'px';
    box.style.left = left + scrollX + 'px';
    box.style.setProperty('--arrow', Math.min(Math.max(12, mid - left), b.width - 12) + 'px');
    on = el;
    if (el.hasAttribute('data-tip') && !el.hasAttribute('aria-label')) el.setAttribute('aria-describedby', 'tipbox');
  };
  const later = (el, ms) => { clearTimeout(timer); timer = setTimeout(() => show(el), ms); };

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const el = e.target.closest(SEL);
    if (el === on) return;
    if (el) later(el, 350);
    else hide();
  });
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType === 'touch') return;
    const el = e.target.closest(SEL);
    if (el && !el.contains(e.relatedTarget)) hide();
  });
  document.addEventListener('focusin', (e) => {
    const el = e.target.closest && e.target.closest(SEL);
    if (el && el.matches(':focus-visible')) show(el);
  });
  document.addEventListener('focusout', hide);
  document.addEventListener('pointerdown', (e) => {
    held = false;
    if (e.pointerType !== 'touch') { hide(); return; }
    const el = e.target.closest(SEL);
    hide();
    if (el) timer = setTimeout(() => { held = true; show(el); }, 500);
  });
  const release = () => { clearTimeout(timer); if (held) hide(); };
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', release);
  // A press-and-hold only shows the tip: it doesn't also press the button or open the long-press menu.
  document.addEventListener('click', (e) => { if (held) { held = false; e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('contextmenu', (e) => { if (held || (e.target.closest && e.target.closest(SEL) && e.pointerType === 'touch')) e.preventDefault(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  addEventListener('scroll', hide, { passive: true });
  addEventListener('resize', hide);
})();
