// Language and theme: the visitor's own choice first (?lang, ?theme, then the last one kept), else the browser's.
(() => {
  const root = document.documentElement, q = new URLSearchParams(location.search);
  const kept = (k) => { try { return localStorage.getItem(k); } catch { return null; } }; // storage can be blocked
  const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* the choice lasts for this visit */ } };
  const pick = (all, ...from) => from.find((v) => all.includes(v));
  const texts = [...document.querySelectorAll('[data-vi]')].map((el) => [el, el.textContent, el.dataset.vi]);
  const buttons = document.querySelectorAll('[data-l]');
  function setLang(lang) {
    root.lang = lang;
    for (const [el, en, vi] of texts) el.textContent = lang === 'vi' ? vi : en;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === lang)));
  }
  buttons.forEach((b) => b.addEventListener('click', () => { setLang(b.dataset.l); keep('hub-lang', b.dataset.l); }));
  window.tbSetTheme = (theme) => { root.dataset.theme = theme; keep('hub-theme', theme); }; // called by the tool bar
  root.dataset.theme = pick(['light', 'dark'], q.get('theme'), kept('hub-theme')) || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  setLang(pick(['en', 'vi'], q.get('lang'), kept('hub-lang')) || (/^vi\b/i.test(navigator.language) ? 'vi' : 'en'));
})();
