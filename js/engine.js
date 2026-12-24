/* Choosing questions, answering, scoring, statistics. No drawing here. */
(function () {
  'use strict';
  const { Q, T } = S, D = window.QUIZ;
  const E = {};
  const SHORT = 10, KEEP_OPEN = 20, KEEP_DONE = 200, KEEP_ITEMS = 40;

  /* ---------- pools ---------- */
  E.inSubject = (q, s) => s === 'both' || q.sub === s;
  E.pool = (s, t) => D.questions.filter(q => (t ? q.t === t : q.t !== 'rev') && E.inSubject(q, s));
  E.general = s => E.pool(s).filter(q => T[q.t].general);
  E.review = () => D.questions.filter(q => q.t === 'rev');
  E.topics = s => D.topics.filter(t => t.id !== 'rev' && (s === 'both' || t.s === s));
  const rec = id => S.s.q[id];
  E.status = id => (rec(id) ? (rec(id)[2] ? 'ok' : 'bad') : 'new');
  E.mistakes = (s, t) => D.questions.filter(q => E.status(q.id) === 'bad' && E.inSubject(q, s) && (!t || q.t === t))
    .sort((a, b) => rec(b.id)[3] - rec(a.id)[3]);
  E.stat = list => {
    const r = { n: list.length, seen: 0, ok: 0, bad: 0, tries: 0, hits: 0 };
    list.forEach(q => { const x = rec(q.id); if (x) { r.seen++; x[2] ? r.ok++ : r.bad++; r.tries += x[0]; r.hits += x[1]; } });
    return r;
  };
  /* new questions first, then past mistakes, then the ones answered right longest ago */
  const order = list => {
    const g = { new: [], bad: [], ok: [] };
    list.forEach(q => g[E.status(q.id)].push(q));
    const old = a => a.sort((x, y) => rec(x.id)[3] - rec(y.id)[3]);
    return U.shuffle(g.new).concat(old(g.bad), old(g.ok));
  };

  /* ---------- names in the search ---------- */
  /* D.names: every group is one muscle (or movement) in all its spellings, Latin and Hebrew. A question that has one of them is found by all.
     A name that starts with ">" is recognised, but not added to the text: its words are too common (ירך, שוק). */
  const word = w => w.replace(/^ה(?=[א-ת]{2})/, ''), nameKey = t => t.split(' ').map(word).join(' '), book = new Map(), term = new Map();
  D.names.forEach(g => g.forEach(x => { const k = nameKey(U.norm(x)); book.set(k, g); term.set(k, U.norm(x[0] === '>' ? g[0] : x)); }));
  const NAME = new RegExp('(^| )([ובלמשכ]{0,2})(' + [...book.keys()].sort((a, b) => b.length - a.length).map(k => k.split(' ').map(w => (/[א-ת]/.test(w) ? 'ה?' + w : w)).join(' ')).join('|') + ')(?=[ .]|$)', 'g');
  const forms = x => { const n = U.norm(x); return /[א-ת]/.test(n) ? [n, n.split(' ').map(w => 'ה' + word(w)).join(' ')] : [n]; };
  E.withNames = t => { const g = new Set(); t.replace(NAME, (m, a, p, x) => { g.add(book.get(nameKey(x))); return m; }); return t + ' ' + [...g].map(n => n.filter(x => x[0] !== '>').map(forms).flat().join(' ')).join(' '); };
  E.askNames = t => { // the words to look for. A name is one term: "דו ראשי" is not דו-מפרקי and ארבע ראשי
    const l = [], rest = t.replace(NAME, (m, a, p, x) => { l.push(term.get(nameKey(x))); return ' '; });
    return l.concat(rest.split(' ').filter(Boolean)); };

  /* ---------- sentences with blanks ---------- */
  E.gaps = q => q.p.filter(x => typeof x === 'object');
  const tight = s => U.norm(s).replace(/^(שרירי?|muscle) /, '').replace(/ /g, '');
  const terms = new Set((D.muscles || []).map(tight)); D.questions.forEach(q => { if (q.k === 'fill') E.gaps(q).forEach(g => (g.t || []).forEach(x => terms.add(tight(x)))); });
  const far = (a, b) => { // number of single-letter slips between two words
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(p[j] + 1, n[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = n; }
    return p[b.length];
  };
  const readings = v => { // 30,000 is thirty thousand and 0,125 is an eighth; 1/8 works too
    const f = v.match(/^(\d+)\s*\/\s*(\d+)$/); if (f) return [{ n: f[1] / f[2] }];
    if (/^[1-9]\d{0,2}(,\d{3})+(?!\d)/.test(v)) v = v.replace(/,/g, '');
    const m = v.replace(/,/g, '.').match(/-?(?:\d+(?:\.(\d+))?|\.(\d+))/); if (!m) return [];
    return [{ n: +m[0], dec: (m[1] || m[2] || '').length, sig: m[0].replace(/^-?0*\.?0*|\./g, '').length }];
  };
  E.gapOk = (g, v) => {
    v = String(v || '').trim(); if (!v) return false;
    if (g.o) return v === g.o[g.c];
    if (g.n != null) return readings(v).some(x => Math.abs(x.n - g.n) <= Math.max(Math.abs(g.n) * 0.005, 1e-9) || (x.dec && x.sig > 1 && Math.abs(x.n - Math.round(g.n * 10 ** x.dec) / 10 ** x.dec) < 1e-9)); // a rounded answer, 0.13 for 0.125, is fine
    const x = tight(v), good = g.t.map(tight); if (!x) return false; if (good.includes(x)) return true;
    if (terms.has(x)) return false;              // a real name, but another one
    const d = Math.min(...good.map(w => { const n = far(x, w); return n <= (w.length >= 10 ? 2 : w.length >= 5 ? 1 : 0) ? n : 99; }));
    return d < 99 && ![...terms].some(w => !good.includes(w) && far(x, w) <= d); // Teres Minor must not pass as a slip of Teres Major
  };
  // an accepted name that is not the one we show: Rhomboids where the answer shown is Middle Trapezius
  E.gapOther = (g, v) => !!g.t && tight(v) !== tight(g.t[0]) && g.t.map(tight).includes(tight(v));
  E.checkFill = (q, b) => E.gaps(q).map((g, i) => E.gapOk(g, (b || [])[i]));
  E.gapText = g => (g.o ? g.o[g.c] : g.t ? g.t[0] : g.n + (g.u ? ' ' + g.u : ''));

  /* ---------- rounds ---------- */
  const sName = s => (s === 'both' ? 'שניהם ביחד' : D.subjects.find(x => x.id === s).name);
  E.sName = sName;
  E.keyOf = p => [p.kind, p.s || '', p.t || '', p.all ? 'all' : '', p.from || ''].join(':');
  E.titleOf = p => ({
    gen: () => 'סבב כללי · ' + sName(p.s),
    topic: () => T[p.t].name + (p.all ? ' · כל השאלות' : ''),
    mist: () => 'טעויות · ' + (p.t ? T[p.t].name : sName(p.s)),
    redo: () => 'הטעויות מהסבב הקודם',
    rev: () => 'שאלות החזרה',
    exam: () => 'מבחן לדוגמה'
  })[p.kind]();
  E.valid = p => !!p && ['gen', 'topic', 'mist', 'redo', 'rev', 'exam'].includes(p.kind) && (!p.t || !!T[p.t]) && (p.kind !== 'topic' || !!T[p.t]);

  const examPick = () => {
    const out = [];
    D.exam.forEach(part => part.topics.forEach(([t, closed, fill]) => {
      const pool = E.pool('both', t);
      ['mc', 'fill'].forEach((k, i) => {
        const want = [closed, fill || 0][i];
        const some = pool.filter(q => q.k === k);
        // questions not seen lately come first, and there is some chance in it, so that a second exam is a different one
        const w = q => (rec(q.id) ? rec(q.id)[3] : 0) + Math.random() * 1000;
        const picked = some.map(q => [w(q), q]).sort((a, b) => a[0] - b[0]).slice(0, want).map(x => x[1]);
        out.push(...U.shuffle(picked));
      });
    }));
    return out;
  };
  E.pick = p => {
    if (p.kind === 'gen') return order(E.general(p.s)).slice(0, SHORT);
    if (p.kind === 'topic') { const l = order(E.pool('both', p.t)); return p.all ? U.shuffle(l) : l.slice(0, SHORT); }
    if (p.kind === 'mist') { const l = E.mistakes(p.s, p.t).reverse(); return p.all ? U.shuffle(l) : l.slice(0, SHORT); }
    if (p.kind === 'redo') return U.shuffle((p.ids || []).map(id => Q[id]).filter(q => q && E.status(q.id) === 'bad'));
    if (p.kind === 'rev') return E.review();
    if (p.kind === 'exam') return examPick();
    return [];
  };
  E.openByKey = key => Object.values(S.s.open).find(r => r.key === key);
  E.openRounds = () => Object.values(S.s.open).filter(r => E.answered(r)).sort((a, b) => b.t1 - a.t1);
  E.has = a => !!a && (a.ok != null || a.c != null || (a.b || []).some(Boolean));
  const isExam = r => r.spec.kind === 'exam';
  E.answered = r => r.ids.filter(id => (isExam(r) ? E.has(r.ans[id]) : r.ans[id] && r.ans[id].ok != null)).length;
  E.right = r => r.ids.filter(id => r.ans[id] && r.ans[id].ok === 1).length;

  E.create = p => {
    const list = E.pick(p);
    if (!list.length) return null;
    const now = Date.now(), id = 'r' + now.toString(36) + Math.random().toString(36).slice(2, 4);
    const r = { id, key: E.keyOf(p), spec: p, s: p.s || (p.t ? T[p.t].s : 'both'), title: E.titleOf(p), ids: list.map(q => q.id), ord: {}, ans: {}, pos: 0, t0: now, t1: now, ms: 0, pts: 0 };
    list.forEach(q => { if (q.k === 'mc') r.ord[q.id] = q.fix ? q.o.map((_, i) => i) : U.shuffle(q.o.map((_, i) => i)); });
    // rounds nobody answered anything in are not worth keeping
    Object.values(S.s.open).forEach(o => { if (!E.answered(o)) delete S.s.open[o.id]; });
    S.s.open[id] = r;
    const open = Object.values(S.s.open).sort((a, b) => b.t1 - a.t1);
    open.slice(KEEP_OPEN).forEach(o => E.close(o));
    S.save();
    return r;
  };

  const today = () => { const k = U.day(); return (S.s.days[k] = S.s.days[k] || [0, 0]); };
  const score = ok => { // the day, the run and the points of one answer
    const s = S.s, d = today(); d[0]++; if (ok) d[1]++;
    let pts = 0;
    if (ok) { s.run++; s.best = Math.max(s.best, s.run); pts = 10 + (s.run >= 5 ? 10 : s.run >= 3 ? 5 : 0); } else s.run = 0;
    s.pts += pts; return pts;
  };
  const record = (r, id, ok) => { // one answer enters the statistics; returns the points it gave
    const s = S.s, x = s.q[id] || [0, 0, 0, 0];
    s.q[id] = [x[0] + 1, x[1] + (ok ? 1 : 0), ok ? 1 : 0, Date.now()];
    const pts = score(ok); r.pts += pts;
    return pts;
  };
  /* one finished piece of work in a tool: id is 'tool/piece'. Returns the points */
  E.kit = (id, ok) => { const x = S.s.kit[id] || [0, 0, 0, 0]; S.s.kit[id] = [x[0] + 1, x[1] + (ok ? 1 : 0), ok ? 1 : 0, Date.now()]; const pts = score(ok); E.badges(); S.save(); return pts; };
  E.kitStatus = id => { const x = S.s.kit[id]; return x ? (x[2] ? 'ok' : 'bad') : 'new'; };
  /* a = {c: option index} for multiple choice, {b: [texts]} for blanks, {ok: 0|1} for an open question */
  const grade = (q, a) => {
    if (q.k === 'mc') return { c: a.c, ok: a.c === q.c ? 1 : 0 };
    if (q.k === 'fill') { const h = E.checkFill(q, a.b).filter(Boolean).length; return { b: a.b, h, ok: h === E.gaps(q).length ? 1 : 0 }; }
    return { ok: a.ok ? 1 : 0 };
  };
  E.answer = (r, id, a) => {
    if (r.ans[id] && r.ans[id].ok != null) return null;
    const x = r.ans[id] = grade(Q[id], a), ok = x.ok;
    r.t1 = Date.now();
    const pts = record(r, id, ok);
    E.badges(); S.save();
    return { ok, pts };
  };
  E.draft = (r, id, b) => { if (b.some(Boolean)) r.ans[id] = { b }; else delete r.ans[id]; r.t1 = Date.now(); S.save(); }; // blanks filled so far
  E.nextOpen = r => { // the next question without an answer, looking forward and then from the start
    const n = r.ids.length, free = i => { const a = r.ans[r.ids[i]]; return !a || a.ok == null; };
    for (let d = 1; d <= n; d++) { const i = (r.pos + d) % n; if (free(i)) return i; }
    return -1;
  };
  E.skip = r => { // moves the question to the end of the round
    const [id] = r.ids.splice(r.pos, 1); r.ids.push(id); S.save();
  };

  /* A round leaves the "open" list: finished, or dropped in favour of a new one. Both are counted. */
  E.close = (r, handed) => {
    const exam = isExam(r);
    if (exam) r.ids.forEach(id => { if (E.has(r.ans[id])) { r.ans[id] = grade(Q[id], r.ans[id]); record(r, id, r.ans[id].ok); } }); // an exam is graded only here
    delete S.s.open[r.id];
    const a = r.ids.filter(id => r.ans[id] && r.ans[id].ok != null).length;
    if (!a && !handed) { S.save(); return null; }
    const full = exam ? !!handed : a === r.ids.length;
    const items = r.ids.map(id => { const x = r.ans[id] || {}; return x.ok == null ? [id, null] : x.b ? [id, x.ok, null, x.b, x.h] : [id, x.ok, x.c == null ? null : x.c]; });
    const ok = exam ? Math.round(10 * items.reduce((t, x) => t + E.worth(x), 0)) / 10 : E.right(r);
    let bonus = 0;
    if (full && ok === r.ids.length && ok >= 5) { bonus = 20; S.s.pts += bonus; }
    const d = { id: r.id, key: r.key, spec: r.spec, s: r.s, title: r.title, n: r.ids.length, a, ok, t: Date.now(), ms: r.ms, pts: r.pts + bonus, full: full ? 1 : 0, bonus, items };
    S.s.done.push(d);
    S.s.done = S.s.done.slice(-KEEP_DONE);
    S.s.done.slice(0, -KEEP_ITEMS).forEach(x => { x.items = []; });
    E.badges(); S.save();
    return d;
  };
  /* in an exam each blank gives its share of the question */
  E.worth = x => (x[1] === 1 ? 1 : x[4] ? x[4] / E.gaps(Q[x[0]]).length : 0);

  /* ---------- exam ---------- */
  E.setExam = (r, id, c) => { // nothing is counted before the exam is handed in. A second tap keeps the choice: a double tap must not clear it
    r.ans[id] = { c };
    r.t1 = Date.now(); S.save();
  };
  /* score of a finished exam: per part and per topic */
  E.examScore = d => D.exam.map((p, i) => {
    const mine = d.items.filter(x => E.partOf(Q[x[0]]) === i), by = {};
    mine.forEach(x => { const t = Q[x[0]].t; by[t] = by[t] || [0, 0]; by[t][1]++; by[t][0] += E.worth(x); });
    const r1 = v => Math.round(v * 10) / 10; Object.values(by).forEach(v => { v[0] = r1(v[0]); });
    return { name: p.name, n: mine.length, ok: r1(mine.reduce((a, x) => a + E.worth(x), 0)), by };
  });
  E.partOf = q => D.exam.findIndex(p => p.topics.some(([t]) => t === q.t));

  /* ---------- days in a row, badges ---------- */
  /* points and days of this device, together with those that came from other devices */
  E.points = () => Object.values(S.s.far).reduce((a, x) => a + x.p, S.s.pts);
  E.days = () => { const o = {}; [S.s.days, ...Object.values(S.s.far).map(x => x.d)].forEach(d => Object.entries(d).forEach(([k, x]) => { o[k] = o[k] ? [o[k][0] + x[0], o[k][1] + x[1]] : x.slice(); })); return o; };
  E.streak = () => {
    const days = E.days(); let k = U.day(), n = 0;
    if (!days[k]) k = U.addDays(k, -1);         // today is not over yet
    while (days[k]) { n++; k = U.addDays(k, -1); }
    return n;
  };
  E.bestStreak = () => {
    let best = 0, n = 0, prev = '';
    Object.keys(E.days()).sort().forEach(k => { n = prev && U.addDays(prev, 1) === k ? n + 1 : 1; best = Math.max(best, n); prev = k; });
    return best;
  };
  const total = () => Object.values(E.days()).reduce((a, d) => a + d[0], 0);
  E.total = total;
  E.BADGES = [
    ['first', 'סט ראשון', 'סיום סבב ראשון', () => S.s.done.some(d => d.full)],
    ['clean', 'סט נקי', 'סבב של 10 בלי טעות', () => S.s.done.some(d => d.full && d.n >= 10 && d.ok === d.n)],
    ['run10', 'עשר ברצף', '10 תשובות נכונות ברצף', () => S.s.best >= 10],
    ['n100', 'חימום', '100 תשובות', () => total() >= 100],
    ['n500', 'עומס יסף', '500 תשובות', () => total() >= 500],
    ['d3', 'שגרה', '3 ימים ברצף', () => E.bestStreak() >= 3],
    ['d7', 'התמדה', '7 ימים ברצף', () => E.bestStreak() >= 7],
    ['topic', 'שליטה בנושא', '80% בנושא אחד', () => E.topics('both').some(t => { const x = E.stat(E.pool('both', t.id)); return x.n && x.ok / x.n >= 0.8; })],
    ['exam', 'יום המבחן', 'מבחן לדוגמה אחד עד הסוף', () => S.s.done.some(d => d.spec.kind === 'exam' && d.full)],
    ['all', 'כל המאגר', 'כל השאלות נענו לפחות פעם אחת', () => { const x = E.stat(D.questions); return x.seen === x.n; }]
  ];
  E.badges = () => { E.BADGES.forEach(([id, , , test]) => { if (!S.s.badges[id] && test()) S.s.badges[id] = Date.now(); }); };

  window.E = E;
})();
