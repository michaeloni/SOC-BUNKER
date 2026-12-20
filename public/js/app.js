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
})();
