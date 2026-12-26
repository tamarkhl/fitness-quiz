/* Torque and mechanical advantage exercises with changing numbers and a worked solution. Slides 128 to 191.
   An exercise is made from a kind and a seed, so a refresh shows the same numbers. Nothing here needs sine or cosine:
   where an arm changes with the angle, the horizontal distance is given (slides 181, 182). */
(function () {
  'use strict';
  const { act, btn, link, small, head, esc, rich, build } = UI;
  const ABC = ['א', 'ב', 'ג', 'ד', 'ה'];

  /* ---------- numbers and formulas ---------- */
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const exact = x => Math.abs(x * 1000 - Math.round(x * 1000)) < 1e-6;
  const num = x => String(exact(x) ? Math.round(x * 1000) / 1000 : Math.round(x * 10) / 10);
  const is = x => (exact(x) ? '=' : '≈');
  const heb = s => /[א-ת]/.test(s);
  const ltr = s => '<bdi dir="ltr">' + s + '</bdi>';
  const unit = u => '<bdi dir="' + (heb(u) ? 'rtl' : 'ltr') + '">' + esc(u) + '</bdi>';
  const amount = (v, u) => num(v) + ' ' + unit(u);
  const frac = (a, b) => '<span class="calc-frac"><span>' + a + '</span><span>' + b + '</span></span>';
  /* a formula or a calculation gets a line of its own: wrapped inside a Hebrew line its parts change places */
  const row = h => '<span class="calc-line">' + h + '</span>';
  const math = h => '<bdi dir="ltr" class="calc-line">' + h + '</bdi>';
  const torqueFormula = row('מומנט הכוח = כוח × המרחק') + math('Torque = Distance × Force') + math('T = D × F');
  const balance = (a, b) => rich('T ' + a + ' = T ' + b);
  const balanceFormula = (a, b) => row(balance(a, b)) + math('T = D × F');
  const ratioFormula = row('יתרון מכאני = ' + frac('זרוע הכוח', 'זרוע ההתנגדות')) + row(ltr('Mechanical Advantage = ')) + row(ltr(frac('Force Arm', 'Resistance Arm'))) + row('ובקיצור: ' + ltr(frac('AF', 'AW')));

  /* ---------- drawing: 300 units wide, texts are painted last, over the lines ---------- */
  const r1 = v => Math.round(v * 10) / 10;
  const pen = () => {
    let shapes = '', words = '';
    const tag = (name, a) => '<' + name + Object.entries(a).map(([k, v]) => (v === undefined ? '' : ' ' + k + '="' + (typeof v === 'number' ? r1(v) : v) + '"')).join('') + '/>';
    const p = {
      line(x1, y1, x2, y2, cls, k) { shapes += tag('line', { x1, y1, x2, y2, class: cls, 'data-p': k }); return p; },
      dot(cx, cy, r, cls, k) { shapes += tag('circle', { cx, cy, r, class: cls, 'data-p': k }); return p; },
      poly(pts, cls, k) { shapes += tag('polygon', { points: pts.map(q => q.map(r1).join(',')).join(' '), class: cls, 'data-p': k }); return p; },
      pivot(x, y, k) { return p.poly([[x, y], [x - 10, y + 15], [x + 10, y + 15]], 'shape', k); },
      arrow(x, y1, y2) { const d = y2 > y1 ? 1 : -1; return p.line(x, y1, x, y2 - 7 * d, 'force').poly([[x, y2], [x - 5.5, y2 - 9 * d], [x + 5.5, y2 - 9 * d]], 'head'); },
      /* centred on x and kept inside the picture; start: the text begins at x */
      text(x, y, s, k, start) {
        const half = s.length * 4 + 3;
        if (!start) x = Math.max(half, Math.min(300 - half, x));
        words += '<text x="' + r1(x) + '" y="' + r1(y) + '" text-anchor="' + (start ? 'start' : 'middle') + '"' + (heb(s) ? ' class="he"' : '') + (k ? ' data-k="' + k + '"' : '') + '>' + esc(s) + '</text>';
        return p;
      },
      /* the label is under the line; beside: a label longer than its line goes to the right of it, away from the dashed lines */
      dim(x1, x2, y, s, k, beside) {
        p.line(x1, y, x2, y, 'dim').line(x1, y - 5, x1, y + 5, 'dim').line(x2, y - 5, x2, y + 5, 'dim');
        return beside && Math.abs(x2 - x1) < s.length * 8 + 6 ? p.text(Math.max(x1, x2) + 9, y + 5, s, k, true) : p.text((x1 + x2) / 2, y + 17, s, k);
      },
      svg: (h, alt) => '<svg class="calc-svg" viewBox="0 0 300 ' + r1(h) + '" role="img" aria-label="' + esc(alt) + '">' + shapes + words + '</svg>'
    };
    return p;
  };

  /* a weight at the end of an arm or a leg. d is the horizontal distance, len the length of the limb (0: the limb is level) */
  const limbPic = (joint, F, d, len, u, cm) => {
    const p = pen(), x0 = 56, y0 = 44, x = x0 + Math.max(100, Math.min(170, cm * 2.8)), h = len ? Math.sqrt(len * len - d * d) / d * (x - x0) : 0, y = y0 + h, low = y + 52;
    if (joint === 'כתף') p.dot(x0 - 17, y0 - 22, 10, 'shape').line(x0 - 17, y0 - 8, x0 - 17, y0 + 62, 'bone').line(x0 - 17, y0, x0, y0, 'bone');
    if (joint === 'מרפק') p.line(x0, y0 - 38, x0, y0, 'bone');
    if (joint === 'ברך') p.line(x0 - 44, y0, x0, y0, 'bone').line(x0 - 44, y0, x0 - 44, y0 - 34, 'bone');
    p.line(x0, y0, x, y, 'bone', 'limb').dot(x0, y0, 5.5, 'joint', 'A').line(x0, y0 + 7, x0, low, 'ext').line(x, y + 40, x, low, 'ext')
      .dot(x, y, 8, 'load', 'W').arrow(x, y + 8, y + 40).text(x + 9, y + 34, F + ' N', 'F', true).dim(x0, x, low, num(d) + ' ' + u, 'D');
    if (len) p.text((x0 + x) / 2 + 9, y0 + h / 2 - 5, num(len) + ' ' + u, 'L', true);
    return p.svg(low + 24, 'ציור: משקולת של ' + F + ' N, המרחק האופקי ממפרק ה' + joint + ' אליה ' + num(d) + ' ' + u + (len ? ', אורך האיבר ' + num(len) + ' ' + u : '') + '.');
  };

  /* two sides of a seesaw, left and right: {F, D, f: label of the weight, d: label of the distance} */
  const seesawPic = (a, b, people) => {
    const p = pen(), y = 60, x1 = 34, x2 = 266, x = x1 + (x2 - x1) * a.D / (a.D + b.D);
    p.line(16, y, 284, y, 'bone').pivot(x, y + 3, 'A').line(x1, y + 5, x1, y + 36, 'ext').line(x, y + 19, x, y + 66, 'ext').line(x2, y + 5, x2, y + 66, 'ext');
    [x1, x2].forEach((at, i) => {
      const k = 'W' + (i + 1), to = i ? -1 : 1;
      if (people) p.dot(at, y - 29, 6.5, 'shape', k).line(at, y - 22, at, y - 7).line(at, y - 7, at + 11 * to, y - 7).line(at + 11 * to, y - 7, at + 11 * to, y - 2).line(at, y - 17, at + 10 * to, y - 12);
      else p.dot(at, y - 14, 11, 'load', k);
    });
    p.text(x1, y - 43, a.f, 'F1').text(x2, y - 43, b.f, 'F2').dim(x1, x, y + 36, a.d, 'D1').dim(x, x2, y + 66, b.d, 'D2');
    return p.svg(y + 92, 'ציור: ' + (people ? 'נדנדה' : 'מוט עם שני כדורים') + ' על ציר. משמאל ' + a.f + ' במרחק ' + a.d + ', מימין ' + b.f + ' במרחק ' + b.d + '.');
  };

  /* the elbow of slide 184: W in the hand at distance R from the joint, the muscle at distance m */
  const elbowPic = (W, R, m, u) => {
    const p = pen(), x0 = 36, y = 80, x = 262, xm = x0 + (x - x0) * m / R, low = y + 66;
    p.line(x0, y - 62, x0, y, 'bone').line(x0, y, x, y, 'bone').line(x0, y + 7, x0, low, 'ext').line(xm, y + 5, xm, y + 38, 'ext').line(x, y + 30, x, low, 'ext')
      .dot(x0, y, 5.5, 'joint', 'A').arrow(xm, y, y - 48).dot(xm, y, 3.5, 'head', 'F').dot(x, y - 14, 12, 'load', 'W').arrow(x, y, y + 30)
      .text(xm + 9, y - 36, 'F = ?', '', true).text(x, y - 33, W + ' N', 'W')
      .dim(x0, xm, y + 38, num(m) + ' ' + u, 'M', true).dim(x0, x, low, num(R) + ' ' + u, 'R');
    return p.svg(low + 24, 'ציור: אמה אופקית. משקולת של ' + W + ' N במרחק ' + num(R) + ' ' + u + ' ממפרק המרפק, ושריר שמושך למעלה במרחק ' + num(m) + ' ' + u + '.');
  };

  /* two arms one under the other, at the same scale: {name, f, d: label, D: number} */
  const rowsPic = rows => {
    const p = pen(), x0 = 68, max = Math.max(...rows.map(r => r.D));
    rows.forEach((r, i) => {
      const y = 36 + i * 80, x = x0 + 180 * r.D / max, k = i + 1;
      p.line(x0, y, x, y, 'bone', 'arm' + k).pivot(x0, y + 3, 'A' + k).dot(x, y, 10, 'load', 'W' + k).text(28, y + 5, r.name).text(x, y - 17, r.f, 'F' + k).dim(x0, x, y + 24, r.d, 'D' + k);
    });
    return p.svg(36 + 80 + 46, 'ציור: ' + rows.map(r => r.name + ': ' + r.f + ' במרחק ' + r.d + ' מהציר').join('. ') + '.');
  };

  /* a lever by its type: 1 = F A W, 2 = A W F, 3 = A F W. look: plain (slides 145, 150), stone (slide 142), wheel (slide 146) */
  const leverPic = (type, AF, AW, u, f, w, look) => {
    const at = type === 1 ? { F: 0, A: AF, W: AF + AW } : { A: 0, F: AF, W: AW }, span = Math.max(at.A, at.F, at.W), X = k => 34 + 232 * at[k] / span;
    const p = pen(), y = 74, a = X('A'), b = X('W'), c = X('F'), [yF, yW] = type === 2 ? [y + 60, y + 32] : [y + 32, y + 60]; // the shorter arm is measured on the upper row, so no dashed line crosses a number
    p.line(20, y, 280, y, 'bone').line(a, y + (look === 'wheel' ? 27 : 20), a, y + 60, 'ext').line(c, y + 5, c, yF, 'ext').line(b, y + 5, b, yW, 'ext');
    if (look === 'wheel') p.dot(a, y + 13, 13, 'shape', 'A').dot(a, y + 13, 3, 'head').poly([[b - 24, y - 22], [b + 24, y - 22], [b + 15, y - 4], [b - 15, y - 4]], 'shape', 'W');
    else p.pivot(a, y + 3, 'A').poly(look === 'stone' ? [[b - 14, y - 3], [b - 11, y - 17], [b + 1, y - 22], [b + 13, y - 15], [b + 14, y - 3]] : [[b - 10, y - 3], [b - 10, y - 22], [b + 10, y - 22], [b + 10, y - 3]], look === 'stone' ? 'shape' : 'load', 'W');
    if (type === 1) p.arrow(c, y - 44, y - 3); else p.arrow(c, y, y - 44);
    p.dot(c, y, 3.5, 'head', 'F').text(a, y - 9, 'A', 'A').text(b, y - 29, w, 'W').text(c, y - 49, f, 'F')
      .dim(a, c, yF, 'AF = ' + AF + ' ' + u, 'AF', type !== 2).dim(a, b, yW, 'AW = ' + AW + ' ' + u, 'AW', type === 2);
    const order = ['A', 'F', 'W'].sort((i, j) => at[i] - at[j]).join(', ');
    return p.svg(y + 86, 'ציור: מנוף, משמאל לימין ' + order + '. זרוע הכוח AF היא ' + AF + ' ' + u + ', זרוע ההתנגדות AW היא ' + AW + ' ' + u + '.');
  };

  /* ---------- the kinds ----------
     make(dice) gives {q: the text, pic, gaps: [{label, n, unit}], picks: [{label, o, c}], hint, steps: [[title, html]]} */
  const person = dice => dice.pick([{ who: 'מתאמן', holds: 'מחזיק', does: 'עושה' }, { who: 'מתאמנת', holds: 'מחזיקה', does: 'עושה' }]);
  const span = (from, to) => { const a = []; for (let v = Math.ceil(from / 5) * 5; v <= to + 1e-9; v += 5) a.push(v); return a; };

  const KINDS = {
    torque: {
      name: 'מומנט של משקל', line: 'משקולת ביד או על כף הרגל: מחשבים את T.',
      make(dice) {
        const j = dice.pick([
          { at: 'כתף', F: [10, 15, 20, 25, 30, 40], d: [30, 35, 40, 45, 50, 55, 60], len: 'היד מהכתף אל המשקולת', part: 'ביד' },
          { at: 'מרפק', F: [20, 30, 40, 50, 60, 80, 100], d: [20, 25, 30], len: 'האמה מהמרפק אל המשקולת', part: 'ביד' },
          { at: 'ברך', F: [20, 30, 40, 50, 60, 80], d: [20, 25, 30, 35], len: 'השוק מהברך אל המשקולת', part: 'על כף הרגל' }]);
        const one = person(dice), F = dice.pick(j.F), cm = dice.pick(j.d), m = dice.chance(0.3), u = m ? 'm' : 'cm', d = m ? cm / 100 : cm;
        const len = dice.chance(0.5) ? dice.pick(span(cm * 1.1, cm * 1.3)) / (m ? 100 : 1) : 0, T = d * F, Tu = 'N·' + u;
        const start = j.at === 'ברך' ? one.who + ' ' + one.does + ' פשיטת ברך בישיבה, עם משקולת של ' + F + ' N על כף הרגל.' : one.who + ' ' + one.holds + ' משקולת של ' + F + ' N ביד.';
        return {
          q: start + ' המרחק האופקי ממפרק ה' + j.at + ' אל המשקולת הוא ' + num(d) + ' ' + u + '.' + (len ? ' אורך ' + j.len + ' הוא ' + num(len) + ' ' + u + '.' : '') + ' **מה מומנט ההתנגדות על ה' + j.at + '?**',
          pic: limbPic(j.at, F, d, len, u, cm),
          gaps: [{ label: 'מומנט ההתנגדות', n: T, unit: Tu }], picks: [],
          hint: torqueFormula,
          steps: [['נוסחה', torqueFormula], ['מציבים', math('T = ' + num(d) + ' ' + u + ' × ' + F + ' N')], ['תוצאה', math('T = ' + num(T) + ' ' + Tu)],
            ['המשמעות', rich('זה מומנט ההתנגדות (External Torque): הסיבוב שהמשקולת מנסה לגרום סביב ה' + j.at + '. משקל כבד יותר או מרחק אופקי גדול יותר נותנים מומנט גדול יותר.' + (len ? ' את אורך האיבר (' + num(len) + ' ' + u + ') לא צריך: D הוא המרחק האופקי.' : ''))]]
        };
      }
    },
    seesaw: {
      name: 'נדנדה מאוזנת', line: 'שני צדדים מאוזנים, ומוצאים את הערך החסר.',
      make(dice) {
        const people = dice.chance(0.65);
        let F1, F2, D1, D2, k;
        do {
          F1 = dice.pick(people ? [200, 250, 300, 400] : [10, 20, 30, 40]); k = dice.pick(people ? [1.5, 2, 2.5, 3] : [2, 3, 4]);
          F2 = F1 * k; D2 = dice.pick(people ? [40, 60, 80, 100] : [20, 30, 40]); D1 = D2 * k;
        } while (F2 > 900);
        const names = people ? ['הילד', 'המבוגר'] : ['הכדור הקל', 'הכדור הכבד'], side = [{ F: F1, D: D1 }, { F: F2, D: D2 }];
        const miss = dice.pick([0, 1]), key = dice.pick(['F', 'D']), flip = dice.chance(0.5), gone = side[miss][key], u = key === 'F' ? 'N' : 'cm';
        side.forEach((s, i) => { s.f = i === miss && key === 'F' ? '? N' : s.F + ' N'; s.d = i === miss && key === 'D' ? '? cm' : s.D + ' cm'; });
        const tell = i => {
          const s = side[i], noF = i === miss && key === 'F', noD = i === miss && key === 'D';
          const what = people ? (i ? 'מבוגר' : 'ילד') + (noF ? '' : ' ששוקל ' + s.F + ' N') : (noF ? (i ? 'כדור כבד' : 'כדור קל') : 'כדור של ' + s.F + ' N');
          return what + (people ? ' יושב' : ' מונח') + (noD ? (i ? '' : ' בצד אחד') : ' במרחק ' + s.D + ' cm מהציר');
        };
        const long = dice.chance(0.25) ? D1 + D2 + 40 : 0, other = side[1 - miss], value = other.F * other.D, known = side[miss][key === 'F' ? 'D' : 'F'];
        const ask = key === 'F' ? (people ? 'כמה שוקל ' + names[miss] + '?' : 'מה משקל ' + names[miss] + '?') : (people ? 'באיזה מרחק מהציר יושב ' : 'באיזה מרחק מהציר מונח ') + names[miss] + '?';
        const eq = other.D + ' cm × ' + other.F + ' N = ' + (key === 'F' ? known + ' cm × F' : 'D × ' + known + ' N'), x = key === 'F' ? 'F' : 'D';
        const left = side[flip ? 1 : 0], right = side[flip ? 0 : 1];
        return {
          q: (people ? 'הנדנדה מאוזנת. ' : 'המוט מאוזן. ') + tell(0) + '. בצד השני ' + tell(1) + '.' + (long ? ' אורך ' + (people ? 'הקרש' : 'המוט') + ' כולו ' + long + ' cm.' : '') + ' **' + ask + '**',
          pic: seesawPic(left, right, people),
          gaps: [{ label: (key === 'F' ? 'המשקל של ' : 'המרחק של ') + names[miss], n: gone, unit: u }], picks: [],
          hint: balanceFormula('בצד אחד', 'בצד השני'),
          steps: [['נוסחה', balanceFormula('בצד אחד', 'בצד השני')], ['מציבים', math(eq)],
            ['מחשבים', math(x + ' = ' + frac(num(value), known))], ['תוצאה', math(x + ' = ' + num(gone) + ' ' + u)],
            ['המשמעות', 'הכבד יותר נמצא קרוב יותר לציר, ולכן המומנטים בשני הצדדים שווים.' + (long ? ' את האורך הכולל לא צריך.' : '')]]
        };
      }
    },
    muscle: {
      name: 'כוח השריר', line: 'כמה כוח השריר צריך כדי להחזיק משקולת.',
      make(dice) {
        const one = person(dice), W = dice.pick([10, 20, 25, 30, 40, 50, 60, 80, 100]), Rc = dice.pick([20, 25, 30, 35, 40]), mc = dice.pick([2, 2.5, 3, 4, 5]);
        const metres = dice.chance(0.5), u = metres ? 'm' : 'cm', R = metres ? Rc / 100 : Rc, m = metres ? mc / 100 : mc, T = R * W, F = T / m, Tu = 'N·' + u, times = Rc / mc;
        return {
          q: one.who + ' ' + one.holds + ' משקולת של ' + W + ' N בכף היד בלי להזיז אותה. המשקולת במרחק ' + num(R) + ' ' + u + ' מציר המרפק, וזרוע כוח השריר היא ' + num(m) + ' ' + u + '. משקל האמה לא נלקח בחשבון. **כמה כוח השריר צריך להפיק?** אם צריך, עגלו לספרה אחת אחרי הנקודה.',
          pic: elbowPic(W, R, m, u),
          gaps: [{ label: 'מומנט ההתנגדות', n: T, unit: Tu }, { label: 'כוח השריר F', n: F, unit: 'N' }], picks: [],
          hint: balanceFormula('התנגדות', 'שריר'),
          steps: [['נוסחה', balanceFormula('התנגדות', 'שריר')], ['מציבים', row(rich('T התנגדות:')) + math(num(R) + ' ' + u + ' × ' + W + ' N = ' + num(T) + ' ' + Tu)],
            ['מחשבים', math(num(T) + ' = ' + num(m) + ' × F') + math('F = ' + frac(num(T), num(m)))], ['תוצאה', math('F ' + is(F) + ' ' + num(F) + ' N')],
            ['המשמעות', rich('זרוע המומנט (Moment Arm) של השריר קצרה ' + (exact(times) ? '' : 'בערך ') + 'פי ' + num(times) + ' מזו של המשקולת, ולכן השריר מפיק כוח גדול באותו יחס ממשקל המשקולת.')]]
        };
      }
    },
    compare: {
      name: 'איפה המומנט גדול יותר', line: 'שני מצבים: ראשון, שני או שווה.',
      make(dice) {
        const kg = dice.chance(0.4), Fs = kg ? [4, 5, 6, 8, 10, 12, 15, 20] : [10, 20, 30, 40, 50, 60], Ds = [20, 30, 40, 50, 60, 70, 80], same = dice.chance(0.3);
        let a, b;
        for (;;) {
          a = { F: dice.pick(Fs), D: dice.pick(Ds) };
          const all = [];
          Fs.forEach(F => Ds.forEach(D => { if ((F - a.F) * (D - a.D) < 0 && (F * D === a.F * a.D) === same) all.push({ F, D }); })); // heavier and nearer, or lighter and farther
          if (all.length) { b = dice.pick(all); break; }
        }
        const fu = kg ? 'ק״ג' : 'N', du = kg ? 'ס״מ' : 'cm', Tu = kg ? 'ק״ג·ס״מ' : 'N·cm', sides = [a, b], T = sides.map(s => s.F * s.D), c = T[0] > T[1] ? 0 : T[0] < T[1] ? 1 : 2;
        const calc = i => math('T = ' + sides[i].D + ' × ' + sides[i].F + ' = ' + amount(T[i], Tu));
        return {
          q: 'במצב הראשון משקולת של ' + a.F + ' ' + fu + ' במרחק אופקי של ' + a.D + ' ' + du + ' מהכתף. במצב השני משקולת של ' + b.F + ' ' + fu + ' במרחק ' + b.D + ' ' + du + '. **היכן מומנט ההתנגדות גדול יותר?** חשבו את שניהם.',
          pic: rowsPic(sides.map((s, i) => ({ name: ['ראשון', 'שני'][i], f: s.F + ' ' + fu, d: s.D + ' ' + du, D: s.D }))),
          gaps: [{ label: 'מומנט במצב הראשון', n: T[0], unit: Tu }, { label: 'מומנט במצב השני', n: T[1], unit: Tu }],
          picks: [{ label: 'היכן המומנט גדול יותר?', o: ['בראשון', 'בשני', 'שווה'], c }],
          hint: torqueFormula,
          steps: [['נוסחה', torqueFormula], ['ראשון', calc(0)], ['שני', calc(1)],
            ['תוצאה', c === 2 ? 'המומנטים שווים.' : row('המומנט ב' + ['מצב הראשון', 'מצב השני'][c] + ' גדול יותר:') + math(T[c] + ' > ' + T[1 - c])],
            ['המשמעות', c === 2 ? 'הכבדה יותר קרובה יותר לציר בדיוק באותו יחס, ולכן שתיהן נותנות אותו מומנט.' : 'לא המשקל לבדו קובע ולא המרחק לבדו, אלא המכפלה שלהם.']]
        };
      }
    },
    change: {
      name: 'משנים מרחק או משקל', line: 'מה קורה למומנט כשמכפילים או חוצים.',
      make(dice) {
        const [kd, kf] = dice.pick([[2, 1], [0.5, 1], [1, 2], [1, 0.5], [2, 1], [0.5, 1], [1, 2], [1, 0.5], [2, 2], [0.5, 0.5], [2, 0.5], [0.5, 2]]); // one change comes more often than two
        const one = person(dice), D = dice.pick(kd === 2 ? [20, 30, 40] : kd === 0.5 ? [40, 60] : [30, 40, 50, 60]), F = dice.pick(kf === 0.5 ? [10, 20, 30, 40] : [10, 20, 30]);
        const D2 = D * kd, F2 = F * kf, T = D * F, T2 = D2 * F2, c = [4, 2, 1, 0.5, 0.25].indexOf(kd * kf), o = ['גדל פי 4', 'גדל פי 2', 'לא משתנה', 'קטן פי 2', 'קטן פי 4'];
        const now = kd === 1 ? 'מחליפים למשקולת של ' + F2 + ' N, באותו מרחק' : kf === 1 ? (kd > 1 ? 'מרחיקים' : 'מקרבים') + ' את אותה משקולת למרחק אופקי של ' + D2 + ' cm' : 'מחליפים למשקולת של ' + F2 + ' N, והמרחק האופקי הוא ' + D2 + ' cm';
        const how = k => (k === 2 ? 'גדל פי 2' : 'קטן פי 2'), why = [kd !== 1 ? 'המרחק ' + how(kd) : '', kf !== 1 ? 'המשקל ' + how(kf) : ''].filter(Boolean).join(' ו');
        return {
          q: one.who + ' ' + one.holds + ' משקולת של ' + F + ' N במרחק אופקי של ' + D + ' cm מהכתף. עכשיו ' + now + '. **מה קורה למומנט ההתנגדות, ומה המומנט החדש?**',
          pic: rowsPic([{ name: 'לפני', f: F + ' N', d: D + ' cm', D }, { name: 'אחרי', f: F2 + ' N', d: D2 + ' cm', D: D2 }]),
          gaps: [{ label: 'המומנט החדש', n: T2, unit: 'N·cm' }], picks: [{ label: 'מה קורה למומנט?', o, c }],
          hint: torqueFormula,
          steps: [['נוסחה', torqueFormula], ['לפני', math('T = ' + D + ' × ' + F + ' = ' + T + ' N·cm')], ['אחרי', math('T = ' + D2 + ' × ' + F2 + ' = ' + T2 + ' N·cm')],
            ['תוצאה', rich('המומנט ' + o[c] + (T === T2 ? ': ' + T + ' N·cm לפני ואחרי.' : ': מ-' + T + ' אל ' + T2 + ' N·cm.'))], ['המשמעות', rich(why + ', ולכן המומנט ' + o[c] + '.')]]
        };
      }
    },
    ma: {
      name: 'יתרון מכאני', line: 'AF חלקי AW, מה זה אומר, ואיזה סוג מנוף.',
      make(dice) {
        const type = dice.pick([1, 2, 3]);
        const [AF, AW] = dice.pick(type === 2 ? [[60, 40], [80, 40], [100, 40], [120, 40], [90, 30], [150, 50], [100, 20], [120, 80]]
          : type === 3 ? [[4, 32], [3, 30], [5, 25], [5, 40], [4, 20], [6, 24], [8, 32], [5, 50], [15, 30], [4, 40]]
            : dice.chance(0.3) ? [[40, 40], [50, 50], [30, 30]] : [[100, 50], [150, 50], [120, 30], [80, 40], [20, 40], [10, 40], [25, 50], [30, 120]]);
        const r = AF / AW, c = r > 1 ? 0 : r < 1 ? 1 : 2, asksType = dice.chance(0.6);
        const meaning = ['היחס גדול מ-1: יתרון מכאני (Mechanical Advantage). מספיק כוח קטן מההתנגדות.', 'היחס קטן מ-1: חיסרון מכאני (Mechanical Disadvantage). צריך כוח גדול מההתנגדות.', 'היחס הוא 1: הכוח הנדרש שווה להתנגדות, בלי יתרון ובלי חיסרון.'][c];
        const middle = ['A', 'W', 'F'][type - 1], roman = ['I', 'II', 'III'][type - 1];
        return {
          q: 'בציור מנוף. זרוע הכוח AF היא ' + AF + ' cm, וזרוע ההתנגדות AW היא ' + AW + ' cm. **מה היתרון המכאני, ומה הוא אומר?' + (asksType ? ' ואיזה סוג מנוף זה?' : '') + '**',
          pic: leverPic(type, AF, AW, 'cm', 'F', 'W', 'plain'),
          gaps: [{ label: 'AF חלקי AW', n: r, unit: '' }],
          picks: [{ label: 'מה המספר אומר?', o: ['יתרון מכאני', 'חיסרון מכאני', 'לא יתרון ולא חיסרון'], c }].concat(asksType ? [{ label: 'סוג המנוף', o: ['מסוג I', 'מסוג II', 'מסוג III'], c: type - 1 }] : []),
          hint: ratioFormula,
          steps: [['נוסחה', ratioFormula], ['מציבים', math(frac('AF', 'AW') + ' = ' + frac(AF + ' cm', AW + ' cm'))], ['תוצאה', 'יתרון מכאני ' + is(r) + ' ' + ltr(num(r))],
            ['המשמעות', rich(meaning + (asksType ? ' ' + middle + ' נמצא באמצע, ולכן זה מנוף מסוג ' + roman + '.' : ''))]]
        };
      }
    },
    effort: {
      name: 'כמה כוח צריך', line: 'להרים משא במוט או במריצה.',
      make(dice) {
        const bar = dice.chance(0.5);
        let AW, k, F, W;
        do { AW = dice.pick(bar ? [20, 30, 40, 50] : [30, 40, 50]); k = dice.pick(bar ? [2, 3, 4, 5] : [2, 3]); F = dice.pick(bar ? [40, 50, 60, 80, 100, 120, 150] : [80, 100, 120, 150, 200]); W = F * k; }
        while (AW * k > (bar ? 200 : 150) || W > (bar ? 800 : 600));
        const AF = AW * k;
        return {
          q: (bar ? 'מרימים אבן ששוקלת ' + W + ' N בעזרת מוט ברזל. היד שלוחצת על המוט נמצאת ' + AF + ' cm מהציר, והאבן ' + AW + ' cm מהציר.'
            : 'במריצה יש משא של ' + W + ' N. המרחק מציר הגלגל אל המשא ' + AW + ' cm, ומציר הגלגל אל הידיות ' + AF + ' cm.') + ' **כמה כוח צריך להפעיל ' + (bar ? 'ביד' : 'בידיות') + ' כדי להחזיק את ' + (bar ? 'האבן' : 'המשא') + ' באוויר?**',
          pic: leverPic(bar ? 1 : 2, AF, AW, 'cm', 'F = ?', W + ' N', bar ? 'stone' : 'wheel'),
          gaps: [{ label: 'הכוח F', n: F, unit: 'N' }], picks: [],
          hint: balanceFormula('התנגדות', 'כוח'),
          steps: [['נוסחה', balanceFormula('התנגדות', 'כוח')], ['מציבים', math(AW + ' cm × ' + W + ' N = ' + AF + ' cm × F')], ['מחשבים', math('F = ' + frac(AW * W, AF))], ['תוצאה', math('F = ' + F + ' N')],
            ['המשמעות', rich('היתרון המכאני (Mechanical Advantage) הוא ' + AF + '/' + AW + ' = ' + k + ', ולכן מספיק כוח קטן פי ' + k + ' מהמשקל.')]]
        };
      }
    }
  };
  const IDS = Object.keys(KINDS), ROUTES = IDS.concat('mix');
  const make = (kind, seed) => { const r = rng(seed); return KINDS[kind].make({ pick: a => a[Math.floor(r() * a.length)], chance: p => r() < p }); };

  /* ---------- saved state ---------- */
  const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const whole = x => Number.isInteger(x) && x >= 0;
  /* ex: the exercise on each address, {k: kind, s: seed, v: typed, p: chosen, c: checked, h: hint}. sit: [right, checked] since the screen was opened */
  S.clean.calc = raw => {
    const out = { ex: {}, sit: {} };
    ROUTES.forEach(r => {
      const x = obj(obj(raw.ex)[r]), n = obj(raw.sit)[r];
      if (IDS.includes(x.k) && (r === 'mix' || x.k === r) && whole(x.s)) out.ex[r] = { k: x.k, s: x.s,
        v: (Array.isArray(x.v) ? x.v.slice(0, 3) : []).map(v => (typeof v === 'string' ? v.slice(0, 40) : '')),
        p: (Array.isArray(x.p) ? x.p.slice(0, 3) : []).map(p => (whole(p) && p < 5 ? p : null)), c: x.c === 1 ? 1 : 0, h: x.h === 1 ? 1 : 0 };
      if (Array.isArray(n) && whole(n[0]) && whole(n[1]) && n[0] <= n[1]) out.sit[r] = [n[0], n[1]];
    });
    return out;
  };

  /* ---------- results ---------- */
  const status = k => E.kitStatus('calc/' + k);
  /* in the mix: what failed last time or was never done comes three times as often, and never twice in a row */
  const nextKind = prev => { const l = IDS.filter(k => k !== prev).flatMap(k => Array(status(k) === 'ok' ? 1 : 3).fill(k)); return l[Math.floor(Math.random() * l.length)]; };
  const fresh = (where, last) => {
    const k = where === 'mix' ? nextKind(last && last.k) : where, before = last && last.k === k ? make(k, last.s).q : '';
    let s; do s = Math.floor(Math.random() * 1e9); while (make(k, s).q === before);
    return { k, s, v: [], p: [], c: 0, h: 0 };
  };
  const gapRight = (g, v) => E.gapOk({ n: g.n }, v);
  const right = (e, x) => e.gaps.filter((g, i) => gapRight(g, x.v[i])).length + e.picks.filter((p, i) => x.p[i] === p.c).length;
  const missing = (e, x) => e.gaps.filter((g, i) => !(x.v[i] || '').trim()).length + e.picks.filter((p, i) => x.p[i] == null).length;
  const checkLabel = (e, x) => { const n = missing(e, x); return 'בדיקה' + (n ? small(n === 1 ? 'נשארה תשובה אחת' : 'נשארו ' + n + ' תשובות') : ''); };

  /* ---------- the exercise ---------- */
  const gapRow = (g, i, x) => {
    const v = (x.v[i] || '').trim(), after = g.unit ? ' ' + unit(g.unit) : '';
    let h;
    if (!x.c) h = '<input class="gap" type="text" id="calc-gap' + i + '" data-calc="' + i + '" value="' + esc(x.v[i] || '') + '" inputmode="decimal" size="7" placeholder="מספר" autocomplete="off">' + after;
    else if (gapRight(g, v)) h = '<b class="gapr ok"><span aria-hidden="true">✓</span><span class="vh">נכון: </span> ' + ltr(esc(v)) + '</b>' + after + (v.replace(',', '.') === num(g.n) ? '' : ' <span class="gapalt">(בפתרון ' + ltr(num(g.n)) + ')</span>');
    else h = '<span class="gapr bad"><span aria-hidden="true">✗</span><span class="vh">לא נכון: </span> <s>' + (v ? ltr(esc(v)) : 'ריק') + '</s></span> <b class="gapr ok"><span class="vh">התשובה: </span>' + ltr(num(g.n)) + '</b>' + after;
    return '<p class="calc-row">' + (x.c ? '<span>' : '<label for="calc-gap' + i + '">') + rich(g.label) + (!x.c && g.unit ? '<span class="vh">, ביחידות ' + g.unit + '</span>' : '') + (x.c ? '</span>' : '</label>') + '<span>' + h + '</span></p>';
  };
  const pickGroup = (p, g, x) => '<div class="calc-pick" role="group" aria-label="' + esc(p.label) + '"><p>' + esc(p.label) + '</p><div class="opts calc-opts">' + p.o.map((t, i) => {
    const picked = x.p[g] === i, good = x.c && i === p.c, bad = x.c && picked && !good;
    return '<button type="button" class="opt ' + (x.c ? (good ? 'ok' : bad ? 'bad' : 'dim') : picked ? 'sel' : '') + '"' + act('calc-pick', { g, i }) + (x.c ? ' aria-disabled="true"' : ' aria-pressed="' + picked + '"') + '><span class="abc" aria-hidden="true">' + (good ? '✓' : bad ? '✗' : ABC[i]) + '</span><span>' + rich(t) + (good ? '<span class="vh"> (התשובה הנכונה)</span>' : bad ? '<span class="vh"> (מה שסימנת, לא נכון)</span>' : '') + '</span></button>';
  }).join('') + '</div></div>';

  let gain = null; // points of the check done just now, shown once
  const exercise = where => {
    const at = S.s.at.calc;
    if (!at.ex[where]) { at.ex[where] = fresh(where); S.save(); }
    const x = at.ex[where], e = make(x.k, x.s), sit = at.sit[where] || [0, 0], total = e.gaps.length + e.picks.length, ok = x.c ? right(e, x) : 0;
    const verdict = ok === total ? 'נכון' : !ok ? 'לא נכון' : (ok === 1 ? 'תשובה אחת נכונה' : ok + ' תשובות נכונות') + ' מתוך ' + total;
    const html = '<div class="rtop"><button type="button" class="back"' + act('back', { to: '#/calc' }) + '>יציאה</button><span class="cnt">נכונים: ' + sit[0] + ' מתוך ' + sit[1] + '</span></div>' +
      '<section class="card"><p class="qmeta"><span class="chip">' + esc(KINDS[x.k].name) + '</span>' + (where === 'mix' ? '<span class="chip alt">מעורב</span>' : '') + '</p>' +
      '<h1 class="q calc-text" tabindex="-1">' + rich(e.q) + '</h1>' + e.pic +
      (x.h && !x.c ? '<p class="note calc-note" id="calc-hint"><b class="lab">רמז</b> ' + e.hint + '</p>' : '') +
      '<div class="calc-ask">' + e.gaps.map((g, i) => gapRow(g, i, x)).join('') + '</div>' + e.picks.map((p, g) => pickGroup(p, g, x)).join('') + '</section>' +
      (x.c ? '<section class="card fb" id="calc-fb" data-say><p class="verdict ' + (ok === total ? 'ok' : 'bad') + '">' + verdict + (gain && gain.s === x.s && gain.pts ? ' <span class="pts">' + ltr('+' + gain.pts) + ' נקודות</span>' : '') + '</p>' +
        '<h2>הפתרון</h2><ol class="calc-steps">' + e.steps.map(([t, h]) => '<li><b class="lab">' + t + '</b> <span>' + h + '</span></li>').join('') + '</ol></section>' : '');
    return {
      title: 'חישובי מומנט', cls: 's-kin', html,
      fit: () => UI.settle('calc/' + x.k + '/' + x.s, [...UI.main.querySelectorAll('.rtop, .card:not(.fb)')], [...UI.main.querySelectorAll('.gap, .opt')], []),
      dock: x.c ? btn('תרגיל הבא', 'calc-next', {}, 'pri grow') : (x.h ? '' : btn('רמז', 'calc-hint', {}, 'quiet')) + btn(checkLabel(e, x), 'calc-check', {}, 'pri grow'),
      leave: to => { // going away ends the sitting. A checked exercise is done with; an unchecked one waits
        if (to.name === 'calc' && to.arg === where) return;
        const now = S.s.at.calc; delete now.sit[where]; if (now.ex[where] && now.ex[where].c) delete now.ex[where]; S.save();
      }
    };
  };

  /* ---------- the list ---------- */
  const MARK = { ok: ['✓', 'נכון בפעם האחרונה'], bad: ['✗', 'טעות בפעם האחרונה'], new: ['·', 'עוד לא תרגלתם'] };
  const list = () => ({
    title: 'חישובי מומנט', cls: 's-kin',
    html: head('חישובי מומנט ויתרון מכאני', build('home', 'kin')) +
      '<section><h2>לפי סוג</h2><ul class="hist">' + IDS.map(k => { const s = status(k); return '<li><a href="#/calc/' + k + '"><span class="hname">' + esc(KINDS[k].name) + small(rich(KINDS[k].line)) + '</span><span class="mk ' + s + '"><span aria-hidden="true">' + MARK[s][0] + '</span><span class="vh">' + MARK[s][1] + '</span></span></a></li>'; }).join('') + '</ul></section>' +
      '<section class="card"><h2>הנוסחאות</h2><ul class="plain">' +
      '<li><b>' + torqueFormula + '</b>' + rich('D הוא זרוע המומנט (Moment Arm): המרחק הניצב מציר הסיבוב אל קו הכוח. במשקולת זה המרחק האופקי.') + '</li>' +
      '<li><b>כשמחזיקים בלי להזיז</b>' + row(balance('התנגדות', 'שריר')) + '</li>' +
      '<li><b>' + ratioFormula + '</b>' + rich('גדול מ-1: יתרון מכאני (Mechanical Advantage). קטן מ-1: חיסרון מכאני (Mechanical Disadvantage).') + '</li>' +
      '<li><b>סוג המנוף: מה שבאמצע</b>' + ['A (Axis) באמצע: מסוג I', 'W (Weight) באמצע: מסוג II', 'F (Force) באמצע: מסוג III'].map(t => row(rich(t))).join('') + '</li>' +
      '<li><b>יחידות</b>' + row(rich('מרחק ב-cm נותן N·cm.')) + row(rich('מרחק ב-m נותן N·m.')) + '</li></ul></section>',
    dock: link('תרגילים מעורבים', '#/calc/mix', 'pri grow')
  });

  UI.Kits.push({
    id: 'calc', name: 'חישובי מומנט', topics: ['torque', 'levers'],
    note: () => (IDS.every(k => status(k) === 'new') ? 'מספרים מתחלפים ופתרון מלא' : IDS.filter(k => status(k) === 'ok').length + ' מתוך ' + IDS.length + ' סוגים נכונים בפעם האחרונה')
  });
  UI.Screens.calc = route => (!route.arg ? list() : ROUTES.includes(route.arg) ? exercise(route.arg) : UI.Screens.lost());

  /* ---------- actions ---------- */
  const here = () => { const r = R.route(); return r.name === 'calc' ? r.arg : ''; };
  const current = () => S.s.at.calc.ex[here()];
  const gaps = () => [...UI.main.querySelectorAll('input[data-calc]')];
  const relabel = x => { const b = UI.dock.querySelector('[data-act=calc-check]'); if (b) b.innerHTML = checkLabel(make(x.k, x.s), x); };

  Object.assign(UI.Acts, {
    'calc-pick': (d, el) => {
      const x = current(); if (!x || x.c) return;
      x.p[+d.g] = +d.i; S.save(); relabel(x);
      el.parentNode.querySelectorAll('.opt').forEach(b => { b.classList.toggle('sel', b === el); b.setAttribute('aria-pressed', b === el); });
    },
    'calc-hint': () => {
      const x = current(); if (!x || x.c) return;
      x.h = 1; S.save(); UI.hold(); UI.again();
      UI.focusOn('#dock [data-act=calc-check]'); UI.reach(document.getElementById('calc-hint'));
    },
    'calc-check': () => {
      const where = here(), x = current(); if (!x) return;
      if (x.c) { UI.again(); return; }                  // checked in another window
      gaps().forEach(i => { x.v[+i.dataset.calc] = i.value.slice(0, 40); });
      const e = make(x.k, x.s), all = right(e, x) === e.gaps.length + e.picks.length, sit = S.s.at.calc.sit[where] || [0, 0];
      x.c = 1; S.s.at.calc.sit[where] = [sit[0] + (all ? 1 : 0), sit[1] + 1];
      gain = { s: x.s, pts: E.kit('calc/' + x.k, all) };  // saves
      UI.hold(); UI.again();
      UI.focusOn('#dock [data-act=calc-next]'); UI.reach(document.getElementById('calc-fb'));
    },
    'calc-next': () => {
      const where = here(), x = current(); if (!x || !x.c) return;
      S.s.at.calc.ex[where] = fresh(where, x); S.save(); gain = null;
      UI.hold(); UI.again(); window.scrollTo(0, 0); UI.focusOn('#main h1');
    }
  });

  document.addEventListener('input', ev => {
    const x = ev.target.dataset && ev.target.dataset.calc !== undefined && current();
    if (!x || x.c) return;
    x.v[+ev.target.dataset.calc] = ev.target.value.slice(0, 40); S.save(); relabel(x);
  });
  /* Enter in a blank: to the next empty blank, then to a choice not made yet, and only then check. Before the site's own handler, which knows only rounds */
  UI.main.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' || ev.repeat || !here() || !ev.target.matches('input[data-calc]')) return;
    ev.preventDefault(); ev.stopPropagation();
    const all = gaps(), i = all.indexOf(ev.target), free = all.slice(i + 1).concat(all.slice(0, i + 1)).find(g => !g.value.trim()) ||
      [...UI.main.querySelectorAll('.calc-opts')].filter(g => !g.querySelector('.sel')).map(g => g.querySelector('.opt'))[0];
    if (free) free.focus(); else UI.dock.querySelector('.pri').click();
  });
  UI.Keys.calc = ev => {
    const x = current(); if (!x || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    const n = '12345'.indexOf(ev.key);
    if (ev.key && n >= 0) { // a number chooses in the question the keyboard is in, or in the first one that has no choice yet
      const groups = [...UI.main.querySelectorAll('.calc-opts')], none = el => !el.querySelector('.sel'), mine = groups.find(el => el.contains(ev.target));
      const g = mine && none(mine) ? mine : groups.find(none) || mine || groups[0], o = g && g.querySelectorAll('.opt')[n];
      if (o) { ev.preventDefault(); o.click(); o.focus({ preventScroll: true }); o.scrollIntoView({ block: 'nearest' }); }
    } else if (ev.key === 'Enter' && (ev.target.matches('.opt[aria-pressed=true]') || !ev.target.closest('button, a, summary'))) { // on the chosen answer Enter goes on, as in a round
      const b = UI.dock.querySelector('.pri'), left = [...UI.main.querySelectorAll('.calc-opts')].find(g => !g.querySelector('.sel')), free = !x.c && (gaps().find(g => !g.value.trim()) || (left && left.querySelector('.opt')));
      if (b) { ev.preventDefault(); if (free) free.focus(); else b.click(); }
    }
  };

  UI.Calc = { ids: IDS, make, nextKind }; // for tests/t-calc.mjs
})();
