/* Routes live in the URL hash: #/name/arg?key=value.
   Every screen is one history entry. A slide picture (slide=) and a dialog (dlg=) are extra entries on top of
   the same screen, so "back" closes them and the screen under them is not drawn again.
   Per screen we remember the scroll position and small view state (open sections, how many rows are loaded). */
(function () {
  'use strict';
  const KEY = 'gymquiz-nav';
  const OVER = ['slide', 'of', 'dlg'];
  let mem = { scroll: {}, ui: {}, stack: [] };
  try { const m = JSON.parse(sessionStorage.getItem(KEY)); if (m && m.scroll && m.ui && Array.isArray(m.stack)) mem = m; } catch (e) { /* first visit or damaged: start clean */ }
  const persist = () => { try { sessionStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* private mode */ } };

  const parse = hash => {
    const [path, qs] = String(hash || '').replace(/^#\/?/, '').split('?');
    const [name, arg] = path.split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return ''; } }).map(x => (x in {} ? '?' : x)); // "constructor" and such are not names of anything here
    return { name: name || 'home', arg: arg || '', q: Object.fromEntries(new URLSearchParams(qs || '')) };
  };
  const build = (name, arg, q) => {
    const p = new URLSearchParams();
    Object.entries(q || {}).forEach(([k, v]) => { if (v !== '' && v != null) p.set(k, v); });
    const s = p.toString();
    return '#/' + name + (arg ? '/' + encodeURIComponent(arg) : '') + (s ? '?' + s : '');
  };
  const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  const R = { parse, build, onScreen: null, onOverlay: null };
  let cur = null;      // {i, k, b, over} of the entry on show. b = key of the screen under an overlay
  let pending = null;  // runs instead of drawing after the next "back"
  let leaving = false; // a back() is on its way: ignore a second tap

  const jump = n => { leaving = true; history.go(n); setTimeout(() => { leaving = false; pending = null; }, 800); };
  const st = () => history.state && history.state.k ? history.state : null;
  const save = () => { if (cur) mem.scroll[cur.b] = window.scrollY; };
  R.ui = () => (mem.ui[cur.b] = mem.ui[cur.b] || {});
  R.keepUi = persist;
  R.route = () => parse(location.hash);
  R.depth = () => cur ? cur.i : 0;
  R.isOver = () => !!(cur && cur.over);

  const show = (kind) => { // kind: new | back | same
    const s = st(), route = R.route(), sameBase = cur && cur.b === s.b && kind !== 'force';
    cur = s;
    mem.stack.length = Math.max(mem.stack.length, s.i + 1);
    mem.stack[s.i] = { h: location.hash, b: s.b };
    if (!sameBase) R.onScreen(route, kind);
    R.onOverlay(route);
    if (!sameBase) window.scrollTo(0, kind === 'new' ? 0 : (mem.scroll[s.b] || 0));
    persist();
  };

  R.go = (hash, opt = {}) => {
    if (!opt.replace && hash === location.hash) { window.scrollTo(0, 0); return; }
    save();
    const i = cur ? cur.i : 0, k = newKey();
    if (opt.replace) {
      history.replaceState({ i, k: cur.k, b: opt.keep ? cur.b : k }, '', hash);
      if (opt.keep) { cur = null; const y = window.scrollY; show('back'); window.scrollTo(0, y); return; }
      cur = null; show('new'); return;
    }
    mem.stack.length = i + 1;
    history.pushState({ i: i + 1, k, b: k }, '', hash);
    cur = null; show('new');
  };
  /* change the query of this screen without drawing it again (search text, filters) */
  R.setQuery = q => {
    const r = R.route();
    history.replaceState(cur, '', build(r.name, r.arg, Object.assign({}, r.q, q)));
    mem.stack[cur.i].h = location.hash; persist();
  };
  R.over = q => {
    const r = R.route();
    const next = build(r.name, r.arg, Object.assign({}, r.q, q));
    if (cur.over) { history.replaceState(cur, '', next); R.onOverlay(R.route()); return; }
    save();
    mem.stack.length = cur.i + 1;
    history.pushState({ i: cur.i + 1, k: newKey(), b: cur.b, over: 1 }, '', next);
    show('same');
  };
  R.closeOver = then => {
    if (leaving) return;
    if (cur.over) { pending = then || null; jump(-1); return; }
    const r = R.route(); OVER.forEach(k => delete r.q[k]);          // opened straight from a link
    history.replaceState(cur, '', build(r.name, r.arg, r.q)); R.onOverlay(R.route());
    if (then) then();
  };
  R.back = fallback => {
    if (leaving) return;
    if (cur.i > 0) jump(-1); else R.go(fallback || '#/', { replace: true });
  };
  /* Home goes back to the home screen that is already in the history, so that "back" from home really leaves. */
  R.home = hash => {
    if (leaving) return;
    for (let i = cur.i; i >= 0; i--) {
      if (mem.stack[i] && parse(mem.stack[i].h).name === 'home') {
        if (i === cur.i) return;
        jump(i - cur.i); return;
      }
    }
    R.go(hash || '#/');
  };
  R.redraw = () => { const y = window.scrollY; R.onScreen(R.route(), 'back'); window.scrollTo(0, y); };

  window.addEventListener('popstate', () => {
    save(); leaving = false;
    if (!st()) { // the address was typed or a plain link was followed
      const i = cur ? cur.i + 1 : 0, k = newKey();
      history.replaceState({ i, k, b: k }, '', location.hash || '#/');
      cur = null; pending = null; show('new'); return;
    }
    if (pending) {
      const fn = pending; pending = null; cur = st();
      R.onOverlay(R.route()); persist(); fn(); return;
    }
    show('back');
  });
  window.addEventListener('pagehide', () => { save(); persist(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); persist(); } });

  R.start = () => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    let fresh = false;
    if (!st()) { fresh = true; const k = newKey(); mem = { scroll: {}, ui: {}, stack: [] }; history.replaceState({ i: 0, k, b: k }, '', location.hash || '#/'); }
    show(fresh ? 'new' : 'back');
  };
  window.R = R;
})();
