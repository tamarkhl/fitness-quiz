/* The lecturer's table of joints, movements and muscles (KIT.table): read it by movement or by muscle, hide parts of it, recall it.
   Addresses: #/table?j=<joint>&v=muscle&m=<muscle>&p=<part>   #/table/recall?j=<joint> */
(function () {
  'use strict';
  const { act, btn, head, bar, esc, rich, build } = UI;
  const TITLE = 'טבלת מפרקים ושרירים', RECALL = 'שליפה מהזיכרון', PAGES = 'tbl-1,tbl-2,tbl-3';
  const JOINTS = KIT.table.joints;
  const MOVES = JOINTS.flatMap(jt => jt.moves.map(m => Object.assign({ jt }, m)));
  const BY = new Map(MOVES.map(m => [m.id, m]));
  const COLS = [['group', 'קבוצת השרירים', 'קבוצה'], ['ag', 'אגוניסט', '', 'Agonist'], ['syn', 'סינרגיסט', '', 'Synergist'], ['anta', 'אנטגוניסט', '', 'Antagonist']];
  const named = ([, label, , en]) => label + (en ? ' <bdi dir="ltr" class="tk-role-en">' + en + '</bdi>' : '');
  const CELLS = new Set(MOVES.flatMap(m => COLS.map(([c]) => m.id + ':' + c)));
  const joint = id => JOINTS.find(j => j.id === id);

  /* "Pectoralis Major|upper" is a muscle and a qualifier. Parts of one muscle are shown together:
     the three Deltoids under "Deltoid", upper and lower under the muscle itself */
  const split = s => { const [name, q = ''] = s.split('|'); return { name, q }; };
  const fam = name => (/^(Anterior|Middle|Posterior) Deltoid$/.test(name) ? 'Deltoid' : name);
  const PARTS = { Deltoid: ['Anterior Deltoid', 'Middle Deltoid', 'Posterior Deltoid'], 'Pectoralis Major': ['none', 'upper', 'lower'], Trapezius: ['none', 'upper', 'lower'] }; // none: the table gives no part
  const partOf = u => (fam(u.name) === 'Deltoid' ? u.name : PARTS[u.name] ? u.q || 'none' : '');
  const USES = MOVES.flatMap(m => ['ag', 'syn'].flatMap(role => m[role].map(s => Object.assign(split(s), { m, role }))));
  const MUSCLES = [...new Set(USES.map(u => fam(u.name)))].sort();
  /* in the list a muscle stands under the joint where it is first an agonist, or else where it first appears */
  const homeOf = f => (USES.find(u => fam(u.name) === f && u.role === 'ag') || USES.find(u => fam(u.name) === f)).m.jt;

  /* ---------- what was chosen and where the recall sessions stand ---------- */
  const state = () => S.s.at.table;
  S.clean.table = raw => {
    const list = (x, ok) => [...new Set(Array.isArray(x) ? x.filter(ok) : [])], runs = {};
    /* one session for each choice of joint. ids: its movements; left: the queue of those still to be known; miss: not known at the first try */
    ['', ...JOINTS.map(j => j.id)].forEach(jid => {
      const r = raw.runs && raw.runs[jid]; if (!r || !Array.isArray(r.left)) return;
      const ids = list(r.ids, id => BY.has(id) && (!jid || BY.get(id).jt.id === jid)), mine = x => list(x, id => ids.includes(id));
      if (ids.length) runs[jid] = { ids, left: mine(r.left), miss: mine(r.miss), shown: r.shown ? 1 : 0, pts: r.pts > 0 && isFinite(r.pts) ? +r.pts : 0 };
    });
    return { hide: list(raw.hide, c => COLS.some(x => x[0] === c)), seen: list(raw.seen, k => CELLS.has(k)), runs };
  };
  const covered = (m, c) => state().hide.includes(c) && !state().seen.includes(m.id + ':' + c);

  /* ---------- pieces ---------- */
  const ltr = t => '<bdi dir="ltr">' + esc(t) + '</bdi>';
  const moveName = m => esc(m.name) + (m.en ? ' <bdi dir="ltr" class="tk-en">' + esc(m.en) + '</bdi>' : '');
  const qual = q => (q ? ' <span class="tk-q">' + rich(q) + '</span>' : '');
  const muscle = (s, jid) => { // jid: the joint chosen now, so that the link keeps it. Without it: plain text
    const x = split(s), f = fam(x.name), name = '<span class="tk-n">' + esc(x.name) + '</span>';
    /* an English qualifier is read after the name, left to right: "Pectoralis Major upper". A Hebrew one follows it from right to left */
    const inner = x.q && !/[\u05d0-\u05ea]/.test(x.q) ? '<bdi dir="ltr">' + name + ' <span class="tk-q">' + esc(x.q) + '</span></bdi>' : '<bdi dir="ltr">' + name + '</bdi>' + qual(x.q);
    return jid == null ? '<span class="tk-m">' + inner + '</span>' : '<a class="tk-m" href="' + esc(build('table', '', { j: jid, v: 'muscle', m: f, p: partOf(x) })) + '">' + inner + '</a>';
  };
  const value = (m, c, jid) => (c === 'group' || c === 'anta' ? '<span class="tk-txt">' + rich(m[c]) + '</span>'
    : m[c].length ? m[c].map(s => muscle(s, jid)).join('') : '<span class="tk-txt tk-none">אין בטבלה</span>');
  /* off: the note names muscles, so its text waits until they are uncovered. It keeps its place, so nothing moves */
  const doubt = (m, off) => '<p class="note"><b class="lab doubt">⚠ לבירור</b> <span' + (off ? ' class="tk-off"' : '') + '>' + rich(m.d) + '</span></p>';

  /* ---------- by movement: cards on a phone, a table on a wide screen (t-table.css) ---------- */
  const cell = (m, col, jid) => {
    const [c, label] = col;
    const k = m.id + ':' + c, off = covered(m, c);
    return '<td role="cell" data-c="' + c + '"><span class="tk-lab">' + named(col) + '</span><div class="tk-cell' + (off ? ' off' : '') + '"><div class="tk-val" tabindex="-1" data-k="' + k + '">' + value(m, c, jid) + '</div>' +
      (off ? '<button type="button" class="tk-peek"' + act('table-peek', { k }) + '>הקישו לגילוי<span class="vh">: ' + label + ', ' + esc(m.name + ', ' + m.jt.name) + '</span></button>' : '') + '</div></td>';
  };
  const jointTable = (j, jid) => '<section class="tk-joint"><h2 id="tk-' + j.id + '">' + esc(j.name) + (j.en ? ' <bdi dir="ltr" class="tk-en">' + esc(j.en) + '</bdi>' : '') + '</h2>' +
    '<table class="tk-tbl" role="table" aria-labelledby="tk-' + j.id + '"><thead role="rowgroup"><tr role="row">' + ['התנועה', ...COLS.map(named)].map(t => '<th role="columnheader" scope="col">' + t + '</th>').join('') + '</tr></thead>' +
    MOVES.filter(m => m.jt === j).map(m => '<tbody role="rowgroup" data-m="' + m.id + '"><tr role="row"><th role="rowheader" scope="row">' + moveName(m) + '</th>' + COLS.map(c => cell(m, c, jid)).join('') + '</tr>' +
      (m.d ? '<tr role="row" class="tk-noterow"><td role="cell" colspan="5">' + doubt(m, covered(m, 'ag') || covered(m, 'syn')) + '</td></tr>' : '') + '</tbody>').join('') + '</table></section>';
  const chip = (label, name, data, on) => '<button type="button" class="fchip"' + act(name, data) + ' aria-pressed="' + on + '">' + label + '</button>';
  const byMovement = jid => '<div class="filters tk-joints" role="group" aria-label="בחירת מפרק">' + [{ id: '', name: 'הכול' }, ...JOINTS].map(j => chip(esc(j.name), 'table-joint', { j: j.id }, j.id === jid)).join('') + '</div>' +
    '<div class="filters tk-hide" role="group" aria-label="מה להסתיר"><span aria-hidden="true">להסתיר:</span>' + COLS.map(([c, label, short]) => chip(short || label, 'table-hide', { c }, state().hide.includes(c))).join('') + '</div>' +
    '<p class="tk-src"><button type="button" class="lnk"' + act('pic', { id: jid ? joint(jid).s : 'tbl-1', of: PAGES }) + '>הטבלה המקורית מהקורס</button></p>' +
    (jid ? [joint(jid)] : JOINTS).map(j => jointTable(j, jid)).join('');

  /* ---------- by muscle ---------- */
  const uses = (list, role, title, h) => {
    const l = list.filter(u => u.role === role);
    return '<' + h + ' class="tk-role">' + title + '</' + h + '>' + (l.length ? '<ul class="tk-uses">' + l.map(u => '<li data-m="' + u.m.id + '"><b>' + esc(u.m.jt.name) + '</b> · ' + moveName(u.m) + (PARTS[fam(u.name)] || !u.q ? '' : '<span class="tk-line">' + qual(u.q) + '</span>') +
      (u.m.d && role === 'ag' ? doubt(u.m) : '') + '</li>').join('') + '</ul>' : '<p class="tk-none">אין בטבלה</p>');
  };
  const partName = (f, p) => (f === 'Deltoid' ? ltr(p) : p === 'none' ? ltr(f) + qual('בלי ציון חלק') : ltr(f + ' ' + p));
  const byMuscle = q => {
    const f = MUSCLES.includes(q.m) ? q.m : '';
    const field = '<label class="field tk-field"><span>שריר</span><select data-change="m"><option value="">בחרו שריר</option>' + JOINTS.map(j => {
      const l = MUSCLES.filter(x => homeOf(x) === j);
      return l.length ? '<optgroup label="' + esc(j.name) + '">' + l.map(x => '<option value="' + esc(x) + '"' + (x === f ? ' selected' : '') + '>' + U.plain(x === 'Deltoid' ? 'Deltoid, שלושת החלקים' : x) + '</option>').join('') + '</optgroup>' : '';
    }).join('') + '</select></label>';
    if (!f) return field + '<p class="empty">בחרו שריר כדי לראות את כל התנועות שלו בטבלה.</p>';
    const all = USES.filter(u => fam(u.name) === f);
    const parts = (PARTS[f] || ['']).map(p => [p, all.filter(u => partOf(u) === p)]).filter(x => x[1].length).sort((a, b) => (b[0] === q.p) - (a[0] === q.p)); // the part that was tapped comes first
    return field + '<h2 class="tk-name">' + ltr(f) + '</h2>' + parts.map(([p, list]) => {
      const h = PARTS[f] ? 'h4' : 'h3';
      return '<section class="card tk-part">' + (PARTS[f] ? '<h3>' + partName(f, p) + '</h3>' : '') + uses(list, 'ag', named(COLS[1]), h) + uses(list, 'syn', named(COLS[2]), h) + '</section>';
    }).join('');
  };

  /* ---------- recall ---------- */
  /* never done, then not known last time, then the rest */
  const order = ids => { const g = { new: [], bad: [], ok: [] }; ids.forEach(id => g[E.kitStatus('table/' + id)].push(id)); return U.shuffle(g.new).concat(U.shuffle(g.bad), U.shuffle(g.ok)); };
  const newRun = (jid, only) => {
    const ids = order(only || MOVES.filter(m => !jid || m.jt.id === jid).map(m => m.id));
    state().runs[jid] = { ids, left: ids.slice(), miss: [], shown: 0, pts: 0 }; S.save();
    return state().runs[jid];
  };
  const answer = m => '<dl class="tk-dl">' + COLS.map(c => '<div data-c="' + c[0] + '"><dt>' + named(c) + '</dt><dd>' + value(m, c[0]) + '</dd></div>').join('') + '</dl>' + (m.d ? doubt(m) : '');
  const missRow = m => '<li><details class="row" data-key="' + m.id + '"' + ((R.ui().open || []).includes(m.id) ? ' open' : '') + '><summary><span class="mk bad"><span aria-hidden="true">✗</span><span class="vh">לא ידעתי</span></span><span class="rq">' + moveName(m) + '<span class="sub">' + esc(m.jt.name) + '</span></span></summary><div class="rbody">' + answer(m) + '</div></details></li>';
  let gain = 0; // points of the answer given just now, shown once
  const recall = route => {
    const jid = joint(route.q.j) ? route.q.j : '', run = state().runs[jid] || newRun(jid), n = run.ids.length, left = run.left.length, miss = run.miss.length;
    const x = { title: RECALL, cls: 's-kin', html: head(RECALL, build('table', '', { j: jid })) }, where = jid ? joint(jid).name : 'כל הטבלה', pts = gain ? '<p class="tk-gain" data-say><span class="verdict ok"><bdi dir="ltr">+' + gain + '</bdi> נקודות</span></p>' : '';
    x.leave = to => { if (to.name !== 'table' || to.arg !== 'recall') gain = 0; };
    if (!left) {
      x.html += pts + '<section class="card result"><p class="sub">' + esc(where) + '</p><p class="big">ידעת בניסיון הראשון <b>' + (n - miss) + '</b> מתוך ' + n + '</p>' + bar({ ok: n - miss, bad: miss, n }) + (run.pts ? '<p class="sub">' + run.pts + ' נקודות בלוח</p>' : '') + '</section>' +
        (miss ? '<section><h2>כדאי לחזור על</h2><ul class="rows">' + run.miss.map(id => missRow(BY.get(id))).join('') + '</ul></section>' : '<p class="empty">ידעת הכול בניסיון הראשון.</p>');
      x.dock = (miss ? btn('רק מה שלא ידעתי', 'table-new', { j: jid, miss: 1 }, 'line grow') : '') + btn('עוד פעם', 'table-new', { j: jid }, 'pri grow');
      return x;
    }
    const m = BY.get(run.left[0]), to = { j: jid };
    x.html += '<div class="rtop"><span class="cnt">תנועות ידועות: ' + (n - left) + ' מתוך ' + n + '</span>' + bar({ ok: n - left, bad: run.left.filter(id => run.miss.includes(id)).length, n }) + pts + '</div>' +
      '<section class="card"><p class="qmeta"><span class="chip">' + esc(m.jt.name) + '</span>' + (run.miss.includes(m.id) ? '<span class="chip alt">חוזרים על זה</span>' : '') + '</p><h2 class="q" tabindex="-1">' + moveName(m) + '</h2>' +
      (run.shown ? '<div class="tk-ans" data-say>' + answer(m) + '</div>' : '<p class="hint">אמרו לעצמכם מי האגוניסט (Agonist) ומי הסינרגיסטים (Synergists), ואז בדקו.</p>') + '</section>' +
      '<div class="stack">' + (left < n || miss ? btn('להתחיל מחדש', 'dlg', { dlg: 'recall', r: jid || 'all' }, 'quiet') : '') + '</div>';
    x.dock = run.shown ? btn('לא ידעתי', 'table-self', { j: jid, ok: 0 }, 'badb grow') + btn('ידעתי', 'table-self', { j: jid, ok: 1 }, 'okb grow') : btn('הצגת התשובה', 'table-show', to, 'pri grow');
    return x;
  };

  /* ---------- screen ---------- */
  UI.Screens.table = route => {
    if (route.arg !== 'recall') gain = 0;
    if (route.arg) return route.arg === 'recall' ? recall(route) : UI.Screens.lost();
    const jid = joint(route.q.j) ? route.q.j : '', v = route.q.v === 'muscle' ? 'muscle' : '';
    const x = { title: TITLE, cls: v ? 's-kin' : 's-kin tk-wide', html: head(TITLE, build('home', 'kin')) +
      '<div class="tabs tk-views" role="group" aria-label="תצוגה">' + [['', 'לפי תנועה'], ['muscle', 'לפי שריר']].map(([id, t]) => '<button type="button" class="tab"' + act('table-view', { v: id }) + ' aria-pressed="' + (id === v) + '">' + t + '</button>').join('') + '</div>' +
      (v ? byMuscle(route.q) : byMovement(jid)) };
    if (v) return x;
    const run = state().runs[jid], all = MOVES.filter(m => !jid || m.jt.id === jid).length;
    const open = run && run.left.length && (run.left.length < run.ids.length || run.miss.length || run.ids.length < all); // begun, or only the movements that were missed
    const sub = open ? (run.left.length === 1 ? 'להמשיך: נשארה תנועה אחת' : 'להמשיך: נשארו ' + run.left.length + ' תנועות') : esc(jid ? joint(jid).name : 'כל הטבלה');
    x.dock = (state().seen.some(k => state().hide.includes(k.split(':')[1])) ? btn('להסתיר שוב', 'table-cover', {}, 'line') : '') + btn(RECALL + UI.small(sub), 'table-recall', { j: jid }, 'pri grow');
    return x;
  };

  /* ---------- actions ---------- */
  const redraw = focus => { UI.again(); UI.focusOn(focus); };
  const fresh = () => { UI.hold(); UI.again(); window.scrollTo(0, 0); if (!UI.focusOn('#main .q')) UI.focusOn('#main h1'); }; // another movement is on the screen
  Object.assign(UI.Acts, {
    'table-view': d => { R.setQuery({ v: d.v }); redraw('[data-act=table-view][data-v="' + d.v + '"]'); },
    'table-joint': d => { R.setQuery({ j: d.j }); redraw('[data-act=table-joint][data-j="' + d.j + '"]'); },
    'table-hide': d => {
      const s = state();
      s.hide = s.hide.includes(d.c) ? s.hide.filter(c => c !== d.c) : s.hide.concat(d.c);
      s.seen = s.seen.filter(k => k.split(':')[1] !== d.c); S.save(); redraw('[data-act=table-hide][data-c="' + d.c + '"]');
    },
    'table-peek': d => { state().seen.push(d.k); S.save(); UI.hold(); redraw('.tk-val[data-k="' + d.k + '"]'); }, // hold: a double tap must not follow the link underneath
    'table-cover': () => { state().seen = []; S.save(); UI.hold(); redraw('#dock .pri'); },
    'table-recall': d => { const r = state().runs[d.j]; if (r && !r.left.length) { delete state().runs[d.j]; S.save(); } gain = 0; R.go(build('table', 'recall', { j: d.j })); }, // a finished session: a new one
    'table-new': d => { const old = state().runs[d.j]; newRun(d.j, d.miss && old && old.miss.length ? old.miss : null); gain = 0; fresh(); },
    'table-fresh': d => R.closeOver(() => { newRun(d.j); gain = 0; fresh(); }),
    'table-show': d => { const r = state().runs[d.j]; if (!r) return; r.shown = 1; gain = 0; S.save(); UI.hold(); redraw('#dock .okb'); UI.reach(UI.main.querySelector('.tk-ans')); },
    'table-self': d => {
      const r = state().runs[d.j]; if (!r || !r.shown || !r.left.length) return;
      const ok = +d.ok, id = r.left.shift();
      gain = 0;
      if (!r.miss.includes(id)) { gain = E.kit('table/' + id, !!ok); r.pts += gain; if (!ok) r.miss.push(id); } // counted once, at the first try
      if (!ok) r.left.push(id);
      r.shown = 0; S.save(); fresh();
    }
  });
  UI.Dialogs.recall = q => ({ t: 'להתחיל את השליפה מחדש?', p: 'התנועות שכבר ידעת יחזרו לסבב. הנקודות נשארות.', b: btn('להתחיל מחדש', 'table-fresh', { j: joint(q.r) ? q.r : '' }, 'pri') + btn('ביטול', 'closedlg', {}, 'line') });
  UI.FREE.push('table-view', 'table-joint', 'table-hide', 'table-peek');
  /* as for open questions: Enter shows the answer, 1 = ידעתי, 2 = לא ידעתי */
  UI.Keys.table = e => {
    if (R.route().arg !== 'recall') return;
    const b = e.key === '1' || e.key === '2' ? UI.dock.querySelector('[data-ok="' + (e.key === '1' ? 1 : 0) + '"]')
      : e.key === 'Enter' && !e.target.closest('button, a, summary') ? UI.dock.querySelector('[data-act=table-show]') : null;
    if (b) { e.preventDefault(); b.click(); }
  };

  UI.Kits.push({ id: 'table', name: TITLE, topics: ['move', 'planes', 'roles'], note: () => {
    const st = MOVES.map(m => E.kitStatus('table/' + m.id));
    return st.some(s => s !== 'new') ? 'נזכרת ב-' + st.filter(s => s === 'ok').length + ' מתוך ' + MOVES.length : MOVES.length + ' תנועות, עם מצב הסתרה';
  } });
})();
