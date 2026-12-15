/* Synchronous before first paint; CSS handles system preference changes. */
(() => {
  let theme = 'system';
  try {
    const value = localStorage.getItem('tenrusl.theme');
    if (['light', 'dark', 'system'].includes(value)) theme = value;
  } catch { /* Storage may be blocked. */ }
  document.documentElement.dataset.theme = theme;
})();
