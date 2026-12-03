/* הספקים – תאריך עברי, גימטריה, פרשת השבוע ודף יומי.
   חישוב הלוח העברי עצמאי (Calendrical Calculations), בלי תלות ב-Intl – כדי לעבוד גם ב-WebView ישן. */
(function () {
  'use strict';
  /* ---------- גימטריה ---------- */
  var VALS = [[400, 'ת'], [300, 'ש'], [200, 'ר'], [100, 'ק'], [90, 'צ'], [80, 'פ'], [70, 'ע'], [60, 'ס'], [50, 'נ'], [40, 'מ'], [30, 'ל'], [20, 'כ'], [10, 'י'], [9, 'ט'], [8, 'ח'], [7, 'ז'], [6, 'ו'], [5, 'ה'], [4, 'ד'], [3, 'ג'], [2, 'ב'], [1, 'א']];
  function num(n) { var r = '', rem = n; VALS.forEach(function (v) { while (rem >= v[0]) { r += v[1]; rem -= v[0]; } }); return r.replace('יה', 'טו').replace('יו', 'טז'); }
  function gem(n) { var h = num(n); return h.length > 1 ? h.slice(0, -1) + '"' + h.slice(-1) : h + "'"; }
  function fromHeb(s) { s = String(s || '').replace(/[^א-ת]/g, ''); var n = 0; for (var i = 0; i < s.length; i++) for (var j = 0; j < VALS.length; j++) if (VALS[j][1] === s[i]) { n += VALS[j][0]; break; } return n; }

  /* ---------- לוח עברי ---------- */
  var EPOCH = -1373427;   // R.D. של א' תשרי שנה 1
  function rd(d) { return 719163 + Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
  function fromRd(n) { var t = new Date((n - 719163) * 864e5); return new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); }
  function leap(y) { return ((7 * y + 1) % 19) < 7; }
  function lastMonth(y) { return leap(y) ? 13 : 12; }
  var elCache = {};
  function elapsed(y) {
    if (elCache[y] != null) return elCache[y];
    var m = Math.floor((235 * y - 234) / 19), parts = 12084 + 13753 * m, day = 29 * m + Math.floor(parts / 25920);
    if ((3 * (day + 1)) % 7 < 3) day++;
    return (elCache[y] = day);
  }
  function correction(y) { var a = elapsed(y - 1), b = elapsed(y), c = elapsed(y + 1); return c - b === 356 ? 2 : b - a === 382 ? 1 : 0; }
  function newYear(y) { return EPOCH + elapsed(y) + correction(y); }
  function yearDays(y) { return newYear(y + 1) - newYear(y); }
  function monthLen(m, y) {
    if (m === 2 || m === 4 || m === 6 || m === 10 || m === 13) return 29;
    if (m === 12 && !leap(y)) return 29;
    var yd = yearDays(y);
    if (m === 8 && !(yd % 10 === 5)) return 29;   // חשון מלא רק בשנה של 355/385
    if (m === 9 && (yd % 10 === 3)) return 29;    // כסלו חסר בשנה של 353/383
    return 30;
  }
  function toRd(y, m, d) {
    var n = newYear(y) + d - 1, i;
    if (m < 7) { for (i = 7; i <= lastMonth(y); i++) n += monthLen(i, y); for (i = 1; i < m; i++) n += monthLen(i, y); }
    else for (i = 7; i < m; i++) n += monthLen(i, y);
    return n;
  }
  var hdCache = {};
  /* {y, m (1=ניסן … 7=תשרי … 12=אדר, 13=אדר ב'), d} */
  function hd(date) {
    var n = rd(date); if (hdCache[n]) return hdCache[n];
    var approx = Math.floor((n - EPOCH) / (35975351 / 98496)) + 1, y = approx - 1;
    while (newYear(y + 1) <= n) y++;
    var m = n < toRd(y, 1, 1) ? 7 : 1;
    while (n > toRd(y, m, monthLen(m, y))) m = m === lastMonth(y) ? 1 : m + 1;
    var r = { y: y, m: m, d: n - toRd(y, m, 1) + 1 };
    return (hdCache[n] = r);
  }
  function gregOf(y, m, d) { return fromRd(toRd(y, m, d)); }
  var MN = ['', 'ניסן', 'אייר', 'סיון', 'תמוז', 'אב', 'אלול', 'תשרי', 'חשון', 'כסלו', 'טבת', 'שבט', 'אדר', 'אדר ב\''];
  function monthName(h) { return h.m === 12 && leap(h.y) ? 'אדר א\'' : MN[h.m]; }
  function yearName(y) { return gem(y % 1000); }
  var DOWS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];

  /* ---------- תאריכים לועזיים ---------- */
  function pad(n) { return ('0' + n).slice(-2); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fromIso(s) { var a = String(s).split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function today() { return iso(new Date()); }
  function hm(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }

  function dayLabel(d) { var h = hd(d); return gem(h.d) + ' ' + monthName(h); }
  function fullLabel(d) { return 'יום ' + DOWS[d.getDay()] + '\' · ' + dayLabel(d); }
  /* ימי החודש העברי של התאריך; ל' בחודש שייך לחודש הבא (כמו בתוסף) */
  function monthKey(d) { var h = hd(d); if (h.d === 30) h = hd(addDays(d, 1)); return h.y + '-' + h.m; }
  function monthRange(d) {
    var k = monthKey(d), s = new Date(d), e = new Date(d);
    while (monthKey(addDays(s, -1)) === k) s = addDays(s, -1);
    while (monthKey(addDays(e, 1)) === k) e = addDays(e, 1);
    return [s, e];
  }
  function monthTitle(d) { var h = hd(d); if (h.d === 30) h = hd(addDays(d, 1)); return monthName(h) + ' ' + yearName(h.y); }
  function monthDays(d) { var r = monthRange(d), out = []; for (var x = r[0]; x <= r[1]; x = addDays(x, 1)) out.push(x); return out; }

  /* ---------- פרשת השבוע (ארץ ישראל / חו"ל) – כמו בתוסף ---------- */
  var PAR = ['בראשית', 'נח', 'לך לך', 'וירא', 'חיי שרה', 'תולדות', 'ויצא', 'וישלח', 'וישב', 'מקץ', 'ויגש', 'ויחי', 'שמות', 'וארא', 'בא', 'בשלח', 'יתרו', 'משפטים', 'תרומה', 'תצוה', 'כי תשא', 'ויקהל', 'פקודי', 'ויקרא', 'צו', 'שמיני', 'תזריע', 'מצורע', 'אחרי מות', 'קדושים', 'אמור', 'בהר', 'בחוקותי', 'במדבר', 'נשא', 'בהעלותך', 'שלח', 'קרח', 'חוקת', 'בלק', 'פינחס', 'מטות', 'מסעי', 'דברים', 'ואתחנן', 'עקב', 'ראה', 'שופטים', 'כי תצא', 'כי תבוא', 'נצבים', 'וילך', 'האזינו', 'וזאת הברכה'];
  function lastSatBefore(d) { var x = addDays(d, -1); while (x.getDay() !== 6) x = addDays(x, -1); return x; }
  function lastSatOnOrBefore(d) { var x = addDays(d, 0); while (x.getDay() !== 6) x = addDays(x, -1); return x; }
  function firstSatAfter(d) { var x = addDays(d, 1); while (x.getDay() !== 6) x = addDays(x, 1); return x; }
  function sats(a, b) { var out = []; for (var x = a; x <= b; x = addDays(x, 7)) out.push(x); return out; }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) o.push(i); return o; }
  function fill(dates, idx, pairs, skip, map) {
    dates = dates.filter(function (d) { return !skip(d); });
    var k = idx.length - dates.length, units = [], comb = {};
    pairs.slice(0, Math.max(0, k)).forEach(function (p) { comb[p[0]] = p[1]; });
    for (var i = 0; i < idx.length; i++) { if (comb[idx[i]] != null) { units.push([idx[i], comb[idx[i]]]); i++; } else units.push([idx[i]]); }
    dates.forEach(function (d, j) { if (units[j]) map[d.toDateString()] = units[j]; });
  }
  var cycCache = {};
  function cycle(Y, il) {
    var key = Y + (il ? 'i' : 'd'); if (cycCache[key]) return cycCache[key];
    var map = {}, rh = gregOf(Y, 7, 1), st = addDays(rh, il ? 21 : 22);
    var nisan = gregOf(Y, 1, 15), sivan6 = addDays(nisan, 50), av9 = gregOf(Y, 5, 9), rh2 = gregOf(Y + 1, 7, 1), lp = leap(Y);
    function yt(d) { var t = d.getTime(), p0 = nisan.getTime(), p1 = addDays(nisan, il ? 6 : 7).getTime(), s0 = sivan6.getTime(), s1 = addDays(sivan6, il ? 0 : 1).getTime(); return (t >= p0 && t <= p1) || (t >= s0 && t <= s1); }
    var ber = firstSatAfter(st), prePes = lastSatBefore(nisan), bam = lastSatBefore(sivan6);
    var dev = lastSatOnOrBefore(av9), vae = addDays(dev, 7), nitz = lastSatBefore(rh2);
    fill(sats(ber, prePes), range(0, lp ? 27 : 24), [[21, 22]], yt, map);
    fill(sats(firstSatAfter(prePes), lastSatBefore(bam)), range(lp ? 28 : 25, 32), lp ? [[28, 29], [31, 32]] : [[26, 27], [28, 29], [31, 32]], yt, map);
    map[bam.toDateString()] = [33];
    fill(sats(addDays(bam, 7), lastSatBefore(dev)), range(34, 42), [[41, 42], [38, 39]], yt, map);
    map[dev.toDateString()] = [43]; map[vae.toDateString()] = [44];
    fill(sats(addDays(vae, 7), lastSatBefore(nitz)), range(45, 49), [], yt, map);
    var sepVay = false; for (var dd = 11; dd <= 14; dd++) if (addDays(rh2, dd - 1).getDay() === 6) sepVay = true;
    map[nitz.toDateString()] = sepVay ? [50] : [50, 51];
    return (cycCache[key] = { map: map, st: st, sepVay: sepVay });
  }
  function weekParasha(date, il) {
    var sat = addDays(date, (6 - date.getDay() + 7) % 7), h = hd(sat), Y = h.y, c = cycle(Y, il);
    if (sat <= c.st) {
      var prev = cycle(Y - 1, il), d = h.m === 7 ? h.d : 0;
      if (d >= 3 && d <= 9) return { idx: prev.sepVay ? [51] : [52] };
      if (d >= 11 && d <= 14) return { idx: [52] };
      return { idx: null, why: 'שבת חג' };
    }
    var r = c.map[sat.toDateString()];
    return r ? { idx: r } : { idx: null, why: 'שבת חג' };
  }
  function parashaName(idx) { return idx ? idx.map(function (i) { return PAR[i]; }).join('-') : ''; }

  /* ---------- דף יומי (מחזור שהתחיל ה' בטבת תש"ף) ---------- */
  var DY = [['ברכות', 64], ['שבת', 157], ['עירובין', 105], ['פסחים', 121], ['שקלים', 22], ['יומא', 88], ['סוכה', 56], ['ביצה', 40], ['ראש השנה', 35], ['תענית', 31], ['מגילה', 32], ['מועד קטן', 29], ['חגיגה', 27], ['יבמות', 122], ['כתובות', 112], ['נדרים', 91], ['נזיר', 66], ['סוטה', 49], ['גיטין', 90], ['קידושין', 82], ['בבא קמא', 119], ['בבא מציעא', 119], ['בבא בתרא', 176], ['סנהדרין', 113], ['מכות', 24], ['שבועות', 49], ['עבודה זרה', 76], ['הוריות', 14], ['זבחים', 120], ['מנחות', 110], ['חולין', 142], ['בכורות', 61], ['ערכין', 34], ['תמורה', 34], ['כריתות', 28], ['מעילה', 38], ['נדה', 73]];
  function dafYomi(date) {
    var d0 = Date.UTC(2020, 0, 5), d = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    var n = Math.floor((d - d0) / 864e5); n = ((n % 2711) + 2711) % 2711;
    for (var i = 0; i < DY.length; i++) { var len = DY[i][1] - 1; if (n < len) { var daf = n + 2, mas = DY[i][0];
      if (mas === 'מעילה' && daf > 22) { if (daf <= 25) return { mas: 'קינים', daf: daf }; if (daf <= 33) return { mas: 'תמיד', daf: daf }; return { mas: 'מדות', daf: daf }; }
      return { mas: mas, daf: daf }; } n -= len; }
    return { mas: 'ברכות', daf: 2 };
  }

  window.HEB = { num: num, gem: gem, fromHeb: fromHeb, hd: hd, gregOf: gregOf, leap: leap, monthName: monthName, yearName: yearName, DOWS: DOWS,
    pad: pad, iso: iso, fromIso: fromIso, addDays: addDays, today: today, hm: hm, dayLabel: dayLabel, fullLabel: fullLabel,
    monthKey: monthKey, monthRange: monthRange, monthTitle: monthTitle, monthDays: monthDays,
    weekParasha: weekParasha, parashaName: parashaName, PAR: PAR, dafYomi: dafYomi, DY: DY };
})();
