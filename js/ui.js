/* Screens. Each screen is a function that returns HTML; events are handled in one place at the bottom. */
(function () {
  'use strict';
  const { Q, T } = S, D = window.QUIZ, { esc, rich, build } = Object.assign({}, U, R);
  const main = document.getElementById('main'), dock = document.getElementById('dock');
  const picBox = document.getElementById('pic'), dlgBox = document.getElementById('dlg');
  const ABC = ['א', 'ב', 'ג', 'ד', 'ה'];
  const STEP = 30;
  const isSubj = s => ['intro', 'kin', 'both'].includes(s);
  const subjOf = r => (isSubj(r.arg) ? r.arg : S.s.set.subj);
  const nQ = n => U.count(n, 'שאלה אחת', 'שאלות');

  /* ---------- pieces ---------- */
  const act = (name, data) => ' data-act="' + name + '"' + Object.entries(data || {}).map(([k, v]) => ' data-' + k + '="' + esc(v) + '"').join('');
  const btn = (label, name, data, cls) => '<button type="button" class="btn ' + (cls || '') + '"' + act(name, data) + '>' + label + '</button>';
  const link = (label, href, cls) => '<a class="btn ' + (cls || '') + '" href="' + esc(href) + '">' + label + '</a>';
  const small = t => '<span class="sub">' + t + '</span>';
  const head = (title, back, extra) => '<div class="head"><button type="button" class="back"' + act('back', { to: back || '#/' }) + '><span aria-hidden="true">→</span> חזרה</button><h1 tabindex="-1">' + title + '</h1>' + (extra || '') + '</div>';
  const tabs = (name, s, q) => '<div class="tabs" role="group" aria-label="בחירת חומר">' + [['intro', 'מבוא לכושר גופני'], ['kin', 'קינזיולוגיה'], ['both', 'שניהם ביחד']].map(([id, t]) =>
    '<a href="' + esc(build(name, id, q)) + '" data-act="tab" class="tab t-' + id + '"' + (id === s ? ' aria-current="true"' : '') + '>' + t + '</a>').join('') + '</div>';
  const bar = x => { const ok = U.pct(x.ok, x.n), bad = U.pct(x.bad, x.n); return '<span class="bar" aria-hidden="true"><i class="ok" style="width:' + ok + '%"></i><i class="bad" style="width:' + bad + '%"></i></span>'; };
  /* the tools (js/t-*.js) sign up here: address, name, one line, topics whose screen links to it, and how much was done */
  const Kits = [];
  const kitLinks = list => '<nav class="grid kits" aria-label="כלים לקינזיולוגיה">' + list.map(k => link(esc(k.name) + small(k.note()), '#/' + k.id)).join('') + '</nav>';
  const noExam = t => (T[t].tag ? '<span class="tag">' + esc(T[t].tag) + '</span>' : '');
  const legend = '<p class="legend"><span><i class="ok"></i>נכון בפעם האחרונה</span><span><i class="bad"></i>טעות בפעם האחרונה</span><span><i></i>עוד לא נענתה</span></p>';
  const topicRows = s => { let last = ''; return E.topics(s).map(t => {
    const x = E.stat(E.pool('both', t.id)), h = s === 'both' && t.s !== last ? '<li class="group">' + esc(E.sName(t.s)) + '</li>' : ''; last = t.s;
    return h + '<li><a class="topic" href="' + build('topic', t.id) + '"><span class="tname">' + esc(t.name) + ' ' + noExam(t.id) + '</span><span class="tnum">' + x.ok + ' מתוך ' + x.n + '</span>' + bar(x) + '</a></li>';
  }).join(''); };
  const slideName = id => { const [d, n] = id.split('-'), k = D.decks[d]; return (k.unit || 'שקופית') + ' ' + (+n) + ' · ' + k.name; };
  const slideNames = ids => { // by deck: "קינזיולוגיה, שקופיות 61, 166"
    const g = new Map(); ids.forEach(id => { const [d, n] = id.split('-'); g.set(d, (g.get(d) || []).concat(+n)); });
    return [...g].map(([d, n]) => { const k = D.decks[d], u = k.unit || 'שקופית', many = { 'שקופית': 'שקופיות', 'עמוד': 'עמודים' }[u] || u; return k.name + ', ' + (n.length > 1 ? many : u) + ' ' + n.join(', '); }).join(' · ');
  };
  const src = id => { const v = (D.pics[id] || [])[2]; return esc(D.slides + id + '.webp' + (v ? '?v=' + v : '')); };
  const img = (id, cls) => { const [w, h] = D.pics[id] || [4, 3]; return '<img class="' + (cls || '') + '" src="' + src(id) + '" width="' + w + '" height="' + h + '" loading="lazy" decoding="async" alt="' + esc(D.decks[id.split('-')[0]] ? slideName(id) : 'תמונה לשאלה') + '">'; };
  const pic = (id, all) => '<button type="button" class="pic"' + act('pic', { id, of: (all || [id]).join(',') }) + ' aria-label="הגדלה: ' + esc(D.decks[id.split('-')[0]] ? slideName(id) : 'תמונה לשאלה') + '">' + img(id) + '</button>';
  const slides = q => { if (!q.s.length) return ''; const [a, ...rest] = q.s;
    return pic(a, q.s) + (rest.length ? '<div class="thumbs">' + rest.map(x => pic(x, q.s)).join('') + '</div>' : ''); };
  const why = q => (q.w ? '<p class="why">' + rich(q.w) + '</p>' : '') +
    (q.t === 'rev' ? '<p class="sub">לקובץ השאלות לא צורפו תשובות. התשובה וההסבר הם שלנו, לפי המצגות.</p>' : '') +
    (q.x ? '<p class="note"><b class="lab add">השלמה</b> ' + rich(q.x) + '</p>' : '') +
    (q.d ? '<p class="note"><b class="lab doubt">⚠ לבירור</b> ' + rich(q.d) + '</p>' : '');

  /* sentences with blanks. mode: ask (controls) | done (what was filled, and the right answer) | show (right answers only) */
  const fill = (q, b, mode) => {
    // what touches a blank stays on its line: the comma or full stop after it, and ב, ה, ו- before it
    const HEAD = /^[.,:;!?)]+/, TAIL = /(^|\s)(\S{1,3})$/, text = x => (typeof x === 'string' ? x : '');
    let k = -1; const lines = [[]];
    q.p.forEach((x, j) => {
      if (typeof x === 'string') {
        const t = (q.p[j + 1] ? x.replace(TAIL, '$1') : x).replace(j ? HEAD : /^$/, '');
        t.split('\n').forEach((l, i) => { if (i) lines.push([]); if (l) lines[lines.length - 1].push(rich(l)); }); return;
      }
      const i = ++k, v = (b || [])[i] || '', name = ' data-gap="' + i + '" aria-label="השלמה ' + (i + 1) + '"';
      let h;
      if (mode === 'ask') h = [x.o ? '<select class="gap"' + name + '><option value="">בחרו</option>' + x.o.map(o => '<option value="' + esc(o) + '"' + (o === v ? ' selected' : '') + '>' + U.plain(o) + '</option>').join('') + '</select>'
        : '<input class="gap" type="text"' + name + ' value="' + esc(v) + '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" ' + (x.n != null ? 'inputmode="decimal" size="7" placeholder="מספר"' : 'dir="auto" size="16" placeholder="להקליד"') + '>' + (x.u ? ' <bdi dir="ltr">' + esc(x.u) + '</bdi>' : '')];
      else if (mode === 'show') h = ['<b class="gapr ok">' + rich(E.gapText(x)) + '</b>'];
      else if (E.gapOk(x, v)) h = ['<b class="gapr ok"><span aria-hidden="true">✓</span><span class="vh">נכון: </span> ' + rich(E.gapOther(x, v) ? v : E.gapText(x)) + '</b>'].concat(E.gapOther(x, v) ? '<span class="gapalt">' + rich(E.gapText(x)) + '</span>' : []);
      else h = ['<span class="gapr bad"><span aria-hidden="true">✗</span><span class="vh">לא נכון: </span> <s>' + (v ? rich(v) : 'ריק') + '</s></span>', '<b class="gapr ok"><span class="vh">התשובה: </span>' + rich(E.gapText(x)) + '</b>'];
      h[0] = esc((TAIL.exec(text(q.p[j - 1])) || [])[2] || '') + h[0]; h[h.length - 1] += esc((HEAD.exec(text(q.p[j + 1])) || [''])[0]);
      lines[lines.length - 1].push(h.map(a => '<span class="tie">' + a + '</span>').join(' '));
    });
    return '<div class="fill">' + lines.map(l => '<p>' + l.join('') + '</p>').join('') + '</div>';
  };
  const kindName = { mc: '', fill: 'השלמת משפטים', open: 'שאלה פתוחה' };

  /* one question as a row that opens: bank, mistakes, round review */
  const row = (q, o = {}) => {
    const open = (R.ui().open || []).includes(q.id), st = o.st || E.status(q.id);
    const mark = { ok: ['✓', 'נכון'], bad: ['✗', 'טעות'], new: ['·', o.none || 'עוד לא נענתה'] }[st];
    const body = q.k === 'mc'
      ? '<ol class="alist">' + q.o.map((t, i) => '<li class="' + (i === q.c ? 'ok' : o.c === i ? 'bad' : '') + '">' + U.line(t) + (i === q.c ? small(' ✓ התשובה') : o.c === i ? small(' ✗ מה שסימנת') : '') + '</li>').join('') + '</ol>'
      : q.k === 'fill' ? fill(q, o.b, o.b ? 'done' : 'show') : '<div class="answer">' + rich(q.a) + '</div>';
    return '<li><details class="row" data-key="' + q.id + '"' + (open ? ' open' : '') + '><summary><span class="mk ' + st + '" title="' + mark[1] + '"><span aria-hidden="true">' + mark[0] + '</span><span class="vh">' + mark[1] + '</span></span><span class="rq">' + rich(q.q) + '<span class="sub">' + esc(T[q.t].name) + (kindName[q.k] ? ' · ' + kindName[q.k] : '') + (st === 'new' && o.none ? ' · <b>' + o.none + '</b>' : '') + ' ' + noExam(q.t) + '</span></span></summary>' +
      '<div class="rbody" data-q="' + q.id + '">' + (open ? rowBody(q, body) : '') + '</div><template>' + rowBody(q, body) + '</template></details></li>';
  };
  const rowBody = (q, body) => (q.i.length ? '<div class="qpics">' + q.i.map(id => pic(id, q.i)).join('') + '</div>' : '') + body + why(q) +
    (q.s.length ? '<p class="srcline">' + q.s.map(id => '<button type="button" class="lnk"' + act('pic', { id, of: q.s.join(',') }) + '>' + esc(slideName(id)) + '</button>').join(' ') + '</p>' : '');
  const rows = (list, opt) => { const n = Math.min(list.length, R.ui().n || STEP);
    return '<ul class="rows">' + list.slice(0, n).map(q => row(q, opt && opt(q))).join('') + '</ul>' + (n < list.length ? btn('עוד ' + Math.min(STEP, list.length - n) + ' שאלות ' + small('מוצגות ' + n + ' מתוך ' + list.length), 'more', {}, 'wide') : ''); };

  /* a bar loaded with one plate for each right answer */
  const barbell = (ok, n) => {
    const plates = n ? Math.round(6 * ok / n) : 0, h = [64, 64, 50, 50, 38, 38];
    let g = '<rect x="20" y="37" width="280" height="6" rx="3" class="steel"/><rect x="92" y="32" width="6" height="16" rx="2" class="steel"/><rect x="222" y="32" width="6" height="16" rx="2" class="steel"/>';
    for (let i = 0; i < plates; i++) { const y = 40 - h[i] / 2; g += '<rect class="p" x="' + (229 + i * 11) + '" y="' + y + '" width="9" height="' + h[i] + '" rx="3"/><rect class="p" x="' + (82 - i * 11) + '" y="' + y + '" width="9" height="' + h[i] + '" rx="3"/>'; }
    return '<svg class="barbell" viewBox="0 0 320 80" aria-hidden="true">' + g + '</svg>';
  };

  /* ---------- home ---------- */
  const openCard = r => { const a = E.answered(r), n = r.ids.length;
    return '<div class="oneopen"><div><b>' + esc(r.title) + '</b>' + small('נענו ' + a + ' מתוך ' + n) + '</div><div class="pair">' + link('להמשיך', build('round', r.id), 'pri') + btn('סגירת הסבב', 'dlg', { dlg: 'drop', r: r.id }, 'quiet') + '</div></div>'; };
  const Screens = {};
  Screens.home = route => {
    const s = subjOf(route); if (S.s.set.subj !== s) { S.s.set.subj = s; S.save(); }
    const pool = E.general(s), x = E.stat(pool), bad = E.mistakes(s).length, open = E.openRounds(), left = x.n - x.seen;
    const first = !E.total();
    return { title: '', cls: 's-' + s, html: tabs('home', s) +
      '<h1 class="vh" tabindex="-1">' + esc(E.sName(s)) + '</h1>' +
      (open.length ? '<section class="card cont"><h2>להמשיך מאיפה שעצרת</h2>' + openCard(open[0]) + (open.length > 1 ? '<details class="more" data-key="opens"' + ((R.ui().open || []).includes('opens') ? ' open' : '') + '><summary>' + U.count(open.length - 1, 'עוד סבב פתוח אחד', 'סבבים פתוחים נוספים') + '</summary>' + open.slice(1).map(openCard).join('') + '</details>' : '') + '</section>' : '') +
      '<section class="card go"><h2>' + (first ? 'מתחילים' : 'סבב חדש') + '</h2><p>' + (left ? 'יש כאן ' + nQ(left) + ' שעוד לא ראית. ' + (left === 1 ? 'היא באה ראשונה.' : 'הן באות ראשונות.') : 'ראית את כל השאלות. עכשיו חוזרים קודם על הטעויות.') + '</p>' +
      btn('סבב של 10 שאלות', 'start', { kind: 'gen', s }, 'pri big') + '</section>' +
      (s === 'both' ? '<section class="card exam"><h2>מבחן לדוגמה</h2><p>' + D.exam.map(p => p.n + ' ' + p.short).join(' ועוד ') + '. התשובות והציון מופיעים רק אחרי ההגשה.</p>' + link('למבחן לדוגמה', '#/exam', 'line') + '</section>' : '') +
      '<nav class="grid" aria-label="עוד דרכים לתרגל">' + link('הטעויות שלי' + small(bad ? nQ(bad) : 'אין כרגע'), build('mistakes', s)) + link('שאלות החזרה' + small(nQ(E.review().length)), '#/review') + link('מאגר השאלות' + small('חיפוש ותשובות'), build('bank', s)) + link('הלוח שלי' + small('התקדמות לפי נושא'), build('board', s)) + '</nav>' +
      (s !== 'intro' && Kits.length ? '<section><h2>כלים לקינזיולוגיה</h2>' + kitLinks(Kits) + '</section>' : '') +
      '<section><h2>תרגול לפי נושא</h2><ul class="topics">' + topicRows(s) + '</ul>' + legend + '</section>' };
  };

  /* ---------- topic ---------- */
  Screens.topic = route => {
    const t = T[route.arg]; if (!t || t.id === 'rev') return Screens.lost();
    const list = E.pool('both', t.id), x = E.stat(list), bad = E.mistakes('both', t.id).length;
    return { title: t.name, cls: 's-' + t.s, html: head(esc(t.name) + ' ' + noExam(t.id), build('home', t.s)) +
      '<section class="card"><p class="big"><b>' + x.ok + '</b> מתוך ' + x.n + ' נכונות בפעם האחרונה</p>' + bar(x) + '<p class="sub">נענו ' + x.seen + ' · טעויות ' + x.bad + ' · עוד לא נענו ' + (x.n - x.seen) + '</p></section>' +
      (t.info ? '<p class="info">' + esc(t.info) + '</p>' : '') +
      '<div class="stack">' + btn('סבב של ' + nQ(Math.min(10, x.n)), 'start', { kind: 'topic', t: t.id }, 'pri big') +
      (x.n > 10 ? btn('כל השאלות בנושא' + small(nQ(x.n) + '. אפשר לעצור באמצע ולהמשיך'), 'start', { kind: 'topic', t: t.id, all: 1 }, 'line') : '') +
      (bad ? btn('הטעויות בנושא' + small(nQ(bad)), 'start', { kind: 'mist', s: t.s, t: t.id, all: 1 }, 'line') : '') +
      link('לכל השאלות והתשובות במאגר', build('bank', t.s, { t: t.id }), 'quiet') + '</div>' +
      (Kits.some(k => k.topics.includes(t.id)) ? '<section><h2>כלים לנושא הזה</h2>' + kitLinks(Kits.filter(k => k.topics.includes(t.id))) + '</section>' : '') };
  };

  /* ---------- round ---------- */
  const revealed = id => (R.ui().shown || []).includes(id);
  const options = (r, q, o) => '<div class="opts" role="group" aria-label="תשובות">' + r.ord[q.id].map((oi, i) => {
    const a = r.ans[q.id] || {}, done = o.fb && a.ok != null, picked = a.c === oi;
    const cls = done ? (oi === q.c ? 'ok' : picked ? 'bad' : 'dim') : picked ? 'sel' : '';
    return '<button type="button" class="opt ' + cls + '"' + act('opt', { i: oi }) + (done ? ' aria-disabled="true"' : '') + (o.fb ? '' : ' aria-pressed="' + picked + '"') + '><span class="abc" aria-hidden="true">' + (done && oi === q.c ? '✓' : done && picked ? '✗' : ABC[i]) + '</span><span>' + U.line(q.o[oi]) + (done && oi === q.c ? '<span class="vh"> (התשובה הנכונה)</span>' : done && picked ? '<span class="vh"> (מה שסימנת, לא נכון)</span>' : '') + '</span></button>';
  }).join('') + '</div>';
  const segs = r => (r.ids.length > 20 ? '<span class="bar big" aria-hidden="true"><i class="ok" style="width:' + (100 * E.right(r) / r.ids.length) + '%"></i><i class="bad" style="width:' + (100 * (r.ids.filter(id => r.ans[id] && r.ans[id].ok === 0).length) / r.ids.length) + '%"></i></span>'
    : '<span class="segs" aria-hidden="true">' + r.ids.map((id, i) => { const a = r.ans[id]; return '<i class="' + (a && a.ok === 1 ? 'ok' : a && a.ok === 0 ? 'bad' : '') + (i === r.pos ? ' now' : '') + '"></i>'; }).join('') + '</span>');
  const qHead = (r, q, extra) => '<p class="qmeta">' + (extra ? '' : '<span class="chip">' + esc(T[q.t].name) + '</span>' + noExam(q.t)) + (kindName[q.k] ? '<span class="chip alt">' + kindName[q.k] + '</span>' : '') + (extra || '') + '</p>' +
    '<h1 class="q" tabindex="-1">' + rich(q.q) + '</h1>' + (q.i.length ? '<div class="qpics">' + q.i.map(id => pic(id, q.i)).join('') + '</div>' : '');
  const checkLabel = (q, a) => { const left = E.gaps(q).length - ((a && a.b) || []).filter(Boolean).length; return 'בדיקה' + (left ? small(left === 1 ? 'נשארה השלמה אחת' : 'נשארו ' + left + ' השלמות') : ''); };
  let gain = null; // points of the answer given just now, shown once

  Screens.round = route => {
    const r = S.s.open[route.arg];
    if (!r) { if (S.s.done.some(d => d.id === route.arg)) { setTimeout(() => (R.isOver() ? history.back() : R.go(build('result', route.arg), { replace: true }))); // "forward" to the dialog of an exam that was handed in: stay on the result
      return { title: '', html: '', dock: '' }; } return Screens.lost('הסבב הזה כבר לא שמור בדפדפן.'); }
    if (r.spec.kind === 'exam') return examScreen(r);
    const q = Q[r.ids[r.pos]], a = r.ans[q.id], done = a && a.ok != null, n = r.ids.length, shown = done || revealed(q.id);
    const last = done && E.nextOpen(r) < 0;
    let fb = '';
    if (done && q.k !== 'open') fb = '<p class="verdict ' + (a.ok ? 'ok' : 'bad') + '">' + (a.ok ? 'נכון' : q.k === 'fill' && a.h ? (a.h === 1 ? 'השלמה אחת נכונה מתוך ' + E.gaps(q).length : a.h + ' השלמות נכונות מתוך ' + E.gaps(q).length) : 'לא נכון') + (gain && gain.id === q.id && gain.pts ? ' <span class="pts"><bdi dir="ltr">+' + gain.pts + '</bdi> נקודות</span>' : '') + '</p>';
    if (q.k === 'open' && shown) fb = '<p class="verdict plain">התשובה' + (done ? (a.ok ? ' · סימנת: ידעתי' : ' · סימנת: לא ידעתי') : '') + '</p><div class="answer">' + rich(q.a) + '</div>';
    const showSlide = S.s.set.slide;
    const html = '<div class="rtop"><button type="button" class="back"' + act('exit') + '>יציאה</button><span class="cnt">' + (r.pos + 1) + ' מתוך ' + n + '</span>' + segs(r) + '</div>' +
      '<div class="cols"><section class="card qcard">' + qHead(r, q) + (q.k === 'mc' ? options(r, q, { fb: 1 }) : q.k === 'fill' ? fill(q, a && a.b, done ? 'done' : 'ask') : shown ? '' : '<p class="hint">כדאי לענות בקול או על דף, ואז לבדוק.</p>') + '</section>' +
      '<section class="card fb" id="fb"' + (shown ? '' : ' hidden') + ' data-say>' + (shown ? fb + why(q) + (q.s.length ? '<details class="slidebox" data-act="slidebox"' + (showSlide ? ' open' : '') + '><summary>' + (q.s.length > 1 ? 'השקופיות' : 'השקופית') + small(esc(slideNames(q.s))) + '</summary>' + slides(q) + '</details>' : '') : '') + '</section>' + (shown ? '' : '<p class="later">כאן יופיעו ההסבר והשקופית.<br>' + (q.k === 'mc' ? 'במקלדת: מספר התשובה, 1 עד ' + q.o.length + ', ואז Enter לשאלה הבאה.' : 'במקלדת: Tab עובר בין ההשלמות.') + '</p>') + '</div>';
    const prev = r.pos > 0 ? btn('הקודמת', 'prev', {}, 'line') : '';
    const left = r.ids.filter(id => !r.ans[id] || r.ans[id].ok == null).length;
    let d;
    if (done) d = prev + btn(last && r.pos === n - 1 ? 'לסיכום' : 'לשאלה הבאה', 'next', {}, 'pri grow');
    else if (q.k === 'open' && shown) d = btn('לא ידעתי', 'self', { ok: 0 }, 'badb grow') + btn('ידעתי', 'self', { ok: 1 }, 'okb grow');
    else d = prev + (q.k === 'open' ? btn('הצגת התשובה', 'reveal', {}, 'pri grow') : q.k === 'fill' ? btn(checkLabel(q, a), 'check', {}, 'pri grow') : '<span class="grow hint">בחרו תשובה</span>') + (left > 1 ? btn('דילוג', 'skip', {}, 'line') : '');
    return { title: r.title, cls: 's-' + q.sub, html, dock: d, fit: fitQ(r, q) };
  };

  /* ---------- exam ---------- */
  const examScreen = r => {
    const n = r.ids.length, q = Q[r.ids[r.pos]], a = r.ans[q.id] || {}, part = D.exam[E.partOf(q)];
    return { title: 'מבחן לדוגמה', cls: 's-both', fit: fitQ(r, q), html: '<div class="rtop"><button type="button" class="back"' + act('exit') + '>יציאה</button><span class="cnt">' + (r.pos + 1) + ' מתוך ' + n + '</span><span class="clock" id="clock" role="timer" aria-label="זמן שעבר">' + U.clock(r.ms) + '</span>' + btn('הגשה', 'dlg', { dlg: 'submit', r: r.id }, 'line sm') + '</div>' +
      '<section class="card qcard">' + qHead(r, q, '<span class="chip alt">' + esc(part.name) + '</span>') + (q.k === 'mc' ? options(r, q, {}) : fill(q, a.b, 'ask')) + '</section>',
      dock: (r.pos > 0 ? btn('הקודמת', 'enav', { d: -1 }, 'line') : '') + btn('כל השאלות' + small('<span id="nans">' + E.answered(r) + '</span> מתוך ' + n + ' נענו'), 'dlg', { dlg: 'map', r: r.id }, 'line grow') + (r.pos < n - 1 ? btn('הבאה', 'enav', { d: 1 }, 'pri grow') : btn('הגשה', 'dlg', { dlg: 'submit', r: r.id }, 'pri grow')) };
  };
  Screens.exam = () => {
    const open = E.openByKey(E.keyOf({ kind: 'exam' })), past = S.s.done.filter(d => d.spec.kind === 'exam' && d.full).slice(-5).reverse();
    const nFill = D.exam.reduce((a, p) => a + p.topics.reduce((b, t) => b + (t[2] || 0), 0), 0);
    return { title: 'מבחן לדוגמה', cls: 's-both', html: head('מבחן לדוגמה', build('home', 'both')) +
      '<section class="card"><ul class="plain">' + D.exam.map(p => '<li><b>' + esc(p.name) + ':</b> ' + nQ(p.n) + ' · ' + esc(p.what) + '</li>').join('') +
      '<li>ב-' + nFill + ' מהשאלות משלימים משפטים: בוחרים מרשימה או מקלידים. כל השלמה נכונה מוסיפה חלק מהנקודה.</li><li>אין משוב עד ההגשה. אפשר לחזור אחורה ולשנות תשובות.</li><li>השעון סופר קדימה. משך המבחן האמיתי לא ידוע לנו, ולכן אין הגבלת זמן.</li></ul></section>' +
      '<div class="stack">' + (open && E.answered(open) ? link('להמשיך את המבחן שהתחלת' + small('נענו ' + E.answered(open) + ' מתוך ' + open.ids.length), build('round', open.id), 'pri big') + btn('מבחן חדש', 'start', { kind: 'exam' }, 'line') : btn('להתחיל', 'start', { kind: 'exam' }, 'pri big')) + '</div>' +
      (past.length ? '<section><h2>מבחנים קודמים</h2><ul class="hist">' + past.map(histRow).join('') + '</ul></section>' : '') };
  };

  /* ---------- result ---------- */
  Screens.result = route => {
    const open = S.s.open[route.arg], d = open ? { id: open.id, spec: open.spec, s: open.s, title: open.title, n: open.ids.length, a: open.ids.filter(id => open.ans[id] && open.ans[id].ok != null).length, ok: E.right(open), pts: open.pts, ms: open.ms, items: open.ids.map(id => { const a = open.ans[id] || {}; return a.ok == null ? [id, null] : [id, a.ok, a.c == null ? null : a.c, a.b, a.h]; }) } : S.s.done.find(x => x.id === route.arg);
    if (!d) return Screens.lost('הסבב הזה כבר לא שמור בדפדפן.');
    const exam = d.spec.kind === 'exam', wait = open && exam, bad = d.items.filter(x => x[1] === 0).map(x => x[0]), still = bad.filter(id => E.status(id) === 'bad');
    const seen = exam && !open ? d.items : d.items.filter(x => x[1] != null);
    const f = route.q.f === 'bad' ? 'bad' : '', list = f ? seen.filter(x => x[1] !== 1) : seen;
    const score = wait ? '<p class="big">ענית על <b>' + E.answered(open) + '</b> מתוך ' + d.n + '</p><p>המבחן עוד לא הוגש, ולכן אין ציון. הזמן עצר ב-' + '<bdi>' + U.clock(d.ms) + '</bdi>.</p>'
      : barbell(d.ok, open ? d.a : d.n) + '<p class="big">' + (d.ok === 1 ? (exam ? '<b>נקודה אחת</b>' : '<b>תשובה אחת</b> נכונה') : '<b>' + d.ok + '</b> ' + (exam ? 'נקודות' : 'נכונות')) + ' מתוך ' + (open || !d.full ? d.a + ' שנענו' : d.n) + '</p>' +
        (open || !d.full ? '<p>הסבב לא הסתיים: נענו ' + d.a + ' מתוך ' + d.n + '.</p>' : '') +
        '<p class="sub">' + (d.pts ? d.pts + ' נקודות בלוח' + (d.bonus ? ' (כולל בונוס של ' + d.bonus + ' על סבב בלי טעויות)' : '') + ' · ' : '') + 'זמן: <bdi>' + U.clock(d.ms) + '</bdi></p>';
    const parts = exam && !open ? '<section class="card"><h2>הציון לפי חלקים</h2>' + E.examScore(d).map(p => '<div class="part"><p><b>' + esc(p.name) + '</b>: ' + p.ok + ' מתוך ' + p.n + ' · ' + U.pct(p.ok, p.n) + '%</p><table><tbody>' + Object.entries(p.by).map(([t, x]) => '<tr><th scope="row"><a href="' + build('topic', t) + '">' + esc(T[t].name) + '</a></th><td>' + x[0] + ' מתוך ' + x[1] + '</td></tr>').join('') + '</tbody></table></div>').join('') + '<p class="sub">שאלה שלא נענתה נחשבת כטעות. בשאלת השלמה כל השלמה נכונה מוסיפה חלק מהנקודה.</p></section>' : '';
    const p = d.spec, again = p.kind === 'redo' ? null : p, canAgain = again && (p.kind !== 'mist' || E.mistakes(p.s, p.t).length);
    const label = { gen: 'עוד סבב כללי', topic: p.all ? 'שוב כל השאלות בנושא' : 'עוד סבב באותו נושא', mist: 'עוד סבב טעויות', rev: 'שוב שאלות החזרה', exam: 'מבחן חדש' }[p.kind];
    const go = open ? btn('להמשיך מאיפה שעצרת', 'cont', { r: d.id }, 'pri big')
      : canAgain ? btn(label, 'start', p, 'pri big') : '';
    return { title: 'סיכום', cls: 's-' + d.s, html: head(open ? 'עצרת באמצע' : 'סיכום', build('home', S.s.set.subj)) +
      '<section class="card result"><p class="sub">' + esc(d.title) + '</p>' + score + '</section>' + parts +
      '<div class="stack">' + go + (still.length ? btn('לתרגל את הטעויות מהסבב הזה' + small(nQ(still.length)), 'start', { kind: 'redo', from: d.id }, canAgain || open ? 'line' : 'pri big') : '') +
      (!open && p.kind !== 'gen' ? btn('סבב כללי' + small(E.sName(S.s.set.subj)), 'start', { kind: 'gen', s: S.s.set.subj }, 'line') : '') + btn('לדף הבית', 'home', {}, 'quiet') + '</div>' +
      (seen.length && !wait ? '<section><h2>מה היה בסבב</h2><div class="filters"><button type="button" class="fchip"' + act('filter', { f: '' }) + ' aria-pressed="' + !f + '">הכול (' + seen.length + ')</button><button type="button" class="fchip"' + act('filter', { f: 'bad' }) + ' aria-pressed="' + !!f + '">' + (exam ? 'טעויות ולא נענו' : 'טעויות') + ' (' + seen.filter(x => x[1] !== 1).length + ')</button></div>' +
        (list.length ? rows(list.map(x => Q[x[0]]), q => { const x = d.items.find(y => y[0] === q.id); return { st: x[1] === 1 ? 'ok' : x[1] === 0 ? 'bad' : 'new', c: x[2], b: x[1] == null ? null : x[3], none: 'לא נענתה' }; }) : '<p class="empty">אין כאן טעויות.</p>') + '</section>' : '') };
  };

  /* ---------- mistakes ---------- */
  const topicSelect = (s, t, counts) => '<label class="field"><span>נושא</span><select data-change="t"><option value="">כל הנושאים</option>' + D.topics.filter(x => x.id === 'rev' ? true : s === 'both' || x.s === s).filter(x => !counts || counts(x.id) || x.id === t).map(x => '<option value="' + x.id + '"' + (x.id === t ? ' selected' : '') + '>' + esc(x.name) + (counts ? ' (' + counts(x.id) + ')' : '') + '</option>').join('') + '</select></label>';
  Screens.mistakes = route => {
    const s = subjOf(route), all = E.mistakes(s), t = T[route.q.t] ? route.q.t : '', list = t ? all.filter(q => q.t === t) : all;
    return { title: 'הטעויות שלי', cls: 's-' + s, html: head('הטעויות שלי', build('home', s)) + tabs('mistakes', s) +
      (all.length ? topicSelect(s, t, id => all.filter(q => q.t === id).length) : '') +
      (list.length ? '<div class="stack">' + (list.length > 10 ? btn('10 טעויות', 'start', { kind: 'mist', s, t }, 'pri big') + btn('כל הטעויות' + small(nQ(list.length)), 'start', { kind: 'mist', s, t, all: 1 }, 'line') : btn('לתרגל ' + (list.length === 1 ? 'את הטעות' : 'את ' + list.length + ' הטעויות'), 'start', { kind: 'mist', s, t, all: 1 }, 'pri big')) + '</div><p class="sub">שאלה יוצאת מהרשימה אחרי תשובה נכונה.</p>' + rows(list)
        : '<div class="empty"><p>' + (all.length ? 'אין טעויות בנושא הזה.' : 'אין כאן טעויות. שאלה שתענו עליה לא נכון תחכה כאן לתרגול חוזר.') + '</p>' + btn('סבב של 10 שאלות', 'start', { kind: 'gen', s }, 'pri') + '</div>') };
  };

  /* ---------- bank ---------- */
  const index = {}; const hay = q => index[q.id] || (index[q.id] = E.withNames(U.norm([q.q, (q.o || []).join(' '), (q.p || []).map(x => (typeof x === 'string' ? x : E.gapText(x))).join(' '), q.a, q.w, q.x, q.d, T[q.t].name, q.s.map(slideName).join(' ')].join(' '))));
  const bankList = route => { const s = subjOf(route), t = T[route.q.t] ? route.q.t : '', st = route.q.st || '', text = U.norm(route.q.q || ''), at = /(?:^| )(?:שקופיות|שקופית|עמוד) (\d+)(?= |$)/.exec(text), slide = at && +at[1],
      rest = at ? text.replace(at[0], ' ') : text, plain = rest.split(' ').filter(Boolean),
      find = words => D.questions.filter(q => E.inSubject(q, s) && (!t || q.t === t) && (!st || E.status(q.id) === st) && (!at || q.s.some(x => +x.split('-')[1] === slide)) && words.every(w => U.has(hay(q), w))),
      byName = find(E.askNames(rest)); return byName.length ? byName : find(plain); };   // "lower trapezius" is also in "Trapezius (middle and lower)"
  const bankBody = route => { const list = bankList(route); return '<p class="sub" role="status">' + (list.length ? (list.length === 1 ? 'נמצאה ' : 'נמצאו ') + nQ(list.length) : '') + '</p>' + (list.length ? rows(list) : '<div class="empty"><p>לא נמצאו שאלות. אפשר לנסות מילה קצרה יותר או לנקות את הסינון.</p>' + btn('ניקוי הסינון', 'clear', {}, 'line') + '</div>'); };
  Screens.bank = route => { const s = subjOf(route), t = T[route.q.t] ? route.q.t : '', st = route.q.st || '';
    return { title: 'מאגר השאלות', cls: 's-' + s, html: head('מאגר השאלות', build('home', s)) + tabs('bank', s, { q: route.q.q, st }) +
      '<div class="filterbox"><label class="field wide"><span>חיפוש</span><input type="search" id="search" value="' + esc(route.q.q || '') + '" placeholder="מילה, שריר או מספר שקופית" autocomplete="off" enterkeyhint="search"></label>' + topicSelect(s, t) +
      '<label class="field"><span>מצב</span><select data-change="st">' + [['', 'הכול'], ['new', 'עוד לא נענו'], ['bad', 'טעויות'], ['ok', 'נענו נכון']].map(([v, n]) => '<option value="' + v + '"' + (v === st ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label></div><div id="found">' + bankBody(route) + '</div>' }; };

  /* ---------- review questions ---------- */
  Screens.review = () => { const list = E.review(), x = E.stat(list);
    return { title: 'שאלות החזרה', cls: 's-both', html: head('שאלות החזרה', build('home', S.s.set.subj)) +
      '<section class="card"><p>השאלות מקובץ החזרה למבדק 1, בנוסח ובסדר המקוריים. <b>לקובץ לא צורפו תשובות. התשובות וההסברים כאן הם שלנו</b>, לפי המצגות.</p>' + bar(x) + '<p class="sub">נענו ' + x.seen + ' מתוך ' + x.n + ' · טעויות ' + x.bad + '</p></section>' +
      '<div class="stack">' + btn('כל ' + list.length + ' השאלות לפי הסדר', 'start', { kind: 'rev' }, 'pri big') + (x.bad ? btn('רק הטעויות' + small(nQ(x.bad)), 'start', { kind: 'mist', s: 'both', t: 'rev', all: 1 }, 'line') : '') + '</div><section><h2>השאלות והתשובות</h2>' + rows(list) + '</section>' }; };

  /* ---------- board ---------- */
  const histRow = d => '<li><a href="' + build('result', d.id) + '"><span class="hname">' + esc(d.title) + small(U.dateShort(d.t) + (d.full ? '' : ' · לא הסתיים, נענו ' + d.a + ' מתוך ' + d.n)) + '</span><span class="hnum">' + d.ok + ' מתוך ' + (d.full ? d.n : d.a) + '<b>' + U.pct(d.ok, d.full ? d.n : d.a) + '%</b></span></a></li>';
  const chart = list => { // one bar for each of the last rounds, oldest on the right as in Hebrew reading order
    const H = 96, W = 320, n = list.length, slot = Math.min(28, W / n), w = Math.min(20, slot - 2);
    return '<figure class="chart"><figcaption>דיוק בסבבים האחרונים, מהישן (מימין) לחדש</figcaption><svg viewBox="0 0 ' + (W + 34) + ' ' + (H + 26) + '" role="img" aria-label="דיוק ב-' + n + ' הסבבים האחרונים. הרשימה המלאה מופיעה מתחת">' +
      [0, 50, 100].map(v => '<line x1="0" x2="' + W + '" y1="' + (12 + H - v * H / 100) + '" y2="' + (12 + H - v * H / 100) + '" class="gridl"/><text x="' + (W + 32) + '" y="' + (16 + H - v * H / 100) + '" class="ax" text-anchor="end" direction="ltr">' + v + '%</text>').join('') +
      list.map((d, i) => { const v = U.pct(d.ok, d.full ? d.n : d.a), h = Math.max(2, v * H / 100), x = W - (i + 1) * slot + (slot - w) / 2; return '<g class="col"><title>' + esc(d.title) + ', ' + U.dateShort(d.t) + ': ' + v + '%</title><rect x="' + (W - (i + 1) * slot) + '" y="0" width="' + slot + '" height="' + (H + 12) + '" fill="transparent"/><path class="colb" d="M' + x + ' ' + (12 + H) + 'v-' + Math.max(0, h - 4) + 'q0-4 4-4h' + (w - 8) + 'q4 0 4 4v' + Math.max(0, h - 4) + 'z"/>' + (i === n - 1 ? '<text x="' + (x + w / 2) + '" y="' + (8 + H - h) + '" class="val" text-anchor="middle" direction="ltr">' + v + '%</text>' : '') + '</g>'; }).join('') + '</svg></figure>'; };
  Screens.board = route => { const s = subjOf(route), x = E.stat(D.questions.filter(q => E.inSubject(q, s))), rv = E.stat(E.review()), st = E.streak();
    const done = S.s.done.filter(d => (s === 'both' || d.s === s) && d.a), last = done.slice(-12), nH = R.ui().h || 5, hist = done.slice().reverse();
    return { title: 'הלוח שלי', cls: 's-' + s, html: head('הלוח שלי', build('home', s)) + 
      '<div class="tiles"><div><b>' + E.points() + '</b>נקודות</div><div><b>' + st + '</b>' + (st === 1 ? 'יום' : 'ימים') + ' ברצף' + small('שיא ' + E.bestStreak()) + '</div><div><b>' + S.s.best + '</b>שיא נכונות ברצף</div></div>' + tabs('board', s) +
      '<div class="tiles"><div><b>' + x.seen + '</b>נענו מתוך ' + x.n + '</div><div><b>' + (x.tries ? U.pct(x.hits, x.tries) + '%' : '–') + '</b>דיוק בכל התשובות</div><div><b>' + x.bad + '</b>טעויות פתוחות</div></div>' +
      (last.length ? '<section class="card">' + chart(last) + '</section><section><h2>הסבבים שלי</h2><ul class="hist">' + hist.slice(0, nH).map(histRow).join('') + '</ul>' + (hist.length > nH ? btn('עוד סבבים', 'moreh', {}, 'line') : '') + '</section>' : '<p class="empty">כאן יופיעו הסבבים שלך, אחרי הסבב הראשון.</p>') +
      '<section><h2>שליטה לפי נושא</h2><ul class="topics">' + topicRows(s) + '<li><a class="topic" href="#/review"><span class="tname">שאלות החזרה</span><span class="tnum">' + rv.ok + ' מתוך ' + rv.n + '</span>' + bar(rv) + '</a></li></ul>' + legend + '</section>' +
      (s !== 'intro' && Kits.length ? '<section><h2>כלים לקינזיולוגיה</h2>' + kitLinks(Kits) + '</section>' : '') +
      '<section><h2>תגים</h2><ul class="badges">' + E.BADGES.map(([id, n, d]) => '<li class="' + (S.s.badges[id] ? 'on' : '') + '"><b>' + n + '</b>' + small(d) + '<span class="vh">' + (S.s.badges[id] ? 'הושג' : 'עוד לא') + '</span></li>').join('') + '</ul></section>' +
      '<details class="more" data-key="how"' + ((R.ui().open || []).includes('how') ? ' open' : '') + '><summary>איך נספרות הנקודות</summary><p>תשובה נכונה: 10 נקודות. מהשלישית ברצף מתווספות 5, ומהחמישית ברצף 10. סבב שלם בלי טעויות: עוד 20.</p></details>' +
      '<section><h2>מכשיר אחר</h2><p class="sub">ההתקדמות נשמרת רק בדפדפן הזה, במכשיר הזה. אפשר להעביר אותה עם קוד.</p>' + link('העברת התקדמות', '#/transfer', 'line') + '</section><section class="reset">' + btn('מחיקת ההתקדמות', 'dlg', { dlg: 'reset' }, 'quiet') + '</section>' }; };

  Screens.lost = msg => ({ title: 'לא נמצא', cls: 's-both', html: head('הדף לא נמצא', '#/') + '<div class="empty"><p>' + (msg || 'הכתובת לא מתאימה לאף מסך באתר.') + '</p>' + btn('לדף הבית', 'home', {}, 'pri') + '</div>' });

  /* ---------- dialogs ---------- */
  const Dialogs = {
    resume: (q, r) => r && { t: 'יש סבב פתוח', p: esc(r.title) + ': נענו ' + E.answered(r) + ' מתוך ' + r.ids.length + '.', b: btn('להמשיך מאיפה שעצרת', 'cont2', { r: r.id }, 'pri') + btn('להתחיל מחדש', 'restart', { r: r.id }, 'line') + btn('ביטול', 'closedlg', {}, 'quiet') },
    drop: (q, r) => r && { t: 'לסגור את הסבב?', p: 'מה שענית נשמר ונספר. לא יהיה אפשר להמשיך את הסבב הזה.', b: btn('לסגור', 'drop', { r: r.id }, 'pri') + btn('להשאיר פתוח', 'closedlg', {}, 'line') },
    submit: (q, r) => { if (!r) return null; const left = r.ids.length - E.answered(r); return { t: 'להגיש את המבחן?', p: (left ? (left === 1 ? 'נשארה ' : 'נשארו ') + nQ(left) + ' בלי תשובה. ' : 'ענית על כל השאלות. ') + 'אחרי ההגשה אי אפשר לשנות.', b: btn('להגיש', 'handin', { r: r.id }, 'pri') + btn('לחזור למבחן', 'closedlg', {}, 'line') }; },
    map: (q, r) => r && { t: 'כל השאלות', p: '', b: '<div class="map">' + D.exam.map((p, i) => '<p>' + esc(p.name) + '</p><div>' + r.ids.map((id, k) => (E.partOf(Q[id]) === i ? '<button type="button" class="' + (r.ans[id] ? 'on' : '') + (k === r.pos ? ' now' : '') + '"' + act('goto', { i: k, r: r.id }) + ' aria-label="שאלה ' + (k + 1) + (r.ans[id] ? ', נענתה' : ', לא נענתה') + '">' + (k + 1) + '</button>' : '')).join('') + '</div>').join('') + '</div>' + btn('סגירה', 'closedlg', {}, 'line') },
    reset: () => ({ t: 'למחוק את כל ההתקדמות?', p: 'הנקודות, הטעויות, הסבבים, התגים ורצף הימים יימחקו מהדפדפן הזה. אי אפשר לשחזר.', b: btn('למחוק הכול', 'reset', {}, 'badb') + btn('ביטול', 'closedlg', {}, 'line') })
  };
  const openBox = box => { if (!box.open) { if (box.showModal) box.showModal(); else box.setAttribute('open', ''); } };
  const shutBox = box => { if (box.open) { if (box.close) box.close(); else box.removeAttribute('open'); } };
  R.onOverlay = route => {
    const id = route.q.slide;
    if (id && D.pics[id]) {
      const of = (route.q.of || id).split(',').filter(x => D.pics[x]), i = Math.max(0, of.indexOf(id)), deck = D.decks[id.split('-')[0]];
      const at = picBox.open ? [...picBox.querySelectorAll('button')].indexOf(document.activeElement) : -1;
      picBox.innerHTML = '<div class="pbar"><button type="button" class="btn line"' + act('closepic') + '>סגירה</button><b id="ptitle">' + (deck ? esc(slideName(id)) : 'תמונה לשאלה') + '</b>' + (of.length > 1 ? '<span class="pnav"><button type="button" class="btn line"' + act('picgo', { id: of[i - 1] || '' }) + (i ? '' : ' disabled') + '>הקודמת</button><button type="button" class="btn line"' + act('picgo', { id: of[i + 1] || '' }) + (i < of.length - 1 ? '' : ' disabled') + '>הבאה</button></span>' : '') + '</div><button type="button" class="pview"' + act('zoom') + ' aria-label="הגדלה או הקטנה">' + img(id).replace('loading="lazy" ', '') + '</button><p class="sub">הקשה על התמונה מגדילה ומקטינה.</p>';
      picBox.classList.remove('zoom'); openBox(picBox);
      if (at >= 0) { const l = picBox.querySelectorAll('button'); (l[at] && !l[at].disabled ? l[at] : l[0]).focus({ preventScroll: true }); } // the next page: the keyboard stays on the same button
    } else { shutBox(picBox); picBox.innerHTML = ''; }
    const make = Object.prototype.hasOwnProperty.call(Dialogs, route.q.dlg || '') && Dialogs[route.q.dlg], x = make && make(route.q, S.s.open[route.q.r || route.arg]);
    if (x) { dlgBox.innerHTML = '<h2 id="dtitle" tabindex="-1">' + x.t + '</h2>' + (x.p ? '<p>' + x.p + '</p>' : '') + '<div class="stack">' + x.b + '</div>'; openBox(dlgBox); }
    else { shutBox(dlgBox); dlgBox.innerHTML = ''; }
  };

  /* ---------- drawing ---------- */
  let lock = 0; // for a moment after the screen changes, a second tap does nothing
  const hold = (ms = 350) => { lock = Date.now() + ms; };
  const notice = document.getElementById('notice');
  const chips = () => { document.getElementById('pts').textContent = E.points(); const st = E.streak(); document.getElementById('days').innerHTML = st === 1 ? '<b>יום אחד</b>' : '<b>' + st + '</b> ימים'; notice.textContent = S.notice; notice.hidden = !S.notice; document.getElementById('chips').setAttribute('href', build('board', S.s.set.subj)); };
  /* for a screen reader: what is new inside [data-say]. The place it is written in is always on the page, because a new one that comes already filled is not read */
  const say = document.getElementById('say');
  let live = null; // the screen on show. fit(): the layout, once it is drawn and again when the phone is turned; after(main): then; leave(): runs before the next one is
  const draw = (route, how) => {
    if (live && live.leave) { const f = live.leave; live = null; f(route); }
    if (route.name !== 'round') E.openRounds().filter(r => r.spec.kind !== 'exam' && E.answered(r) === r.ids.length).forEach(r => E.close(r, true)); // all answered, left without "לסיכום"
    const f = Object.prototype.hasOwnProperty.call(Screens, route.name) && route.name !== 'lost' ? Screens[route.name] : null, x = (f || Screens.lost)(f ? route : undefined);
    document.body.className = (x.cls || '') + (x.dock ? ' hasdock' : '') + ' p-' + route.name;
    document.title = (x.title ? x.title + ' · ' : '') + D.name;
    main.innerHTML = x.html; dock.innerHTML = x.dock ? '<div class="dockin">' + x.dock + '</div>' : ''; dock.hidden = !x.dock;
    chips(); timer(route); live = x; if (x.fit) x.fit(); if (x.after) x.after(main);
    say.textContent = ''; const news = [...main.querySelectorAll('[data-say]')].find(e => !e.hidden && e.textContent.trim()); if (news && how === 'first') setTimeout(() => { if (news.isConnected) say.textContent = (news.querySelector('.verdict') || news).innerText.replace(/\s+/g, ' '); }, 150);
    if (how === 'first') return;
    const from = how === 'back' && R.ui().at, link = from && [...main.querySelectorAll('a[href]')].find(a => a.getAttribute('href') === from), h = link || main.querySelector('h1'); // back in a list: the keyboard goes on from the line that was opened
    if (h) h.focus({ preventScroll: true });
  };
  /* A question on an upright phone gets the spacing of the site (--roomy, app.css), but no answer goes under the bar because of it. The first of these that shows all the answers:
     1 the spacing as it is, the pictures down to 85% of their height; 2 dense, the pictures down to 65%, and two pictures may stand side by side.
     When nothing does, it is dense and no picture is made lower; two pictures stand side by side if that shows more answers.
     What was settled for a question stays when it is drawn again, so that nothing moves under the finger.
     parts: what may become dense (.snug); items: the answers; pics: the pictures above them */
  let settled = {};
  const settle = (key, parts, items, pics) => {
    const box = pics.length > 1 && pics[0].closest('.qpics'), rem = parseFloat(getComputedStyle(document.documentElement).fontSize), n = items.length;
    const put = (snug, side, h) => { parts.forEach(e => e.classList.toggle('snug', snug)); if (box) box.classList.toggle('side', side); pics.forEach((p, i) => { p.style.maxHeight = h ? h[i] + 'px' : ''; }); };
    if (!matchMedia('(max-width:40rem)').matches || window.innerHeight < 36 * rem) return put(false, false);
    if (settled.key === key && settled.w === window.innerWidth) return put(...settled.how);
    if (!n) return;
    const high = () => pics.map(p => p.getBoundingClientRect().height), under = e => e.getBoundingClientRect().bottom + window.scrollY - (window.innerHeight - dock.offsetHeight); // as when the page is at its top
    const LEAST = 0.65; put(false, false); const whole = high(); let how = null, best = [true, false], most = -1;
    for (const [snug, side, least] of [[false, false, 0.85], [true, false, LEAST], [true, true, LEAST]]) {
      if (side && !box) continue;
      put(snug, side); const h = high(), over = items.map(under), all = side ? Math.max(...h) : h.reduce((a, x) => a + x, 0), part = over[n - 1] <= 0.5 ? 1 : all ? 1 - (over[n - 1] + 4) / all : 0;
      if (part >= least && h.every((x, i) => x * part >= whole[i] * LEAST)) { how = [snug, side, part < 1 ? h.map(x => Math.floor(x * part)) : null]; break; }
      const seen = over.filter(x => x <= 0.5).length; if (snug && seen > most && h.every((x, i) => x >= whole[i] * LEAST)) { most = seen; best = [snug, side]; }
    }
    how = how || best;
    settled = { key, w: window.innerWidth, how }; put(...how);
  };
  let across = window.innerWidth; // a turned phone. Not a new height alone: that is the address bar
  window.addEventListener('resize', () => { if (window.innerWidth !== across) { across = window.innerWidth; if (live && live.fit) live.fit(); } });
  const fitQ = (r, q) => () => { const all = s => [...main.querySelectorAll(s)]; settle(r.id + '/' + q.id, all('.rtop, .qcard'), all(q.k === 'mc' ? '.opt' : '.qcard .gap'), all('.qcard .qpics img')); };
  let started = false;
  R.onScreen = (route, how) => { hold(); draw(route, started ? how : 'first'); started = true; };
  const again = () => draw(R.route(), 'first');
  const round = () => S.s.open[R.route().arg];
  const move = (r, i) => { r.pos = i; gain = null; S.save(); hold(); again(); window.scrollTo(0, 0); const h = main.querySelector('h1'); if (h) h.focus({ preventScroll: true }); };
  const finish = r => { E.close(r, true); R.go(build('result', r.id), { replace: true }); };
  /* another tab or window changed the data: draw again when the user comes back here, so that nothing jumps under their hands */
  let stale = false;
  const refresh = () => { if (!document.hidden && stale) { stale = false; R.redraw(); } };
  S.onOther = old => {
    const id = R.route().name === 'round' && R.route().arg, r = id && old.open[id];
    if (r && !S.s.open[id] && !E.answered(r)) S.s.open[id] = r;   // the other window cleans rounds with no answers, but this one is on the screen
    const sig = x => x && JSON.stringify([x.ids, x.ans, x.pos]);
    if (!id || sig(r) !== sig(S.s.open[id])) stale = true;         // a round that did not change is not drawn again: the first tap must count
    chips();
  };
  document.addEventListener('visibilitychange', refresh); window.addEventListener('focus', refresh);

  /* time runs only while the round is on the screen */
  let tick = 0, last = 0, sinceSave = 0, timed = '';
  const addTime = r => { const now = Date.now(); if (!document.hidden) { const d = Math.min(now - last, 2000); r.ms += d; sinceSave += d; } last = now; };
  const timer = route => {
    clearInterval(tick);
    const r = route.name === 'round' && S.s.open[route.arg];
    if (!r) { timed = ''; return; }
    if (timed === r.id) addTime(r); else { timed = r.id; last = Date.now(); }
    const show = () => { const c = document.getElementById('clock'); if (c) c.textContent = U.clock(r.ms); }; show();
    tick = setInterval(() => { const r2 = round(); if (!r2) { clearInterval(tick); return; } addTime(r2); const c = document.getElementById('clock'); if (c) c.textContent = U.clock(r2.ms); if (sinceSave > 5000) { sinceSave = 0; S.save(); } }, 500);
  };
  window.addEventListener('pagehide', () => { if (round()) S.save(); });

  /* ---------- actions ---------- */
  const start = (p, force) => {
    const old = E.openByKey(E.keyOf(p));
    if (old && !force && E.answered(old)) { R.over({ dlg: 'resume', r: old.id }); return; }
    if (old) E.close(old);
    const r = E.create(p); if (!r) { R.redraw(); return; }
    R.go(build('round', r.id));
  };
  const specFrom = d => { const p = { kind: d.kind }; ['s', 't', 'from'].forEach(k => { if (d[k]) p[k] = d[k]; }); if (d.all && d.all !== '0') p.all = 1; 
    if (p.kind === 'redo') { const x = S.s.done.find(y => y.id === p.from), o = S.s.open[p.from]; p.ids = x ? x.items.filter(y => y[1] === 0).map(y => y[0]) : o ? o.ids.filter(id => o.ans[id] && o.ans[id].ok === 0) : []; p.s = x ? x.s : o ? o.s : 'both'; } return p; };
  const answerNow = (r, a) => {
    const id = r.ids[r.pos], res = E.answer(r, id, a); if (!res) return again();
    if (Q[id].k === 'open') { next(r); return; }
    gain = { id, pts: res.pts }; hold(); again();
    const fb = document.getElementById('fb'), v = fb.querySelector('.verdict'), nx = dock.querySelector('[data-act=next]');
    if (nx) nx.focus({ preventScroll: true });
    const at = v.getBoundingClientRect(), low = at.bottom + 70 - (window.innerHeight - dock.offsetHeight), over = low > 0 ? low : Math.min(0, at.top - 16); // the verdict and the start of the explanation: above the bar, and in the wide layout not above the screen
    if (over) window.scrollBy({ top: over, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const next = r => { if (r.pos < r.ids.length - 1 && r.ans[r.ids[r.pos + 1]] && r.ans[r.ids[r.pos + 1]].ok != null) return move(r, r.pos + 1); const i = E.nextOpen(r); if (i < 0) finish(r); else move(r, i); };
  const reveal = r => { const ui = R.ui(); ui.shown = (ui.shown || []).concat(r.ids[r.pos]); R.keepUi(); hold(); again(); const b = dock.querySelector('.okb'); if (b) b.focus({ preventScroll: true }); };
  const selfMark = (r, ok) => {
    answerNow(r, { ok });
  };

  const Acts = {
    back: d => R.back(d.to), home: () => R.home(build('home', S.s.set.subj)),
    start: d => start(specFrom(d)),
    dlg: d => R.over({ dlg: d.dlg, r: d.r }), closedlg: () => R.closeOver(),
    cont: d => R.go(build('round', d.r), { replace: true }),
    cont2: d => R.closeOver(() => R.go(build('round', d.r), { replace: R.route().name === 'result' })),
    restart: d => { const r = S.s.open[d.r]; if (r) R.closeOver(() => start(r.spec, true)); },
    drop: d => { const r = S.s.open[d.r]; if (r) E.close(r); R.closeOver(() => R.redraw()); },
    reset: () => { S.reset(); R.closeOver(() => { R.redraw(); window.scrollTo(0, 0); notice.textContent = 'ההתקדמות נמחקה.'; notice.hidden = false; }); },
    handin: d => { const r = S.s.open[d.r]; if (r) R.closeOver(() => finish(r)); },
    goto: d => { const r = S.s.open[d.r]; if (r) { r.pos = +d.i; S.save(); R.closeOver(() => move(r, +d.i)); } },
    exit: () => { const r = round(); if (r && E.answered(r)) R.go(build('result', r.id), { replace: true }); else R.back('#/'); },
    opt: d => { const r = round(); if (!r) return; const id = r.ids[r.pos]; if (r.spec.kind === 'exam') { E.setExam(r, id, +d.i); again(); const b = main.querySelector('.opt[data-i="' + (+d.i) + '"]'); if (b) b.focus({ preventScroll: true }); } else if (!r.ans[id]) answerNow(r, { c: +d.i }); else again(); }, // already answered in another window: show it
    check: () => { const r = round(); if (r) answerNow(r, { b: gapValues() }); },
    next: () => { const r = round(); if (r) next(r); }, prev: () => { const r = round(); if (r && r.pos > 0) move(r, r.pos - 1); },
    skip: () => { const r = round(); if (r) { E.skip(r); move(r, r.pos); } },
    reveal: () => { const r = round(); if (r) reveal(r); }, self: d => { const r = round(); if (r) selfMark(r, +d.ok); },
    enav: d => { const r = round(); if (r) move(r, Math.max(0, Math.min(r.ids.length - 1, r.pos + +d.d))); },
    pic: d => R.over({ slide: d.id, of: d.of }), closepic: () => R.closeOver(), picgo: d => { if (d.id) R.over({ slide: d.id }); }, zoom: (d, el, e) => zoom(e),
    more: () => { const ui = R.ui(); ui.n = (ui.n || STEP) + STEP; R.keepUi(); const at = ui.n - STEP; R.redraw(); const x = main.querySelectorAll('.rows > li')[at]; if (x) x.querySelector('summary').focus({ preventScroll: true }); },
    moreh: () => { const ui = R.ui(); const at = ui.h || 5; ui.h = at + 15; R.keepUi(); R.redraw(); const x = main.querySelectorAll('.hist > li')[at]; if (x) x.querySelector('a').focus({ preventScroll: true }); },
    filter: d => { R.ui().n = 0; R.setQuery({ f: d.f }); R.redraw(); const x = main.querySelector('.fchip[aria-pressed=true]'); if (x) x.focus({ preventScroll: true }); },
    clear: () => { R.ui().n = 0; R.setQuery({ q: '', t: '', st: '' }); R.redraw(); }
  };
  const zoom = e => { const v = picBox.querySelector('.pview'), b = v.getBoundingClientRect(), fx = e && e.clientX ? (e.clientX - b.left) / b.width : 0.5, fy = e && e.clientY ? (e.clientY - b.top) / b.height : 0.5; picBox.classList.toggle('zoom'); if (picBox.classList.contains('zoom')) { const i = v.querySelector('img'); v.scrollLeft = 0; const max = i.offsetWidth - v.clientWidth; v.scrollLeft = getComputedStyle(v).direction === 'rtl' ? -(max * (1 - fx)) : max * fx; v.scrollTop = (i.offsetHeight - v.clientHeight) * fy; } };
  const FREE = ['pic', 'zoom', 'more', 'moreh', 'closedlg', 'closepic', 'filter']; // safe to tap at any time

  const outside = e => { const b = dlgBox.getBoundingClientRect(); return e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom; };
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act], a[href^="#/"]'); if (!el) { if (e.target === picBox || (e.target === dlgBox && outside(e))) R.closeOver(); return; }
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const name = el.dataset.act;
    if (name === 'slidebox') return;                    // the browser opens and closes it
    e.preventDefault();
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    if (Date.now() < lock + (name === 'skip' ? 650 : 0) && !FREE.includes(name)) return; // "דילוג" comes up where "לשאלה הבאה" was
    if (main.contains(el)) R.ui().at = el.getAttribute('href') || '';
    if (name === 'tab') { if (el.getAttribute('aria-current')) return; if (R.route().name !== 'home') { R.ui().n = 0; } const to = R.parse(el.getAttribute('href')), now = R.route().q; R.go(to.name === 'bank' ? build('bank', to.arg, { q: now.q, st: now.st }) : el.getAttribute('href'), { replace: true, keep: true }); const t = main.querySelector('.tab[aria-current]'); if (t) t.focus({ preventScroll: true }); return; }
    if (name === 'brand') { R.home(build('home', S.s.set.subj)); return; }
    if (name) Acts[name](el.dataset, el, e); else R.go(el.getAttribute('href'));
  });
  document.addEventListener('toggle', e => {
    const d = e.target; if (!d.matches || !d.matches('details')) return;
    if (d.classList.contains('slidebox')) { const v = d.open ? 1 : 0; if (S.s.set.slide !== v) { S.s.set.slide = v; S.save(); } return; }
    const k = d.dataset.key; if (!k || !d.isConnected) return;
    const ui = R.ui(), set = new Set(ui.open || []); d.open ? set.add(k) : set.delete(k); ui.open = [...set]; R.keepUi();
    if (d.open) { const b = d.querySelector('.rbody'), t = d.querySelector('template'); if (b && t && !b.childNodes.length) b.appendChild(t.content.cloneNode(true)); }
  }, true);
  document.addEventListener('change', e => { if (e.target.classList && e.target.classList.contains('gap')) return keepGaps(); const k = e.target.dataset && e.target.dataset.change; if (!k) return; R.ui().n = 0; R.setQuery({ [k]: e.target.value }); R.redraw(); const x = main.querySelector('[data-change="' + k + '"]'); if (x) x.focus({ preventScroll: true }); });
  /* what is typed or chosen in the blanks is saved at once */
  const gapValues = () => [...main.querySelectorAll('.gap')].map(x => x.value.trim());
  const emptyGap = () => [...main.querySelectorAll('.gap')].find(x => !x.value.trim());
  const keepGaps = () => { const r = round(); if (!r) return; const id = r.ids[r.pos], a = r.ans[id]; if (a && a.ok != null) return; E.draft(r, id, gapValues());
    const b = dock.querySelector('[data-act=check]'), n = document.getElementById('nans'); if (b) b.innerHTML = checkLabel(Q[id], r.ans[id]); if (n) n.textContent = E.answered(r); };
  let wait = 0;
  document.addEventListener('input', e => {
    if (e.target.id === 'search') { clearTimeout(wait); wait = setTimeout(() => { if (R.route().name !== 'bank' || !e.target.isConnected) return; R.ui().n = 0; R.ui().open = []; R.setQuery({ q: e.target.value.trim() }); document.getElementById('found').innerHTML = bankBody(R.route()); }, 180); }
    if (e.target.classList.contains('gap')) keepGaps();
  });
  [picBox, dlgBox].forEach(b => {
    b.addEventListener('cancel', e => { e.preventDefault(); R.closeOver(); });
    b.addEventListener('close', () => { const q = R.route().q; if (b === picBox ? q.slide : q.dlg) R.closeOver(); }); // closed by the browser itself
  });

  document.addEventListener('keydown', e => {
    if (e.repeat && e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') e.preventDefault(); // Enter held down: once, and not again on the button that got the focus
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (picBox.open || dlgBox.open) { if (picBox.open && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { const b = picBox.querySelectorAll('.pnav button')[e.key === 'ArrowLeft' ? 1 : 0]; if (b && !b.disabled) b.click(); } return; }
    if (e.key === 'Enter' && e.target.classList.contains('gap') && e.target.tagName === 'INPUT') { // to the next empty blank, or on
      e.preventDefault(); const g = [...main.querySelectorAll('.gap')], nx = g.slice(g.indexOf(e.target) + 1).find(x => !x.value) || (round() && round().spec.kind !== 'exam' && emptyGap()), b = dock.querySelector('.pri'); if (nx) nx.focus(); else if (b) b.click(); return;
    }
    const keys = Keys[R.route().name]; if (keys) { keys(e); return; }
    if (R.route().name !== 'round' || !round() || /^(TEXTAREA|INPUT|SELECT)$/.test(e.target.tagName)) return;
    const r = round(), q = Q[r.ids[r.pos]], n = '12345'.indexOf(e.key);
    if (n >= 0 && e.key) {
      if (Date.now() < lock) return;
      const o = main.querySelectorAll('.opt')[n]; if (o) { e.preventDefault(); o.click(); return; }
      if (q.k === 'open') { const b = dock.querySelectorAll('[data-act=self]')[1 - n]; if (b) { e.preventDefault(); b.click(); } }
    } else if (e.key === 'Enter' && (e.target.matches('.opt[aria-pressed=true]') || !e.target.closest('button, a, summary'))) {
      const b = dock.querySelector('.pri'), g = r.spec.kind !== 'exam' && emptyGap(); if (b) { e.preventDefault(); if (g) g.focus(); else b.click(); }
    }
  });

  /* what the tools use. Screens.<name>(route) returns {title, cls, html, dock, fit, after, leave}; Acts.<name>(dataset, element, event) runs on data-act="<name>";
     names in FREE are safe to tap right after the screen changed; Keys.<screen>(event) gets the keyboard */
  const Keys = {};
  const focusOn = sel => { const x = document.querySelector(sel); if (x) x.focus({ preventScroll: true }); return x; };
  const reach = el => { // brings what just appeared into view, above the bar at the bottom
    if (!el) return; const at = el.getBoundingClientRect(), low = Math.min(at.bottom + 16, at.top + 180) - (window.innerHeight - (dock.hidden ? 0 : dock.offsetHeight)), over = low > 0 ? low : Math.min(0, at.top - 16);
    if (over) window.scrollBy({ top: over, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  window.UI = { act, btn, link, small, head, tabs, bar, legend, pic, img, src, slides, slideName, slideNames, barbell, nQ, esc, rich, build, main, dock, Screens, Acts, Dialogs, FREE, Keys, Kits, again, hold, focusOn, reach, settle, notice: t => { notice.textContent = t; notice.hidden = !t; } };
})();
