/* הספקים – קטלוג התוכניות וחישוב ההספק היומי (כמו בתוסף, בלי ספרייה: מבנה הספרים מתוך books.js) */
(function () {
  'use strict';
  var H = window.HEB, B = window.BOOKS || {};
  var TIME = 'לפי זמן';

  var MAS_B = ['ברכות', 'שבת', 'עירובין', 'פסחים', 'שקלים', 'יומא', 'סוכה', 'ביצה', 'ראש השנה', 'תענית', 'מגילה', 'מועד קטן', 'חגיגה', 'יבמות', 'כתובות', 'נדרים', 'נזיר', 'סוטה', 'גיטין', 'קידושין', 'בבא קמא', 'בבא מציעא', 'בבא בתרא', 'סנהדרין', 'מכות', 'שבועות', 'עבודה זרה', 'הוריות', 'זבחים', 'מנחות', 'חולין', 'בכורות', 'ערכין', 'תמורה', 'כריתות', 'מעילה', 'תמיד', 'נדה'];
  var MAS_Y = ['ברכות', 'פאה', 'דמאי', 'כלאים', 'שביעית', 'תרומות', 'מעשרות', 'מעשר שני', 'חלה', 'ערלה', 'בכורים', 'שבת', 'עירובין', 'פסחים', 'שקלים', 'יומא', 'סוכה', 'ביצה', 'ראש השנה', 'תענית', 'מגילה', 'מועד קטן', 'חגיגה', 'יבמות', 'כתובות', 'נדרים', 'נזיר', 'סוטה', 'גיטין', 'קידושין', 'בבא קמא', 'בבא מציעא', 'בבא בתרא', 'סנהדרין', 'מכות', 'שבועות', 'עבודה זרה', 'הוריות', 'נדה'];
  var MAS_M = ['ברכות', 'פאה', 'דמאי', 'כלאים', 'שביעית', 'תרומות', 'מעשרות', 'מעשר שני', 'חלה', 'ערלה', 'ביכורים', 'שבת', 'עירובין', 'פסחים', 'שקלים', 'יומא', 'סוכה', 'ביצה', 'ראש השנה', 'תענית', 'מגילה', 'מועד קטן', 'חגיגה', 'יבמות', 'כתובות', 'נדרים', 'נזיר', 'סוטה', 'גיטין', 'קידושין', 'בבא קמא', 'בבא מציעא', 'בבא בתרא', 'סנהדרין', 'מכות', 'שבועות', 'עדיות', 'עבודה זרה', 'אבות', 'הוריות', 'זבחים', 'מנחות', 'חולין', 'בכורות', 'ערכין', 'תמורה', 'כריתות', 'מעילה', 'תמיד', 'מדות', 'קינים', 'כלים', 'אהלות', 'נגעים', 'פרה', 'טהרות', 'מקואות', 'נדה', 'מכשירין', 'זבים', 'טבול יום', 'ידים', 'עוקצים'];
  var CHUMASH = [['בראשית', 50], ['שמות', 40], ['ויקרא', 27], ['במדבר', 36], ['דברים', 34]];
  var NACH = [['יהושע', 24], ['שופטים', 21], ['שמואל א', 31], ['שמואל ב', 24], ['מלכים א', 22], ['מלכים ב', 25], ['ישעיהו', 66], ['ירמיהו', 52], ['יחזקאל', 48], ['הושע', 14], ['יואל', 4], ['עמוס', 9], ['עובדיה', 1], ['יונה', 4], ['מיכה', 7], ['נחום', 3], ['חבקוק', 3], ['צפניה', 3], ['חגי', 2], ['זכריה', 14], ['מלאכי', 3], ['תהלים', 150], ['משלי', 31], ['איוב', 42], ['שיר השירים', 8], ['רות', 4], ['איכה', 5], ['קהלת', 12], ['אסתר', 10], ['דניאל', 12], ['עזרא', 10], ['נחמיה', 13], ['דברי הימים א', 29], ['דברי הימים ב', 36]];
  var CHELEK = ['אורח חיים', 'יורה דעה', 'אבן העזר', 'חושן משפט'];
  var RAMBAM = ((window.SPK_LUACH && SPK_LUACH.rambamOrder) || []).map(function (x) { return x.replace(/^משנה תורה, /, ''); });
  var COMMS = ['רש"י', 'רמב"ן', 'אור החיים', 'כלי יקר', 'ספורנו', 'אבן עזרא', 'גר"א', 'תרגום אונקלוס', 'בעל הטורים'];

  /* שדות: mas / chelek / tbook / chap / perday / comm / loc / rambam / mins / start */
  function F(k, l, extra) { var f = { k: k, l: l }; for (var x in extra || {}) f[x] = extra[x]; return f; }
  var CATS = [
    { c: 'מוסר', label: 'מוסר', desc: 'מסילת ישרים, חובות הלבבות, אורחות צדיקים ועוד', books: [
      { n: 'מסילת ישרים', p: ['פרק ליום', 'לסיים בשנה', TIME] },
      { n: 'חובות הלבבות', p: ['פרק ליום', 'לסיים בשנה', TIME] },
      { n: 'אורחות צדיקים', p: ['שער ליום', 'חצי שער ליום', TIME] },
      { n: 'מנורת המאור', p: ['פרק ליום', 'לסיים בשנה', TIME] },
      { n: 'שמונה פרקים לרמב"ם', key: 'שמונה פרקים', p: ['פרק ליום', 'חצי פרק ליום', TIME] },
      { n: 'תומר דבורה', p: ['פרק ליום', 'חצי פרק ליום', TIME] },
      { n: 'פרקי אבות', p: ['פרק ליום', 'לסיים בשנה', TIME] },
      { n: 'חפץ חיים ושמירת הלשון', p: ['חפץ חיים ושמירת הלשון (התוכנית העולמית)', TIME] }] },
    { c: 'פרשת השבוע', label: 'מקרא', desc: 'פרשת השבוע עם מפרש, או מבראשית על הסדר', books: [
      { n: 'חומש עם מפרש', p: ['לסיים את המפרש על הפרשה בכל שבוע', 'על הסדר מבראשית – כמות ליום', 'על הסדר מבראשית – ' + TIME],
        f: [F('perday', 'פרקים ליום', { show: /כמות/ }), F('comm', 'מפרש', { o: COMMS }), F('loc', 'מיקום', { o: ['ארץ ישראל', 'חו"ל'], show: /בכל שבוע/ })] }] },
    { c: 'תנ"ך', label: 'נביאים וכתובים', desc: 'פרק ליום, נ"ך יומי, או לפי זמן', books: [
      { n: 'נביאים וכתובים', p: ['פרק ליום', '2 פרקים ליום', 'נ"ך יומי (התוכנית העולמית)', TIME], f: [F('tbook', 'מספר', { show: /פרק/ })] }] },
    { c: 'גמרא', label: 'גמרא', desc: 'דף יומי, עמוד יומי, או דף יומי אישי', books: [
      { n: 'תלמוד בבלי', p: ['דף יומי (התוכנית העולמית)', 'עמוד היומי (התוכנית העולמית)', 'דף יומי אישי', 'עמוד ליום אישי', TIME], f: [F('mas', 'מסכת', { o: MAS_B, show: /אישי/ })] },
      { n: 'תלמוד ירושלמי', p: ['ירושלמי יומי (התוכנית העולמית)', 'פרק ליום אישי', TIME], f: [F('mas', 'מסכת', { o: MAS_Y, show: /אישי/ })] }] },
    { c: 'משנה', label: 'משנה', desc: 'משנה יומית, פרק יומי, שתי משניות ועוד', books: [
      { n: 'משנה', p: ['משנה יומית (התוכנית העולמית)', 'פרק יומי (התוכנית העולמית)', 'שתי משניות ליום', 'פרק ליום – אישי', TIME], f: [F('mas', 'מסכת', { o: MAS_M, show: /משניות|אישי/ })] }] },
    { c: 'הלכה', label: 'הלכה', desc: 'שולחן ערוך, טור, רמב"ם, קיצור שו"ע', books: [
      { n: 'שולחן ערוך', p: ['סימן ליום', 'שני סעיפים ליום', 'בשנה – לפי סעיפים', 'ב־3 שנים – לפי סעיפים', 'הדף היומי בהלכה', TIME],
        f: [F('chelek', 'חלק', { o: CHELEK, show: /סימן|שני סעיפים/ }), F('chelek', 'חלק', { o: CHELEK.concat(['כל השולחן ערוך']), show: /לפי סעיפים/ })] },
      { n: 'טור ובית יוסף', p: ['סימן ליום', 'שני סימנים ליום', TIME], f: [F('chelek', 'חלק', { o: CHELEK, show: /סימן/ })] },
      { n: 'רמב"ם', p: ['פרק ליום (התוכנית העולמית)', 'ג׳ פרקים ליום (התוכנית העולמית)', 'ספר המצוות', 'פרק ליום – אישי', 'שתי הלכות ליום – אישי', TIME], f: [F('rambam', 'מהלכות', { o: RAMBAM, show: /אישי/ })] },
      { n: 'קיצור שולחן ערוך', p: ['קיצור שולחן ערוך יומי (התוכנית העולמית)', 'סימן ליום', TIME] }] },
    { c: 'חסידות', label: 'חסידות', desc: 'תניא, ליקוטי מוהר"ן', books: [
      { n: 'תניא', p: ['תניא יומי (התוכנית העולמית)', 'פרק ליום', TIME] },
      { n: 'ליקוטי מוהר"ן', p: [TIME] }] },
    { c: 'תהלים', label: 'תהלים', desc: 'תהלים יומי, פרקים ליום, ליקוטי תפילות', books: [
      { n: 'תהלים', p: ['תהלים יומי (התוכנית העולמית)', 'פרקים ליום', TIME], f: [F('perday', 'פרקים ליום', { show: /פרקים ליום/ })] },
      { n: 'ליקוטי תפילות', p: ['תפילה ליום', TIME] }] }
  ];
  // לכל תוכנית "לפי זמן" – כמה דקות; לכל תוכנית על הסדר – מאיפה מתחילים
  CATS.forEach(function (c) { c.books.forEach(function (b) { b.f = (b.f || []).concat([F('mins', 'דקות ביום', { show: /זמן/ })]); }); });
  function cat(c) { for (var i = 0; i < CATS.length; i++) if (CATS[i].c === c) return CATS[i]; return null; }
  function bookOf(c, n) { var C = cat(c); if (!C) return null; for (var i = 0; i < C.books.length; i++) if (C.books[i].n === n) return C.books[i]; return null; }
  function fields(c, n, plan) { var b = bookOf(c, n); return ((b && b.f) || []).filter(function (f) { return !f.show || f.show.test(plan); }); }

  var WORLD = {
    'עמוד היומי (התוכנית העולמית)': 'daf_amud', 'ירושלמי יומי (התוכנית העולמית)': 'yer_daf',
    'ג׳ פרקים ליום (התוכנית העולמית)': 'rambam_3', 'ספר המצוות': 'rambam_mitzvot', 'הדף היומי בהלכה': 'halacha_dirshu',
    'תניא יומי (התוכנית העולמית)': 'tanya', 'משנה יומית (התוכנית העולמית)': 'mishnah_daily', 'פרק יומי (התוכנית העולמית)': 'mishnah_perek',
    'קיצור שולחן ערוך יומי (התוכנית העולמית)': 'halacha_kitzur', 'חפץ חיים ושמירת הלשון (התוכנית העולמית)': 'shmiras',
    'נ"ך יומי (התוכנית העולמית)': 'nach', 'תהלים יומי (התוכנית העולמית)': 'psalms'
  };

  /* ---------- מה התוכנית עושה ---------- */
  function spec(it) {
    if (it.personal) return it.mins ? { type: 'time' } : { type: 'none' };
    var c = it.c, n = it.n, plan = it.plan || '', ex = it.ex || {};
    if (plan.indexOf(TIME) > -1) return { type: 'time' };
    if (plan === 'פרק ליום (התוכנית העולמית)') return { type: 'luach', v: 'rambam_1' };
    if (WORLD[plan]) return { type: 'luach', v: WORLD[plan] };
    if (plan === 'דף יומי (התוכנית העולמית)') return { type: 'daf' };
    if (/בכל שבוע/.test(plan)) return { type: 'weekly', il: (ex.loc || 'ארץ ישראל') === 'ארץ ישראל', comm: ex.comm || 'רש"י' };
    var sp = { type: 'seq', per: /שני|2 פרקים|שתי/.test(plan) ? 2 : 1, key: '', kind: 'ch' };
    if (c === 'מוסר') { var b = bookOf(c, n); sp.key = (b && b.key) || n; sp.kind = /שער/.test(plan) ? 'shaar' : /פרק/.test(plan) ? 'ch' : 'auto'; sp.year = /בשנה/.test(plan); sp.half = /חצי/.test(plan); }
    else if (c === 'פרשת השבוע') { sp.chumash = true; sp.per = Math.max(1, +ex.perday || 1); sp.comm = ex.comm || 'רש"י'; }
    else if (c === 'תנ"ך') { sp.nach = ex.tbook || 'יהושע'; }
    else if (c === 'גמרא') {
      if (n === 'תלמוד ירושלמי') { sp.key = 'ירושלמי ' + (ex.mas || 'ברכות'); sp.kind = 'ch'; }
      else { sp.key = 'בבלי ' + (ex.mas || 'ברכות'); sp.kind = /עמוד/.test(plan) ? 'amud' : 'daf'; sp.mas = ex.mas || 'ברכות'; }
    }
    else if (c === 'משנה') { sp.key = 'משנה ' + (ex.mas || 'ברכות'); sp.kind = /משניות/.test(plan) ? 'para' : 'ch'; sp.word = 'משנה'; }
    else if (c === 'הלכה') {
      var ch = ex.chelek || 'אורח חיים';
      if (n === 'טור ובית יוסף') { sp.key = 'טור ' + (ch === 'כל השולחן ערוך' ? 'אורח חיים' : ch); sp.kind = 'siman'; }
      else if (n === 'שולחן ערוך') {
        sp.word = 'סעיף';
        if (/לפי סעיפים/.test(plan)) { sp.kind = 'para'; sp.ybal = true; sp.years = /3 שנים/.test(plan) ? 3 : 1; sp.keys = ch === 'כל השולחן ערוך' ? CHELEK.map(function (x) { return 'שולחן ערוך ' + x; }) : ['שולחן ערוך ' + ch]; }
        else { if (ch === 'כל השולחן ערוך') ch = 'אורח חיים'; sp.key = 'שולחן ערוך ' + ch; sp.kind = /סעיפים/.test(plan) ? 'para' : 'siman'; }
      }
      else if (n === 'רמב"ם') { var k0 = Math.max(0, RAMBAM.indexOf(ex.rambam || RAMBAM[0])); sp.keys = RAMBAM.slice(k0); sp.kind = /הלכות/.test(plan) ? 'para' : 'ch'; sp.word = 'הלכה'; sp.prefix = true; }
      else if (n === 'קיצור שולחן ערוך') { sp.key = 'קיצור שולחן ערוך'; sp.kind = 'siman'; }
    }
    else if (c === 'חסידות') { sp.key = 'תניא'; sp.kind = 'ch'; }
    else if (c === 'תהלים') {
      if (n === 'ליקוטי תפילות') { sp.key = 'ליקוטי תפילות'; sp.kind = 'tefila'; }
      else { sp.tehillim = true; sp.per = Math.max(1, +ex.perday || 1); }
    }
    return sp;
  }

  /* ---------- רשימת היחידות של תוכנית על הסדר ---------- */
  var listCache = {};
  function amudLabel(t) { return t.replace(/\.$/, ' ע"א').replace(/:$/, ' ע"ב'); }
  function unitsOf(key, kind, word, prefix) {
    var e = B[key]; if (!e) return [];
    var raw = e[kind] || e.ch || e.siman || e.auto || e[Object.keys(e)[0]] || '';
    if (!raw) return [];
    var out = [], pre = prefix ? key + ', ' : '';
    raw.split('|').forEach(function (s, gi) {
      if (kind === 'para') {
        var p = s.lastIndexOf('~'), lbl = s.slice(0, p), n = +s.slice(p + 1);
        for (var k = 1; k <= n; k++) out.push({ t: pre + lbl + ', ' + (word || '') + ' ' + H.num(k), g: key + '|' + gi });
      } else out.push({ t: pre + (kind === 'amud' ? amudLabel(s) : s), g: key + '|' + gi });
    });
    return out;
  }
  function chapters(books, fromBook) {
    var out = [], on = !fromBook;
    books.forEach(function (b) { if (b[0] === fromBook) on = true; if (!on) return; for (var i = 1; i <= b[1]; i++) out.push({ t: b[0] + ' פרק ' + H.num(i), g: b[0] + '|' + i }); });
    return out;
  }
  function list(sp) {
    var key = JSON.stringify([sp.key, sp.keys, sp.kind, sp.nach, sp.chumash, sp.tehillim, sp.half]);
    if (listCache[key]) return listCache[key];
    var L = [];
    if (sp.chumash) L = chapters(CHUMASH);
    else if (sp.nach) L = chapters(NACH, sp.nach);
    else if (sp.tehillim) L = chapters([['תהלים', 150]]);
    else if (sp.keys) sp.keys.forEach(function (k) { L = L.concat(unitsOf(k, sp.kind, sp.word, sp.prefix || sp.keys.length > 1)); });
    else L = unitsOf(sp.key, sp.kind, sp.word);
    if (!L.length && sp.mas) {   // מסכת שאין לה בבלי בספרייה (שקלים) – לפי מספר הדפים במחזור הדף היומי
      var dy = H.DY.filter(function (x) { return x[0] === sp.mas; })[0], last = dy ? dy[1] : 22;
      for (var d = 2; d <= last; d++) { if (sp.kind === 'amud') { L.push({ t: 'דף ' + H.num(d) + ' ע"א', g: d }); L.push({ t: 'דף ' + H.num(d) + ' ע"ב', g: d }); } else L.push({ t: 'דף ' + H.num(d), g: d }); }
    }
    if (sp.half) { var h2 = []; L.forEach(function (u) { h2.push({ t: u.t + ' (חצי ראשון)', g: u.g }); h2.push({ t: u.t + ' (חצי שני)', g: u.g }); }); L = h2; }
    return (listCache[key] = L);
  }

  /* ---------- ימים ---------- */
  function activeOn(it, d) { var w = it.days || [1, 1, 1, 1, 1, 0, 0]; return !!w[d.getDay()]; }
  function countActive(it, fromDs, toDs) {   // ימי לימוד ב-[from, to)
    var n = 0, d = H.fromIso(fromDs), end = toDs; for (var g = 0; g < 4000 && H.iso(d) < end; g++, d = H.addDays(d, 1)) if (activeOn(it, d)) n++; return n;
  }
  function countDone(it, hist, fromDs, toDs) {
    var n = 0; Object.keys(hist).forEach(function (ds) { if (ds >= fromDs && ds < toDs && hist[ds][it.id] === 1) n++; }); return n;
  }

  /* חלוקה שווה בשנה: כל יום לימוד מקבל בערך אותה כמות סעיפים; נגמר בסוף סימן כשאפשר (כמו בתוסף) */
  var ybCache = {};
  function ybSchedule(it, L, from, start, years) {
    var key = [it.id, L.length, from, start, (it.days || []).join(''), years].join('|'); if (ybCache[key]) return ybCache[key];
    var d0 = H.fromIso(start), act = 0;
    for (var i = 0; i < 365 * years; i++) if (activeOn(it, H.addDays(d0, i))) act++;
    act = Math.max(1, act);
    var left = L.length - from, per = left / act, tol = Math.max(1, Math.round(per * 0.2)), out = [], s = from;
    for (var k = 0; k < act && s < L.length; k++) {
      var ideal = Math.min(L.length - 1, Math.round(from + per * (k + 1)) - 1), best = ideal, bd = 1e9;
      if (k === act - 1) best = L.length - 1;
      else for (var j = Math.max(s, ideal - tol); j <= Math.min(L.length - 1, ideal + tol); j++) {
        var endG = j === L.length - 1 || L[j + 1].g !== L[j].g;
        if (endG && Math.abs(j - ideal) < bd) { bd = Math.abs(j - ideal); best = j; }
      }
      best = Math.max(s, best); out.push([s, best]); s = best + 1;
    }
    return (ybCache[key] = { days: out, per: per });
  }

  function rangeLabel(a, z) {
    if (!z || z === a) return a.t;
    var pa = a.t.split(' '), pz = z.t.split(' '), i = 0;
    while (i < pa.length - 1 && i < pz.length - 1 && pa[i] === pz[i]) i++;
    return a.t + ' – ' + pz.slice(i).join(' ');
  }

  /* ההספק של לימוד בתאריך – תמיד Promise: {label, sub, error, end} */
  function portion(it, ds, hist) {
    var sp = spec(it), d = H.fromIso(ds);
    try {
      if (sp.type === 'none') return Promise.resolve(it.note ? { label: it.note } : {});
      if (sp.type === 'time') return Promise.resolve({ label: (it.mins || (it.ex && it.ex.mins) || 20) + ' דקות' + (it.pos ? ' · הגעתי עד: ' + it.pos : '') });
      if (sp.type === 'daf') { var dy = H.dafYomi(d); return Promise.resolve({ label: dy.mas + ' דף ' + H.gem(dy.daf) }); }
      if (sp.type === 'weekly') {
        var wp = H.weekParasha(d, sp.il); if (!wp.idx) return Promise.resolve({ error: 'השבוע אין פרשה (' + (wp.why || 'חג') + ')' });
        var w = it.days || [1, 1, 1, 1, 1, 0, 0], act = [], dow = d.getDay();
        for (var x = 0; x < 7; x++) if (w[x]) act.push(x);
        var pos = act.indexOf(dow); if (pos < 0) pos = act.filter(function (q) { return q < dow; }).length - 1; if (pos < 0) pos = 0;
        return Promise.resolve({ label: 'פרשת ' + H.parashaName(wp.idx) + ' – ' + sp.comm + (act.length > 1 ? ' · חלק ' + (pos + 1) + ' מתוך ' + act.length : '') });
      }
      if (sp.type === 'luach') {
        var Lc = window.SPK_LUACH;
        if (!Lc || !Lc.inRange(sp.v, ds)) return Promise.resolve({ error: 'הלוח לתאריך הזה עוד לא קיים – צריך עדכון של האפליקציה' });
        return Lc.at(sp.v, ds).then(function (r) { return r ? { label: r[0] } : { error: 'היום אין לימוד בלוח הזה' }; }, function () { return { error: 'לא הצלחתי לטעון את הלוח' }; });
      }
      var L = list(sp); if (!L.length) return Promise.resolve({ error: 'אין מבנה לספר הזה' });
      var base = it.base || { d: it.created || ds, i: 0 }, per = sp.per;
      if (sp.ybal) {
        if (ds < base.d) return Promise.resolve({ error: 'התוכנית מתחילה ב־' + H.dayLabel(H.fromIso(base.d)) });
        var S = ybSchedule(it, L, Math.min(base.i, L.length - 1), base.d, sp.years || 1), k = countActive(it, base.d, ds), r = S.days[k];
        if (!r) return Promise.resolve({ end: true, label: 'סיימת את התוכנית – כל הכבוד!' });
        return Promise.resolve({ label: rangeLabel(L[r[0]], L[r[1]]) + ' · ' + (r[1] - r[0] + 1) + ' סעיפים', idx: r[0] });
      }
      var R = seqRange(it, sp, L, ds, hist);
      if (!R) return Promise.resolve({ end: true, label: 'סיימת את הספר – כל הכבוד!' });
      return Promise.resolve({ label: rangeLabel(L[R[0]], R[1] > R[0] ? L[R[1]] : null), idx: R[0] });
    } catch (e) { return Promise.resolve({ error: 'שגיאה בחישוב: ' + e.message }); }
  }
  /* [מ, עד] ביחידות של לימוד על הסדר בתאריך; null – סיים.
     "לסיים בשנה": היחידות מתחלקות על ימי הלימוד של שנה – ספר קצר נשאר כמה ימים על אותו פרק */
  function seqRange(it, sp, L, ds, hist) {
    var base = it.base || { d: it.created || ds, i: 0 };
    var steps = ds < base.d ? 0 : (it.t || 'k') === 'm' ? countDone(it, hist || {}, base.d, ds) : countActive(it, base.d, ds);
    if (sp.year) {
      var A = ((it.days || [1, 1, 1, 1, 1, 0, 0]).filter(Boolean).length || 5) * 52, rem = L.length - base.i;
      if (steps >= A || rem <= 0) return null;
      var f = base.i + Math.floor(steps * rem / A), z = base.i + Math.floor((steps + 1) * rem / A) - 1;
      return [Math.min(f, L.length - 1), Math.min(Math.max(f, z), L.length - 1)];
    }
    var from = base.i + steps * sp.per;
    if (from >= L.length) return null;
    return [from, Math.min(L.length - 1, from + sp.per - 1)];
  }
  /* המקום הנוכחי (אינדקס ביחידות) של לימוד על הסדר – בלי Promise */
  function seqIndex(it, ds, hist) {
    var sp = spec(it); if (sp.type !== 'seq') return null;
    var L = list(sp), base = it.base || { d: it.created || ds, i: 0 }; if (!L.length) return null;
    if (sp.ybal) { if (ds < base.d) return base.i; var S = ybSchedule(it, L, Math.min(base.i, L.length - 1), base.d, sp.years || 1), r = S.days[countActive(it, base.d, ds)]; return r ? r[0] : L.length - 1; }
    var R = seqRange(it, sp, L, ds, hist);
    return R ? R[0] : L.length - 1;
  }
  function isSeq(it) { var sp = spec(it); return sp.type === 'seq'; }
  function units(it) { var sp = spec(it); return sp.type === 'seq' ? list(sp) : []; }

  window.PLANS = { CATS: CATS, cat: cat, bookOf: bookOf, fields: fields, spec: spec, portion: portion, units: units, isSeq: isSeq, seqIndex: seqIndex,
    activeOn: activeOn, TIME: TIME, NACH: NACH, RAMBAM: RAMBAM };
})();
