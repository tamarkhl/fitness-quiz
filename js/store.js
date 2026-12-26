/* Progress kept in this browser only. One localStorage key, checked field by field on load. */
(function () {
  'use strict';
  const KEY = 'gymquiz-v1', BROKEN = 'gymquiz-broken';
  const D = window.QUIZ;
  const num = (x, d = 0) => (typeof x === 'number' && isFinite(x) && x >= 0 ? x : d);
  const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const isDay = k => /^\d{4}-\d\d-\d\d$/.test(k);

  const Q = {}; D.questions.forEach(q => { Q[q.id] = q; });
  const T = {}; D.topics.forEach(t => { T[t.id] = t; });

  const newMe = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  /* kit: results in the tools, {'drill/curl-up': [tries, hits, last, time]}. at: where each tool was left (each tool checks its own, S.clean).
     me: a random name of this browser. far: points and days that came from other devices with a code, one entry for each, so that the same code never counts twice */
  const empty = () => ({ v: 1, me: newMe(), far: {}, q: {}, pts: 0, run: 0, best: 0, days: {}, open: {}, done: [], badges: {}, kit: {}, at: {}, set: { subj: 'both', slide: 1 } });

  const isPerm = (p, n) => Array.isArray(p) && p.length === n && p.slice().sort((a, b) => a - b).every((x, i) => x === i);
  const natural = q => (q.o || []).map((_, i) => i);

  /* what was chosen in a blank is kept as text. When the English was added to the options, "כפיפה" became "כפיפה (Flexion)": an answer from before that is still the same answer */
  const bare = s => s.replace(/ ?\([^()א-ת]*[A-Za-z][^()א-ת]*\)/g, '').replace(/מידיאלי/g, 'מדיאלי').replace(/לטרלי/g, 'לטראלי').trim();
  const kept = (g, v) => { if (!g.o || !v || g.o.includes(v)) return v; const same = f => { const l = g.o.filter(f); return l.length === 1 && l[0]; }; return same(o => bare(o) === bare(v)) || same(o => (' ' + bare(o)).endsWith(' ' + bare(v))) || same(o => /[A-Za-z]/.test(v) && v.match(/[A-Za-z]+/g).every(w => o.includes(w))) || v; }; // "הארוך" is now "הראש הארוך (Long Head)", and "הצדדי (Lateral)" is "הראש הלטראלי (Lateral Head)"
  const blanks = (q, b) => q.p.filter(x => typeof x === 'object').map((g, i) => (typeof b[i] === 'string' ? kept(g, b[i].slice(0, 100)) : ''));

  const cleanRound = r => {
    r = obj(r);
    if (typeof r.id !== 'string' || !Array.isArray(r.ids) || !obj(r.spec).kind) return null;
    const out = { id: r.id, key: String(r.key || r.id), spec: r.spec, s: r.s === 'intro' || r.s === 'kin' ? r.s : 'both', title: String(r.title || 'סבב'), ids: [], ord: {}, ans: {}, pos: 0,
      t0: num(r.t0, Date.now()), t1: num(r.t1, num(r.t0, Date.now())), ms: num(r.ms), pts: num(r.pts) };
    r.ids.forEach(id => {
      const q = Q[id]; if (!q || out.ids.includes(id)) return;       // a question that was removed in an update
      out.ids.push(id);
      if (q.k === 'mc') { const p = obj(r.ord)[id]; out.ord[id] = isPerm(p, q.o.length) ? p : natural(q); }
      const a = obj(r.ans)[id];
      if (a && typeof a === 'object') {
        const b = {};
        if (q.k === 'mc' && Number.isInteger(a.c) && a.c >= 0 && a.c < q.o.length) b.c = a.c;
        if (a.ok === 0 || a.ok === 1) b.ok = a.ok;
        if (q.k === 'fill' && Array.isArray(a.b)) { b.b = blanks(q, a.b); b.h = num(a.h); }
        if (Object.keys(b).length) out.ans[id] = b;
      }
    });
    if (!out.ids.length) return null;
    out.pos = Math.min(Math.floor(num(r.pos)), out.ids.length - 1);
    return out;
  };
  const cleanDone = r => {
    r = obj(r);
    if (typeof r.id !== 'string') return null;
    const items = (Array.isArray(r.items) ? r.items : []).filter(x => Array.isArray(x) && Q[x[0]]).map(x => (Array.isArray(x[3]) && Q[x[0]].k === 'fill' ? [x[0], x[1], x[2], blanks(Q[x[0]], x[3]), x[4]] : x));
    return { id: r.id, key: String(r.key || ''), spec: obj(r.spec).kind ? r.spec : { kind: 'gen', s: 'both' }, s: r.s === 'intro' || r.s === 'kin' ? r.s : 'both', title: String(r.title || 'סבב'),
      n: num(r.n), a: num(r.a), ok: num(r.ok), t: num(r.t, Date.now()), ms: num(r.ms), pts: num(r.pts), full: r.full ? 1 : 0, bonus: num(r.bonus), items };
  };
  const cleanRec = raw => { const o = {}; Object.entries(obj(raw)).forEach(([id, x]) => { if (!(id in {}) && Array.isArray(x) && num(x[0]) > 0) o[id] = [num(x[0]), Math.min(num(x[1]), num(x[0])), x[2] ? 1 : 0, num(x[3])]; }); return o; };
  const cleanDays = raw => { const o = {}; Object.entries(obj(raw)).forEach(([k, x]) => { if (isDay(k) && Array.isArray(x)) o[k] = [num(x[0]), num(x[1])]; }); return o; };
  const isMe = x => typeof x === 'string' && /^d[a-z0-9]{8,24}$/.test(x);
  const clean = raw => {
    const s = empty(); raw = obj(raw);
    if (isMe(raw.me)) s.me = raw.me;
    Object.entries(obj(raw.far)).forEach(([k, x]) => { if (isMe(k) && k !== s.me) { x = obj(x); s.far[k] = { p: num(x.p), d: cleanDays(x.d) }; } });
    s.q = cleanRec(raw.q); s.kit = cleanRec(raw.kit);
    Object.entries(S.clean).forEach(([k, f]) => { try { s.at[k] = f(obj(obj(raw.at)[k])); } catch (e) { s.at[k] = f({}); } });
    s.pts = num(raw.pts); s.run = num(raw.run); s.best = Math.max(num(raw.best), s.run);
    s.days = cleanDays(raw.days);
    Object.values(obj(raw.open)).forEach(r => { const c = cleanRound(r); if (c) s.open[c.id] = c; });
    s.done = (Array.isArray(raw.done) ? raw.done : []).map(cleanDone).filter(Boolean);
    Object.entries(obj(raw.badges)).forEach(([k, x]) => { if (num(x)) s.badges[k] = x; });
    const set = obj(raw.set);
    if (['intro', 'kin', 'both'].includes(set.subj)) s.set.subj = set.subj;
    if (set.slide === 0) s.set.slide = 0;
    return s;
  };

  /* a tool keeps its state in S.s.at.<name>. S.clean.<name> gets whatever was saved (maybe damaged, maybe {}) and returns a state that is safe to draw */
  const S = { Q, T, clean: {}, notice: '' };
  S.s = empty(); S.check = clean;
  let works = true;
  const read = () => {
    let txt = null;
    try { txt = localStorage.getItem(KEY); } catch (e) { works = false; }
    if (txt == null) return clean({});
    try { const raw = JSON.parse(txt); if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw 0; return clean(raw); }
    catch (e) {
      try { localStorage.setItem(BROKEN, txt); } catch (e2) { /* full */ }
      S.notice = 'הנתונים השמורים היו פגומים, ולכן ההתקדמות מתחילה מחדש.';
      return clean({});
    }
  };
  S.save = () => {
    if (!works) return;
    try { localStorage.setItem(KEY, JSON.stringify(S.s)); }
    catch (e) { works = false; S.notice = 'הדפדפן לא מאפשר שמירה, ולכן ההתקדמות תימחק כשהדף ייסגר.'; }
  };
  S.load = () => {
    S.s = read();
    if (works) { try { localStorage.setItem(KEY + '-t', '1'); localStorage.removeItem(KEY + '-t'); } catch (e) { works = false; } }
    if (!works) S.notice = 'הדפדפן לא מאפשר שמירה (אולי גלישה פרטית), ולכן ההתקדמות תימחק כשהדף ייסגר.';
  };
  S.reset = () => { const set = S.s.set; S.s = clean({}); S.s.set = set; S.save(); };
  /* the same site open in two tabs: take the newer data */
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { const old = S.s; S.s = read(); if (S.onOther) S.onOther(old); } });
  window.S = S;
})();
