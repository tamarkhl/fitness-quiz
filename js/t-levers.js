/* Levers: put A, F and W on a picture, then name the class of the lever and the mechanical state. Data: KIT.levers.
   Addresses: #/levers (the list of pictures)   #/levers/<id> (one picture) */
(function () {
  'use strict';
  const { act, btn, head, small, src, slides, slideNames, esc, rich, build } = UI;
  const LIST = KIT.levers, BY = new Map(LIST.map(o => [o.id, o]));
  const TITLE = 'מנופים: איפה A, F ו-W', ABC = ['א', 'ב', 'ג'];
  const LETTERS = ['A', 'F', 'W'], WORD = { A: 'ציר', F: 'כוח', W: 'התנגדות' };
  const CLASSES = [[1, 'מנוף מסוג I (First-Class Lever)'], [2, 'מנוף מסוג II (Second-Class Lever)'], [3, 'מנוף מסוג III (Third-Class Lever)']];
  const STATES = [['F', 'יתרון מכאני'], ['W', 'חיסרון מכאני'], ['same', 'הזרועות שוות']];
  const rightSpot = (o, l) => o[l.toLowerCase()];
  const letterAt = (st, i) => LETTERS.find(l => st.p[l] === i) || '';
  const placesOk = (o, st) => LETTERS.every(l => st.p[l] === rightSpot(o, l));
  const status = o => E.kitStatus('levers/' + o.id); // new | ok | bad, by the last time

  /* S.s.at.levers = {id: {p: {A: spot, F: spot, W: spot}, chk: the places were checked, c: class chosen, m: state chosen, pts}} */
  S.clean.levers = raw => {
    const out = {};
    LIST.forEach(o => {
      const r = raw[o.id]; if (!r || typeof r !== 'object' || !r.p || typeof r.p !== 'object') return;
      const p = {};
      LETTERS.forEach(l => { const i = r.p[l]; if (Number.isInteger(i) && i >= 0 && i < o.spots.length && !Object.values(p).includes(i)) p[l] = i; });
      const chk = r.chk && Object.keys(p).length === 3 ? 1 : 0;
      const c = chk && CLASSES.some(x => x[0] === r.c) ? r.c : 0, m = chk && STATES.some(x => x[0] === r.m) ? r.m : '';
      out[o.id] = { p, chk, c, m, pts: c && m && r.pts > 0 && isFinite(r.pts) ? +r.pts : 0 };
    });
    return out;
  };
  const saved = () => S.s.at.levers || (S.s.at.levers = {});
  const item = () => BY.get(R.route().arg);
  const get = o => saved()[o.id] || { p: {}, chk: 0, c: 0, m: '', pts: 0 };
  const put = (o, st) => { saved()[o.id] = st; S.save(); };
  const finished = st => !!(st.c && st.m);

  /* never done first, then the ones with a mistake, then the one done longest ago; in the order of the list, starting after "after" */
  const pick = after => {
    const i = LIST.indexOf(after) + 1, round = LIST.slice(i).concat(LIST.slice(0, i)).filter(o => o !== after);
    const when = o => (S.s.kit['levers/' + o.id] || [0, 0, 0, 0])[3];
    return round.find(o => status(o) === 'new') || round.find(o => status(o) === 'bad') || round.sort((a, b) => when(a) - when(b))[0] || after;
  };
  /* a picture that was finished starts clean when it is chosen; refresh, back and forward keep it as it was */
  const open = (o, how) => { if (finished(get(o))) { delete saved()[o.id]; S.save(); } R.go(build('levers', o.id), how); };

  /* ---------- the list ---------- */
  const MARK = { ok: ['✓', 'בפעם האחרונה בלי טעות'], bad: ['✗', 'בפעם האחרונה הייתה טעות'], new: ['·', 'עוד לא תורגלה'] };
  const list = () => {
    const next = pick(), any = s => LIST.some(o => status(o) === s);
    const label = any('new') ? (any('ok') || any('bad') ? 'לתמונה הבאה' : 'להתחיל') : any('bad') ? 'לחזור על מה שטעיתי' : 'לתרגל שוב';
    return { title: TITLE, cls: 's-kin', html: head(rich(TITLE), build('home', 'kin')) +
      '<p>' + rich('מניחים את A, F ו-W על התמונה, ואז קובעים את סוג המנוף ואת המצב המכאני.') + '</p>' +
      '<div class="stack">' + btn(label + '<span class="sub">' + esc(next.name) + '</span>', 'levers-open', { id: next.id }, 'pri big') + '</div>' +
      '<section><h2>כל התמונות</h2><ul class="hist lev-list">' + LIST.map(o => {
        const st = status(o), mid = !finished(get(o)) && Object.keys(get(o).p).length;
        return '<li><a href="' + build('levers', o.id) + '"' + act('levers-open', { id: o.id }) + '><span class="mk ' + st + '" aria-hidden="true">' + MARK[st][0] + '</span><span class="hname">' + esc(o.name) +
          '<span class="sub">' + MARK[st][1] + (mid ? ' · נעצרה באמצע' : '') + '</span></span><img src="' + src(o.i) + '" alt="" loading="lazy" decoding="async"></a></li>';
      }).join('') + '</ul></section>' };
  };

  /* ---------- one picture ---------- */
  let sel = '';  // the letter that was tapped and waits for a spot
  let drag = null, swallow = 0, watch = null;

  /* The picture is as tall as the room above the bar, so that all the spots are seen when the screen opens (css/t-levers.css),
     but never so small that two spots come closer than 46px, or narrower than 200px */
  const least = (o, ar) => {
    let near = Infinity;
    o.spots.forEach((p, i) => o.spots.slice(0, i).forEach(q => { near = Math.min(near, Math.hypot(p.x - q.x, (p.y - q.y) / ar)); }));
    return Math.max(window.innerHeight < 420 ? 120 : 200, Math.ceil(46 / near)); // on a phone on its side the height is what is missing
  };
  const fit = () => { // what is above the picture and in the bar below it: it changes with the width and with the size of the letters
    const board = UI.main.querySelector('.lev-board');
    if (board) board.style.setProperty('--above', Math.ceil(board.getBoundingClientRect().top + window.scrollY + UI.dock.offsetHeight + 4) + 'px');
  };
  window.addEventListener('resize', fit);
  /* a low screen (a phone on its side): the page rolls so that the picture stands on the bar, with all its spots */
  const lift = () => {
    const board = UI.main.querySelector('.lev-board:not(.checked)'); if (!board) return;
    const b = board.getBoundingClientRect(), low = window.innerHeight - UI.dock.offsetHeight, last = Math.max(...[...board.querySelectorAll('.lev-spot')].map(x => x.getBoundingClientRect().bottom));
    if (last > low) window.scrollBy(0, Math.max(0, Math.min(b.top - 4, Math.max(last, b.bottom) - low + 6)));
  };

  const spot = (o, st, i) => {
    const l = letterAt(st, i), right = LETTERS.find(x => rightSpot(o, x) === i) || '';
    let cls = 'lev-spot', text = l, label = 'נקודה ' + (i + 1) + ', ';
    if (!st.chk) { cls += l ? ' full' : sel ? ' wait' : ''; label += l ? l + ', ' + WORD[l] : 'ריקה'; }
    else if (l) {
      const ok = l === right;
      cls += ok ? ' ok' : ' bad'; text = l + '<i>' + (ok ? '✓' : '✗') + '</i>' + (!ok && right ? '<u>' + right + '</u>' : '');
      label += l + ', ' + (ok ? 'נכון' : 'לא נכון' + (right ? '. כאן המקום של ' + right : ''));
    } else if (right) { cls += ' miss'; text = right; label += 'ריקה. כאן המקום של ' + right; }
    else { cls += ' off'; label += 'ריקה'; }
    return { cls, text, label };
  };
  const spots = (o, st) => o.spots.map((p, i) => { const x = spot(o, st, i);
    return '<button type="button" class="' + x.cls + '" style="left:' + p.x * 100 + '%;top:' + p.y * 100 + '%"' + act('levers-spot', { i }) + ' aria-label="' + esc(x.label) + '"' + (st.chk ? ' aria-disabled="true"' : '') + '>' + x.text + '</button>'; }).join('');
  const chipLabel = (st, l) => l + ', ' + WORD[l] + (st.p[l] != null ? ', בנקודה ' + (st.p[l] + 1) : '');
  const tray = st => '<div class="lev-tray" role="group" aria-label="האותיות">' + LETTERS.map(l =>
    '<button type="button" class="lev-chip' + (st.p[l] != null ? ' used' : '') + '"' + act('levers-chip', { l }) + ' aria-pressed="' + (sel === l) + '" aria-label="' + esc(chipLabel(st, l)) + '"><b>' + l + '</b><span>' + WORD[l] + '</span></button>').join('') + '</div>';

  /* after a change of places: only the spots and the letters are touched, the picture stays */
  const paint = () => {
    const o = item(); if (!o) return; const st = get(o);
    UI.main.querySelectorAll('.lev-spot').forEach(b => { const x = spot(o, st, +b.dataset.i); b.className = x.cls; b.innerHTML = x.text; b.setAttribute('aria-label', x.label); });
    UI.dock.querySelectorAll('.lev-chip').forEach(b => { const l = b.dataset.l; b.classList.toggle('used', st.p[l] != null); b.setAttribute('aria-pressed', sel === l); b.setAttribute('aria-label', chipLabel(st, l)); });
    const ck = UI.dock.querySelector('[data-act=levers-check]'); if (ck) ck.disabled = Object.keys(st.p).length < 3;
  };
  const tell = t => { const x = document.getElementById('lev-live'); if (x) x.textContent = t; };
  /* i = null takes the letter back. A letter that was on spot i goes where l came from */
  const place = (l, i) => {
    const o = item(), st = get(o), p = Object.assign({}, st.p), other = i != null && letterAt(st, i);
    if (other && other !== l) { if (p[l] != null) p[other] = p[l]; else delete p[other]; }
    if (i == null) delete p[l]; else p[l] = i;
    put(o, Object.assign({}, st, { p })); sel = ''; paint();
    tell(i == null ? l + ' חזרה למגש' : l + ' בנקודה ' + (i + 1));
  };

  /* the two arms, measured on the screen, each on the side and at the distance where the letters hide the least of it */
  const arms = o => {
    const board = UI.main.querySelector('.lev-board'), svg = board && board.querySelector('svg'); if (!svg) return;
    const W = board.clientWidth, H = board.clientHeight; if (!W || !H) return;
    const at = i => [o.spots[i].x * W, o.spots[i].y * H], A = at(o.a);
    const n = x => x.toFixed(1), line = (p, q, cls) => '<line class="' + cls + '" x1="' + n(p[0]) + '" y1="' + n(p[1]) + '" x2="' + n(q[0]) + '" y2="' + n(q[1]) + '"/>';
    // the spots that stay on the picture after the check: the names AF and AW are written clear of them and of each other
    const shown = [o.a, o.f, o.w, ...Object.values(get(o).p)].map(at), names = [];
    const free = c => c[0] > 12 && c[0] < W - 12 && c[1] > 8 && c[1] < H - 8 &&
      shown.every(s => Math.hypot(Math.max(Math.abs(c[0] - s[0]) - 11, 0), Math.max(Math.abs(c[1] - s[1]) - 8, 0)) > 23) &&
      names.every(t => Math.abs(c[0] - t[0]) > 24 || Math.abs(c[1] - t[1]) > 15);
    const shift = (i, off) => { const q = o.flat ? [at(i)[0], A[1]] : at(i), len = Math.hypot(q[0] - A[0], q[1] - A[1]) || 1; let nx = -(q[1] - A[1]) / len, ny = (q[0] - A[0]) / len; if (ny < 0) { nx = -nx; ny = -ny; } return [A, q].map(p => [p[0] + nx * off, p[1] + ny * off]); };
    const hidden = (i, off) => { const [p, q] = shift(i, off); let n = 0; for (let k = 1; k < 20; k++) { const x = p[0] + (q[0] - p[0]) * k / 20, y = p[1] + (q[1] - p[1]) * k / 20; if (y < 4 || y > H - 4) n += 9; else if (shown.some(s => Math.hypot(s[0] - x, s[1] - y) < 18)) n++; } return n; };
    const near = [[-24, 24], [22, 44], [-44, -22], [44, 22], [-22, -44], [24, -24]].map((x, i) => [hidden(o.f, x[0]) + hidden(o.w, x[1]) + i / 9, x]).sort((a, b) => a[0] - b[0])[0][1];
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = [['af', o.f, near[0]], ['aw', o.w, near[1]]].map(([k, i, off]) => {
      const real = at(i), B = o.flat ? [real[0], A[1]] : real, len = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
      let nx = -(B[1] - A[1]) / len, ny = (B[0] - A[0]) / len; if (ny < 0) { nx = -nx; ny = -ny; }          // the side that points down
      const move = (p, d) => [p[0] + nx * d, p[1] + ny * d], p = move(A, off), q = move(B, off), out = off < 0 ? -1 : 1;
      // beside the middle of the line, else elsewhere along it, else past one of its ends; outer side first
      const along = [len / 2, len * .75, len * .25, len + 18, -18, len + 36, -36].map(d => [p[0] + (q[0] - p[0]) * d / len, p[1] + (q[1] - p[1]) * d / len]);
      const places = [11 * out, -11 * out, 26 * out].flatMap(side => along.map(c => move(c, side)));
      const mid = places.find(free) || places[0];
      names.push(mid);
      return line(A, p, 'lev-ext') + line(real, q, 'lev-ext') + line(p, q, 'lev-halo') + line(p, q, 'lev-' + k) +
        [p, q].map(c => line(move(c, -7), move(c, 7), 'lev-halo') + line(move(c, -7), move(c, 7), 'lev-end lev-' + k)).join('') +
        '<text class="lev-t' + k + '" x="' + n(mid[0]) + '" y="' + n(mid[1]) + '">' + k.toUpperCase() + '</text>';
    }).join('');
  };
  const legend = () => '<p class="lev-legend" tabindex="-1">' + [['af', 'AF, זרוע הכוח (Force Arm): קו רציף'], ['aw', 'AW, זרוע ההתנגדות (Resistance Arm): קו מקווקו']].map(([k, t]) =>
    '<span><svg width="34" height="8" aria-hidden="true"><line class="lev-' + k + '" x1="1" y1="4" x2="33" y2="4"/></svg><span>' + rich(t) + '</span></span>').join('') + '</p>';

  const question = (st, key, title, options, right) => {
    const x = st[key];
    return '<section class="card lev-q"><h2 class="q" id="lev-q-' + key + '">' + title + '</h2><div class="opts" role="group" aria-labelledby="lev-q-' + key + '">' + options.map(([v, t], i) => {
      const ok = !!x && v === right, bad = x === v && v !== right;
      return '<button type="button" class="opt ' + (!x ? '' : ok ? 'ok' : bad ? 'bad' : 'dim') + '"' + act('levers-ans', { q: key, v }) + (x ? ' aria-disabled="true"' : '') + '><span class="abc" aria-hidden="true">' + (ok ? '✓' : bad ? '✗' : ABC[i]) + '</span><span>' + rich(t) +
        (ok ? '<span class="vh"> (התשובה הנכונה)</span>' : bad ? '<span class="vh"> (מה שסימנת, לא נכון)</span>' : '') + '</span></button>';
    }).join('') + '</div></section>';
  };
  const feedback = (o, st) => {
    const wrong = [placesOk(o, st) ? '' : 'במקומות של האותיות', st.c === o.cls ? '' : 'בסוג המנוף', st.m === o.arm ? '' : 'במצב המכאני'].filter(Boolean);
    return '<section class="card fb" id="lev-fb" data-say><p class="verdict ' + (wrong.length ? 'bad' : 'ok') + '">' + (wrong.length ? 'יש טעות ' + wrong.join(', ') : 'הכול נכון') +
      (st.pts ? ' <span class="pts"><bdi dir="ltr">+' + st.pts + '</bdi> נקודות</span>' : '') + '</p><p class="why">' + rich(o.why) + '</p>' +
      (o.d ? '<p class="note"><b class="lab doubt">⚠ לבירור</b> ' + rich(o.d) + '</p>' : '') +
      '<details class="slidebox" data-act="slidebox"' + (S.s.set.slide !== 0 ? ' open' : '') + '><summary>' + (o.s.length > 1 ? 'השקופיות' : 'השקופית') + small(esc(slideNames(o.s))) + '</summary>' + slides(o) + '</details></section>';
  };

  const one = o => {
    const st = get(o), [w, h] = QUIZ.pics[o.i], ar = w / h, done = finished(st);
    return { title: o.name + ' · ' + TITLE, cls: 's-kin', html: head(esc(o.name), '#/levers') +
      '<p class="lev-say">' + rich(o.say) + '</p>' +
      '<div class="lev-board' + (st.chk ? ' checked' : '') + '" style="--ar:' + ar.toFixed(4) + ';--min:' + least(o, ar) + 'px"><img src="' + src(o.i) + '" width="' + w + '" height="' + h + '" alt="' + esc('תמונה: ' + o.say) + '" draggable="false" decoding="async">' +
      (st.chk ? '<svg class="lev-arms" aria-hidden="true"></svg>' : '') + spots(o, st) + '</div>' +
      (st.chk ? '' : '<p class="sub lev-how">גררו כל אות אל הנקודה שלה, או הקישו על אות ואז על נקודה.<br>' + rich('A הוא הציר (Axis), F הכוח (Force), W ההתנגדות (Weight).') + '</p>') +
      '<p class="vh" id="lev-live" role="status"></p>' +
      (st.chk && !st.c && !st.m ? '<p class="vh" data-say>' + LETTERS.map(l => l + ': ' + (st.p[l] === rightSpot(o, l) ? 'נכון' : 'לא נכון')).join(', ') + '</p>' : '') +
      (st.chk ? legend() + question(st, 'c', 'איזה סוג מנוף זה?', CLASSES, o.cls) + question(st, 'm', 'מה המצב המכאני?', STATES, o.arm) : '') +
      (done ? feedback(o, st) : ''),
    dock: done ? btn('לנסות שוב', 'levers-again', {}, 'line') + btn('לתמונה הבאה', 'levers-next', {}, 'pri grow')
      : st.chk ? '<p class="hint grow">ענו על שתי השאלות שמתחת לתמונה</p>'
        : tray(st) + '<button type="button" class="btn pri"' + act('levers-check') + (Object.keys(st.p).length < 3 ? ' disabled' : '') + '>בדיקה</button>',
    after: () => {
      sel = ''; fit(); if (!st.chk) return void setTimeout(lift); // after the router put the page where it was
      arms(o);
      if (window.ResizeObserver) { watch = new ResizeObserver(() => arms(o)); watch.observe(UI.main.querySelector('.lev-board')); }
    },
    leave: () => { stop(); if (watch) watch.disconnect(); watch = null; } };
  };

  UI.Screens.levers = route => (!route.arg ? list() : BY.has(route.arg) ? one(BY.get(route.arg)) : UI.Screens.lost());

  /* ---------- tapping ---------- */
  const busy = () => !!(drag && drag.on);
  UI.Acts['levers-open'] = d => open(BY.get(d.id));
  UI.Acts['levers-next'] = () => open(pick(item()), { replace: true });
  UI.Acts['levers-again'] = () => { delete saved()[item().id]; S.save(); UI.hold(); UI.again(); window.scrollTo(0, 0); UI.focusOn('.lev-chip'); };
  UI.Acts['levers-chip'] = d => { if (busy()) return; sel = sel === d.l ? '' : d.l; paint(); tell(sel ? 'נבחרה ' + sel + '. עכשיו בוחרים נקודה' : ''); };
  UI.Acts['levers-spot'] = d => {
    const o = item(), st = get(o), i = +d.i, l = letterAt(st, i);
    if (busy() || st.chk) return;
    if (sel && sel !== l) place(sel, i);
    else if (l) place(l, null);
    else tell('קודם בוחרים אות, ואז נקודה');
  };
  UI.Acts['levers-check'] = () => {
    const o = item(), st = get(o); if (busy() || st.chk || Object.keys(st.p).length < 3) return;
    put(o, Object.assign({}, st, { chk: 1 })); UI.hold(); UI.again(); UI.reach(UI.main.querySelector('.lev-legend')); UI.focusOn('.lev-legend'); // the first question may still be under the bar: Tab goes to it
  };
  UI.Acts['levers-ans'] = d => {
    const o = item(), st = Object.assign({}, get(o)), key = d.q === 'c' ? 'c' : 'm'; if (!st.chk || st[key]) return;
    st[key] = key === 'c' ? +d.v : d.v; put(o, st);
    if (finished(st)) { st.pts = E.kit('levers/' + o.id, placesOk(o, st) && st.c === o.cls && st.m === o.arm); put(o, st); }
    UI.hold(); UI.again();
    if (finished(st)) { UI.focusOn('#dock .pri'); UI.reach(UI.main.querySelector('#lev-fb')); }
    else { UI.reach(UI.focusOn('.lev-q .opt:not([aria-disabled])').closest('.lev-q')); }
  };
  UI.Keys.levers = e => { if (e.key === 'Escape' && sel) { sel = ''; paint(); } };

  /* ---------- dragging: a letter from the tray or from a spot ---------- */
  const REACH = 48; // screen pixels from the middle of a spot
  const aim = () => {
    let best = null, d = REACH; const low = window.innerHeight - UI.dock.offsetHeight; // on the bar the letter goes back, and a spot that the bar hides is not chosen
    UI.main.querySelectorAll('.lev-spot').forEach(b => { const r = b.getBoundingClientRect(), y = r.y + r.height / 2, x = Math.hypot(r.x + r.width / 2 - drag.x, y - drag.y); if (x <= d && drag.y < low && y < low) { d = x; best = b; } b.classList.remove('near'); });
    if (best) best.classList.add('near');
    return best ? +best.dataset.i : null;
  };
  const follow = () => { drag.ghost.style.transform = 'translate(' + drag.x + 'px,' + drag.y + 'px)'; drag.near = aim(); };
  const stop = () => { // ends the drag without changing anything
    if (!drag) return; if (drag.ghost) drag.ghost.remove(); drag = null;
    UI.main.querySelectorAll('.lev-spot.near').forEach(b => b.classList.remove('near'));
    document.body.classList.remove('lev-dragging');
  };
  /* a picture taller than the screen: near the top or just above the bar the page rolls under the held letter */
  const roll = d => {
    if (drag !== d) return;
    const low = window.innerHeight - UI.dock.offsetHeight, v = d.y < 48 ? -9 : d.armed && d.y > low - 40 && d.y < low ? 9 : 0;
    if (v) { const was = window.scrollY; window.scrollBy(0, v); if (window.scrollY !== was) follow(); }
    requestAnimationFrame(() => roll(d));
  };
  document.addEventListener('pointerdown', e => {
    swallow = 0;
    if (drag || e.button || R.route().name !== 'levers') return;   // a second finger does nothing
    const el = e.target.closest('.lev-chip, .lev-spot.full'), o = item(); if (!el || !o || get(o).chk) return;
    drag = { id: e.pointerId, l: el.dataset.l || letterAt(get(o), +el.dataset.i), x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, on: false };
  });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.on) {
      if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < 8) return;   // still a tap
      if (e.pointerType === 'mouse' && !e.buttons) return stop();        // the button was let go outside the window
      drag.on = true; sel = ''; paint(); tell('');
      drag.ghost = document.createElement('div'); drag.ghost.className = 'lev-ghost'; drag.ghost.setAttribute('aria-hidden', 'true'); drag.ghost.textContent = drag.l;
      document.body.appendChild(drag.ghost); document.body.classList.add('lev-dragging');
      roll(drag);
    }
    if (drag.y < window.innerHeight - UI.dock.offsetHeight - 80) drag.armed = true;
    follow();
  });
  document.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) { drag = null; return; }                              // a tap: the click does the work
    drag.x = e.clientX; drag.y = e.clientY;
    const l = drag.l, i = aim(); stop(); place(l, i);
    swallow = Date.now() + 400;                                          // the click that some browsers send after a drag
  });
  document.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) stop(); });
  window.addEventListener('blur', stop);
  document.addEventListener('click', e => { if (Date.now() < swallow && e.target.closest('.lev-chip, .lev-spot')) { swallow = 0; e.preventDefault(); e.stopPropagation(); } }, true);

  UI.Kits.push({ id: 'levers', name: TITLE, topics: ['levers'], note: () => (LIST.some(o => status(o) !== 'new')
    ? LIST.filter(o => status(o) === 'ok').length + ' מתוך ' + LIST.length + ' תמונות בלי טעות'
    : LIST.length + ' תמונות מהמצגת') });
})();
