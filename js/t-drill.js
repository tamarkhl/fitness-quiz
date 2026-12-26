/* Exercise analysis drill. For every joint of an exercise, as the lecturer does it: what the resistance wants to do, the opposite action and its
   muscle group, the agonist, and the contraction in the chosen direction. Exercises: KIT.drill. Joints, movements and muscles: KIT.table. */
(function () {
  'use strict';
  const { act, btn, link, small, head, pic, slideName, esc, rich, build, main, dock } = UI;
  const JOINTS = window.KIT.table.joints;
  const JOINT = new Map(JOINTS.map(j => [j.id, j])), MOVE = new Map(JOINTS.flatMap(j => j.moves.map(m => [m.id, m])));
  const EX = (window.KIT.drill || {}).ex || [], BY = new Map(EX.map(x => [x.id, x]));
  const ABC = ['א', 'ב', 'ג', 'ד'];
  const CON = { con: 'קונצנטרי (Concentric)', ecc: 'אקסצנטרי (Eccentric)', iso: 'איזומטרי (Isometric)' };
  const HEADS = ['מפרק', 'סוג הכיווץ', 'קבוצת השרירים', 'אגוניסט (Agonist)', 'סינרגיסט (Synergist)'];
  /* the scapula does both of a pair together (slide 61), so one is never offered as a wrong answer for the other */
  const PAIR = { 'scapula/prot': 'scapula/uprot', 'scapula/uprot': 'scapula/prot', 'scapula/retr': 'scapula/downrot', 'scapula/downrot': 'scapula/retr' };

  /* ---------- an exercise is 4 steps for each joint ---------- */
  const nSteps = ex => ex.joints.length * 4;
  const dirAt = (ex, id) => ex.dirs.findIndex(d => d.id === id);
  const key = (ex, dir, k) => { const j = ex.joints[k >> 2]; return [j.wants, j.move, j.ag.join('+'), j.c[dirAt(ex, dir)]][k % 4]; }; // the right option of step k
  const group = (j, id) => (id === j.move && j.group) || MOVE.get(id).group;
  /* A joint with a group of its own is two movements done together (the scapula). Both are named, and their opposites get the same shape of answer */
  const together = (j, id) => !!(j.group && PAIR[id]) && (id === j.move || id === j.wants);
  const action = (j, id) => (together(j, id) ? (/(up|down)rot$/.test(id) ? [PAIR[id], id] : [id, PAIR[id]]) : [id]).map(m => MOVE.get(m).name + (MOVE.get(m).en ? ' (' + MOVE.get(m).en + ')' : '')).join(' + ');
  const mirror = j => (EX.flatMap(e => e.joints).find(o => o.j === j.j && o.group && (o.move === j.wants || o.move === PAIR[j.wants])) || {}).group;
  const who = (j, id) => (!j.group ? action(j, id) + ': ' + group(j, id) : (id === j.wants && mirror(j)) || group(j, id));

  /* two names that could both be the right answer: the same muscle, or a part of it next to the whole */
  const clash = (a, b) => { const [x, p] = a.split('|'), [y, q] = b.split('|'); return (x === y || x.endsWith(' ' + y) || y.endsWith(' ' + x)) && (!p || !q || p === q); };
  const agonists = j => {
    const move = MOVE.get(j.move), wants = MOVE.get(j.wants), others = JOINT.get(j.j).moves.filter(m => m !== move && m !== wants);
    const anti = U.shuffle(wants.ag), syn = U.shuffle(j.syn.concat(move.syn)), at = JOINTS.indexOf(JOINT.get(j.j));
    const ags = l => U.shuffle(l.flatMap(x => x.moves.flatMap(m => m.ag)));
    const names = (j.no || []).flatMap(x => x.split('+')).concat( // the exercise's own wrong answers first, then the antagonist, a synergist and the rest of the joint
      anti.slice(0, 1), syn.slice(0, 1), U.shuffle(anti.slice(1).concat(syn.slice(1), others.flatMap(m => m.ag))),
      U.shuffle(others.flatMap(m => m.syn).concat(wants.syn)), ags(JOINTS.filter((_, i) => Math.abs(i - at) === 1)), ags(JOINTS)); // the knee has only three muscles of its own: then the joints next to it
    const free = [];
    names.map(n => n.replace(/\|במנח.*$/, '')).forEach(n => { if (!j.ag.concat(free).some(x => clash(n, x))) free.push(n); });
    const out = [j.ag.join('+')], size = j.ag.length; // wrong answers name as many muscles as the right one
    for (let i = 0; out.length < 4 && i + size <= free.length; i += size) out.push(free.slice(i, i + size).join('+'));
    return U.shuffle(out);
  };
  const options = (ex, k) => {
    const j = ex.joints[k >> 2], t = k % 4;
    if (t === 2) return agonists(j);
    if (t === 3) return Object.keys(CON);
    const [good, other] = t ? [j.move, j.wants] : [j.wants, j.move];
    const rest = JOINT.get(j.j).moves.map(m => m.id).filter(id => id !== good && id !== other && id !== PAIR[good] && id !== PAIR[other] && !(j.skip || []).includes(id)); // skip: movements that could be argued for in this exercise
    return U.shuffle([...new Set([good, other])].concat(U.shuffle(rest).slice(0, 2)));
  };

  /* ---------- state: S.s.at.drill.open[exercise] = {dir, pos, ans: [chosen option of each step], o: [options of each step], t, pts} ---------- */
  const fits = (ex, x) => {
    const n = nSteps(ex), real = (v, k) => (k % 4 === 2 ? typeof v === 'string' && !!v : k % 4 === 3 ? Object.keys(CON).includes(v) : JOINT.get(ex.joints[k >> 2].j).moves.some(m => m.id === v));
    return !!x && dirAt(ex, x.dir) >= 0 && Array.isArray(x.o) && x.o.length === n &&
      x.o.every((o, k) => Array.isArray(o) && o.length >= 2 && o.length <= 4 && new Set(o).size === o.length && o.every(v => real(v, k)) && o.includes(key(ex, x.dir, k))) &&
      Array.isArray(x.ans) && x.ans.length <= n && x.ans.every((a, k) => Number.isInteger(a) && a >= 0 && a < x.o[k].length) &&
      Number.isInteger(x.pos) && x.pos >= 0 && (x.pos === x.ans.length || x.pos === x.ans.length - 1);
  };
  S.clean.drill = raw => {
    const open = {};
    Object.entries(raw.open && typeof raw.open === 'object' ? raw.open : {}).forEach(([id, x]) => {
      const ex = BY.get(id);
      if (ex && fits(ex, x)) open[id] = { dir: x.dir, pos: x.pos, ans: x.ans, o: x.o, t: +x.t || 0, pts: +x.pts || 0 };
    });
    return { open };
  };
  const open = () => S.s.at.drill.open;
  const start = (ex, dir) => {
    const x = open()[ex.id] = { dir: dir || U.shuffle(ex.dirs)[0].id, pos: 0, ans: [], o: Array.from({ length: nSteps(ex) }, (_, k) => options(ex, k)), t: Date.now(), pts: 0 };
    S.save(); return x;
  };
  const right = (ex, x) => x.ans.filter((a, k) => x.o[k][a] === key(ex, x.dir, k)).length;
  const halfway = ex => { const x = open()[ex.id]; return !!x && x.ans.length > 0 && x.ans.length < nSteps(ex); };

  /* ---------- results ---------- */
  const rid = (ex, dir) => 'drill/' + ex.id + '-' + dir;
  const status = ex => { const l = ex.dirs.map(d => E.kitStatus(rid(ex, d.id))).filter(s => s !== 'new'); return !l.length ? 'new' : l.every(s => s === 'ok') ? 'ok' : 'bad'; };
  const lastTime = ex => Math.max(0, ...ex.dirs.map(d => (S.s.kit[rid(ex, d.id)] || [0, 0, 0, 0])[3]));
  const pick = not => { // never done, then failed, then done right; inside those the oldest first
    let pool = EX.filter(x => x.id !== not && !halfway(x));
    if (!pool.length) pool = EX.filter(x => x.id !== not);
    const g = ['new', 'bad', 'ok'].map(s => (pool.length ? pool : EX).filter(x => status(x) === s)).find(l => l.length);
    return U.shuffle(g).sort((a, b) => lastTime(a) - lastTime(b))[0];
  };

  UI.Kits.push({ id: 'drill', name: 'ניתוח תרגיל', topics: ['move', 'roles'], note: () => {
    const done = EX.filter(x => status(x) !== 'new');
    return done.length ? done.filter(x => status(x) === 'ok').length + ' מתוך ' + EX.length + ' תרגילים בלי טעות' : U.count(EX.length, 'תרגיל אחד', 'תרגילים') + ' מהמצגת';
  } });

  /* the English name in brackets stays in one piece, on a line of its own when there is no room beside the Hebrew one */
  const title = n => { const m = /^(.+?) (\([^()]*[A-Za-z][^()]*\))$/.exec(n); return m ? rich(m[1]) + ' <span class="drill-en">' + rich(m[2]) + '</span>' : rich(n); };

  /* ---------- the list ---------- */
  const MARK = { ok: ['✓', 'בלי טעות'], bad: ['✗', 'עם טעות'], new: ['·', 'עוד לא נעשה'] };
  const thumb = id => { const [w, h] = window.QUIZ.pics[id] || [4, 3]; return '<img src="' + UI.src(id) + '" width="' + w + '" height="' + h + '" loading="lazy" decoding="async" alt="">'; };
  const item = ex => { const s = status(ex);
    return '<li><a class="drill-item" href="' + build('drill', ex.id) + '"' + act('drill-open', { ex: ex.id }) + '>' + thumb(ex.i[0]) + '<span>' + title(ex.name) + '</span><span class="mk ' + s + '" title="' + MARK[s][1] + '"><span aria-hidden="true">' + MARK[s][0] + '</span><span class="vh">' + MARK[s][1] + '</span></span></a></li>'; };
  const list = () => {
    const x = EX.filter(halfway).sort((a, b) => open()[b.id].t - open()[a.id].t)[0];
    return { title: 'ניתוח תרגיל', cls: 's-kin', html: head('ניתוח תרגיל', build('home', S.s.set.subj)) +
      (x ? '<section class="card cont"><h2>להמשיך מאיפה שעצרת</h2><div class="oneopen"><div><b>' + title(x.name) + '</b> ' + small('נענו ' + open()[x.id].ans.length + ' מתוך ' + nSteps(x) + ' שאלות') + '</div><a class="btn pri" href="' + build('drill', x.id) + '"' + act('drill-open', { ex: x.id }) + '>להמשיך</a></div></section>' : '') +
      '<p class="info">בכל מפרק עונים לפי הסדר: מה ההתנגדות רוצה לעשות, מה הפעולה ההפוכה, מי האגוניסט (Agonist) ואיזה סוג כיווץ.</p>' +
      [[1, 'הניתוחים מהמצגת'], [2, 'עוד תרגילים מהמצגת, בניתוח שלנו']].map(([g, t]) => { const l = EX.filter(e => e.g === g); return l.length ? '<section><h2>' + t + '</h2><ul class="drill-list">' + l.map(item).join('') + '</ul></section>' : ''; }).join(''),
      dock: btn('תרגיל אקראי', 'drill-random', {}, 'pri grow') };
  };

  /* ---------- one exercise ---------- */
  const muscle = n => { const [name, q] = n.split('|'), he = /[א-ת]/.test(q || ''); // the part of the muscle in smaller letters
    return '<span class="drill-m"><bdi dir="ltr">' + esc(name) + (q && !he ? ' <small>' + esc(q) + '</small>' : '') + '</bdi>' + (q && he ? ' <small>' + rich(q) + '</small>' : '') + '</span>'; };
  const muscles = l => (l.length ? l.map(muscle).join('') : 'אין');
  const label = (j, t, v) => (t === 0 ? rich(action(j, v)) : t === 1 ? rich(who(j, v)) : t === 2 ? muscles(v.split('+')) : rich(CON[v]));
  const ask = (j, t) => ['מה ההתנגדות רוצה לעשות ' + (j.j === 'spine' ? 'בעמוד השדרה' : j.j === 'scapula' ? 'בשכמה' : 'במפרק ה' + JOINT.get(j.j).name) + '?', 'מהי הפעולה ההפוכה, ומי מבצע אותה?', j.ag.length > 1 ? 'מי האגוניסטים (Agonists)?' : 'מי האגוניסט (Agonist)?', 'איזה סוג כיווץ, בכיוון הזה?'][t];

  const question = (ex, x) => {
    const k = x.pos, t = k % 4, j = ex.joints[k >> 2], a = x.ans[k], done = a != null, good = key(ex, x.dir, k);
    const opts = x.o[k].map((v, i) => { const ok = done && v === good, bad = a === i && !ok;
      return '<button type="button" class="opt ' + (!done ? '' : ok ? 'ok' : bad ? 'bad' : 'dim') + '"' + act('drill-opt', { i, k }) + (done ? ' aria-disabled="true"' : '') + '><span class="abc" aria-hidden="true">' + (ok ? '✓' : bad ? '✗' : ABC[i]) + '</span><span>' + label(j, t, v) + (ok ? '<span class="vh"> (התשובה הנכונה)</span>' : bad ? '<span class="vh"> (מה שסימנת, לא נכון)</span>' : '') + '</span></button>'; }).join('');
    const marks = Array.from({ length: nSteps(ex) }, (_, i) => '<i class="' + (x.ans[i] == null ? '' : x.o[i][x.ans[i]] === key(ex, x.dir, i) ? 'ok' : 'bad') + (i === k ? ' now' : '') + '"></i>').join('');
    return '<section class="card drill-main"><p class="drill-meta"><span class="chip">' + esc(JOINT.get(j.j).name) + '</span><span class="sub">שאלה ' + (k + 1) + ' מתוך ' + nSteps(ex) + '</span><span class="segs" aria-hidden="true">' + marks + '</span></p>' +
      '<h2 class="q" id="drill-q" tabindex="-1">' + rich(ask(j, t)) + '</h2><div class="opts" role="group" aria-label="תשובות">' + opts + '</div>' +
      '<div data-say>' + (done ? '<p class="verdict ' + (a === x.o[k].indexOf(good) ? 'ok">נכון' : 'bad">לא נכון') + '</p>' + (t === 3 ? '<p class="why">' + rich(j.w) + '</p>' : '') : '') + '</div></section>';
  };
  const table = (ex, x, n) => (n ? '<section class="drill-rows"><h2>' + (n < ex.joints.length ? 'הניתוח עד עכשיו' : 'הניתוח המלא') + '</h2><table class="drill-tbl"><thead><tr>' + HEADS.map(h => '<th scope="col">' + rich(h) + '</th>').join('') + '</tr></thead><tbody>' +
    ex.joints.slice(0, n).map(j => '<tr><th scope="row">' + esc(JOINT.get(j.j).name) + '</th>' + [rich(CON[j.c[dirAt(ex, x.dir)]]), rich(group(j, j.move)), muscles(j.ag), muscles(j.syn)].map((v, i) => '<td data-l="' + HEADS[i + 1] + '"><div>' + v + '</div></td>').join('') + '</tr>').join('') + '</tbody></table></section>' : '');
  const summary = (ex, x) => { const n = nSteps(ex), ok = right(ex, x);
    return '<section class="card drill-main"><h2 id="drill-q" tabindex="-1">' + (ok === n ? 'ניתוח בלי טעויות' : 'סוף הניתוח') + (x.pts ? ' <span class="pts"><bdi dir="ltr">+' + x.pts + '</bdi> נקודות</span>' : '') + '</h2><p>ענית נכון על <b>' + ok + '</b> מתוך ' + n + ' שאלות.</p></section>'; };
  const after = ex => '<div class="drill-after">' +
    (ex.x ? '<p class="note"><b class="lab add">השלמה</b> ' + rich(ex.x) + '</p>' : '') + (ex.d ? '<p class="note"><b class="lab doubt">⚠ לבירור</b> ' + rich(ex.d) + '</p>' : '') +
    (ex.src === 'table' ? '<p class="info">הניתוח הזה נבנה לפי טבלת המפרקים מהקורס, ולא מופיע על השקופית.</p>' : '') +
    '<p>' + ex.s.map(id => '<button type="button" class="lnk"' + act('pic', { id, of: ex.s.join(',') }) + '>' + esc(slideName(id)) + '</button>').join(' ') + '</p>' +
    '<div class="stack">' + (ex.dirs.length > 1 ? btn('אותו תרגיל בכיוון אחר', 'drill-other', {}, 'line') : '') + btn('לרשימת התרגילים', 'drill-list', {}, 'quiet') + '</div></div>';

  const exercise = ex => {
    const x = open()[ex.id] || start(ex), n = nSteps(ex), end = x.pos === n, done = x.ans[x.pos] != null;
    const side = '<div class="drill-side"><div class="drill-pics">' + ex.i.map(id => pic(id, ex.i)).join('') + '</div><p class="drill-about">' + rich(ex.about) + '</p><p class="drill-dir"><b>הכיוון:</b> ' + rich(ex.dirs[dirAt(ex, x.dir)].t) + '</p></div>';
    return { title: ex.name, cls: 's-kin drill-ex', html: head(title(ex.name), '#/drill') +
      '<section class="drill">' + side + (end ? summary(ex, x) : question(ex, x)) + table(ex, x, Math.floor(x.ans.length / 4)) + (end ? after(ex) : '') + '</section>',
      fit: () => UI.settle('drill/' + ex.id + '-' + x.dir + '/' + x.pos, [main.querySelector('.drill')], [...main.querySelectorAll('.opt')], []), // the picture is the same in all the questions of an exercise, so it does not change its size
      dock: end ? btn('תרגיל אקראי', 'drill-random', {}, 'pri grow') : done ? btn(x.pos === n - 1 ? 'לניתוח המלא' : x.pos % 4 === 3 ? 'למפרק הבא' : 'לשאלה הבאה', 'drill-next', {}, 'pri grow') : '<span class="grow hint">בחרו תשובה</span>' };
  };
  UI.Screens.drill = route => (!route.arg ? list() : BY.has(route.arg) ? exercise(BY.get(route.arg)) : UI.Screens.lost());

  /* ---------- actions ---------- */
  const here = () => { const ex = BY.get(R.route().arg), x = ex && open()[ex.id]; return x ? [ex, x] : []; };
  /* the picture and the whole question above the bar, when the screen is high enough */
  const show = () => { const a = main.querySelector('.drill-side'), b = main.querySelector('.drill-main'); if (!a || !b) return;
    const top = a.getBoundingClientRect().top + scrollY - 8, low = b.getBoundingClientRect().bottom + scrollY + 8 - (innerHeight - dock.offsetHeight);
    window.scrollTo(0, Math.max(0, Math.min(top, low))); };
  const redraw = () => { UI.hold(); UI.again(); show(); UI.focusOn('#drill-q'); };
  const go = (id, replace) => { // a finished exercise starts over when it is opened again
    const x = open()[id], fromList = replace ? R.ui().list : 1;
    if (x && x.ans.length === nSteps(BY.get(id))) delete open()[id];
    R.go(build('drill', id), { replace }); R.ui().list = fromList; R.keepUi();
  };
  Object.assign(UI.Acts, {
    'drill-open': d => go(d.ex),
    'drill-random': () => { const now = R.route().arg; go(pick(now).id, !!now); },
    'drill-opt': d => {
      const [ex, x] = here(); if (!x) return;
      if (+d.k !== x.pos || x.ans[x.pos] != null) return UI.again(); // answered in another window: show it
      x.ans.push(+d.i); x.t = Date.now();
      if (x.ans.length === nSteps(ex)) x.pts = E.kit(rid(ex, x.dir), right(ex, x) === nSteps(ex));
      S.save(); UI.hold(); UI.again(); UI.focusOn('#dock .pri'); UI.reach(main.querySelector('.verdict'));
    },
    'drill-next': () => { const [, x] = here(); if (!x || x.ans[x.pos] == null) return; x.pos++; S.save(); redraw(); },
    'drill-other': () => {
      const [ex, x] = here(); if (!x) return;
      const others = ex.dirs.map(d => d.id).filter(d => d !== x.dir), fresh = others.filter(d => E.kitStatus(rid(ex, d)) === 'new');
      start(ex, U.shuffle(fresh.length ? fresh : others)[0]); redraw();
    },
    'drill-list': () => (R.ui().list ? R.back('#/drill') : R.go('#/drill', { replace: true }))
  });
  UI.Keys.drill = e => {
    if (!R.route().arg) return;
    const n = '1234'.indexOf(e.key);
    if (n >= 0) { const o = main.querySelectorAll('.opt')[n]; if (o) { e.preventDefault(); o.click(); } }
    else if (e.key === 'Enter' && (e.target.matches('.opt[aria-disabled]') || !e.target.closest('button, a, summary'))) { const b = dock.querySelector('.pri'); if (b) { e.preventDefault(); b.click(); } }
  };
})();
