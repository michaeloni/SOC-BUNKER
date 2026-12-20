// Runs before the page draws. Cards fade in only when you arrive on a screen, not when the
// same screen redraws (a tab, a filter, or a save on the same page).
try {
  if (sessionStorage.getItem('soc-last-path') === location.pathname) document.documentElement.classList.add('settled');
} catch {}
