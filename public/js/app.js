// BUNKER front-end: colour mode, phone menu, help panel. No build step.
(() => {
  const root = document.documentElement;

  // Colour mode: remembered in a cookie so the server draws the right mode next time.
  const setMode = (m) => {
    root.dataset.mode = m;
    document.cookie = `soc-mode=${m}; path=/; max-age=31536000; samesite=lax`;
    document.querySelectorAll('[data-mode-btn]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.modeBtn === m));
    });
  };
  document.querySelectorAll('[data-mode-btn]').forEach((b) =>
    b.addEventListener('click', () => setMode(b.dataset.modeBtn)),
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
})();
