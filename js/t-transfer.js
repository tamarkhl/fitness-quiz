/* Moving the progress to another device with a code: copy here, paste there. No server.
   The code is the saved data as JSON, packed with gzip (it has a checksum, so a cut or changed code is noticed) and written in letters and digits,
   between GYM1 and an equals sign. */
(function () {
  'use strict';
  const { btn, small, head, esc, build } = UI;
  const MARK = 'GYM1', KEEP = 12; // full answers are sent for the last rounds only
  const bytes = async (data, stream) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer());
  const able = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

  const pack = async () => {
    const s = JSON.parse(JSON.stringify(S.s)); delete s.set; delete s.at;
    s.done.slice(0, -KEEP).forEach(d => { d.items = []; });
    const b = await bytes(JSON.stringify(s), new CompressionStream('gzip')); let t = '';
    for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192));
    return MARK + btoa(t).replace(/=+$/, '') + '=';
  };
  /* returns the data, or a string that says what is wrong with the code */
  const unpack = async text => {
    const t = text.replace(/[^A-Za-z0-9+/=]/g, ''); // messages add spaces, line breaks and invisible marks
    if (!t.includes(MARK)) return 'זה לא קוד של האתר. קוד מתחיל ב-' + MARK + '.';
    /* the last whole code counts: half a code may stand before it, and a signature of the mail after it */
    for (let i = t.lastIndexOf(MARK); i >= 0; i = i ? t.lastIndexOf(MARK, i - 1) : -1) {
      const end = t.indexOf('=', i); if (end < 0) continue;
      try {
        const raw = JSON.parse(new TextDecoder().decode(await bytes(Uint8Array.from(atob(t.slice(i + MARK.length, end)), c => c.charCodeAt(0)), new DecompressionStream('gzip'))));
        if (raw && typeof raw === 'object' && raw.q) return S.check(raw);
      } catch (e) { /* cut or changed: try the one before it */ }
    }
    return 'הקוד לא שלם. צריך להעתיק את כולו, מההתחלה ועד הסוף.';
  };

  /* what the code adds to what is here. Doing it twice changes nothing more */
  const merge = (a, b) => {
    const rec = (x, y) => { Object.entries(y).forEach(([id, n]) => { const o = x[id]; if (!o) { x[id] = n; return; } const more = n[0] > o[0] ? n : o, late = n[3] > o[3] ? n : o; x[id] = [more[0], more[1], late[2], late[3]]; }); };
    rec(a.q, b.q); rec(a.kit, b.kit);
    const days = (x, y) => { Object.entries(y).forEach(([k, n]) => { const o = x[k] || [0, 0]; x[k] = [Math.max(o[0], n[0]), Math.max(o[1], n[1])]; }); };
    Object.entries(Object.assign({}, b.far, { [b.me]: { p: b.pts, d: b.days } })).forEach(([id, x]) => { // each device counts for itself, and its numbers only grow
      if (id === a.me) { a.pts = Math.max(a.pts, x.p); days(a.days, x.d); return; }
      const o = a.far[id] = a.far[id] || { p: 0, d: {} }; o.p = Math.max(o.p, x.p); days(o.d, x.d);
    });
    a.best = Math.max(a.best, b.best);
    Object.entries(b.badges).forEach(([k, t]) => { a.badges[k] = Math.min(a.badges[k] || t, t); });
    const has = new Map(a.done.map(d => [d.id, d])); b.done.forEach(d => { const o = has.get(d.id); if (!o) a.done.push(d); else if (!o.items.length) o.items = d.items; }); a.done.sort((x, y) => x.t - y.t);
    Object.values(b.open).forEach(r => { const o = a.open[r.id]; if (!o || r.t1 > o.t1) a.open[r.id] = r; });
    a.done.forEach(d => { delete a.open[d.id]; });       // finished on one of the devices
  };
  const begun = s => Object.values(s.open).filter(r => E.answered(r)); // an open exam counts too: its answers are not in q yet
  const last = s => Math.max(0, ...Object.values(s.q).map(x => x[3]), ...Object.values(s.kit).map(x => x[3]), ...begun(s).map(r => r.t1 || 0));
  const sum = s => { const p = Object.values(s.far).reduce((n, x) => n + x.p, s.pts), t = last(s), n = Object.keys(s.q).length, k = Object.keys(s.kit).length, o = begun(s).length;
    return [n ? (n === 1 ? 'נענתה ' : 'נענו ') + UI.nQ(n) : '', k ? 'תרגול בכלי הקינזיולוגיה: ' + k : '', o ? U.count(o, 'סבב אחד באמצע', 'סבבים באמצע') : '', U.count(p, 'נקודה אחת', 'נקודות')].filter(Boolean).join(' · ') + (t ? ' · תרגול אחרון ב-<bdi>' + U.dateShort(t) + '</bdi>' : ''); };

  let code = '', found = null, typed = ''; // made fresh each time the screen opens; what the pasted code holds; the pasted text
  const box = id => document.getElementById(id);
  UI.Screens.transfer = () => ({ title: 'העברת התקדמות', cls: 's-both', html: head('העברת התקדמות', build('board', 'both')) +
    '<p>ההתקדמות נשמרת בכל מכשיר בנפרד. כדי להמשיך במכשיר אחר, מעתיקים כאן קוד ומדביקים אותו שם.</p>' +
    (able ? '<section class="card tr"><h2>מהמכשיר הזה</h2>' +
      (last(S.s) ? '<p class="sub">' + sum(S.s) + '</p><label class="field"><span>הקוד <span id="tr-len"></span></span><textarea id="tr-out" readonly rows="3" dir="ltr" spellcheck="false"></textarea></label>' + btn('העתקת הקוד', 'tr-copy', {}, 'pri') + (navigator.share ? btn('שליחה', 'tr-share', {}, 'line') : '') + '<p class="sub" id="tr-copied" role="status">אפשר לשלוח את הקוד לעצמכם בהודעה או במייל.</p>' : '<p>עוד אין כאן התקדמות להעביר.</p>') + '</section>' +
    '<section class="card tr"><h2>אל המכשיר הזה</h2><label class="field"><span>הדביקו כאן את הקוד מהמכשיר השני</span><textarea id="tr-in" rows="3" dir="ltr" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="' + MARK + '..."></textarea></label><div id="tr-found" role="status"></div></section>' +
    '<p class="sub">מה שכבר יש כאן לא נמחק. שאלה שנענתה בשני המכשירים מקבלת את התוצאה האחרונה. הדבקה חוזרת של אותו קוד לא סופרת נקודות פעמיים. אחרי שמתרגלים שוב, צריך קוד חדש. שליפה או תרגיל שנעצרו באמצע בכלי הקינזיולוגיה לא עוברים.</p>'
      : '<p class="empty">הדפדפן הזה ישן מדי בשביל העברת התקדמות. עדכון של הדפדפן או של המכשיר יפתור את זה.</p>'),
    after: async () => {
      found = null; if (typed && box('tr-in')) { box('tr-in').value = typed; look(); } // drawn again after another tab saved something
      if (!box('tr-out')) return;
      S.save(); code = await pack(); const o = box('tr-out'); if (!o) return;
      o.value = code; box('tr-len').textContent = '(' + code.length.toLocaleString('en') + ' תווים)';
    }, leave: to => { if (to.name !== 'transfer') typed = ''; } });
  UI.Acts['tr-copy'] = async () => {
    const o = box('tr-out'); let ok = false;
    try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { o.focus(); o.select(); try { ok = document.execCommand('copy'); } catch (e2) { /* the text is selected: copy by hand */ } }
    box('tr-copied').textContent = ok ? 'הקוד הועתק. במכשיר השני פותחים את אותו דף ומדביקים אותו.' : 'הדפדפן לא מאפשר העתקה אוטומטית. הקוד מסומן, ואפשר להעתיק אותו ביד.';
  };
  UI.Acts['tr-share'] = () => { navigator.share({ text: code }).catch(() => { /* closed without sending */ }); };
  const look = async () => {
    const t = box('tr-in').value, out = box('tr-found'); found = null;
    if (!t.trim()) { out.innerHTML = ''; return; }
    const x = await unpack(t); if (!box('tr-in') || box('tr-in').value !== t) return;
    if (typeof x === 'string') { out.innerHTML = '<p class="verdict bad">' + esc(x) + '</p>'; return; }
    if (x.me === S.s.me) { out.innerHTML = '<p>הקוד הזה נוצר במכשיר הזה. צריך להדביק אותו במכשיר השני.</p>'; return; }
    found = x; out.innerHTML = '<p><b>בקוד:</b> ' + sum(x) + '</p>' + btn('להוסיף למה שיש כאן', 'tr-add', {}, 'pri');
  };
  UI.Acts['tr-add'] = () => {
    if (!found) return;
    UI.hold(); // a double tap must not reach the button that comes under the finger
    merge(S.s, found); S.s = S.check(JSON.parse(JSON.stringify(S.s))); E.badges(); S.save(); typed = ''; UI.again(); UI.focusOn('#main h1');
    UI.notice(S.notice || 'ההתקדמות נוספה. עכשיו: ' + E.points() + ' נקודות.'); window.scrollTo(0, 0);
  };
  document.addEventListener('input', e => { if (e.target.id === 'tr-in') { typed = e.target.value; look(); } });
})();
