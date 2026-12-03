/* הספקים לאנדרואיד – תוכנית לימוד, סימון, סיכומים, מעקב ושעון כולל. בלי רשת. */
(function () {
  'use strict';
  var H = window.HEB, P = window.PLANS, N = window.AndroidApp || null;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  var ICON_CHECK = '✓', MARK_TXT = ['', '✓', '½', '✗'];

  /* ================= מצב ושמירה ================= */
  var S = {
    v: 1, items: [], hist: {}, sums: {},
    opts: { pctMode: 'month', pctStart: null, dark: false, fs: 16, pray: true },
    k: { inAt: null, inDay: null, sessions: {}, sedarim: [['09:00', '13:00'], ['16:00', '19:00']], days: [1, 1, 1, 1, 1, 0, 0], goal: null, firstDay: null, remind: 5, snooze: null, goalAsked: false }
  };
  function load() {
    var raw = null;
    try { raw = N ? N.load() : localStorage.getItem('spk'); } catch (e) {}
    if (!raw) return;
    try {
      var o = JSON.parse(raw);
      ['items', 'hist', 'sums'].forEach(function (k) { if (o[k]) S[k] = o[k]; });
      if (o.opts) for (var a in o.opts) S.opts[a] = o.opts[a];
      if (o.k) for (var b in o.k) S.k[b] = o.k[b];
    } catch (e) { toast('שגיאה בקריאת הנתונים'); }
  }
  var saveT = null;
  function saveNow() {
    clearTimeout(saveT); saveT = null;
    var s = JSON.stringify(S);
    try { if (N) N.save(s); else localStorage.setItem('spk', s); } catch (e) { toast('השמירה לא הצליחה'); }
  }
  function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 250); }

  /* ================= כלים ================= */
  var toastT;
  function toast(t) { var e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { e.classList.remove('on'); }, 2600); }
  function vib(ms) { try { if (N && N.vibrate) N.vibrate(ms || 30); else if (navigator.vibrate) navigator.vibrate(ms || 30); } catch (e) {} }
  function share(text) {
    try { if (N && N.share) { N.share(text); return; } } catch (e) {}
    try { var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('הועתק'); } catch (e) { toast('לא הצלחתי לשתף'); }
  }
  function cls(p) { return p == null ? 'pn' : p >= 90 ? 'pg' : p >= 50 ? 'po' : 'pr'; }
  function pill(p) { return '<span class="pill ' + cls(p) + '">' + (p == null ? '—' : p + '%') + '</span>'; }
  function mins(t) { var a = String(t).split(':'); return +a[0] * 60 + +a[1]; }
  function tt(m) { m = ((m % 1440) + 1440) % 1440; return H.pad(Math.floor(m / 60)) + ':' + H.pad(m % 60); }
  function hmS(m) { m = Math.max(0, Math.round(m)); return Math.floor(m / 60) + ':' + H.pad(m % 60); }
  function hmw(m) { m = Math.round(m); var h = Math.floor(m / 60), n = m % 60; return h + ' שעות' + (n ? ' ו־' + n + ' דק\'' : ''); }
  function nowMin() { var n = new Date(); return n.getHours() * 60 + n.getMinutes(); }
  function normT(v) { v = String(v).replace(/[^\d:]/g, ''); if (v.indexOf(':') < 0) v = v.length <= 2 ? v + ':00' : v.slice(0, -2) + ':' + v.slice(-2); var a = v.split(':'), h = Math.min(24, +a[0] || 0), m = Math.min(59, +a[1] || 0); if (h === 24) m = 0; return H.pad(h) + ':' + H.pad(m); }
  function okT(v) { return /^\d{1,2}:\d{2}$/.test(String(v || '')); }
  function itemById(id) { for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i]; return null; }
  function isM(it) { return (it.t || 'k') === 'm'; }
  function getMark(ds, id) { return (S.hist[ds] || {})[id] || 0; }
  function setMark(ds, id, s) {
    if (s) (S.hist[ds] = S.hist[ds] || {})[id] = s;
    else if (S.hist[ds]) { delete S.hist[ds][id]; if (!Object.keys(S.hist[ds]).length) delete S.hist[ds]; }
    save();
  }
  function onDay(it, d) { return P.activeOn(it, d) && !(it.created && H.iso(d) < it.created); }
  function catLabel(it) { if (it.personal) return 'אישי'; var c = P.cat(it.c); return c ? c.label : it.c; }

  /* ================= אחוזים (כמו בתוסף, לפי מכתב מאליהו) ================= */
  function windowDays(asOf) {
    var out = [], i, m = S.opts.pctMode;
    if (m === 'week') { var s0 = H.addDays(asOf, -asOf.getDay()); for (i = 0; i < 7; i++) out.push(H.addDays(s0, i)); return out; }
    if (m === 'period30') {
      var st0 = S.opts.pctStart ? H.fromIso(S.opts.pctStart) : asOf, n = Math.floor((asOf - st0) / 864e5), p0 = H.addDays(st0, Math.max(0, Math.floor(n / 30)) * 30);
      for (i = 0; i < 30; i++) out.push(H.addDays(p0, i)); return out;
    }
    return H.monthDays(asOf);
  }
  function pctAt(it, asOf) {
    if (isM(it)) return null;
    var days = windowDays(asOf), a = H.iso(asOf);
    var act = days.filter(function (d) { return onDay(it, d); });
    if (!act.length) return null;
    var skips = S.opts.pctMode !== 'week' && act.length >= 10 ? 2 : 0, target = Math.max(1, act.length - skips), done = 0, remain = 0;
    act.forEach(function (d) { var k = H.iso(d), s = getMark(k, it.id); if (k < a || (k === a && s)) done += s === 1 ? 1 : s === 2 ? .5 : 0; else remain++; });
    return Math.min(100, Math.round((done + remain) / target * 100));
  }
  function dayQ(ds) {
    var d = H.fromIso(ds), done = 0, cnt = 0;
    S.items.forEach(function (it) { if (isM(it) || !onDay(it, d)) return; var s = getMark(ds, it.id); cnt++; done += s === 1 ? 1 : s === 2 ? .5 : 0; });
    return cnt ? Math.round(done / cnt * 100) : null;
  }
  function tipOf(p) { return p >= 90 ? 'כובש את היעד – אפשר לשקול להוסיף מעט להספק בחודש הבא.' : p < 50 ? 'לסגת ולהיערך מחדש – כדאי להקטין את ההספק ולבנות מחדש.' : 'בשדה הקרב – בדיוק המקום הנכון להילחם בו. להמשיך ולחזק את ההתמדה.'; }

  /* ================= ניווט בין מסכים ================= */
  var view = 'today', viewDs = H.today();
  var hdrPrev = null, hdrNext = null;
  function setHeader(title, sub, prev, next) {
    $('hTitle').innerHTML = esc(title) + (sub ? '<small>' + esc(sub) + '</small>' : '');
    hdrPrev = prev; hdrNext = next;
    $('hPrev').classList.toggle('hide', !prev); $('hNext').classList.toggle('hide', !next);
    $('hNext').disabled = !!(next && next.disabled);
  }
  $('hPrev').onclick = function () { if (hdrPrev) hdrPrev(); };
  $('hNext').onclick = function () { if (hdrNext && !hdrNext.disabled) hdrNext(); };
  function go(v) {
    view = v;
    [].forEach.call(document.querySelectorAll('#nav button'), function (b) { b.classList.toggle('on', b.getAttribute('data-v') === v); });
    render(); $('main').scrollTop = 0; focusFirst();
  }
  [].forEach.call(document.querySelectorAll('#nav button'), function (b) { b.onclick = function () { go(b.getAttribute('data-v')); }; });
  function render() {
    if (view === 'today') renderToday();
    else if (view === 'track') renderTrack();
    else if (view === 'kollel') renderKollel();
    else renderMore();
  }

  /* ================= חלונות (מסך מלא, אחד מעל השני) ================= */
  var stack = [];
  function sheet(title, body, foot, onClose) {
    var el = document.createElement('div'); el.className = 'sheet';
    el.innerHTML = '<div class="sh-h"><button class="hb" data-x aria-label="סגור">✕</button><div class="ht">' + esc(title) + '</div></div><div class="sh-b">' + body + '</div>' + (foot ? '<div class="sh-f">' + foot + '</div>' : '');
    $('sheets').appendChild(el);
    var o = { el: el, onClose: onClose, body: el.querySelector('.sh-b') };
    el.querySelector('[data-x]').onclick = function () { closeSheet(o); };
    stack.push(o); setTimeout(focusFirst, 30);
    return o;
  }
  function closeSheet(o) {
    o = o || stack[stack.length - 1]; if (!o) return;
    var i = stack.indexOf(o); if (i > -1) stack.splice(i, 1);
    if (o.el.parentNode) o.el.parentNode.removeChild(o.el);
    if (o.onClose) o.onClose();
    if (!o.noRefocus) setTimeout(focusFirst, 30);
  }
  function closeAll() { while (stack.length) closeSheet(); }
  function ask(title, text, yes, no) {
    return new Promise(function (res) {
      var done = false, o = sheet(title, '<p style="font-size:1.05rem">' + esc(text) + '</p>', '<div class="btns"><button class="btn pri" data-y>' + esc(yes || 'כן') + '</button><button class="btn" data-n>' + esc(no || 'לא') + '</button></div>', function () { if (!done) res(false); });
      o.el.querySelector('[data-y]').onclick = function () { done = true; closeSheet(o); res(true); };
      o.el.querySelector('[data-n]').onclick = function () { done = true; closeSheet(o); res(false); };
    });
  }

  /* ================= היום ================= */
  var MUS = [
    'כל השם אורחותיו בעולם הזה זוכה ורואה בישועתו של הקב"ה (מועד קטן ה ע"א)',
    'ויקבע עתים ושעות לזה, שלא יהיה משקלו עראי אלא בקביעות גדול (מסילת ישרים, פרק ג)',
    'אשרי אדם שומע לי לשקוד על דלתותי יום יום (משלי ח, לד)',
    'בואו ונחשב חשבונו של עולם (בבא בתרא עח ע"ב)',
    'רבי עקיבא אומר: זמר בכל יום, זמר בכל יום (סנהדרין צט ע"א)',
    'כל אדם לעמל נברא... הוי אומר לעמל תורה נברא (סנהדרין צט ע"ב)',
    'לולי תורתך שעשועי אז אבדתי בעניי (תהלים קיט, צב)',
    'עשה תורתך קבע (אבות א, טו)'
  ];
  var portionGen = 0;
  function renderToday() {
    var t = H.today(), d = H.fromIso(viewDs), isT = viewDs === t, fut = viewDs > t;
    setHeader(isT ? 'היום · ' + H.dayLabel(d) : H.fullLabel(d), isT ? 'יום ' + H.DOWS[d.getDay()] + '\' · ' + d.getDate() + '/' + (d.getMonth() + 1) : (fut ? 'יום עתידי – רק צפייה' : 'יום קודם – אפשר לתקן סימון'),
      function () { viewDs = H.iso(H.addDays(d, -1)); renderToday(); },
      (function () { var f = function () { viewDs = H.iso(H.addDays(d, 1)); renderToday(); }; f.disabled = viewDs >= H.iso(H.addDays(new Date(), 1)); return f; })());
    var list = S.items.filter(function (it) { return onDay(it, d) || getMark(viewDs, it.id); });
    var h = '';
    if (!isT) h += '<button class="btn sm" id="toToday">חזרה להיום</button>';
    if (!S.items.length) {
      h += '<div class="empty"><div style="font-size:1.1rem;font-weight:700;margin-bottom:6px">ברוך הבא להספקים</div>בונים תוכנית לימוד, מסמנים כל יום מה נלמד, ורואים איפה באמת אוחזים.</div>' +
        '<button class="btn pri" id="addFirst">+ הוסף לימוד ראשון</button><button class="btn" id="addPers">+ קניין אישי</button>';
    } else {
      var q = dayQ(viewDs);
      if (q != null) h += '<div class="score"><span class="sub">ציון ' + (isT ? 'היום' : 'היום הזה') + '</span><div class="bar"><i style="width:' + q + '%"></i></div>' + pill(q) + '</div>';
      if (!list.length) h += '<div class="empty">אין לימוד מתוכנן ליום הזה.</div>';
      list.forEach(function (it) {
        var s = getMark(viewDs, it.id), p = isT ? pctAt(it, d) : null;
        h += '<div class="row' + (fut ? ' fut' : '') + '" data-id="' + it.id + '"><button class="box s' + s + '" data-mk="' + it.id + '" aria-label="סימון"' + (fut ? ' disabled' : '') + '><span>' + MARK_TXT[s] + '</span></button>' +
          '<button class="rb" data-open="' + it.id + '"><span class="t"><span class="nm">' + esc(it.title) + '</span>' + (isM(it) ? '<span class="tag">מזדמן</span>' : (p != null ? pill(p) : '')) + '</span><span class="p" id="pp-' + it.id + '">…</span></button></div>';
      });
      h += '<button class="btn sm" id="addMore" style="margin-top:10px">+ הוסף לימוד</button>';
      h += '<div class="legend"><span><i></i>לא סומן</span><span><i class="mk s1"></i>בוצע</span><span><i class="mk s2"></i>חלקי</span><span><i class="mk s3"></i>לא בוצע</span></div>';
      h += '<div class="quote">' + esc(MUS[Math.floor(Date.now() / 864e5) % MUS.length]) + '</div>';
    }
    $('main').innerHTML = h;
    if ($('toToday')) $('toToday').onclick = function () { viewDs = H.today(); renderToday(); focusFirst(); };
    if ($('addFirst')) $('addFirst').onclick = function () { wizard(); };
    if ($('addPers')) $('addPers').onclick = function () { personalForm(); };
    if ($('addMore')) $('addMore').onclick = function () { wizard(); };
    var gen = ++portionGen;
    list.forEach(function (it) {
      P.portion(it, viewDs, S.hist).then(function (r) {
        if (gen !== portionGen) return; var el = $('pp-' + it.id); if (!el) return;
        el.textContent = r.error || r.label || (it.personal ? '' : '');
        el.className = 'p' + (r.error ? ' err' : '');
        if (!el.textContent) el.style.display = 'none';
      });
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-mk]');
    if (b && view === 'today' && !stack.length) { cycleMark(b.getAttribute('data-mk')); return; }
    var o = e.target.closest && e.target.closest('[data-open]');
    if (o && !stack.length) itemCard(itemById(o.getAttribute('data-open')), viewDs);
  });
  function cycleMark(id) {
    if (viewDs > H.today()) { toast('אי אפשר לסמן יום שעוד לא הגיע'); return; }
    var s = (getMark(viewDs, id) + 1) % 4; setMark(viewDs, id, s); vib(s === 1 ? 40 : 20);
    var focusId = id; renderToday(); var nb = document.querySelector('[data-mk="' + focusId + '"]'); if (nb && kbMode) nb.focus();
    if (s === 1) checkAllDone();
  }
  function checkAllDone() {
    if (viewDs !== H.today()) return;
    var d = new Date(), fixed = S.items.filter(function (it) { return !isM(it) && onDay(it, d); });
    if (fixed.length && fixed.every(function (it) { return getMark(viewDs, it.id) === 1; })) { toast('כל הכבוד! סיימת את כל ההספקים של היום 🎉'); vib(120); }
  }

  /* ================= כרטיס לימוד ================= */
  function itemCard(it, ds) {
    if (!it) return;
    var fut = ds > H.today(), d = H.fromIso(ds), sp = P.spec(it);
    var sum = (S.sums[it.id] || []).filter(function (x) { return x.d === ds; })[0];
    var h = '<div class="sub">' + esc(catLabel(it)) + (it.plan ? ' · ' + esc(it.plan) : '') + (isM(it) ? ' · מזדמן' : '') + '</div>' +
      '<div class="big-portion" id="icP">…</div><div class="sub" style="margin-bottom:8px">' + esc(H.fullLabel(d)) + '</div>';
    if (!fut) h += '<div class="marks">' + [[1, '✓ בוצע'], [2, '½ חלקי'], [3, '✗ לא בוצע'], [0, 'נקה']].map(function (m) { return '<button class="s' + m[0] + (getMark(ds, it.id) === m[0] ? ' on' : '') + '" data-s="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div>';
    if (!fut) h += '<div class="fld"><label>סיכום – ' + esc(H.dayLabel(d)) + '</label><textarea id="icSum" placeholder="מה למדתי, חידוש, שאלה…">' + esc(sum ? sum.t : '') + '</textarea></div><button class="btn" id="icSave">שמור סיכום</button>';
    var nS = (S.sums[it.id] || []).length;
    if (nS) h += '<button class="btn" id="icAll">כל הסיכומים (' + nS + ')</button>';
    if (sp.type === 'seq') h += '<button class="btn" id="icPos">עדכן מיקום – איפה אני אוחז</button>';
    if (sp.type === 'time') h += '<div class="fld"><label>הגעתי עד (לא חובה)</label><input id="icReach" value="' + esc(it.pos || '') + '" placeholder="לדוגמה: פרק ה"></div>';
    var p = pctAt(it, new Date());
    if (p != null) h += '<div class="card tip" style="border-right-color:var(--' + (p >= 90 ? 'green' : p >= 50 ? 'orange' : 'red') + ')"><b>החודש: ' + p + '%</b><div class="sub">' + tipOf(p) + '</div></div>';
    h += '<button class="btn" id="icCal">לוח חודשי של הלימוד</button><div class="btns"><button class="btn" id="icEdit">עריכה</button><button class="btn red" id="icDel">מחיקה</button></div>';
    var o = sheet(it.title, h);
    P.portion(it, ds, S.hist).then(function (r) { var e = $('icP'); if (e) { e.textContent = r.error || r.label || (it.personal ? it.title : ''); } });
    [].forEach.call(o.el.querySelectorAll('.marks button'), function (b) {
      b.onclick = function () { var s = +b.getAttribute('data-s'); setMark(ds, it.id, s); vib(25); [].forEach.call(o.el.querySelectorAll('.marks button'), function (x) { x.classList.toggle('on', x === b); }); if (view === 'today') renderToday(); if (s === 1) checkAllDone(); };
    });
    if ($('icSave')) $('icSave').onclick = function () { saveSum(it, ds, $('icSum').value); toast('הסיכום נשמר'); };
    if ($('icAll')) $('icAll').onclick = function () { sumsOf(it); };
    if ($('icPos')) $('icPos').onclick = function () { posPicker(it, ds, o); };
    if ($('icReach')) $('icReach').onchange = function () { it.pos = this.value.trim(); save(); render(); };
    $('icCal').onclick = function () { closeAll(); trackMode = 'month'; trackItem = it.id; trackOff = 0; go('track'); };
    $('icEdit').onclick = function () { closeSheet(o); editItem(it); };
    $('icDel').onclick = function () { ask('מחיקה', 'למחוק את "' + it.title + '"? הסימונים והסיכומים שלו יימחקו.', 'מחק', 'ביטול').then(function (y) { if (!y) return; S.items = S.items.filter(function (x) { return x !== it; }); delete S.sums[it.id]; save(); closeSheet(o); render(); toast('נמחק'); }); };
  }
  function saveSum(it, ds, text) {
    text = String(text || '').trim(); var arr = S.sums[it.id] = (S.sums[it.id] || []).filter(function (x) { return x.d !== ds; });
    if (text) { arr.push({ d: ds, t: text }); arr.sort(function (a, b) { return a.d < b.d ? -1 : 1; }); }
    if (!arr.length) delete S.sums[it.id];
    save();
  }
  function posPicker(it, ds, parent) {
    var L = P.units(it); if (!L.length) { toast('אין רשימה לספר הזה'); return; }
    P.portion(it, ds, S.hist).then(function (r) {
      var cur = r.idx != null ? r.idx : 0;
      var o = sheet('איפה אני אוחז?', '<div class="sub">בחר מאיפה ללמוד ב' + esc(H.dayLabel(H.fromIso(ds))) + '. מכאן ממשיכים על הסדר.</div><div class="fld"><label>היחידה</label><select id="ppSel">' +
        L.map(function (u, i) { return '<option value="' + i + '"' + (i === cur ? ' selected' : '') + '>' + esc(u.t) + '</option>'; }).join('') + '</select></div>', '<button class="btn pri" id="ppOk">שמור</button>');
      $('ppOk').onclick = function () { it.base = { d: ds, i: +$('ppSel').value }; save(); closeSheet(o); if (parent) closeSheet(parent); render(); toast('המיקום עודכן'); };
    });
  }

  /* ================= סיכומים ================= */
  function sumsOf(it) {
    var arr = (S.sums[it.id] || []).slice().reverse();
    var h = arr.map(function (x) { return '<div class="card"><div class="sub">' + esc(H.fullLabel(H.fromIso(x.d))) + '</div><div class="sum">' + esc(x.t) + '</div></div>'; }).join('') || '<div class="empty">אין סיכומים</div>';
    var o = sheet('סיכומים · ' + it.title, h, arr.length ? '<button class="btn" id="smShare">שתף / העתק הכל</button>' : '');
    if ($('smShare')) $('smShare').onclick = function () { share(it.title + '\n\n' + arr.map(function (x) { return H.fullLabel(H.fromIso(x.d)) + '\n' + x.t; }).join('\n\n')); };
  }

  /* ================= מעקב ================= */
  var trackMode = 'week', trackOff = 0, trackItem = null;
  function renderTrack() {
    setHeader('מעקב', null, null, null);
    var h = '<div class="seg">' + [['week', 'שבוע'], ['month', 'חודש'], ['score', 'ציונים'], ['sums', 'סיכומים']].map(function (x) { return '<button data-tm="' + x[0] + '"' + (trackMode === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div><div id="trk"></div>';
    $('main').innerHTML = h;
    [].forEach.call(document.querySelectorAll('[data-tm]'), function (b) { b.onclick = function () { trackMode = b.getAttribute('data-tm'); trackOff = 0; renderTrack(); var f = document.querySelector('[data-tm="' + trackMode + '"]'); if (f && kbMode) f.focus(); }; });
    if (!S.items.length) { $('trk').innerHTML = '<div class="empty">עוד אין תוכנית. הוסף לימוד במסך "היום".</div>'; return; }
    if (trackMode === 'week') trackWeek(); else if (trackMode === 'month') trackMonth(); else if (trackMode === 'score') trackScore(); else trackSums();
  }
  function navRow(title, canNext) { return '<div class="navrow"><button id="tPrev" aria-label="קודם">›</button><div class="ttl">' + esc(title) + '</div><button id="tNext" aria-label="הבא"' + (canNext ? '' : ' disabled') + '>‹</button></div>'; }
  function bindNav() { $('tPrev').onclick = function () { trackOff--; renderTrack(); focusSel('#tPrev'); }; $('tNext').onclick = function () { if (trackOff < 0) { trackOff++; renderTrack(); focusSel(trackOff < 0 ? '#tNext' : '#tPrev'); } }; }
  function streak(it) {
    var n = 0, d = new Date();
    for (var k = 0; k < 400; k++, d = H.addDays(d, -1)) {
      if (it.created && H.iso(d) < it.created) break; if (!onDay(it, d)) continue;
      var s = getMark(H.iso(d), it.id); if (s === 1 || s === 2) n++; else if (k === 0) continue; else break;
    }
    return n;
  }
  function trackWeek() {
    var now = new Date(), tds = H.iso(now), from = H.addDays(now, -now.getDay() + 7 * trackOff), to = H.addDays(from, 6);
    var title = trackOff === 0 ? 'השבוע' : trackOff === -1 ? 'שבוע שעבר' : H.dayLabel(from) + ' – ' + H.dayLabel(to);
    var fixed = S.items.filter(function (it) { return !isM(it); }), occ = S.items.filter(isM);
    var rows = '', pcts = [], sumOf = 0, sumDone = 0, best = 0;
    rows += '<div class="wg-r"><div class="wg-n"></div><div class="wg-c">' + H.DOWS.map(function (x) { return '<span class="hd">' + x + '\'</span>'; }).join('') + '</div><div class="wg-p"></div></div>';
    fixed.forEach(function (it) {
      var c = 0, dn = 0, cells = '';
      for (var i = 0; i < 7; i++) {
        var d = H.addDays(from, i), ds = H.iso(d);
        if (!onDay(it, d)) { cells += '<span class="off"></span>'; continue; }
        if (ds > tds) { cells += '<span></span>'; continue; }
        var s = getMark(ds, it.id); c++; dn += s === 1 ? 1 : s === 2 ? .5 : 0;
        if (s === 1 || s === 2) { sumOf++; if ((S.sums[it.id] || []).some(function (x) { return x.d === ds; })) sumDone++; }
        cells += '<span class="s' + s + (ds === tds ? ' td' : '') + '">' + MARK_TXT[s] + '</span>';
      }
      var p = c ? Math.round(dn / c * 100) : null; if (p != null) pcts.push(p);
      if (trackOff === 0) best = Math.max(best, streak(it));
      rows += '<div class="wg-r"><div class="wg-n">' + esc(it.title) + '</div><div class="wg-c">' + cells + '</div><div class="wg-p">' + pill(p) + '</div></div>';
    });
    var occRows = '';
    occ.forEach(function (it) {
      var n = 0, cells = '';
      for (var i = 0; i < 7; i++) { var ds = H.iso(H.addDays(from, i)), s = ds > tds ? 0 : getMark(ds, it.id), on = s === 1 || s === 2; if (on) n++; cells += '<span class="' + (on ? 's1' : 'off') + '">' + (on ? '✓' : '') + '</span>'; }
      occRows += '<div class="wg-r"><div class="wg-n">' + esc(it.title) + '</div><div class="wg-c">' + cells + '</div><div class="wg-p"><span class="pill">' + n + '</span></div></div>';
    });
    var avg = pcts.length ? Math.round(pcts.reduce(function (a, b) { return a + b; }, 0) / pcts.length) : null;
    var h = navRow(title, trackOff < 0) +
      '<div class="cards3"><div><b>' + (avg == null ? '—' : avg + '%') + '</b><span>ציון השבוע</span></div><div><b>' + (trackOff === 0 ? '🔥 ' + best : '—') + '</b><span>רצף הכי ארוך</span></div><div><b>' + sumDone + '/' + sumOf + '</b><span>סיכומים</span></div></div>' +
      '<div class="wg">' + (fixed.length ? rows : '<div class="sub">אין לימודים קבועים</div>') + '</div>' +
      (occ.length ? '<div class="sec">לימוד מזדמן</div><div class="wg">' + occRows + '</div>' : '') +
      '<div class="sub" style="margin-top:8px">הסימון עצמו – במסך "היום" (אפשר לחזור לימים קודמים בחצים למעלה).</div>';
    $('trk').innerHTML = h; bindNav();
  }
  function trackMonth() {
    if (!trackItem || !itemById(trackItem)) trackItem = S.items[0].id;
    var it = itemById(trackItem), ref = new Date();
    for (var m = 0; m > trackOff; m--) ref = H.addDays(H.monthRange(ref)[0], -1);
    var r = H.monthRange(ref), t = H.today();
    var h = '<div class="fld" style="margin-top:0"><select id="tmSel">' + S.items.map(function (x) { return '<option value="' + x.id + '"' + (x.id === trackItem ? ' selected' : '') + '>' + esc(x.title) + '</option>'; }).join('') + '</select></div>' +
      navRow(H.monthTitle(ref), trackOff < 0) + '<div class="cal">' + H.DOWS.map(function (x) { return '<div class="wd">' + x + '\'</div>'; }).join('');
    for (var i = 0; i < r[0].getDay(); i++) h += '<div></div>';
    var pEnd = trackOff === 0 ? new Date() : r[1];
    for (var d = r[0]; d <= r[1]; d = H.addDays(d, 1)) {
      var ds = H.iso(d), off = !onDay(it, d), s = getMark(ds, it.id), fut = ds > t;
      var p = !off && !fut && !isM(it) ? pctAt(it, d) : null;
      h += '<button class="cd' + (off ? ' off' : '') + (ds === t ? ' td' : '') + (s ? ' s' + s : '') + '"' + (fut ? ' disabled' : ' data-day="' + ds + '"') + '>' + H.gem(H.hd(d).d) + (p != null && !s ? '<small style="color:var(--' + (p >= 90 ? 'green' : p >= 50 ? 'orange' : 'red') + ')">' + p + '%</small>' : (s ? '<small>' + MARK_TXT[s] + '</small>' : '')) + '</button>';
    }
    h += '</div>';
    var pm = pctAt(it, pEnd);
    if (pm != null) h += '<div class="card tip" style="border-right-color:var(--' + (pm >= 90 ? 'green' : pm >= 50 ? 'orange' : 'red') + ')"><b>' + esc(it.title) + ': ' + pm + '%</b><div class="sub">' + tipOf(pm) + '</div></div>';
    h += '<div class="sub">לחיצה על יום – סימון ותיקון של כל הלימודים באותו יום.</div>';
    $('trk').innerHTML = h; bindNav();
    $('tmSel').onchange = function () { trackItem = this.value; renderTrack(); focusSel('#tmSel'); };
    [].forEach.call(document.querySelectorAll('[data-day]'), function (b) { b.onclick = function () { dayEdit(b.getAttribute('data-day')); }; });
  }
  function dayEdit(ds) {
    var d = H.fromIso(ds), list = S.items.filter(function (it) { return onDay(it, d) || getMark(ds, it.id); });
    var h = list.map(function (it) { var s = getMark(ds, it.id); return '<div class="row"><button class="box s' + s + '" data-de="' + it.id + '"><span>' + MARK_TXT[s] + '</span></button><div class="rb"><span class="t"><span class="nm">' + esc(it.title) + '</span></span></div></div>'; }).join('') || '<div class="empty">אין לימוד ביום הזה</div>';
    var q = dayQ(ds);
    var o = sheet(H.fullLabel(d), (q != null ? '<div class="sub">ציון היום: ' + q + '%</div>' : '') + h + '<div class="sub" style="margin-top:8px">לחיצה על הריבוע מחליפה: בוצע ← חלקי ← לא בוצע ← לא סומן</div>', null, function () { render(); });
    [].forEach.call(o.el.querySelectorAll('[data-de]'), function (b) {
      b.onclick = function () { var id = b.getAttribute('data-de'), s = (getMark(ds, id) + 1) % 4; setMark(ds, id, s); b.className = 'box s' + s; b.firstChild.textContent = MARK_TXT[s]; vib(20); };
    });
  }
  function trackScore() {
    var h = '<div class="sub" style="margin:0 4px 6px">לפי מכתב מאליהו: 90% ומעלה – כובש את היעד; 50%–90% – בשדה הקרב; פחות מ־50% – להיערך מחדש.</div>';
    S.items.forEach(function (it) {
      var p = pctAt(it, new Date());
      if (p == null) { h += '<div class="card"><b>' + esc(it.title) + '</b> <span class="tag">' + (isM(it) ? 'מזדמן' : 'אין ימים') + '</span></div>'; return; }
      h += '<div class="card tip" style="border-right-color:var(--' + (p >= 90 ? 'green' : p >= 50 ? 'orange' : 'red') + ')"><div style="display:flex;align-items:center"><b style="flex:1">' + esc(it.title) + '</b>' + pill(p) + '</div><div class="sub">' + tipOf(p) + '</div></div>';
    });
    h += '<div class="sub" style="margin-top:6px">אופן החישוב: ' + ({ month: 'לפי החודש העברי', week: 'לפי השבוע', period30: 'תקופות של 30 יום' })[S.opts.pctMode] + ' (אפשר לשנות בהגדרות). בחודש – שני ימים "חופשיים" לא נספרים.</div>';
    $('trk').innerHTML = h;
  }
  function trackSums() {
    var all = [];
    Object.keys(S.sums).forEach(function (id) { var it = itemById(id); (S.sums[id] || []).forEach(function (x) { all.push({ it: it, x: x }); }); });
    all.sort(function (a, b) { return a.x.d < b.x.d ? 1 : -1; });
    $('trk').innerHTML = all.length ? all.slice(0, 200).map(function (a, i) { return '<button class="card" style="display:block;width:100%;text-align:right" data-sm="' + i + '"><div class="sub">' + esc(a.it ? a.it.title : 'לימוד שנמחק') + ' · ' + esc(H.dayLabel(H.fromIso(a.x.d))) + '</div><div class="sum">' + esc(a.x.t.length > 160 ? a.x.t.slice(0, 160) + '…' : a.x.t) + '</div></button>'; }).join('') :
      '<div class="empty">עוד אין סיכומים. כותבים סיכום בכרטיס של הלימוד (לחיצה על שם הלימוד במסך "היום").</div>';
    [].forEach.call(document.querySelectorAll('[data-sm]'), function (b) { b.onclick = function () { var a = all[+b.getAttribute('data-sm')]; if (a.it) itemCard(a.it, a.x.d); }; });
  }

  /* ================= שעון כולל ================= */
  var kOff = 0;
  function daySes(ds) { return S.k.sessions[ds] || (S.k.sessions[ds] = []); }
  function segM(a, b) { var d = mins(b) - mins(a); return d < 0 ? d + 1440 : d; }
  function dayMin(ds) {
    var K = S.k, m = (K.sessions[ds] || []).reduce(function (a, s) { return a + segM(s[0], s[1]); }, 0);
    if (K.inAt) {
      var td = H.today(), idy = K.inDay || td, yd = H.iso(H.addDays(new Date(), -1));
      if (ds === idy && idy === td) m += segM(K.inAt, tt(nowMin()));
      else if (idy === yd && nowMin() <= mins(K.inAt)) { if (ds === idy) m += segM(K.inAt, tt(nowMin())); }
      else if (ds === idy) m += segM(K.inAt, '24:00');
      else if (ds === td && idy < td) m += nowMin();
      else if (ds > idy && ds < td) m += 1440;
    }
    return m;
  }
  function closeSes(K, now) {   // כמו בתוסף: עד יממה – הכל ביום הכניסה; יותר – מתחלק לפי ימים
    var t = H.hm(now), today = H.iso(now), dk = K.inDay || today;
    function push(d, a, b) { if (a !== b) (K.sessions[d] = K.sessions[d] || []).push([a, b]); }
    var nd = H.addDays(H.fromIso(dk), 1);
    if (dk >= today) push(today, K.inAt, t);
    else if (H.iso(nd) === today && t <= K.inAt) push(dk, K.inAt, t === '00:00' ? '24:00' : t);
    else {
      push(dk, K.inAt, '24:00');
      var d = H.addDays(H.fromIso(dk), 1);
      for (var g = 0; g < 60 && H.iso(d) < today; g++) { push(H.iso(d), '00:00', '24:00'); d = H.addDays(d, 1); }
      push(today, '00:00', t);
    }
    K.inAt = null; K.inDay = null;
  }
  function lastEnd() { var e = null; (S.k.sedarim || []).forEach(function (s) { if (!s || !okT(s[0]) || !okT(s[1])) return; var a = mins(s[0]), b = mins(s[1]); if (b <= a) b += 1440; e = e == null ? b : Math.max(e, b); }); return e; }
  function forgotDue() {
    var e = lastEnd(); if (e == null || !S.k.inAt) return false;
    var off = S.k.inDay && S.k.inDay < H.today() ? 1440 : 0, now = nowMin() + off;
    return mins(S.k.inAt) < e && now >= e + (S.k.remind || 5);
  }
  function scheduleForgot() {
    if (!N || !N.schedule) return;
    try { N.cancel(1); } catch (e) {}
    var e = lastEnd(); if (e == null || !S.k.inAt || mins(S.k.inAt) >= e) return;
    var base = H.fromIso(S.k.inDay || H.today()), at = base.getTime() + (e + (S.k.remind || 5)) * 60000;
    if (at > Date.now()) N.schedule(1, at, 'שכחת לצאת מהכולל?', 'אתה רשום בכולל מאז ' + S.k.inAt + '. לחץ כדי לרשום יציאה.');
  }
  function punch() {
    var K = S.k, now = new Date(), was = !!K.inAt, msg;
    if (!was) { K.inAt = H.hm(now); K.inDay = H.today(); msg = 'נרשמה כניסה לכולל ב־' + K.inAt; }
    else { closeSes(K, now); msg = 'נרשמה יציאה מהכולל ב־' + H.hm(now); try { if (N && N.cancel) N.cancel(1); } catch (e) {} }
    if (!K.firstDay) K.firstDay = H.today();
    K.snooze = null;
    saveNow(); scheduleForgot(); vib(60); toast(msg); renderKollel(); focusSel('#kBig');
    if (S.opts.pray) setTimeout(function () { var o = sheet('תזכורת', '<p style="font-size:1.2rem;font-weight:700;text-align:center;margin:30px 0">' + (was ? 'אל תשכח תפילה אחרי הלימוד' : 'אל תשכח תפילה לפני הלימוד') + '</p>', '<button class="btn pri" data-ok>סגור</button>'); o.el.querySelector('[data-ok]').onclick = function () { closeSheet(o); }; }, 250);
  }
  function renderKollel() {
    setHeader('שעון כולל', null, null, null);
    var K = S.k, kin = !!K.inAt, td = H.today(), now = new Date();
    var ref = now; for (var m = 0; m > kOff; m--) ref = H.addDays(H.monthRange(ref)[0], -1);
    var r = H.monthRange(ref), tot = 0, kd = 0, rows = '';
    for (var d = r[1]; d >= r[0]; d = H.addDays(d, -1)) {
      var ds = H.iso(d); if (ds > td) continue;
      var mm = dayMin(ds), on = K.days[d.getDay()]; tot += mm; if (mm) kd++;
      if (!mm && !on && ds !== td) continue;
      rows += '<button class="kday' + (ds === td ? ' td' : '') + '" data-kd="' + ds + '"><span class="grow">יום ' + H.DOWS[d.getDay()] + '\' ' + H.dayLabel(d) + '</span><span class="h">' + (mm ? hmS(mm) : '—') + '</span><span class="chev">‹</span></button>';
    }
    var avg = kd ? tot / kd : 0, g = K.goal;
    var h = '<button class="kbig ' + (kin ? 'out' : 'in') + '" id="kBig">' + (kin ? '<b>יצאתי מהכולל</b><span>בכולל מאז ' + K.inAt + ' · היום ' + hmS(dayMin(td)) + ' שעות</span>' : '<b>נכנסתי לכולל</b><span>' + (dayMin(td) ? 'היום: ' + hmw(dayMin(td)) : 'לחיצה – רישום כניסה') + '</span>') + '</button>';
    if (!K.goal && K.firstDay && (Date.now() - H.fromIso(K.firstDay)) / 864e5 >= 30 && !K.goalAsked) h += '<button class="btn pri" id="kGoalAsk">עבר חודש – קבע יעד שעות ליום</button>';
    h += navRow(H.monthTitle(ref), kOff < 0) +
      '<div class="stats"><div><b>' + hmS(tot) + '</b><span>סך הכל</span></div><div><b>' + hmS(avg) + '</b><span>ממוצע ליום כולל</span></div><div><b>' + kd + '</b><span>ימים בכולל</span></div><div><b>' + (g ? Math.round(avg / 60 / g * 100) + '%' : '—') + '</b><span>' + (g ? 'עמידה ביעד (' + g + ' ש\')' : 'יעד ייקבע אחרי חודש') + '</span></div></div>' +
      '<div class="card" style="padding:2px 6px;margin-top:8px">' + (rows || '<div class="sub" style="padding:10px">אין עדיין שעות בחודש הזה</div>') + '</div>' +
      '<div class="btns"><button class="btn" id="kRep">דו"ח חודשי</button><button class="btn" id="kSet">הגדרות כולל</button></div>';
    $('main').innerHTML = h;
    $('kBig').onclick = punch;
    $('tPrev').onclick = function () { kOff--; renderKollel(); focusSel('#tPrev'); };
    $('tNext').onclick = function () { if (kOff < 0) { kOff++; renderKollel(); focusSel(kOff < 0 ? '#tNext' : '#tPrev'); } };
    if ($('kGoalAsk')) $('kGoalAsk').onclick = goalSheet;
    $('kRep').onclick = function () { report(ref); };
    $('kSet').onclick = kollelSettings;
    [].forEach.call(document.querySelectorAll('[data-kd]'), function (b) { b.onclick = function () { sessionsEdit(b.getAttribute('data-kd')); }; });
  }
  function sessionsEdit(ds) {
    var o;
    function draw() {
      var arr = S.k.sessions[ds] || [], live = S.k.inAt && (S.k.inDay || H.today()) === ds;
      var h = arr.map(function (s, i) { return '<div class="ses"><input data-i="' + i + '" data-j="0" value="' + s[0] + '" inputmode="numeric"><span class="to">עד</span><input data-i="' + i + '" data-j="1" value="' + s[1] + '" inputmode="numeric"><span class="grow sub" style="margin-right:6px">' + hmS(segM(s[0], s[1])) + '</span><button class="x" data-rm="' + i + '" aria-label="מחק">✕</button></div>'; }).join('');
      if (live) h += '<div class="ses"><input value="' + S.k.inAt + '" disabled><span class="to">–</span><b style="color:var(--green)">בכולל עכשיו</b></div>';
      if (!h) h = '<div class="sub">אין כניסות ויציאות ביום הזה.</div>';
      h += '<button class="btn" id="sAdd">+ הוסף כניסה ויציאה</button><div class="card"><b>סך הכל: ' + hmw(dayMin(ds)) + '</b></div><div class="sub">הקלד שעה במספרים, למשל 930 = 09:30.</div>';
      o.body.innerHTML = h;
      [].forEach.call(o.body.querySelectorAll('input[data-i]'), function (inp) { inp.onchange = function () { var a = S.k.sessions[ds][+inp.getAttribute('data-i')]; a[+inp.getAttribute('data-j')] = inp.value = normT(inp.value); save(); draw(); }; });
      [].forEach.call(o.body.querySelectorAll('[data-rm]'), function (b) { b.onclick = function () { S.k.sessions[ds].splice(+b.getAttribute('data-rm'), 1); if (!S.k.sessions[ds].length) delete S.k.sessions[ds]; save(); draw(); }; });
      $('sAdd').onclick = function () { var sd = S.k.sedarim[0] || ['09:00', '13:00']; daySes(ds).push([sd[0], sd[1]]); save(); draw(); var ins = o.body.querySelectorAll('input[data-i]'); if (ins.length) ins[ins.length - 2].focus(); };
    }
    o = sheet('שעות · ' + H.fullLabel(H.fromIso(ds)), '', null, function () { renderKollel(); });
    draw();
  }
  function kollelSettings() {
    var K = S.k, sed = K.sedarim.map(function (s) { return s.slice(); }), days = K.days.slice(), o;
    function draw() {
      var h = '<div class="sec">שעות הכולל שלי (הסדרים)</div>' + sed.map(function (s, i) { return '<div class="ses"><span style="width:52px">סדר ' + H.gem(i + 1) + '</span><input data-s="' + i + '" data-j="0" value="' + s[0] + '" inputmode="numeric"><span class="to">עד</span><input data-s="' + i + '" data-j="1" value="' + s[1] + '" inputmode="numeric"><span class="grow"></span><button class="x" data-rs="' + i + '">✕</button></div>'; }).join('') +
        '<button class="btn sm" id="ksAdd">+ הוסף סדר</button>' +
        '<div class="sec">ימים בשבוע</div><div class="days">' + H.DOWS.map(function (d, i) { return '<button data-d="' + i + '"' + (days[i] ? ' class="on"' : '') + '>' + d + '\'</button>'; }).join('') + '</div>' +
        '<div class="fld"><label>יעד שעות ליום (ריק = לקבוע אחרי חודש)</label><input id="ksGoal" inputmode="decimal" value="' + (K.goal || '') + '"></div>' +
        '<div class="fld"><label>תזכורת "שכחת לצאת?" – כמה דקות אחרי סוף הכולל</label><input id="ksRem" inputmode="numeric" value="' + (K.remind || 5) + '"></div>' +
        '<button class="sw' + (S.opts.pray ? ' on' : '') + '" id="ksPray"><span class="grow">תזכורת תפילה לפני ואחרי הלימוד</span><i></i></button>';
      o.body.innerHTML = h;
      [].forEach.call(o.body.querySelectorAll('input[data-s]'), function (inp) { inp.onchange = function () { sed[+inp.getAttribute('data-s')][+inp.getAttribute('data-j')] = inp.value = normT(inp.value); }; });
      [].forEach.call(o.body.querySelectorAll('[data-rs]'), function (b) { b.onclick = function () { sed.splice(+b.getAttribute('data-rs'), 1); draw(); }; });
      [].forEach.call(o.body.querySelectorAll('[data-d]'), function (b) { b.onclick = function () { var i = +b.getAttribute('data-d'); days[i] = days[i] ? 0 : 1; b.classList.toggle('on', !!days[i]); }; });
      $('ksAdd').onclick = function () { sed.push(['20:00', '22:00']); draw(); };
      $('ksPray').onclick = function () { this.classList.toggle('on'); };
    }
    o = sheet('הגדרות כולל', '', '<button class="btn pri" id="ksSave">שמור</button>');
    draw();
    $('ksSave').onclick = function () {
      K.sedarim = sed; K.days = days; var g = parseFloat($('ksGoal').value); K.goal = g > 0 ? g : null; K.remind = Math.max(1, parseInt($('ksRem').value, 10) || 5);
      S.opts.pray = $('ksPray').classList.contains('on'); saveNow(); scheduleForgot(); closeSheet(o); renderKollel(); toast('ההגדרות נשמרו');
    };
  }
  function goalSheet() {
    var t = 0, n = 0; Object.keys(S.k.sessions).forEach(function (ds) { var m = dayMin(ds); if (m) { t += m; n++; } }); var a = n ? t / n : 0;
    var o = sheet('יעד שעות', '<p>עבר חודש של מעקב. הממוצע שלך בימי הכולל: <b>' + hmw(a) + '</b>.</p><p>כדי להילחם במקום שבו אפשר לנצח, מוצע יעד קרוב לממוצע:</p><div class="fld"><label>שעות ביום</label><input id="gV" inputmode="decimal" value="' + (Math.round(a / 60 * 2) / 2) + '"></div>',
      '<div class="btns"><button class="btn pri" id="gOk">קבע יעד</button><button class="btn" id="gLater">אחר כך</button></div>');
    $('gOk').onclick = function () { S.k.goal = parseFloat($('gV').value) || null; S.k.goalAsked = true; save(); closeSheet(o); renderKollel(); toast('היעד נקבע'); };
    $('gLater').onclick = function () { S.k.goalAsked = true; save(); closeSheet(o); renderKollel(); };
  }
  function report(ref) {
    var r = H.monthRange(ref), rows = '', txt = [], tot = 0;
    for (var d = r[0]; d <= r[1] && d <= new Date(); d = H.addDays(d, 1)) {
      var ds = H.iso(d), s = S.k.sessions[ds] || [], m = dayMin(ds); if (!m) continue; tot += m;
      var se = s.map(function (x) { return x[0] + '–' + x[1]; }).join(', ') + (S.k.inAt && S.k.inDay === ds ? (s.length ? ', ' : '') + S.k.inAt + '–עכשיו' : '');
      rows += '<tr><td>' + H.DOWS[d.getDay()] + '\' ' + H.dayLabel(d) + '<br><span class="sub">' + d.getDate() + '/' + (d.getMonth() + 1) + '</span></td><td>' + se + '</td><td>' + hmS(m) + '</td></tr>';
      txt.push('יום ' + H.DOWS[d.getDay()] + '\' ' + H.dayLabel(d) + ' (' + d.getDate() + '/' + (d.getMonth() + 1) + '): ' + se + ' = ' + hmS(m));
    }
    var title = 'דו"ח שעות כולל – ' + H.monthTitle(ref);
    var o = sheet('דו"ח חודשי', '<b>' + esc(title) + '</b><div class="sub">סך הכל: ' + hmw(tot) + '</div><table class="rep"><tr><th>יום</th><th>כניסה ויציאה</th><th>שעות</th></tr>' + rows + '<tr><th colspan="2">סך הכל</th><th>' + hmS(tot) + '</th></tr></table>', '<button class="btn pri" id="rpS">שתף / העתק</button>');
    $('rpS').onclick = function () { share(title + '\n' + txt.join('\n') + '\nסך הכל: ' + hmS(tot) + ' שעות\n\nשם: ____________   חתימה: ____________'); };
  }
  function showForgot() {
    if (stack.some(function (s) { return s.forgot; })) return;
    var e = tt(lastEnd() || 0);
    var o = sheet('שכחת לצאת?', '<p>אתה רשום בכולל מאז ' + S.k.inAt + ', והכולל הסתיים ב־' + e + '.</p><div class="fld"><label>מתי יצאת?</label><input id="fgV" inputmode="numeric" value="' + e + '"></div>',
      '<div class="btns"><button class="btn pri" id="fgSave">שמור יציאה</button><button class="btn" id="fgStay">עדיין בכולל</button></div>');
    o.forgot = true;
    $('fgStay').onclick = function () { S.k.snooze = H.today(); save(); closeSheet(o); };
    $('fgSave').onclick = function () { var v = normT($('fgV').value); if (S.k.inAt && v !== S.k.inAt) daySes(S.k.inDay || H.today()).push([S.k.inAt, v]); S.k.inAt = null; S.k.inDay = null; saveNow(); try { if (N && N.cancel) N.cancel(1); } catch (x) {} closeSheet(o); if (view === 'kollel') renderKollel(); toast('נשמרה יציאה ב־' + v); };
  }
  function checkForgot() { if (S.k.inAt && S.k.snooze !== H.today() && forgotDue()) showForgot(); }

  /* ================= עוד: התוכנית, הגדרות, גיבוי ================= */
  function renderMore() {
    setHeader('עוד', null, null, null);
    var h = '<div class="sec">התוכנית שלי</div><div class="card lst" style="padding:0 4px">' +
      (S.items.map(function (it, i) { return '<div class="li"><span class="grow"><b>' + esc(it.title) + '</b><span class="sub">' + esc(catLabel(it)) + (it.plan ? ' · ' + esc(it.plan) : '') + ' · ' + daysTxt(it.days) + '</span></span>' +
        '<button class="btn sm in" data-up="' + i + '" aria-label="למעלה"' + (i ? '' : ' disabled') + '>▲</button><button class="btn sm in" data-ed="' + i + '" style="margin-right:4px">✎</button></div>'; }).join('') || '<div class="li sub">אין עדיין לימודים</div>') + '</div>' +
      '<div class="btns"><button class="btn pri" id="mAdd">+ לימוד</button><button class="btn" id="mPers">+ קניין אישי</button></div>' +
      '<div class="sec">הגדרות</div><div class="card lst" style="padding:0 4px">' +
      '<button id="mPct"><span class="grow"><b>אופן חישוב האחוזים</b><span class="sub">' + ({ month: 'לפי החודש העברי', week: 'לפי השבוע', period30: 'תקופות של 30 יום' })[S.opts.pctMode] + '</span></span><span class="chev">‹</span></button>' +
      '<button id="mFs"><span class="grow"><b>גודל הטקסט</b><span class="sub">' + ({ 14: 'קטן', 16: 'רגיל', 18: 'גדול' })[S.opts.fs || 16] + '</span></span><span class="chev">‹</span></button>' +
      '<button class="sw' + (S.opts.dark ? ' on' : '') + '" id="mDark"><span class="grow"><b>מצב כהה</b></span><i></i></button></div>' +
      '<div class="sec">גיבוי</div><div class="card lst" style="padding:0 4px"><button id="mExp"><span class="grow"><b>גיבוי הנתונים</b><span class="sub">שליחה לעצמך בוואטסאפ / מייל / קובץ</span></span><span class="chev">‹</span></button>' +
      '<button id="mImp"><span class="grow"><b>שחזור מגיבוי</b><span class="sub">הדבקת הגיבוי ששמרת</span></span><span class="chev">‹</span></button></div>' +
      '<div class="sec">אודות</div><div class="card sub">הספקים – תוכנית לימוד יומית ומעקב הרגלים, ברוח הדברים במכתב מאליהו. עובד בלי אינטרנט.<br>נוצר על ידי האלפסי, עיה"ק טבריה תובב"א.<br>לוחות הלימוד מבוססים על @hebcal/learning (BSD-2).<br><br>מקשים: חצים – מעבר, OK – בחירה, חזור – סגירה. 1–4 – מעבר בין המסכים.</div>';
    $('main').innerHTML = h;
    [].forEach.call(document.querySelectorAll('[data-ed]'), function (b) { b.onclick = function () { editItem(S.items[+b.getAttribute('data-ed')]); }; });
    [].forEach.call(document.querySelectorAll('[data-up]'), function (b) { b.onclick = function () { var i = +b.getAttribute('data-up'); if (!i) return; var x = S.items.splice(i, 1)[0]; S.items.splice(i - 1, 0, x); save(); renderMore(); focusSel('[data-up="' + (i - 1) + '"]') || focusSel('[data-ed="' + (i - 1) + '"]'); }; });
    $('mAdd').onclick = function () { wizard(); };
    $('mPers').onclick = function () { personalForm(); };
    $('mPct').onclick = pctSheet;
    $('mFs').onclick = function () { var o = choose('גודל הטקסט', [['14', 'קטן'], ['16', 'רגיל'], ['18', 'גדול']], String(S.opts.fs || 16), function (v) { S.opts.fs = +v; document.documentElement.style.fontSize = v + 'px'; saveNow(); renderMore(); }); };
    $('mDark').onclick = function () { S.opts.dark = !S.opts.dark; document.documentElement.classList.toggle('dark', S.opts.dark); try { if (N && N.setDark) N.setDark(S.opts.dark); } catch (e) {} saveNow(); renderMore(); focusSel('#mDark'); };
    $('mExp').onclick = function () { saveNow(); share('גיבוי הספקים ' + H.today() + '\n' + JSON.stringify(S)); };
    $('mImp').onclick = importSheet;
  }
  function daysTxt(w) { w = w || [1, 1, 1, 1, 1, 0, 0]; var n = w.filter(Boolean).length; if (n === 7) return 'כל יום'; if (w.join() === '1,1,1,1,1,0,0') return 'א׳–ה׳'; if (w.join() === '1,1,1,1,1,1,0') return 'א׳–ו׳'; return w.map(function (x, i) { return x ? H.DOWS[i] : ''; }).filter(Boolean).join(','); }
  function choose(title, opts, cur, cb) {
    var o = sheet(title, '<div class="radio">' + opts.map(function (x) { return '<button data-v="' + esc(x[0]) + '"' + (x[0] === cur ? ' class="on"' : '') + '>' + esc(x[1]) + '</button>'; }).join('') + '</div>');
    [].forEach.call(o.el.querySelectorAll('[data-v]'), function (b) { b.onclick = function () { closeSheet(o); cb(b.getAttribute('data-v')); }; });
    return o;
  }
  function pctSheet() {
    choose('אופן חישוב האחוזים', [['month', 'לפי החודש העברי (מומלץ)'], ['week', 'לפי השבוע (מיום ראשון)'], ['period30', 'תקופות של 30 יום מהיום']], S.opts.pctMode, function (v) { S.opts.pctMode = v; if (v === 'period30') S.opts.pctStart = H.today(); saveNow(); renderMore(); });
  }
  function importSheet() {
    var o = sheet('שחזור מגיבוי', '<div class="sub">הדבק כאן את כל הטקסט של הגיבוי. הנתונים הנוכחיים יוחלפו.</div><div class="fld"><textarea id="imT" style="min-height:180px"></textarea></div>', '<button class="btn pri" id="imOk">שחזר</button>');
    $('imOk').onclick = function () {
      var t = $('imT').value, i = t.indexOf('{'); var obj;
      try { obj = JSON.parse(t.slice(i)); } catch (e) { toast('הטקסט לא נראה כמו גיבוי תקין'); return; }
      if (!obj || !Array.isArray(obj.items)) { toast('הגיבוי לא תקין'); return; }
      ask('שחזור', 'להחליף את כל הנתונים בגיבוי?', 'החלף', 'ביטול').then(function (y) {
        if (!y) return; S.items = obj.items; S.hist = obj.hist || {}; S.sums = obj.sums || {}; if (obj.opts) S.opts = obj.opts; if (obj.k) S.k = obj.k;
        saveNow(); closeAll(); document.documentElement.classList.toggle('dark', !!S.opts.dark); go('today'); toast('השחזור הושלם');
      });
    };
  }

  /* ================= בניית לימוד (שלב אחרי שלב) ================= */
  function wizard(edit) {
    var w = edit ? { c: edit.c, n: edit.n, plan: edit.plan, ex: JSON.parse(JSON.stringify(edit.ex || {})), days: (edit.days || [1, 1, 1, 1, 1, 0, 0]).slice(), t: edit.t || 'k', title: edit.title, step: 4, edit: edit }
      : { c: null, n: null, plan: null, ex: {}, days: [1, 1, 1, 1, 1, 0, 0], t: 'k', step: 1 };
    if (edit) { var cur0 = P.seqIndex(edit, H.today(), S.hist); w.ex.si = cur0 == null ? 0 : cur0; w.siTouched = false; }
    var o = sheet(edit ? 'עריכת לימוד' : 'לימוד חדש', '', '<div class="btns"><button class="btn" id="wzBack">חזרה</button><button class="btn pri" id="wzNext">המשך</button></div>');
    function step() {
      var h = '', C = w.c && P.cat(w.c), B = C && P.bookOf(w.c, w.n);
      $('wzBack').style.visibility = w.step > 1 && !(w.edit && w.step === 4) ? 'visible' : 'hidden';
      $('wzNext').style.display = w.step === 4 ? '' : 'none';
      $('wzNext').textContent = w.edit ? 'שמור' : 'הוסף לתוכנית';
      if (w.step === 1) {
        h = '<div class="sec" style="margin-top:0">מה רוצים ללמוד?</div><div class="card lst" style="padding:0 4px">' + P.CATS.map(function (c) { return '<button data-c="' + esc(c.c) + '"><span class="grow"><b>' + esc(c.label) + '</b><span class="sub">' + esc(c.desc) + '</span></span><span class="chev">‹</span></button>'; }).join('') +
          '<button data-pers><span class="grow"><b>קניין אישי</b><span class="sub">כל דבר אחר – שם חופשי</span></span><span class="chev">‹</span></button></div>';
      } else if (w.step === 2) {
        h = '<div class="sec" style="margin-top:0">' + esc(C.label) + ' – איזה ספר?</div><div class="card lst" style="padding:0 4px">' + C.books.map(function (b) { return '<button data-n="' + esc(b.n) + '"><span class="grow"><b>' + esc(b.n) + '</b></span><span class="chev">‹</span></button>'; }).join('') + '</div>';
      } else if (w.step === 3) {
        h = '<div class="sec" style="margin-top:0">' + esc(w.n) + ' – איך ללמוד?</div><div class="radio">' + B.p.map(function (p) { return '<button data-p="' + esc(p) + '"' + (p === w.plan ? ' class="on"' : '') + '>' + esc(p) + '</button>'; }).join('') + '</div>';
      } else {
        h = '<div class="card"><b>' + esc(w.n) + '</b><div class="sub">' + esc(w.plan) + '</div><button class="btn sm" id="wzPlan">שנה אופן לימוד</button></div>';
        P.fields(w.c, w.n, w.plan).forEach(function (f) {
          var v = w.ex[f.k];
          if (f.k === 'mins') h += '<div class="fld"><label>' + f.l + '</label><input data-f="mins" inputmode="numeric" value="' + (v || 20) + '"></div>';
          else if (f.k === 'perday') h += '<div class="fld"><label>' + f.l + '</label><input data-f="perday" inputmode="numeric" value="' + (v || 1) + '"></div>';
          else {
            var opts = f.o || (f.k === 'tbook' ? P.NACH.map(function (x) { return x[0]; }) : []);
            if (v == null || opts.indexOf(v) < 0) v = opts[0];
            w.ex[f.k] = v;
            h += '<div class="fld"><label>' + f.l + '</label><select data-f="' + f.k + '">' + opts.map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div>';
          }
        });
        var tmp = { id: 'tmp', c: w.c, n: w.n, plan: w.plan, ex: w.ex, days: w.days, t: w.t }, L = P.units(tmp);
        if (L.length) {
          var si = Math.min(w.ex.si || 0, L.length - 1);
          h += '<div class="fld"><label>' + (w.edit ? 'איפה אני אוחז היום' : 'מאיפה להתחיל') + '</label><select id="wzStart">' + L.map(function (u, i) { return '<option value="' + i + '"' + (i === si ? ' selected' : '') + '>' + esc(u.t) + '</option>'; }).join('') + '</select></div>';
        }
        var sp = P.spec(tmp);
        h += '<div class="fld"><label>ימים בשבוע</label><div class="days">' + H.DOWS.map(function (d, i) { return '<button data-d="' + i + '"' + (w.days[i] ? ' class="on"' : '') + '>' + d + '\'</button>'; }).join('') + '</div></div>';
        h += '<div class="fld"><label>סוג</label><div class="seg"><button data-t="k"' + (w.t === 'k' ? ' class="on"' : '') + '>קבוע</button><button data-t="m"' + (w.t === 'm' ? ' class="on"' : '') + '>מזדמן</button></div><div class="sub">' + (w.t === 'm' ? 'מזדמן – בלי ציון; ' + (sp.type === 'seq' ? 'ממשיך רק אחרי שסימנת "בוצע".' : 'נספר רק מה שסימנת.') : 'קבוע – נכנס לציון ולאחוזים' + (sp.type === 'seq' ? '; ההספק מתקדם כל יום לימוד.' : '.')) + '</div></div>';
        h += '<div class="fld"><label>שם הלימוד (לא חובה)</label><input id="wzTitle" value="' + esc(w.title || '') + '" placeholder="' + esc(defTitle(w)) + '"></div>';
        if (!w.edit) h += '<div class="fld"><label>מתי מתחילים?</label><div class="seg"><button data-st="t"' + (w.start !== 'm' ? ' class="on"' : '') + '>מהיום</button><button data-st="m"' + (w.start === 'm' ? ' class="on"' : '') + '>ממחר</button></div></div>';
      }
      o.body.innerHTML = h; o.body.scrollTop = 0;
      bind(); focusFirst();
    }
    function bind() {
      [].forEach.call(o.body.querySelectorAll('[data-c]'), function (b) { b.onclick = function () { w.c = b.getAttribute('data-c'); var C = P.cat(w.c); w.ex = {}; if (C.books.length === 1) { w.n = C.books[0].n; w.step = 3; } else w.step = 2; step(); }; });
      var pers = o.body.querySelector('[data-pers]'); if (pers) pers.onclick = function () { closeSheet(o); personalForm(); };
      [].forEach.call(o.body.querySelectorAll('[data-n]'), function (b) { b.onclick = function () { w.n = b.getAttribute('data-n'); w.ex = {}; w.step = 3; step(); }; });
      [].forEach.call(o.body.querySelectorAll('[data-p]'), function (b) { b.onclick = function () { if (w.plan !== b.getAttribute('data-p')) { w.ex.si = 0; w.siTouched = true; } w.plan = b.getAttribute('data-p'); w.step = 4; step(); }; });
      [].forEach.call(o.body.querySelectorAll('[data-f]'), function (e) { e.onchange = function () { var k = e.getAttribute('data-f'); w.ex[k] = (k === 'mins' || k === 'perday') ? Math.max(1, parseInt(e.value, 10) || 1) : e.value; if (k !== 'mins') { w.ex.si = 0; w.siTouched = true; step(); focusSel('[data-f="' + k + '"]'); } }; });
      if ($('wzStart')) $('wzStart').onchange = function () { w.ex.si = +this.value; w.siTouched = true; };
      [].forEach.call(o.body.querySelectorAll('[data-d]'), function (b) { b.onclick = function () { var i = +b.getAttribute('data-d'); w.days[i] = w.days[i] ? 0 : 1; b.classList.toggle('on', !!w.days[i]); }; });
      [].forEach.call(o.body.querySelectorAll('[data-t]'), function (b) { b.onclick = function () { w.t = b.getAttribute('data-t'); keepTitle(); step(); focusSel('[data-t="' + w.t + '"]'); }; });
      [].forEach.call(o.body.querySelectorAll('[data-st]'), function (b) { b.onclick = function () { w.start = b.getAttribute('data-st'); [].forEach.call(o.body.querySelectorAll('[data-st]'), function (x) { x.classList.toggle('on', x === b); }); }; });
      if ($('wzPlan')) $('wzPlan').onclick = function () { keepTitle(); w.step = 3; step(); };
    }
    function keepTitle() { var t = $('wzTitle'); if (t) w.title = t.value.trim(); }
    $('wzBack').onclick = function () { keepTitle(); if (w.step === 4) w.step = 3; else if (w.step === 3) w.step = P.cat(w.c).books.length > 1 ? 2 : 1; else w.step = 1; step(); };
    $('wzNext').onclick = function () {
      keepTitle();
      if (!w.days.some(Boolean)) { toast('בחר לפחות יום אחד'); return; }
      var mi = o.body.querySelector('[data-f="mins"]'); if (mi) w.ex.mins = Math.max(1, parseInt(mi.value, 10) || 20);
      var pd = o.body.querySelector('[data-f="perday"]'); if (pd) w.ex.perday = Math.max(1, parseInt(pd.value, 10) || 1);
      var it = w.edit || { id: uid() };
      var changed = w.edit && w.siTouched;
      it.c = w.c; it.n = w.n; it.plan = w.plan; it.ex = w.ex; it.days = w.days; it.t = w.t; it.title = w.title || defTitle(w); it.mins = w.ex.mins;
      if (!w.edit) {
        it.created = w.start === 'm' ? H.iso(H.addDays(new Date(), 1)) : H.today();
        it.base = { d: it.created, i: w.ex.si || 0 };
        S.items.push(it);
      } else if (changed) { it.base = { d: H.today(), i: w.ex.si || 0 }; }
      save(); closeSheet(o);
      if (!w.edit) { viewDs = H.today(); go('today'); toast(w.start === 'm' ? 'נוסף – מתחיל מחר' : P.activeOn(it, new Date()) ? 'נוסף לתוכנית' : 'נוסף – היום הוא לא מימי הלימוד שלו'); } else { render(); toast('נשמר'); }
    };
    step();
  }
  function defTitle(w) {
    var ex = w.ex || {};
    if (w.c === 'גמרא') return (w.n === 'תלמוד ירושלמי' ? 'ירושלמי' : (/התוכנית העולמית/.test(w.plan || '') ? (/עמוד/.test(w.plan) ? 'עמוד יומי' : 'דף יומי') : 'גמרא ' + (ex.mas || 'ברכות')));
    if (w.c === 'משנה') return /התוכנית העולמית/.test(w.plan || '') ? (/פרק/.test(w.plan) ? 'פרק יומי במשנה' : 'משנה יומית') : 'משנה ' + (ex.mas || 'ברכות');
    if (w.c === 'פרשת השבוע') return 'חומש' + (ex.comm ? ' – ' + ex.comm : ' – רש"י');
    if (w.c === 'תנ"ך') return /נ"ך יומי/.test(w.plan || '') ? 'נ"ך יומי' : 'נביאים וכתובים';
    if (w.n === 'שולחן ערוך') return 'שולחן ערוך' + (ex.chelek && !/הדף היומי/.test(w.plan || '') ? ' ' + ex.chelek : '');
    return w.n || '';
  }
  function editItem(it) { if (it.personal) personalForm(it); else wizard(it); }
  function personalForm(edit) {
    var it = edit || { id: uid(), personal: true, days: [1, 1, 1, 1, 1, 0, 0], t: 'k' }, days = (it.days || [1, 1, 1, 1, 1, 0, 0]).slice(), t = it.t || 'k';
    var o = sheet(edit ? 'עריכת קניין אישי' : 'קניין אישי', '<div class="fld"><label>שם</label><input id="pfN" value="' + esc(it.title || '') + '" placeholder="לדוגמה: חזרה על הדף, שיעור, חסד"></div>' +
      '<div class="fld"><label>פירוט / הספק (לא חובה)</label><input id="pfNote" value="' + esc(it.note || '') + '" placeholder="לדוגמה: פרק אחד"></div>' +
      '<div class="fld"><label>דקות ביום (לא חובה)</label><input id="pfM" inputmode="numeric" value="' + (it.mins || '') + '"></div>' +
      '<div class="fld"><label>ימים בשבוע</label><div class="days">' + H.DOWS.map(function (d, i) { return '<button data-d="' + i + '"' + (days[i] ? ' class="on"' : '') + '>' + d + '\'</button>'; }).join('') + '</div></div>' +
      '<div class="fld"><label>סוג</label><div class="seg"><button data-t="k"' + (t === 'k' ? ' class="on"' : '') + '>קבוע</button><button data-t="m"' + (t === 'm' ? ' class="on"' : '') + '>מזדמן</button></div></div>',
      '<button class="btn pri" id="pfOk">' + (edit ? 'שמור' : 'הוסף') + '</button>');
    [].forEach.call(o.el.querySelectorAll('[data-d]'), function (b) { b.onclick = function () { var i = +b.getAttribute('data-d'); days[i] = days[i] ? 0 : 1; b.classList.toggle('on', !!days[i]); }; });
    [].forEach.call(o.el.querySelectorAll('[data-t]'), function (b) { b.onclick = function () { t = b.getAttribute('data-t'); [].forEach.call(o.el.querySelectorAll('[data-t]'), function (x) { x.classList.toggle('on', x === b); }); }; });
    $('pfOk').onclick = function () {
      var n = $('pfN').value.trim(); if (!n) { toast('כתוב שם'); $('pfN').focus(); return; }
      if (!days.some(Boolean)) { toast('בחר לפחות יום אחד'); return; }
      it.title = n; it.note = $('pfNote').value.trim(); it.mins = parseInt($('pfM').value, 10) || null; it.days = days; it.t = t;
      if (!edit) { it.created = H.today(); S.items.push(it); }
      save(); closeSheet(o); if (!edit) { viewDs = H.today(); go('today'); } else render(); toast('נשמר');
    };
  }

  /* ================= מקשים (חצים / OK / חזור / מספרים) ================= */
  var kbMode = false;
  function root() { return stack.length ? stack[stack.length - 1].el : document.body; }
  function visible(el) { if (el.disabled) return false; var r = el.getBoundingClientRect(); if (!r.width || !r.height) return false; var cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none'; }
  function focusables() {
    var sel = 'button, select, input, textarea, [tabindex="0"]', R = root();
    return [].filter.call(R.querySelectorAll(sel), function (el) { if (!stack.length && (el.closest('#sheets'))) return false; return visible(el); });
  }
  function focusFirst() {
    if (!kbMode) return;
    var f = focusables().filter(function (el) { return !el.closest('#nav') && !el.closest('#hdr') && !el.hasAttribute('data-x'); });
    var pick = f.filter(function (el) { return el.hasAttribute('data-mk') || el.id === 'kBig'; })[0] || f[0];
    if (pick) { pick.focus(); scrollInto(pick); }
  }
  function focusSel(s) { if (!kbMode) return false; var e = root().querySelector(s) || document.querySelector(s); if (e && visible(e)) { e.focus(); scrollInto(e); return true; } return false; }
  function scrollInto(el) { try { el.scrollIntoView({ block: 'nearest' }); } catch (e) { el.scrollIntoView(false); } }
  function center(r) { return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function move(dir) {
    var list = focusables(), cur = document.activeElement;
    if (!cur || list.indexOf(cur) < 0) { focusFirst(); if (document.activeElement === cur || !document.activeElement || document.activeElement === document.body) { if (list[0]) list[0].focus(); } return; }
    var a = cur.getBoundingClientRect(), ca = center(a), best = null, bs = 1e9;
    list.forEach(function (el) {
      if (el === cur) return;
      var b = el.getBoundingClientRect(), cb = center(b), dx = cb.x - ca.x, dy = cb.y - ca.y, main, cross;
      if (dir === 'down') { if (b.top < a.bottom - 4 && cb.y <= ca.y + 4) return; main = dy; cross = Math.abs(dx); }
      else if (dir === 'up') { if (b.bottom > a.top + 4 && cb.y >= ca.y - 4) return; main = -dy; cross = Math.abs(dx); }
      else if (dir === 'left') { if (cb.x >= ca.x - 4 || Math.abs(dy) > Math.max(a.height, b.height)) return; main = -dx; cross = Math.abs(dy); }
      else { if (cb.x <= ca.x + 4 || Math.abs(dy) > Math.max(a.height, b.height)) return; main = dx; cross = Math.abs(dy); }
      if (main <= 0) return;
      var score = main + cross * (dir === 'up' || dir === 'down' ? .6 : 2);
      if (score < bs) { bs = score; best = el; }
    });
    if (best) { best.focus(); scrollInto(best); }
    else if (dir === 'down' || dir === 'up') { var sc = stack.length ? stack[stack.length - 1].body : $('main'); if (sc) sc.scrollTop += dir === 'down' ? 80 : -80; }
  }
  /* רשימה נפתחת במקשים: OK פותח רשימה במסך מלא (רשימה רגילה של אנדרואיד לא נפתחת ממקש) */
  function selectSheet(sel) {
    var lbl = sel.closest('.fld') && sel.closest('.fld').querySelector('label'), cur = sel.selectedIndex;
    var o = sheet(lbl ? lbl.textContent : 'בחירה', '<div class="radio">' + [].map.call(sel.options, function (op, i) { return '<button data-oi="' + i + '"' + (i === cur ? ' class="on"' : '') + '>' + esc(op.text) + '</button>'; }).join('') + '</div>', null, function () { setTimeout(function () { if (sel.isConnected !== false) { sel.focus(); scrollInto(sel); } }, 40); });
    o.noRefocus = true;
    [].forEach.call(o.el.querySelectorAll('[data-oi]'), function (b) {
      b.onclick = function () { sel.selectedIndex = +b.getAttribute('data-oi'); closeSheet(o); var ev = document.createEvent('HTMLEvents'); ev.initEvent('change', true, false); sel.dispatchEvent(ev); };
    });
    setTimeout(function () { var on = o.el.querySelector('[data-oi="' + cur + '"]'); if (on) { on.focus(); scrollInto(on); } }, 60);
  }
  function back() {
    if (stack.length) { closeSheet(); return true; }
    if (view !== 'today') { go('today'); return true; }
    if (viewDs !== H.today()) { viewDs = H.today(); renderToday(); focusFirst(); return true; }
    return false;
  }
  document.addEventListener('keydown', function (e) {
    var k = e.key, code = e.keyCode, tag = (document.activeElement && document.activeElement.tagName) || '', typing = tag === 'INPUT' || tag === 'TEXTAREA';
    var dir = k === 'ArrowDown' || code === 40 ? 'down' : k === 'ArrowUp' || code === 38 ? 'up' : k === 'ArrowLeft' || code === 37 ? 'left' : k === 'ArrowRight' || code === 39 ? 'right' : null;
    if (dir) {
      if (!kbMode) { kbMode = true; document.body.classList.add('kb'); }
      var ae = document.activeElement;
      if (typing && (dir === 'left' || dir === 'right') && ae.type !== 'number') return;   // תזוזת הסמן בתוך הטקסט
      if (tag === 'TEXTAREA' && ae.value && ((dir === 'up' && ae.selectionStart > 0) || (dir === 'down' && ae.selectionEnd < ae.value.length))) return;
      e.preventDefault(); move(dir); return;
    }
    if ((k === 'Enter' || code === 13) && tag === 'SELECT') { e.preventDefault(); selectSheet(document.activeElement); return; }
    if ((k === 'Enter' || code === 13) && !typing) {
      var a2 = document.activeElement; if (a2 && a2.getAttribute('tabindex') === '0') { e.preventDefault(); a2.click(); }
      return;
    }
    if ((k === 'Enter' || code === 13) && tag === 'INPUT') { e.preventDefault(); a2 = document.activeElement; a2.blur(); var ch = document.createEvent('HTMLEvents'); ch.initEvent('change', true, false); a2.dispatchEvent(ch); move('down'); return; }
    if ((k === 'Escape' || k === 'Backspace' && !typing) && back()) { e.preventDefault(); return; }
    if (!typing && !stack.length && /^[1-4]$/.test(k)) { go(['today', 'track', 'kollel', 'more'][+k - 1]); e.preventDefault(); }
  });
  document.addEventListener('touchstart', function () { if (kbMode) { kbMode = false; document.body.classList.remove('kb'); } }, { passive: true });

  /* ================= חיבור לאפליקציה (Android) ================= */
  window.App = {
    back: function () { return back(); },
    flush: function () { saveNow(); },
    menu: function () {   // מקש התפריט: כרטיס של הלימוד המסומן, או "עוד"
      var ae = document.activeElement, row = ae && ae.closest && ae.closest('.row');
      if (row && !stack.length && view === 'today') { itemCard(itemById(row.getAttribute('data-id')), viewDs); return; }
      if (!stack.length) go('more');
    },
    resume: function () {
      if (viewDs < H.today() && !stack.length && view === 'today' && lastSeenDay !== H.today()) viewDs = H.today();
      lastSeenDay = H.today(); if (!stack.length) render(); checkForgot();
    },
    openKollel: function () { closeAll(); go('kollel'); checkForgot(); },
    key: function () { if (!kbMode) { kbMode = true; document.body.classList.add('kb'); } }
  };
  var lastSeenDay = H.today();

  /* ================= הפעלה ================= */
  load();
  if (S.opts.dark) document.documentElement.classList.add('dark');
  try { if (N && N.setDark) N.setDark(!!S.opts.dark); } catch (e) {}
  document.documentElement.style.fontSize = (S.opts.fs || 16) + 'px';
  render();
  setInterval(function () {
    if (H.today() !== lastSeenDay) { if (viewDs === lastSeenDay) viewDs = H.today(); lastSeenDay = H.today(); if (!stack.length) render(); }
    else if (view === 'kollel' && !stack.length && S.k.inAt) { var fid = document.activeElement && document.activeElement.id; renderKollel(); if (fid) focusSel('#' + fid); }
    checkForgot();
  }, 60000);
  checkForgot();
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', function () { if (document.hidden) saveNow(); else App.resume(); });
  if (location.hash === '#kollel') go('kollel');
})();
