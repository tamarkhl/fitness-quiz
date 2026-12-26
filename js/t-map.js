/* Muscle map: choose a muscle, a movement or an exercise and see it on a 3D body; and a game of finding muscles.
   The 3D code and the model are fetched only when this screen opens (js/map/view.js). The canvas is one for the whole visit and moves from screen to screen, so the camera stays where it was.
   #/map is the body. Everything on top of it (#/map/m.Biceps, #/map/v.elbow/flex, #/map/x.squat.up, a list) is one entry above it, so one "close" returns to the body. */
(function () {
  'use strict';
  const { btn, link, small, head, esc, rich, build, slides } = UI, plain = o => Object.assign(Object.create(null), o), M = Object.assign({}, KIT.map, { group: plain(KIT.map.group), view: plain(KIT.map.view) }), V = '?' + (document.currentScript.src.split('?')[1] || '');
  const joints = KIT.table.joints, moves = plain(Object.fromEntries(joints.flatMap(j => j.moves.map(m => [m.id, Object.assign({ j }, m)])))), ex = plain(Object.fromEntries(KIT.drill.ex.map(e => [e.id, e])));
  const HUE = { ag: '#e0261b', syn: '#e8961e', pick: '#2f6fed', right: '#1d9a4b' }, TYPES = { con: ['קונצנטרי', 'Concentric'], iso: ['איזומטרי', 'Isometric'], ecc: ['אקסצנטרי', 'Eccentric'] };
  const TURNS = 8, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let view = null, state = 'none', game = null, anim = null; // state: none, busy, ready, fail, nogl
  const at = () => (S.s.at.map = S.clean.map(S.s.at.map));
  S.clean.map = r => { r = r && typeof r === 'object' ? r : {}; return { side: ['R', 'L'].includes(r.side) ? r.side : '', peel: [1, 2, 3].includes(r.peel) ? r.peel : 0, type: TYPES[r.type] ? r.type : 'con' }; };

  /* names: "Trapezius|upper" -> parts of the model. A group is the sum of its muscles */
  const base = n => n.split('|')[0], qual = n => n.split('|')[1] || '', SIDE = { 'צד ימין': 'R', 'צד שמאל': 'L' };
  const partsOf = n => { const q = qual(n), g = M.group[base(n)] || [base(n)]; return M.parts.filter(p => g.includes(p.m) && (!M.split.includes(q) || p.p === q)).map(p => p.id); };
  const part = id => M.parts.find(p => p.id === id), layer = id => part(id).layer;
  const heOf = n => { const g = (window.QUIZ.names || []).find(g => g[0] === n || g.includes(n)); return g ? (g.find(x => /^[א-ת]/.test(x)) || '') : ''; };
  const tog = (label, name, data, cls, on) => btn(label, name, data, cls + (on ? ' on' : '')).replace('<button', '<button ' + (cls === 'tab' ? (on ? 'aria-current="true"' : '') : 'aria-pressed="' + !!on + '"'));
  const say = n => rich(base(n)) + (qual(n) ? ' <small class="sub">' + rich(qual(n)) + '</small>' : '');
  const muscle = (n, c) => partsOf(n).length ? btn((c ? '<i class="m3dot ' + c + '" aria-hidden="true"></i>' : '') + '<span>' + say(n) + '</span>', 'map-to', { go: 'm.' + base(n) }, 'm3mus') : '<span class="m3mus off">' + say(n) + '</span>';
  const moveName = m => esc(m.name) + (m.en ? ' <small class="sub"><bdi>' + esc(m.en) + '</bdi></small>' : '');
  /* is the muscle n in this list of the table, and with what reservation: only a part of it, only in one grip, as one of a group. null: it is not there */
  const PARTS = { upper: 'רק החלק העליון (upper)', middle: 'רק החלק האמצעי (middle)', lower: 'רק החלק התחתון (lower)', 'long head': 'רק הראש הארוך (long head)' };
  const inList = (l, n) => { const x = l.filter(x => base(x) === n || (M.group[base(x)] || []).includes(n) || (M.group[n] || []).includes(base(x))); if (!x.length) return null;
    return x.map(x => (base(x) === n ? '' : (M.group[n] || []).includes(base(x)) ? 'רק ' + base(x) : 'כחלק מ-' + base(x)) + (qual(x) ? PARTS[qual(x)] || qual(x) : '')).filter(Boolean).join(', '); };
  const roles = n => Object.values(moves).reduce((r, m) => { const a = inList(m.ag, n), s = inList(m.syn, n); if (a != null) r.ag.push([m, a]); else if (s != null) r.syn.push([m, s]); return r; }, { ag: [], syn: [] });
  const only = t => (t ? ' <small class="sub">' + rich(t) + '</small>' : '');

  /* what an address shows */
  const read = arg => {
    const i = arg.indexOf('.'), k = i < 0 ? arg : arg.slice(0, i), rest = i < 0 ? '' : arg.slice(i + 1);
    if (!arg) return { k: 'body' };
    if (k === 'list' && ['muscle', 'move', 'ex'].includes(rest)) return { k, by: rest };
    if (k === 'm' && partsOf(rest).length) return { k, n: rest };
    if (k === 'v' && moves[rest]) return { k, m: moves[rest] };
    if (k === 'x') { const j = rest.lastIndexOf('.'), e = ex[rest.slice(0, j)], d = e ? e.dirs.findIndex(d => d.id === rest.slice(j + 1)) : -1; if (d >= 0) return { k, e, d }; }
    if (arg === 'game') return { k };
    return null;
  };

  /* the lists */
  const lists = {
    muscle: () => M.menu.map(([title, L]) => '<h3>' + esc(title) + '</h3><div class="m3picks">' + L.map(n => muscle(n)).join('') + '</div>').join(''),
    move: () => joints.map(j => '<h3>' + esc(j.name) + '</h3><div class="m3picks">' + j.moves.map(m => btn(one(moveName(m)), 'map-to', { go: 'v.' + m.id }, 'm3mus')).join('') + '</div>').join(''),
    ex: () => '<div class="m3picks one">' + KIT.drill.ex.map(e => btn(one(rich(e.name)), 'map-to', { go: 'x.' + e.id + '.' + e.dirs[0].id }, 'm3mus')).join('') + '</div>',
  };
  const one = h => '<span>' + h + '</span>'; // the buttons are flex boxes: without it every piece of a mixed line is a box of its own
  const BY = { muscle: 'שריר', move: 'תנועה', ex: 'תרגיל' };
  const byTabs = by => '<div class="tabs m3by" role="group" aria-label="לבחור לפי">' + Object.entries(BY).map(([k, t]) => tog(t, 'map-to', { go: 'list.' + k }, 'tab', k === by)).join('') + '</div>';
  const typeTabs = (cur, name) => '<div class="tabs" role="group" aria-label="' + name + '">' + Object.entries(TYPES).map(([k, t]) => tog('<span>' + t[0] + ' <bdi dir="ltr" class="m3en">' + t[1] + '</bdi></span>', 'map-type', { type: k }, 'tab', k === cur)).join('') + '</div>';
  const row = (t, h) => '<dt>' + t + '</dt><dd>' + h + '</dd>', none = '<span class="sub">אין בטבלה</span>';
  const work = (ag, syn) => row('אגוניסט (Agonist)', ag.map(n => muscle(n, 'ag')).join('')) + row('סינרגיסט (Synergist)', syn.length ? syn.map(n => muscle(n, 'syn')).join('') : none);
  const player = () => '<div class="m3play">' + btn(anim && anim.on ? 'עצירה' : 'הפעלה', 'map-play', {}, 'line') + '<label class="vh" for="mapt">מקום בתנועה</label><input type="range" id="mapt" min="0" max="100" value="' + (anim ? Math.round(anim.t * 100) : 0) + '"></div>';
  const TELL = {
    con: m => 'השריר גובר על ההתנגדות ומתקצר. המפרק זז בכיוון הפעולה שלו: <b>' + esc(m.name) + '</b>' + (m.en ? rich(' (' + m.en + ')') : '') + '.',
    ecc: m => 'ההתנגדות גוברת על השריר, והוא מתארך תוך כדי עבודה. המפרק זז בכיוון ההפוך' + (m.opp ? ': <b>' + esc(moves[m.opp].name) + '</b>' + (moves[m.opp].en ? rich(' (' + moves[m.opp].en + ')') : '') : '') + ', והשריר מאט את התנועה.',
    iso: () => 'אין תנועה במפרק. השריר מפעיל כוח ומחזיק את המצב.',
  };
  const near = (n, id) => M.parts.filter(p => partsOf(n).includes(p.id)).some(p => p[id]);
  const cards = {
    list: r => ({ t: 'בחירה לפי ' + BY[r.by], h: byTabs(r.by) + lists[r.by]() }),
    m: r => {
      const x = roles(r.n), he = heOf(r.n), L = l => '<ul class="m3lines">' + l.map(([m, t]) => '<li>' + btn(one(esc(m.j.name) + ': ' + moveName(m) + only(t)), 'map-to', { go: 'v.' + m.id }, 'm3mus') + '</li>').join('') + '</ul>', e = KIT.drill.ex.map(e => [e, e.joints.map(j => inList(j.ag, r.n)).find(x => x != null)]).filter(x => x[1] != null);
      return { t: rich(r.n), sub: he, h: (x.ag.length ? '<h3>אגוניסט (Agonist) ב:</h3>' + L(x.ag) : '') + (x.syn.length ? '<h3>סינרגיסט (Synergist) ב:</h3>' + L(x.syn) : '') + (x.ag.length + x.syn.length ? '' : '<p>השריר הזה לא מופיע בטבלת המפרקים מהקורס.</p>') +
        (e.length ? '<h3>תרגילים שבהם הוא האגוניסט:</h3><div class="m3picks one">' + e.map(([e, t]) => btn(one(rich(e.name) + only(t)), 'map-to', { go: 'x.' + e.id + '.' + e.dirs[0].id }, 'm3mus')).join('') + '</div>' : '') +
        (near(r.n, 'approx') ? '<p class="sub">השריר הזה חסר במודל המקורי. ציירנו אותו בקירוב, לפי העצמות שהוא מחבר.</p>' : '') };
    },
    v: r => { const m = r.m, y = at().type; return { t: esc(m.j.name) + ': ' + esc(m.name), sub: m.en, h: typeTabs(y, 'סוג הכיווץ') + '<p>' + TELL[y](m) + '</p>' + (y === 'iso' ? '' : player()) + '<dl class="m3who">' + work(m.ag, m.syn) + row('קבוצת השרירים', rich(m.group)) + row('אנטגוניסט (Antagonist)', rich(m.anta)) + '</dl>' + (partsOf(m.ag[0]).length ? '' : '<p class="sub">הטבלה נותנת כאן קבוצה, בלי שמות של שרירים.</p>') + (m.d ? '<p class="why d"><b>⚠ לבירור</b> ' + rich(m.d) + '</p>' : '') }; },
    x: r => { const e = r.e, d = e.dirs[r.d]; return { t: rich(e.name), sub: '', h: '<div class="stack">' + e.dirs.map((q, i) => tog(one(rich(q.t)), 'map-to', { go: 'x.' + e.id + '.' + q.id }, 'm3mus', i === r.d)).join('') + '</div>' + (e.joints.some(j => j.c[r.d] !== 'iso') ? player() : '') +
      e.joints.map(j => '<h3>' + esc(joints.find(x => x.id === j.j).name) + ': ' + esc(j.group || moves[j.move].group) + '</h3><p>כיווץ ' + rich(TYPES[j.c[r.d]].join(' (') + ')') + '</p><dl class="m3who">' + work(j.ag, j.syn) + '</dl>').join('') + '<p class="sub">הגוף מראה את תנועת המפרקים, לא את המנח המדויק בתרגיל.</p>' + link('לניתוח המלא של התרגיל', '#/drill/' + e.id, 'line') + slides(e) }; },
  };

  /* the body: colours, pose and movement for what is chosen */
  const paint = r => {
    const on = new Map(), a = at(), P = shape(r) || {}, ag = [], syn = [];
    // the short head of the biceps femoris starts on the thigh bone: at the hip it does nothing
    const add = (L, c, l, j) => L.forEach(n => { const s = SIDE[qual(n)] || P.work; partsOf(n).filter(id => j !== 'hip' || id !== 'biceps-femoris-short').forEach(id => { const k = id + (s ? ':' + s : ''); if (!on.has(k)) { on.set(k, HUE[c]); if (l) l.push(id); } }); });
    if (r.k === 'm') add([r.n], 'pick');
    if (r.k === 'v') { add(r.m.ag, 'ag', ag, r.m.j.id); add(r.m.syn, 'syn', syn, r.m.j.id); }
    if (r.k === 'x') { r.e.joints.forEach(j => add(j.ag, 'ag', ag, j.j)); r.e.joints.forEach(j => add(j.syn, 'syn', syn, j.j)); }
    if (r.k === 'game' && game && game.pick) add([game.pick], game.done ? (game.pick === game.ask ? 'right' : 'ag') : 'pick');
    if (r.k === 'game' && game && game.done && game.pick !== game.ask) add([game.ask], 'right');
    const deep = Math.max(0, ...ag.map(layer)); // a synergist that lies over a deeper agonist lets it show through
    view.show({ on, side: r.k === 'game' ? '' : a.side, peel: a.peel, soft: new Set(syn.filter(id => layer(id) < deep)), dim: on.size > 0 || r.k === 'v' }); // a movement for which the table names no muscle: none looks as if it works
  };
  /* t = 0 the resistance has won, t = 1 the muscle has: concentric goes up, eccentric goes down */
  const shape = r => (r.k === 'v' ? M.turn[r.m.id] : r.k === 'x' ? M.ex[r.e.id] : null);
  const poseOf = (r, t) => {
    const P = shape(r); if (!P) return {};
    const k = L => L.map(([j, a, from, to]) => [j, a, from + (to - from) * t]);
    return { turns: k(P.t), left: P.left && k(P.left), lie: P.lie && [P.lie[0], P.lie[1] + (P.lie[2] - P.lie[1]) * t], stand: P.stand, sides: P.one || (r.k === 'v' && at().side) || 'RL' };
  };
  const kindOf = r => r.k === 'v' ? at().type : r.k === 'x' ? (r.e.joints.map(j => j.c[r.d]).find(c => c !== 'iso') || 'iso') : 'iso';
  const setPose = (r, t) => view.set(poseOf(r, t));
  const stop = () => { if (anim) { cancelAnimationFrame(anim.id); anim = null; } };
  const run = r => { // one way in 1.6 s (2.6 s when the muscle only slows it down), a short rest, again
    const kind = kindOf(r); stop(); if (kind === 'iso') { setPose(r, .5); return; }
    anim = { t: 0, on: !still(), r }; const ecc = kind === 'ecc', len = ecc ? 2600 : 1600; let last = 0, rest = 0;
    const show = () => { const e = anim.t * anim.t * (3 - 2 * anim.t); setPose(r, ecc ? 1 - e : e); const el = document.getElementById('mapt'); if (el && document.activeElement !== el) el.value = Math.round(anim.t * 100); };
    anim.show = show; const tick = now => { if (!anim) return; const dt = Math.min(60, now - (last || now)); last = now; if (anim.on) { if (rest > 0) { rest -= dt; if (rest <= 0) anim.t = 0; } else { anim.t = Math.min(1, anim.t + dt / len); if (anim.t === 1) rest = 700; } show(); } anim.id = requestAnimationFrame(tick); };
    show(); anim.id = requestAnimationFrame(tick); label();
  };
  const label = () => { const b = document.querySelector('[data-act="map-play"]'); if (b) b.textContent = anim && anim.on ? 'עצירה' : 'הפעלה'; };

  /* a low screen: the whole body and its card, without scrolling by hand */
  const show = () => { const b = box().getBoundingClientRect(); if (b.bottom > innerHeight - 4) window.scrollTo(0, Math.max(0, scrollY + Math.min(b.top - 6, b.bottom - innerHeight + 6))); };
  const box = () => document.getElementById('mapbox');
  const tools = () => { const a = at(); return '<div class="m3bar" role="group" aria-label="כיוון המבט">' + [['front', 'מלפנים'], ['back', 'מאחור'], ['side', 'מהצד']].map(([k, t]) => btn(t, 'map-look', { from: k }, 'm3btn')).join('') + '</div><div class="m3bar end">' +
    btn('שכבות: ' + ['הכול', 'בלי השטחית', 'רק העמוקה', 'עצמות'][a.peel], 'map-peel', {}, 'm3btn') + (game ? '' : btn('צד: ' + ({ R: 'ימין', L: 'שמאל' }[a.side] || 'שניהם'), 'map-side', {}, 'm3btn')) + '</div>'; };
  const MSG = { busy: 'טוען את המודל...', none: 'טוען את המודל...', nogl: 'הדפדפן הזה לא מצליח להציג תלת-ממד. אותם נתונים נמצאים ב<a href="#/table">טבלת המפרקים והשרירים</a>.', fail: 'המודל לא נטען. צריך חיבור לאינטרנט בפתיחה הראשונה. ' + btn('לנסות שוב', 'map-again', {}, 'line'), file: 'המפה עובדת רק כשהאתר פתוח מכתובת באינטרנט, ולא מקובץ במחשב.' };
  const bad = () => ['nogl', 'fail', 'file'].includes(state);
  const sheet = r => { if (r.k === 'body') return ''; if (r.k === 'game') return gameSheet(); const c = cards[r.k](r); return '<section class="m3sheet" aria-labelledby="maph"><div class="m3head"><h2 id="maph" tabindex="-1">' + c.t + (c.sub ? ' <small class="sub">' + rich(c.sub) + '</small>' : '') + '</h2>' + btn('סגירה', 'map-close', {}, 'line') + '</div><div class="m3in">' + (bad() ? '<p class="note m3miss">' + MSG[state] + '</p>' : '') + c.h + '</div></section>'; };

  UI.Screens.map = route => {
    const r = read(route.arg); if (!r) return UI.Screens.lost();
    if (r.k !== 'game') game = null; else if (!game) { game = fresh(); at().peel = 0; }
    return { title: 'מפת שרירים', cls: 's-kin', html: head('מפת שרירים', build('home', 'kin')) + '<div class="m3' + (r.k === 'body' ? '' : r.k === 'game' ? ' open game' : ' open') + '"><div class="m3box" id="mapbox"><p class="m3msg" id="mapmsg" role="status"' + (state === 'ready' ? ' hidden' : '') + '><span>' + MSG[state] + '</span></p><span class="m3lr" id="lrR" aria-hidden="true">ימין</span><span class="m3lr" id="lrL" aria-hidden="true">שמאל</span>' + tools() + '</div>' + sheet(r) + '</div>' +
      (r.k === 'body' ? '<p class="sub">סיבוב: גרירה. הגדלה: שתי אצבעות או גלגלת. הקשה על שריר פותחת אותו.</p>' + byTabs('') + btn('משחק: מצאו את השריר', 'map-to', { go: 'game' }, 'line') : '') + '<p class="sub m3cred">המודל: <bdi dir="ltr">BodyParts3D, © The Database Center for Life Science, licensed under <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener" target="_blank">CC Attribution 4.0 International</a></bdi>. פישטנו את הצורות, הצד השמאלי הוא שיקוף של הימני, וחמישה שרירים שחסרים במודל צוירו בקירוב.</p>',
      after: () => { open(r); if (r.k !== 'body') setTimeout(() => { if (!document.getElementById('maph')) return; show(); UI.focusOn('#maph'); }); }, leave: next => { stop(); if (next.name !== 'map') { game = null; if (view) { view.canvas.remove(); } } } };
  };

  /* loading and connecting the canvas to the page */
  const say2 = s => { state = s; const m = document.getElementById('mapmsg'); if (m) { m.innerHTML = '<span>' + (MSG[s] || '') + '</span>'; m.hidden = s === 'ready'; } const r = read(R.route().arg); if (r && R.route().name === 'map' && (bad() || r.k === 'game')) sheetAgain(r); };
  const hasGl = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } };
  let first = false; // just loaded: the first look is from the front
  const open = async r => {
    if (!view) {
      if (location.protocol === 'file:') return say2('file'); if (!hasGl()) return say2('nogl'); if (state === 'busy') return;
      say2('busy');
      try { const m = await import('./map/view.js' + V); view = await m.load('map/', V); } catch (e) { view = null; return say2('fail'); }
      view.onlost = () => { view.canvas.remove(); view = null; stop(); say2('fail'); }; hands(); say2('ready'); first = true;
      const now = R.route(); if (now.name !== 'map') return; r = read(now.arg) || r;
    }
    const b = box(); if (!b) return; b.prepend(view.canvas); view.canvas.setAttribute('role', 'img'); view.canvas.setAttribute('aria-label', 'גוף בתלת-ממד. חצים מסובבים, פלוס ומינוס מגדילים ומקטינים.');
    fit(); paint(r); stop(); view.set({}); if (first) { first = false; view.look('front', null, true); } if (r.k === 'v' || r.k === 'x') run(r); frame(r);
  };
  /* the camera moves by itself only when something new was chosen */
  const LIMB = { shoulder: ['scapula', 'humerus', 'forearm', 'hand'], scapula: ['scapula', 'humerus', 'skull'], elbow: ['humerus', 'forearm', 'hand'], spine: ['skull', 'ribs', 'hip'], hip: ['hip', 'femur', 'shin', 'foot'], knee: ['femur', 'shin', 'foot'], ankle: ['shin', 'foot'] }; // the bones that must be in the picture
  let framed = '', was = null; // was: the camera before a card was opened
  const frame = (r, from) => {
    if (!from && r.k === 'body') { if (was) { view.back(was, still()); was = null; } framed = ''; return; }
    if (!was && r.k !== 'body') was = view.here();
    const key = r.k + (r.n || (r.m && r.m.id) || (r.e && r.e.id) || ''); if (!from && (key === framed || r.k === 'list')) return; framed = key;
    const ids = r.k === 'm' ? partsOf(r.n) : r.k === 'v' ? [...r.m.ag, ...r.m.syn].flatMap(partsOf).concat(LIMB[r.m.j.id].map(b => 'bone-' + b)) : null, side = at().side === 'L' ? 'left' : 'right';
    const want = from || (r.k === 'm' ? M.view[r.n] || 'front' : shape(r) ? shape(r).view : 'front');
    view.look(want === 'side' || want === 'right' ? side : want, ids && ids.length ? new Set(ids) : null, still(), shape(r) && [0, .5, 1].map(t => poseOf(r, t)));
    if (anim) anim.show(); else if (shape(r)) setPose(r, .5);
  };
  const r1 = () => !document.querySelector('.m3sheet'); // the body alone: the buttons at the bottom
  let gutter = 0; // the width of the buttons when they stand in a column: the word left does not go under them
  const fit = () => { const b = box(); if (!view || !b) return; const col = getComputedStyle(b.querySelector('.m3bar')).flexDirection === 'column'; gutter = col ? Math.max(...[...b.querySelectorAll('.m3bar .btn')].map(x => x.offsetWidth)) + 10 : 0; const s = document.querySelector('.m3sheet'), at0 = b.getBoundingClientRect(), top = Math.max(0, ...[...b.querySelectorAll('.m3bar')].filter(() => !col).map(x => x.getBoundingClientRect()).filter(x => x.height && x.top < at0.top + at0.height / 3).map(x => x.bottom - at0.top)), low = s && getComputedStyle(s).position === 'absolute' ? Math.max(0, b.getBoundingClientRect().bottom - s.getBoundingClientRect().top) : r1() && !col ? 58 : 0; view.resize(b.clientWidth, b.clientHeight, low, top); };
  // a phone that was turned with a card open: the card is brought onto the screen again. Not for a new height alone: that is the address bar of the phone, while the person scrolls
  let across = innerWidth; window.addEventListener('resize', () => { fit(); if (innerWidth === across) return; across = innerWidth; if (box() && !r1()) show(); });
  const hands = () => {
    const c = view.canvas; let d = null;
    c.addEventListener('pointerdown', e => { d = d || e.button ? { many: 1 } : { x: e.clientX, y: e.clientY, t: Date.now() }; });
    c.addEventListener('pointermove', e => { if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 9) d.many = 1; }); // a drag that came back is still a drag
    c.addEventListener('pointercancel', () => { d = null; });
    c.addEventListener('pointerup', e => { const o = d; if (e.isPrimary !== false) d = null; if (!o || o.many || Date.now() - o.t > 600) return; tapped(view.pick(e.clientX, e.clientY, e.pointerType === 'mouse' ? 4 : 11)); });
    c.addEventListener('keydown', e => { const k = { ArrowLeft: () => view.turn(-.25, 0), ArrowRight: () => view.turn(.25, 0), ArrowUp: () => view.turn(0, -.2), ArrowDown: () => view.turn(0, .2), '+': () => view.zoom(.8), '=': () => view.zoom(.8), '-': () => view.zoom(1.25) }[e.key]; if (k) { e.preventDefault(); k(); } });
    view.ondraw = () => { // the words right and left stand outside the arms; from the side there is no place for them
      const p = ['R', 'L'].map(s => view.spot('forearm' + s)), [w, h] = view.size, gap = p[0] && p[1] ? p[0][0] - p[1][0] : 0, off = Math.max(18, Math.abs(gap) * .11);
      ['R', 'L'].forEach((s, i) => { const el = document.getElementById('lr' + s); if (!el) return; const out = (gap > 0) === (i === 0); el.hidden = Math.abs(gap) < 40 || !p[i] || p[i][1] < 60 || p[i][1] > h - (view.low || 0) - 24 || (gutter && p[i][0] + (out ? off + 34 : -38 - off) > w - gutter); if (!el.hidden) el.style.transform = 'translate(' + Math.round(Math.min(w - 44, Math.max(4, p[i][0] + (out ? off : -38 - off)))) + 'px,' + Math.round(Math.min(h - 26, Math.max(4, p[i][1]))) + 'px)'; });
    };
  };
  const tapped = hit => {
    const r = read(R.route().arg); if (!hit || !r) return; const m = part(hit.id).m;
    if (r.k === 'game') { if (game.done || game.over) return; game.pick = m; paint(r); sheetAgain(r); return; }
    to('m.' + m);
  };
  const to = arg => { const r = read(R.route().arg), hash = build('map', arg); if (location.hash === hash) return; if (r && r.k !== 'body') R.go(hash, { replace: true }); else R.go(hash); };
  const sheetAgain = r => { const s = document.querySelector('.m3sheet'); if (!s) return; const top = s.querySelector('.m3in'), y = top ? top.scrollTop : 0; s.outerHTML = sheet(r); const t = document.querySelector('.m3sheet .m3in'); if (t) t.scrollTop = y; fit(); };

  /* the game: a name, the muscle is found on the body. Leaving the screen ends it */
  const pool = () => M.menu.flatMap(([, L]) => L).filter(n => !M.group[n] && !M.parts.some(p => p.m === n && p.approx === 2));
  const fresh = () => { const L = U.shuffle(pool()).sort((a, b) => rank(a) - rank(b)).slice(0, TURNS), g = { list: U.shuffle(L), n: 0, right: 0, pick: '', done: false, over: false }; g.ask = g.list[0]; return g; };
  const rank = n => ({ bad: 0, new: 1, ok: 2 }[E.kitStatus('map/' + n)] ?? 1);
  const layerOf = n => Math.min(...M.parts.filter(p => p.m === n).map(p => p.layer));
  const gameSheet = () => {
    const g = game, wrong = g.done && g.pick !== g.ask;
    const top = '<section class="m3sheet game" aria-labelledby="maph"><div class="m3head"><h2 id="maph" tabindex="-1">' + (state !== 'ready' ? 'מצאו את השריר' : g.over ? 'סוף המשחק' : 'מצאו: ' + rich(g.ask) + (heOf(g.ask) ? ' <small class="sub">' + esc(heOf(g.ask)) + '</small>' : '')) + '</h2>' + btn('יציאה', 'map-close', {}, 'line') + '</div><div class="m3in">';
    if (state !== 'ready') return top + '<p>' + (bad() ? MSG[state] : 'המשחק מתחיל כשהמודל נטען.') + '</p></div></section>';
    if (g.over) return top + '<p>מצאתם ' + g.right + ' מתוך ' + g.list.length + ' שרירים.</p>' + btn('משחק חדש', 'map-new', {}, 'pri') + '</div></section>';
    return top + '<p class="sub">' + (g.n + 1) + ' מתוך ' + g.list.length + ' · נכונים ' + g.right + '</p>' +
      (g.done ? '<p class="verdict ' + (wrong ? 'bad' : 'good') + '">' + (wrong ? (g.pick ? '✗ זה <bdi>' + esc(g.pick) + '</bdi>. ' : '') + 'השריר <bdi>' + esc(g.ask) + '</bdi> מסומן בירוק.' : '✓ נכון') + (g.plus ? ' <span class="sub">+' + g.plus + ' נקודות</span>' : '') + '</p>' + btn(g.n + 1 === g.list.length ? 'לסיום' : 'השריר הבא', 'map-next', {}, 'pri')
        : '<p>' + (g.pick ? 'סימנתם שריר. אפשר להקיש על אחר.' : 'הקישו על השריר בגוף.' + (layerOf(g.ask) > 1 ? ' הוא לא בשכבה השטחית: אפשר להוריד שכבות.' : '')) + '</p>' + (g.pick ? btn('זה השריר', 'map-check', {}, 'pri') : btn('לא יודעים', 'map-check', {}, 'line'))) + '</div></section>';
  };

  Object.assign(UI.Acts, {
    'map-to': d => to(d.go), 'map-close': () => R.back('#/map'), 'map-again': () => { state = 'none'; UI.again(); },
    'map-look': d => { if (view) frame(read(R.route().arg), d.from); },
    'map-peel': () => { const a = at(); a.peel = (a.peel + 1) % (game ? 3 : 4); keep('map-peel'); }, 'map-side': () => { const a = at(); a.side = { '': 'R', R: 'L', L: '' }[a.side]; keep('map-side'); },
    'map-type': d => { at().type = d.type; S.save(); const r = read(R.route().arg); if (view) run(r); sheetAgain(r); UI.focusOn('[data-act="map-type"][data-type="' + d.type + '"]'); },
    'map-play': (d, el) => { if (!anim) return; anim.on = !anim.on; label(); },
    'map-check': () => { const g = game; if (!g || g.done || !view) return; g.done = true; const ok = g.pick === g.ask; if (ok) g.right++; g.plus = E.kit('map/' + g.ask, ok); UI.hold(); const r = { k: 'game' }; paint(r); if (!ok) view.look(M.view[g.ask] === 'side' ? 'right' : M.view[g.ask] || 'front', new Set(partsOf(g.ask)), still()); sheetAgain(r); UI.focusOn('[data-act="map-next"]'); },
    'map-next': () => { const g = game; if (!g || !g.done || !view) return; g.n++; g.done = false; g.pick = ''; g.plus = 0; if (g.n >= g.list.length) g.over = true; else g.ask = g.list[g.n]; UI.hold(); whole(); paint({ k: 'game' }); sheetAgain({ k: 'game' }); view.look('front', null, still()); UI.focusOn('#maph'); },
    'map-new': () => { if (!view) return; game = fresh(); whole(); paint({ k: 'game' }); sheetAgain({ k: 'game' }); },
  });
  const bars = () => { document.querySelectorAll('.m3bar').forEach(x => x.remove()); box().insertAdjacentHTML('beforeend', tools()); };
  const whole = () => { if (at().peel) { at().peel = 0; S.save(); bars(); } }; // the next question of the game starts with all the layers
  const keep = act => { S.save(); const r = read(R.route().arg); bars(); if (view) { paint(r); if (anim) anim.show(); if (act === 'map-side' && ['left', 'right'].includes(view.from)) frame(r, 'side'); fit(); } UI.focusOn('[data-act="' + act + '"]'); };
  document.addEventListener('input', e => { if (e.target.id === 'mapt' && anim) { anim.on = false; anim.t = e.target.value / 100; anim.show(); label(); } });
  UI.Keys.map = e => { if (e.key === 'Escape' && document.querySelector('.m3sheet')) { e.preventDefault(); UI.Acts['map-close'](); } };
  UI.Map = { get view() { return view; } }; // for the tests
  UI.Kits.push({ id: 'map', name: 'מפת שרירים', topics: ['move', 'planes', 'roles'], note: () => 'גוף בתלת-ממד שזז' });
})();
