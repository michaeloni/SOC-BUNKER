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
    if (document.startViewTransition) return document.startViewTransition(() => apply(m));
    root.classList.add('theme-anim');
    apply(m);
    setTimeout(() => root.classList.remove('theme-anim'), 400);
  };
  document.querySelectorAll('[data-theme-toggle]').forEach((b) =>
    b.addEventListener('click', () => setMode(root.dataset.mode === 'dark' ? 'light' : 'dark')),
  );

  // Phone menu.
  const menuBtn = document.querySelector('[data-menu]');
  const side = document.getElementById('side');
  if (menuBtn && side) {
    menuBtn.addEventListener('click', () => {
      const open = side.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
  }

  // Help panel (the ? button).
  const panel = document.getElementById('help-panel');
  if (panel) {
    document.querySelectorAll('[data-help-open]').forEach((b) => b.addEventListener('click', () => panel.showModal()));
    document.querySelectorAll('[data-help-close]').forEach((b) => b.addEventListener('click', () => panel.close()));
    panel.addEventListener('click', (e) => {
      if (e.target === panel) panel.close();
    });
  }

  // Filters that apply as soon as you pick.
  document.querySelectorAll('select[data-autosubmit]').forEach((s) => s.addEventListener('change', () => s.form.submit()));

  // Buttons that ask first.
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-confirm]');
    if (b && !window.confirm(b.dataset.confirm)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);

  // Print (Save as PDF) and copy-to-clipboard buttons.
  document.querySelectorAll('[data-print]').forEach((b) => b.addEventListener('click', () => window.print()));
  document.querySelectorAll('[data-copy]').forEach((b) =>
    b.addEventListener('click', async () => {
      const el = document.querySelector(b.dataset.copy);
      if (!el) return;
      const text = el.value ?? el.textContent;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        el.classList.remove('visually-hidden');
        el.select();
        document.execCommand('copy');
        el.classList.add('visually-hidden');
      }
      const was = b.textContent;
      b.textContent = 'Copied';
      setTimeout(() => (b.textContent = was), 1600);
    }),
  );

  // Copy a fixed bit of text (an email, a link).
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
    const was = b.textContent;
    b.textContent = 'Copied';
    setTimeout(() => (b.textContent = was), 1600);
  };
  document.querySelectorAll('[data-copy-text]').forEach((b) => b.addEventListener('click', () => copyText(b, b.dataset.copyText)));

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
