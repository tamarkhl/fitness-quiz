/* Small helpers: text, bidi, search, dates. No state here. */
(function () {
  'use strict';
  const U = {};
  const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  U.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => MAP[c]);

  /* Hebrew text with English terms, numbers and formulas: every left-to-right run gets its own isolate,
     so that ranges (6–14), formulas (10 × 40 = 400) and Latin names keep their order. */
  const RUN = /(?:[<>≤≥≈] ?(?=\d))?[A-Za-z0-9µ°](?:[A-Za-z0-9µ°%.,:'’&;#/()+\-–=×·*<>≈≤≥ ²]*[A-Za-z0-9µ°%²)])?/g;
  const balance = t => { // a run must not swallow one side of a pair of brackets
    let d = 0, cut = -1;
    for (let i = 0; i < t.length; i++) {
      if (t[i] === '(') { if (!d) cut = i; d++; }
      if (t[i] === ')') { if (!d) return i; d--; }
    }
    return d ? cut : t.length;
  };
  /* "6, 14" is a Hebrew list of two numbers, not one left-to-right phrase */
  const cutList = t => { const m = /[\d%°][,;:.] |[,;:.] (?=\d)/.exec(t); return m ? t.slice(0, m.index + (/[\d%°]/.test(m[0][0]) ? 1 : 0)) : t; };
  const tie = t => t.replace(/([A-Za-z0-9])-(?=[A-Za-z0-9])/g, '$1\u2011'); // Illio-Psoas stays on one line
  const isolate = (plain, a = '<bdi dir="ltr">', z = '</bdi>') => {
    let out = '', i = 0, m;
    RUN.lastIndex = 0;
    while ((m = RUN.exec(plain))) {
      let run = cutList(m[0].slice(0, balance(m[0]))).replace(/[\s,.:;(\-–=+×·*<>/]+$/, '');
      if (!run) { RUN.lastIndex = m.index + 1; continue; }
      const kind = /^I{1,3}(?= \([A-Z])/.exec(run); if (kind) run = kind[0]; // "מנוף מסוג II (Second-Class Lever)": the number belongs to the Hebrew, the brackets are a piece of their own
      let before = U.esc(plain.slice(i, m.index)); i = m.index + run.length; RUN.lastIndex = i;
      /* an English term in brackets is not cut at the end of a line. A very long one is, or it would not fit a narrow phone */
      if (a[0] === '<' && before.endsWith('(') && plain[i] === ')' && run.length <= 25 && /[A-Za-z]/.test(run)) { out += before.slice(0, -1) + '<span class="nb">(' + a + U.esc(tie(run)) + z + ')</span>'; RUN.lastIndex = ++i; continue; }
      out += before;
      /* "4 cm." in a Hebrew line: the full stop lands on the left, beside the 4, and looks like 0.4. It gets a small distance */
      out += (a[0] === '<' && /^\d.*[A-Za-z]/.test(run) && /^[.,](?!\d)/.test(plain.slice(i)) ? a.replace('>', ' class="qty">') : a) + U.esc(tie(run)) + z;
    }
    return out + U.esc(plain.slice(i));
  };
  U.rich = s => String(s == null ? '' : s).split('\n')
    .map(line => line.split('**').map((p, i) => i % 2 ? '<b>' + isolate(p) + '</b>' : isolate(p)).join(''))
    .join('<br>');

  /* one answer: a sentence with no Hebrew in it is one left-to-right piece, with its full stop at the end */
  U.line = s => (/[A-Za-z]/.test(s) && !/[\u05d0-\u05ea]/.test(s) ? '<bdi dir="ltr">' + U.esc(tie(s)) + '</bdi>' : U.rich(s));
  /* text of a drop-down line, where tags do not work: the same, with isolate characters */
  U.plain = s => isolate(String(s), '\u2066', '\u2069');

  /* Search: ignores niqqud, quotes, final letters, case and punctuation. */
  const FINAL = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  U.norm = s => String(s || '').toLowerCase()
    .replace(/[\u0591-\u05C7]/g, '')
    .replace(/[ךםןףץ]/g, c => FINAL[c])
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1') // 30,000 = 30000
    .replace(/["'`´‘’“”„׳״*]/g, '')
    .replace(/[^a-z0-9\u05d0-\u05ea%°.]+/g, ' ')
    .trim();
  /* a number, or one or two letters, must start a word: ס״מ is not found inside הסמכה, nor 5 in 15 */
  U.has = (hay, w) => (w.length < 3 || /^\d/.test(w) ? (' ' + hay).includes(' ' + w) : hay.includes(w));

  U.day = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  U.addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return U.day(new Date(y, m - 1, d + n, 12)); };
  U.dateShort = ms => { const d = new Date(ms); return d.getDate() + '.' + (d.getMonth() + 1); };
  U.clock = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), p = n => String(n).padStart(2, '0'); return (h ? h + ':' + p(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + p(s % 60); };
  U.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  U.pct = (a, b) => b ? Math.round(100 * a / b) : 0;
  U.count = (n, one, many) => n === 1 ? one : n + ' ' + many;
  window.U = U;
  if (typeof module !== 'undefined') module.exports = U;
})();
