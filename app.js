/* NOOR – نور · Digitale Gebetsuhr für Echo Show 8 (Silk)
 * Gebetszeiten: AlAdhan API (primär), adhan.js (lokale Offline-Berechnung, MIT)
 * Alle Einstellungen bleiben lokal im Browser (localStorage). Keine Anmeldung, kein Tracking.
 */
(function () {
'use strict';

/* =========================================================
 * 0. Hilfsfunktionen, Speicher, Testuhr
 * ========================================================= */
const VERSION = '1.0.0';
const $ = (s) => document.querySelector(s);
const LS = {
  get(k, d) { try { const v = localStorage.getItem('noor.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('noor.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem('noor.' + k); } catch (e) {} },
  keys(prefix) { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('noor.' + prefix)) out.push(k.slice(5)); } } catch (e) {} return out; }
};
const pad = (n) => String(n).padStart(2, '0');
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const toAr = (s) => String(s).replace(/[0-9]/g, (d) => AR_DIGITS[+d]);

// Testmodus: ?now=2026-12-19T18:22:50%2B01:00&speed=60  (nur für Tests; im Alltag ignorieren)
const QS = new URLSearchParams(location.search);
const REAL_START = Date.now();
let clockOffset = 0, clockSpeed = 1;
if (QS.get('now')) { const t = Date.parse(QS.get('now')); if (!isNaN(t)) clockOffset = t - REAL_START; }
if (QS.get('speed')) { const s = parseFloat(QS.get('speed')); if (s > 0 && s <= 3600) clockSpeed = s; }
const TEST_MODE = clockOffset !== 0 || clockSpeed !== 1;
const nowMs = () => REAL_START + clockOffset + (Date.now() - REAL_START) * clockSpeed;
const now = () => new Date(nowMs());

/* =========================================================
 * 1. Einstellungen
 * ========================================================= */
const DEFAULTS = {
  lang: 'de', name: '', greeting: '',
  city: 'Dinslaken', lat: 51.5622, lon: 6.7432, tz: 'Europe/Berlin',
  source: 'auto',            // auto = AlAdhan + lokaler Fallback | local = nur lokale Berechnung
  method: 'MWL', school: 0, highLat: 'angle',
  offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  hijriAdj: 0,
  adhanOn: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
  muezzin: 'makkah', fajrMuezzin: 'makkah-fajr', customUrl: '', customFajrUrl: '',
  volume: 0.8, fadeIn: true, adhanVisualOnly: false,
  night: 'auto', nightFrom: '22:30', nightTo: '05:00', nightDim: 0.55, nightAfterIsha: 60, nightBeforeFajr: 30,
  ramadan: 'auto', imsakMin: 10,
  verseInterval: 120, showSeconds: true, pixelShift: true,
  wakeLock: true, videoKeepAlive: true, audioKeepAlive: false, nightlyReload: false, autoStartSec: 20
};
function loadSettings() {
  const s = Object.assign({}, DEFAULTS, LS.get('settings', {}));
  s.offsets = Object.assign({}, DEFAULTS.offsets, s.offsets || {});
  s.adhanOn = Object.assign({}, DEFAULTS.adhanOn, s.adhanOn || {});
  return s;
}
let S = loadSettings();
function saveSettings() { LS.set('settings', S); }

/* =========================================================
 * 2. Texte (Deutsch / Arabisch)
 * ========================================================= */
const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const NAMES = {
  fajr: { de: 'Fajr', ar: 'الفجر' }, sunrise: { de: 'Sonnenaufgang', ar: 'الشروق' },
  dhuhr: { de: 'Dhuhr', ar: 'الظهر' }, asr: { de: 'Asr', ar: 'العصر' },
  maghrib: { de: 'Maghrib', ar: 'المغرب' }, isha: { de: 'Isha', ar: 'العشاء' },
  jumuah: { de: 'Dschumʿa', ar: 'الجمعة' }
};
const T = {
  de: {
    next: 'Nächstes Gebet', at: 'um', tomorrow: 'morgen', today: 'heute', in: 'in',
    fajrEnds: 'Fajr-Zeit endet in', sunriseAt: 'Sonnenaufgang',
    suhoor: 'Suhoor endet', iftar: 'Iftar', ramadanDay: 'Ramadan · Tag',
    hello: 'Assalamu alaikum', helloName: 'Assalamu alaikum, ',
    srcAladhan: 'Gebetszeiten: AlAdhan', srcLocal: 'Lokale Berechnung (adhan.js)', srcLocalChosen: 'Lokale Berechnung (gewählt)',
    offline: 'Offline – Ersatzberechnung aktiv', updated: 'aktualisiert', deviation: 'Abweichung zur lokalen Berechnung',
    noData: 'Keine Gebetszeiten verfügbar', tapAudio: 'Tippen, um den Adhan zu aktivieren',
    timeFor: 'Zeit für das Gebet', stop: 'Adhan beenden', play: '▶ Adhan abspielen', close: 'Schließen',
    start: 'Bismillah – zum Starten tippen', startSmall: 'Ein Tippen aktiviert Adhan-Ton, Vollbild und Bildschirm-Wachhalten.',
    awake: 'Wachhalten', translationLoading: 'Deutsche Übersetzung wird geladen …', translationOffline: 'Deutsche Übersetzung erscheint, sobald eine Internetverbindung besteht.',
    sura: 'Sure', verse: 'Vers', verses: 'Verse', trBy: 'Übers. Bubenheim & Elyas',
    hijriSuffix: 'n. H.', adhanOff: 'Adhan aus', test: 'Test'
  },
  ar: {
    next: 'الصلاة القادمة', at: 'الساعة', tomorrow: 'غدًا', today: 'اليوم', in: 'بعد',
    fajrEnds: 'ينتهي وقت الفجر بعد', sunriseAt: 'الشروق',
    suhoor: 'الإمساك', iftar: 'الإفطار', ramadanDay: 'رمضان · اليوم',
    hello: 'السلام عليكم', helloName: 'السلام عليكم يا ',
    srcAladhan: 'المواقيت: AlAdhan', srcLocal: 'حساب محلي (adhan.js)', srcLocalChosen: 'حساب محلي (مختار)',
    offline: 'غير متصل – حساب بديل', updated: 'تحديث', deviation: 'فرق عن الحساب المحلي',
    noData: 'لا تتوفر مواقيت', tapAudio: 'اضغط لتفعيل الأذان',
    timeFor: 'حان وقت صلاة', stop: 'إيقاف الأذان', play: '▶ تشغيل الأذان', close: 'إغلاق',
    start: 'بسم الله – اضغط للبدء', startSmall: 'لمسة واحدة تفعّل صوت الأذان وملء الشاشة وإبقاء الشاشة مضاءة.',
    awake: 'إبقاء الشاشة', translationLoading: '', translationOffline: '',
    sura: 'سورة', verse: 'آية', verses: 'الآيات', trBy: '',
    hijriSuffix: 'هـ', adhanOff: 'الأذان مطفأ', test: 'تجربة'
  }
};
const t = (k) => (T[S.lang] && T[S.lang][k] != null ? T[S.lang][k] : T.de[k]);
const pn = (p, lang) => NAMES[p][lang || S.lang] || NAMES[p].de;

const HIJRI_MONTHS = {
  de: ['Muharram', 'Safar', 'Rabīʿ al-awwal', 'Rabīʿ ath-thānī', 'Dschumādā al-ūlā', 'Dschumādā al-āchira', 'Radschab', 'Schaʿbān', 'Ramadan', 'Schawwāl', 'Dhū l-qaʿda', 'Dhū l-hiddscha'],
  ar: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة']
};

/* =========================================================
 * 3. Zeitzonen-Werkzeuge (unabhängig von der Gerätezeitzone)
 * ========================================================= */
const fmtCache = {};
function zfmt(tz) {
  return fmtCache[tz] || (fmtCache[tz] = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'short'
  }));
}
function zparts(date, tz) {
  const o = {};
  for (const p of zfmt(tz || S.tz).formatToParts(date)) o[p.type] = p.value;
  return { y: +o.year, m: +o.month, d: +o.day, h: (+o.hour) % 24, mi: +o.minute, s: +o.second, wd: o.weekday };
}
const dkey = (y, m, d) => y + '-' + pad(m) + '-' + pad(d);
function addDays(y, m, d, n) { const u = new Date(Date.UTC(y, m - 1, d + n)); return { y: u.getUTCFullYear(), m: u.getUTCMonth() + 1, d: u.getUTCDate() }; }
const hhmm = (date) => { const z = zparts(date); return pad(z.h) + ':' + pad(z.mi); };
function fmtDur(ms, withSec = true) {
  if (ms < 0) ms = 0;
  const tot = Math.floor(ms / 1000), h = Math.floor(tot / 3600), m = Math.floor((tot % 3600) / 60), s = tot % 60;
  if (!withSec) return h + ':' + pad(m);
  return h + ':' + pad(m) + ':' + pad(s);
}

/* =========================================================
 * 4. Berechnungsmethoden
 * ========================================================= */
const METHODS = {
  MWL:       { id: 3,  de: 'Muslim World League (18° / 17°)', ar: 'رابطة العالم الإسلامي', mk: (a) => a.CalculationMethod.MuslimWorldLeague() },
  DIYANET:   { id: 13, de: 'Diyanet / Türkei (18° / 17°, mit Temkin)', ar: 'رئاسة الشؤون الدينية التركية', mk: (a) => a.CalculationMethod.Turkey() },
  ISNA:      { id: 2,  de: 'ISNA Nordamerika (15° / 15°)', ar: 'الجمعية الإسلامية لأمريكا الشمالية', mk: (a) => a.CalculationMethod.NorthAmerica() },
  EGYPT:     { id: 5,  de: 'Ägyptische Behörde (19,5° / 17,5°)', ar: 'الهيئة المصرية العامة للمساحة', mk: (a) => a.CalculationMethod.Egyptian() },
  KARACHI:   { id: 1,  de: 'Universität Karachi (18° / 18°)', ar: 'جامعة العلوم الإسلامية، كراتشي', mk: (a) => a.CalculationMethod.Karachi() },
  UMMALQURA: { id: 4,  de: 'Umm al-Qura, Mekka (18,5° / 90 Min.)', ar: 'أم القرى، مكة المكرمة', mk: (a) => a.CalculationMethod.UmmAlQura() },
  FRANCE:    { id: 12, de: 'UOIF Frankreich (12° / 12°)', ar: 'اتحاد المنظمات الإسلامية في فرنسا', mk: (a) => { const p = a.CalculationMethod.Other(); p.fajrAngle = 12; p.ishaAngle = 12; return p; } },
  KUWAIT:    { id: 9,  de: 'Kuwait (18° / 17,5°)', ar: 'الكويت', mk: (a) => a.CalculationMethod.Kuwait() },
  QATAR:     { id: 10, de: 'Katar (18° / 90 Min.)', ar: 'قطر', mk: (a) => a.CalculationMethod.Qatar() }
};
const HIGHLAT = { angle: { id: 3, de: 'Winkelbasiert (empfohlen)', ar: 'على أساس الزاوية' }, middle: { id: 1, de: 'Mitte der Nacht', ar: 'منتصف الليل' }, seventh: { id: 2, de: 'Ein Siebtel der Nacht', ar: 'سُبع الليل' } };

function localParams() {
  const a = window.adhan;
  const p = (METHODS[S.method] || METHODS.MWL).mk(a);
  p.madhab = S.school === 1 ? a.Madhab.Hanafi : a.Madhab.Shafi;
  p.highLatitudeRule = S.highLat === 'middle' ? a.HighLatitudeRule.MiddleOfTheNight : S.highLat === 'seventh' ? a.HighLatitudeRule.SeventhOfTheNight : a.HighLatitudeRule.TwilightAngle;
  return p;
}
function localTimes(y, m, d) {
  const a = window.adhan;
  if (!a) return null;
  try {
    const pt = new a.PrayerTimes(new a.Coordinates(S.lat, S.lon), new Date(y, m - 1, d, 12, 0, 0), localParams());
    const out = {};
    for (const p of PRAYERS) { const v = pt[p]; if (!(v instanceof Date) || isNaN(v)) return null; out[p] = v.getTime(); }
    return out;
  } catch (e) { console.warn('adhan.js', e); return null; }
}

/* =========================================================
 * 5. AlAdhan-API: Monatsdaten laden und lokal speichern
 * ========================================================= */
const net = { lastOk: 0, lastErr: '', lastTry: 0, failures: 0, inflight: {} };
function paramsKey() { return [(+S.lat).toFixed(4), (+S.lon).toFixed(4), S.method, S.school, S.highLat, S.tz].join('|'); }
function calStore() {
  let c = LS.get('cal', null);
  if (!c || c.key !== paramsKey()) c = { key: paramsKey(), months: {} };
  return c;
}
let CAL = calStore();
function saveCal() {
  const keys = Object.keys(CAL.months).sort();
  while (keys.length > 4) delete CAL.months[keys.shift()];   // höchstens 4 Monate behalten
  LS.set('cal', CAL);
}
async function fetchMonth(y, m) {
  const mk = y + '-' + pad(m);
  if (net.inflight[mk]) return net.inflight[mk];
  const url = 'https://api.aladhan.com/v1/calendar/' + y + '/' + m +
    '?latitude=' + S.lat + '&longitude=' + S.lon + '&method=' + METHODS[S.method].id + '&school=' + S.school +
    '&latitudeAdjustmentMethod=' + HIGHLAT[S.highLat].id + '&timezonestring=' + encodeURIComponent(S.tz) + '&iso8601=true';
  const job = (async () => {
    net.lastTry = Date.now();
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 15000);
    try {
      const r = await fetch(url, { signal: ctrl ? ctrl.signal : undefined, cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      if (j.code !== 200 || !Array.isArray(j.data)) throw new Error('Unerwartete Antwort');
      const days = {};
      for (const e of j.data) {
        const g = e.date.gregorian.date.split('-'); // DD-MM-YYYY
        const k = g[2] + '-' + g[1] + '-' + g[0];
        const tt = {};
        for (const [ours, theirs] of [['fajr', 'Fajr'], ['sunrise', 'Sunrise'], ['dhuhr', 'Dhuhr'], ['asr', 'Asr'], ['maghrib', 'Maghrib'], ['isha', 'Isha']]) {
          const v = Date.parse(String(e.timings[theirs]).split(' ')[0]);
          if (isNaN(v)) throw new Error('Ungültige Zeit ' + theirs);
          tt[ours] = v;
        }
        const h = e.date.hijri;
        days[k] = { t: tt, h: h ? { d: +h.day, m: +h.month.number, y: +h.year } : null };
      }
      if (paramsKey() !== CAL.key) CAL = calStore();
      CAL.months[mk] = { fetchedAt: Date.now(), days };
      saveCal();
      net.lastOk = Date.now(); net.failures = 0; net.lastErr = '';
      invalidate();
      return true;
    } catch (e) {
      net.failures++; net.lastErr = (e && e.name === 'AbortError') ? 'Zeitüberschreitung' : String(e && e.message || e);
      return false;
    } finally { clearTimeout(timer); delete net.inflight[mk]; }
  })();
  net.inflight[mk] = job;
  return job;
}
function monthFresh(y, m) {
  const e = CAL.months[y + '-' + pad(m)];
  return e && (Date.now() - e.fetchedAt) < 7 * 864e5;
}
let nextRetryAt = 0;
async function ensureData(force) {
  if (S.source === 'local') return;
  const z = zparts(now());
  const months = [[z.y, z.m]];
  if (z.d >= 22) { const n = addDays(z.y, z.m, 28, 7); months.push([n.y, n.m]); }
  for (const [y, m] of months) {
    if (!force && monthFresh(y, m)) continue;
    if (!force && Date.now() < nextRetryAt) continue;
    const ok = await fetchMonth(y, m);
    if (!ok) nextRetryAt = Date.now() + Math.min(60, 2 * Math.pow(2, Math.min(net.failures, 5))) * 60000; // 4 … 60 Min.
  }
}

/* =========================================================
 * 6. Tagesdaten (Quelle wählen, Korrekturen anwenden, Hijri)
 * ========================================================= */
let dayMemo = {};
function invalidate() { dayMemo = {}; lastRenderKey = ''; }
function getDay(y, m, d) {
  const k = dkey(y, m, d);
  if (dayMemo[k]) return dayMemo[k];
  const loc = localTimes(y, m, d);
  let raw = null, src = 'none', deviation = 0;
  const month = CAL.months[y + '-' + pad(m)];
  const api = S.source !== 'local' && month && month.days[k];
  if (api) {
    if (loc) for (const p of PRAYERS) deviation = Math.max(deviation, Math.abs(api.t[p] - loc[p]) / 60000);
    if (!loc || deviation <= 15) { raw = api.t; src = 'aladhan'; }
    else { raw = loc; src = 'local-mismatch'; }
  } else if (loc) { raw = loc; src = S.source === 'local' ? 'local-chosen' : 'local'; }
  const times = {};
  if (raw) for (const p of PRAYERS) times[p] = new Date(raw[p] + (+S.offsets[p] || 0) * 60000);
  const res = { key: k, y, m, d, times: raw ? times : null, src, deviation: Math.round(deviation), fetchedAt: month ? month.fetchedAt : 0 };
  dayMemo[k] = res;
  return res;
}
// Hijri-Datum: AlAdhan (falls im Cache), sonst Umm-al-Qura über Intl, sonst arithmetisch. Korrektur ±Tage.
function hijriFor(y, m, d) {
  const s = addDays(y, m, d, +S.hijriAdj || 0);
  const k = dkey(s.y, s.m, s.d);
  const month = CAL.months[s.y + '-' + pad(s.m)];
  if (S.source !== 'local' && month && month.days[k] && month.days[k].h) return Object.assign({ src: 'aladhan' }, month.days[k].h);
  try {
    const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
    const o = {}; for (const p of f.formatToParts(new Date(Date.UTC(s.y, s.m - 1, s.d, 12)))) o[p.type] = p.value;
    const hy = parseInt(o.year || o.relatedYear, 10), hm = parseInt(o.month, 10), hd = parseInt(o.day, 10);
    if (hy > 1300 && hm >= 1 && hm <= 12 && hd >= 1) return { d: hd, m: hm, y: hy, src: 'intl' };
  } catch (e) {}
  return Object.assign({ src: 'arith' }, arithHijri(s.y, s.m, s.d));
}
function arithHijri(y, m, d) { // tabellarischer islamischer Kalender (Näherung)
  const jd = Math.floor((1461 * (y + 4800 + Math.floor((m - 14) / 12))) / 4) + Math.floor((367 * (m - 2 - 12 * Math.floor((m - 14) / 12))) / 12) - Math.floor((3 * Math.floor((y + 4900 + Math.floor((m - 14) / 12)) / 100)) / 4) + d - 32075;
  let l = jd - 1948440 + 10632; const n = Math.floor((l - 1) / 10631); l = l - 10631 * n + 354;
  const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const hm = Math.floor((24 * l) / 709), hd = l - Math.floor((709 * hm) / 24), hy = 30 * n + j - 30;
  return { d: hd, m: hm, y: hy };
}

/* =========================================================
 * 7. Zustand berechnen (nächstes Gebet, Countdown, Ramadan, Nacht)
 * ========================================================= */
function computeState(n) {
  const z = zparts(n);
  const today = getDay(z.y, z.m, z.d);
  const tm = addDays(z.y, z.m, z.d, 1), ys = addDays(z.y, z.m, z.d, -1);
  const tomorrow = getDay(tm.y, tm.m, tm.d);
  const st = { z, today, tomorrow, next: null, current: null, isFriday: z.wd === 'Fri' };
  if (!today.times) return st;
  const nt = n.getTime();
  for (const p of FIVE) if (today.times[p].getTime() > nt) { st.next = { p, t: today.times[p], tomorrow: false }; break; }
  if (!st.next && tomorrow.times) st.next = { p: 'fajr', t: tomorrow.times.fajr, tomorrow: true };
  for (const p of FIVE) if (today.times[p].getTime() <= nt) st.current = p;
  if (!st.current) st.current = 'isha-yesterday';
  st.fajrWindow = today.times.fajr.getTime() <= nt && nt < today.times.sunrise.getTime();
  // Hijri & Ramadan
  st.hijri = hijriFor(z.y, z.m, z.d);
  st.ramadan = S.ramadan === 'on' || (S.ramadan === 'auto' && st.hijri.m === 9);
  if (st.ramadan) {
    const imsakToday = today.times.fajr.getTime() - S.imsakMin * 60000;
    const imsakNext = nt < imsakToday ? imsakToday : (tomorrow.times ? tomorrow.times.fajr.getTime() - S.imsakMin * 60000 : null);
    const iftarNext = nt < today.times.maghrib.getTime() ? today.times.maghrib.getTime() : (tomorrow.times ? tomorrow.times.maghrib.getTime() : null);
    st.suhoor = imsakNext; st.iftar = iftarNext;
  }
  // Nachtmodus
  if (S.night === 'auto') {
    const start = today.times.isha.getTime() + S.nightAfterIsha * 60000;
    const end = today.times.fajr.getTime() - S.nightBeforeFajr * 60000;
    st.night = nt >= start || nt < end;
  } else if (S.night === 'schedule') {
    const cur = z.h * 60 + z.mi;
    const [fh, fm] = S.nightFrom.split(':').map(Number), [th, tmm] = S.nightTo.split(':').map(Number);
    const a = fh * 60 + fm, b = th * 60 + tmm;
    st.night = a <= b ? (cur >= a && cur < b) : (cur >= a || cur < b);
  } else st.night = false;
  return st;
}

/* =========================================================
 * 8. Anzeige
 * ========================================================= */
const BELL = '<svg class="bell{c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>{x}</svg>';
let lastRenderKey = '';
function buildTiles() {
  const box = $('#prayers'); box.innerHTML = '';
  for (const p of PRAYERS) {
    const d = document.createElement('div');
    d.className = 'tile' + (p === 'sunrise' ? ' sun' : '');
    d.id = 'tile-' + p;
    d.innerHTML = '<span class="t-tag l"></span><div class="t-ar ar"></div><div class="t-de"></div><div class="t-time num">--:--</div><div class="t-in num"></div>' + (p === 'sunrise' ? '' : '<span class="bell-wrap"></span>');
    box.appendChild(d);
  }
}
function renderStatic(st) {
  // Kacheln (nur bei Wechsel von Tag/Quelle/Einstellungen neu befüllen)
  const key = [st.today.key, st.today.src, st.next && st.next.p, st.next && st.next.tomorrow, st.current, S.lang, st.isFriday, JSON.stringify(S.adhanOn), S.adhanVisualOnly].join('|');
  if (key === lastRenderKey) return;
  lastRenderKey = key;
  for (const p of PRAYERS) {
    const el = $('#tile-' + p); if (!el) continue;
    const nameKey = p === 'dhuhr' && st.isFriday ? 'jumuah' : p;
    el.querySelector('.t-ar').textContent = NAMES[nameKey].ar;
    el.querySelector('.t-de').textContent = S.lang === 'ar' ? '' : NAMES[nameKey].de;
    el.querySelector('.t-de').style.display = S.lang === 'ar' ? 'none' : '';
    let time = st.today.times ? st.today.times[p] : null;
    let tag = '';
    if (st.next && st.next.tomorrow && p === 'fajr' && st.tomorrow.times) { time = st.tomorrow.times.fajr; tag = t('tomorrow'); }
    el.querySelector('.t-time').textContent = time ? hhmm(time) : '--:--';
    el.querySelector('.t-tag').textContent = tag;
    el.classList.toggle('next', !!(st.next && st.next.p === p));
    el.classList.toggle('current', st.current === p && !(st.next && st.next.p === p));
    const past = st.today.times && !(st.next && st.next.tomorrow && p === 'fajr') && st.today.times[p].getTime() <= nowMs() && st.current !== p;
    el.classList.toggle('past', !!past && !(st.next && st.next.p === p));
    const bw = el.querySelector('.bell-wrap');
    if (bw) {
      const on = S.adhanOn[p] && !S.adhanVisualOnly;
      bw.innerHTML = BELL.replace('{c}', on ? '' : ' off').replace('{x}', on ? '' : '<path d="M4 4l16 16"/>');
    }
  }
}
let lastSecond = -1, lastMinuteKey = '';
function render() {
  const n = now();
  const st = computeState(n);
  window.__noorState = st;
  const z = st.z;
  // Uhr
  $('#hm').innerHTML = pad(z.h) + '<span class="colon">:</span>' + pad(z.mi);
  $('#sec').textContent = S.showSeconds ? pad(z.s) : '';
  // Datum & Gruß (einmal pro Minute)
  const mk = dkey(z.y, z.m, z.d) + S.lang + S.name + S.greeting + S.hijriAdj + st.hijri.src + st.ramadan;
  if (mk !== lastMinuteKey) {
    lastMinuteKey = mk;
    const loc = S.lang === 'ar' ? 'ar' : 'de-DE';
    $('#gregDate').textContent = new Intl.DateTimeFormat(loc, { timeZone: S.tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(n);
    const h = st.hijri;
    $('#hijriDe').textContent = S.lang === 'ar' ? '' : h.d + '. ' + HIJRI_MONTHS.de[h.m - 1] + ' ' + h.y + ' ' + T.de.hijriSuffix;
    $('#hijriAr').textContent = toAr(h.d) + ' ' + HIJRI_MONTHS.ar[h.m - 1] + ' ' + toAr(h.y) + ' هـ';
    $('#greeting').textContent = S.greeting ? S.greeting : (S.name ? t('helloName') + S.name : t('hello'));
    $('#clockSub').textContent = st.ramadan ? t('ramadanDay') + ' ' + (S.lang === 'ar' ? toAr(h.d) : h.d) : (S.city || '');
    document.body.classList.toggle('is-ramadan', !!st.ramadan);
  }
  renderStatic(st);
  // Nächstes Gebet & Countdown
  if (st.next) {
    const np = st.next.p === 'dhuhr' && st.isFriday && !st.next.tomorrow ? 'jumuah' : st.next.p;
    $('#nextLabel').textContent = t('next');
    $('#nextDe').textContent = S.lang === 'ar' ? '' : NAMES[np].de;
    $('#nextDe').style.display = S.lang === 'ar' ? 'none' : '';
    $('#nextAr').textContent = NAMES[np].ar;
    $('#nextAt').textContent = (st.next.tomorrow ? t('tomorrow') + ' ' : '') + t('at') + ' ' + hhmm(st.next.t);
    const left = st.next.t.getTime() - n.getTime();
    $('#countdown').textContent = fmtDur(left);
    $('#countdown').classList.toggle('soon', left < 15 * 60000);
    const tileIn = document.querySelector('.tile.next .t-in'); if (tileIn) tileIn.textContent = t('in') + ' ' + fmtDur(left, false);
    $('#nextExtra').textContent = st.fajrWindow ? t('fajrEnds') + ' ' + fmtDur(st.today.times.sunrise.getTime() - n.getTime()) : '';
  } else {
    $('#nextDe').textContent = t('noData'); $('#nextAr').textContent = ''; $('#countdown').textContent = '--:--:--'; $('#nextAt').textContent = '';
  }
  // Ramadan
  if (st.ramadan) {
    $('#rSuhoorK').textContent = t('suhoor'); $('#rIftarK').textContent = t('iftar');
    $('#rSuhoorV').textContent = st.suhoor ? fmtDur(st.suhoor - n.getTime()) : '--';
    $('#rSuhoorT').textContent = st.suhoor ? hhmm(new Date(st.suhoor)) : '';
    $('#rIftarV').textContent = st.iftar ? fmtDur(st.iftar - n.getTime()) : '--';
    $('#rIftarT').textContent = st.iftar ? hhmm(new Date(st.iftar)) : '';
  }
  // Nacht
  const dimNow = st.night && !adhanState.showing && !$('#settings').classList.contains('show');
  document.documentElement.style.setProperty('--dim', dimNow ? String(Math.max(0, Math.min(0.85, S.nightDim))) : '0');
  document.body.classList.toggle('night', !!st.night);
  // Status (jede Sekunde günstig genug)
  renderStatus(st);
  return st;
}
function renderStatus(st) {
  const parts = [];
  const src = st.today.src;
  const mname = METHODS[S.method] ? (S.method === 'MWL' ? 'MWL' : S.method === 'DIYANET' ? 'Diyanet' : S.method) : S.method;
  if (src === 'aladhan') {
    const at = st.today.fetchedAt ? new Date(st.today.fetchedAt) : null;
    parts.push('<span><span class="dot ok"></span>' + t('srcAladhan') + ' · ' + mname + (S.school === 1 ? ' · Hanafi' : '') + (at ? ' · ' + t('updated') + ' ' + new Intl.DateTimeFormat('de-DE', { timeZone: S.tz, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(at) : '') + '</span>');
    if (st.today.deviation >= 3) parts.push('<span class="warn">' + t('deviation') + ': ' + st.today.deviation + ' Min.</span>');
  } else if (src === 'local-chosen') {
    parts.push('<span><span class="dot ok"></span>' + t('srcLocalChosen') + ' · ' + mname + '</span>');
  } else if (src === 'local' || src === 'local-mismatch') {
    parts.push('<span class="warn"><span class="dot bad"></span>' + (src === 'local-mismatch' ? 'AlAdhan-Daten unplausibel (' + st.today.deviation + ' Min.) – ' + t('srcLocal') : t('offline') + ': ' + t('srcLocal')) + ' · ' + mname + '</span>');
  } else parts.push('<span class="warn">' + t('noData') + '</span>');
  const wl = keep.wakeState;
  parts.push('<span><span class="dot ' + (wl === 'aktiv' ? 'ok' : (S.wakeLock ? 'bad' : '')) + '"></span>' + t('awake') + ': ' + wl + (S.videoKeepAlive ? ' + Video' : '') + '</span>');
  if (TEST_MODE) parts.push('<span class="warn">TESTMODUS (Uhr simuliert)</span>');
  const html = parts.join('');
  if (html !== renderStatus.last) { $('#status').innerHTML = html; renderStatus.last = html; }
}

/* =========================================================
 * 9. Koranverse
 * ========================================================= */
const VERSES = window.NOOR_VERSES || [];
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function versePool(st) {
  let pool = VERSES.filter((v) => v.cat === 'general');
  if (st.isFriday) pool = VERSES.filter((v) => v.cat === 'friday').concat(pool);
  if (st.ramadan) pool = VERSES.filter((v) => v.cat === 'ramadan').concat(pool);
  // tagesabhängig mischen, Sonder-Verse (Freitag/Ramadan) bleiben vorn
  const special = pool.filter((v) => v.cat !== 'general'), gen = pool.filter((v) => v.cat === 'general');
  const seed = parseInt(st.today.key.replace(/-/g, ''), 10);
  const r = seeded(seed);
  for (let i = gen.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [gen[i], gen[j]] = [gen[j], gen[i]]; }
  return special.concat(gen);
}
const trKey = (s, a) => 'tr.de.' + s + ':' + a;
async function fetchTranslation(s, a) {
  const cached = LS.get(trKey(s, a), null); if (cached) return cached;
  const sources = [
    async () => { const r = await fetch('https://api.alquran.cloud/v1/ayah/' + s + ':' + a + '/de.bubenheim'); const j = await r.json(); return j && j.data && j.data.text; },
    async () => { const r = await fetch('https://quranenc.com/api/v1/translation/aya/german_bubenheim/' + s + '/' + a); const j = await r.json(); return j && j.result && j.result.translation; }
  ];
  for (const f of sources) {
    try { const txt = await f(); if (txt && typeof txt === 'string') { const clean = txt.replace(/\s+/g, ' ').trim(); LS.set(trKey(s, a), clean); return clean; } } catch (e) {}
  }
  return null;
}
let verseIdx = -1, verseShownKey = '';
function verseText(v) { return v.ayat.map((x) => x.ar + ' <span class="ayah-mark">﴿' + toAr(x.n) + '﴾</span>').join(' '); }
async function showVerse(st, force) {
  if (!VERSES.length) return;
  const pool = versePool(st);
  const slot = Math.floor(nowMs() / 1000 / Math.max(20, S.verseInterval));
  const idx = slot % pool.length;
  const v = pool[idx];
  const key = v.ref + S.lang;
  if (!force && key === verseShownKey) { maybeFillTranslation(v); return; }
  verseShownKey = key; verseIdx = idx;
  const box = $('#verse');
  box.classList.add('fade');
  await sleep(force ? 0 : 900);
  const len = v.ayat.reduce((n, x) => n + x.ar.length, 0);
  const vs = len < 90 ? 2.15 : len < 140 ? 1.85 : len < 200 ? 1.6 : len < 300 ? 1.35 : 1.15;
  box.style.setProperty('--vs', vs + 'rem');
  box.style.setProperty('--vd', (len < 140 ? 1.2 : len < 230 ? 1.05 : 0.92) + 'rem');
  $('#vAr').innerHTML = verseText(v);
  const range = v.a1 === v.a2 ? v.a1 : v.a1 + '–' + v.a2;
  if (S.lang === 'ar') {
    $('#vRef').innerHTML = '<span class="ar">' + v.nameAr + ' · ' + (v.a1 === v.a2 ? 'الآية ' + toAr(v.a1) : 'الآيات ' + toAr(v.a1) + '–' + toAr(v.a2)) + '</span>';
    $('#vDe').textContent = ''; $('#vDe').style.display = 'none';
  } else {
    $('#vRef').innerHTML = t('sura') + ' ' + v.s + ' · ' + v.nameTr + '<span class="ar">' + v.nameAr + '</span>' + (v.a1 === v.a2 ? t('verse') : t('verses')) + ' ' + range + ' · <span style="text-transform:none;letter-spacing:.04em">' + t('trBy') + '</span>';
    $('#vDe').style.display = '';
    fillTranslation(v);
  }
  box.classList.remove('fade');
}
function fillTranslation(v) {
  const parts = v.ayat.map((x) => LS.get(trKey(v.s, x.n), null));
  if (parts.every(Boolean)) { $('#vDe').textContent = parts.join(' '); $('#vDe').dataset.ok = '1'; return; }
  $('#vDe').dataset.ok = '';
  $('#vDe').textContent = navigator.onLine === false ? t('translationOffline') : t('translationLoading');
  Promise.all(v.ayat.map((x) => fetchTranslation(v.s, x.n))).then((res) => {
    if (verseShownKey !== v.ref + S.lang || S.lang === 'ar') return;
    if (res.every(Boolean)) { $('#vDe').textContent = res.join(' '); $('#vDe').dataset.ok = '1'; }
    else $('#vDe').textContent = t('translationOffline');
  });
}
function maybeFillTranslation(v) { if (S.lang !== 'ar' && !$('#vDe').dataset.ok && Math.random() < 0.02) fillTranslation(v); }
// Hintergrund: alle Übersetzungen nach und nach zwischenspeichern (für Offline-Betrieb)
async function prefetchTranslations() {
  for (const v of VERSES) for (const x of v.ayat) {
    if (LS.get(trKey(v.s, x.n), null)) continue;
    if (navigator.onLine === false) return;
    await fetchTranslation(v.s, x.n);
    await sleep(2500);
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* =========================================================
 * 10. Adhan (Audio)
 * ========================================================= */
const AUDIO_COMMIT = 'c6685adddd50b9dbf996566fe2926c37b863a57b';
const AUDIO_BASES = ['https://cdn.jsdelivr.net/gh/mohsalvi/adhan-audio@' + AUDIO_COMMIT + '/', 'https://raw.githubusercontent.com/mohsalvi/adhan-audio/' + AUDIO_COMMIT + '/'];
const MUEZZINS = [
  { id: 'makkah', de: 'Masjid al-Haram, Mekka', ar: 'المسجد الحرام، مكة', path: 'general/makkah-haram-02.mp3', len: '3:22' },
  { id: 'madinah', de: 'Masjid an-Nabawi, Medina', ar: 'المسجد النبوي، المدينة', path: 'general/madinah-03.mp3', len: '2:51' },
  { id: 'alafasy', de: 'Mishary Rashid Alafasy', ar: 'مشاري راشد العفاسي', path: 'general/mishary-alafasy-01.mp3', len: '4:17' },
  { id: 'abdulbasit', de: 'Abdul Basit Abdus-Samad', ar: 'عبد الباسط عبد الصمد', path: 'general/abdul-basit-abdul-samad-01.mp3', len: '3:58' },
  { id: 'aqsa', de: 'Al-Aqsa, Jerusalem', ar: 'المسجد الأقصى، القدس', path: 'general/al-aqsa-jerusalem-01.mp3', len: '3:45' },
  { id: 'turkey', de: 'Mustafa Özcan (Türkei)', ar: 'مصطفى أوزجان (تركيا)', path: 'general/mustafa-ozcan-turkey-01.mp3', len: '3:58' },
  { id: 'egypt', de: 'Ägypten (traditionell)', ar: 'مصر (تقليدي)', path: 'general/egypt-traditional-02.mp3', len: '3:03' },
  { id: 'qatami', de: 'Nasser al-Qatami', ar: 'ناصر القطامي', path: 'general/nasser-al-qatami-01.mp3', len: '2:12' },
  { id: 'bosnia', de: 'Bosnien', ar: 'البوسنة', path: 'general/bosnia-01.mp3', len: '3:34' },
  { id: 'makkah-fajr', fajr: true, de: 'Fajr-Adhan, Mekka', ar: 'أذان الفجر، مكة', path: 'fajr/makkah-fajr-01.mp3', len: '3:47' },
  { id: 'alafasy-fajr', fajr: true, de: 'Fajr-Adhan, Mishary Alafasy', ar: 'أذان الفجر، العفاسي', path: 'fajr/mishary-alafasy-fajr-01.mp3', len: '4:23' },
  { id: 'zahrani-fajr', fajr: true, de: 'Fajr-Adhan, Mansour az-Zahrani', ar: 'أذان الفجر، منصور الزهراني', path: 'fajr/mansour-al-zahrani-fajr-01.mp3', len: '3:04' }
];
const AUDIO_CACHE = 'noor-audio-v1';
const muezzinById = (id) => MUEZZINS.find((m) => m.id === id);
function audioUrls(id, isFajr) {
  if (id === 'custom') { const u = isFajr ? (S.customFajrUrl || S.customUrl) : S.customUrl; return u ? [u] : []; }
  const m = muezzinById(id) || MUEZZINS[0];
  return AUDIO_BASES.map((b) => b + m.path);
}
function muezzinFor(prayer) {
  if (prayer === 'fajr') return S.fajrMuezzin === 'same' ? S.muezzin : S.fajrMuezzin;
  return S.muezzin;
}
const audioState = { unlocked: false, cached: {}, lastError: '', ctx: null };
async function cacheAudio(id, isFajr) {
  if (!('caches' in window)) return null;
  const urls = audioUrls(id, isFajr);
  try {
    const c = await caches.open(AUDIO_CACHE);
    for (const u of urls) { const hit = await c.match(u); if (hit) { audioState.cached[id] = true; return hit; } }
    for (const u of urls) {
      try {
        const r = await fetch(u, { mode: 'cors' });
        if (r.ok) { await c.put(u, r.clone()); audioState.cached[id] = true; return r; }
      } catch (e) { audioState.lastError = String(e.message || e); }
    }
  } catch (e) { audioState.lastError = String(e.message || e); }
  return null;
}
let currentObjUrl = null;
async function audioSrcFor(id, isFajr) {
  const r = await cacheAudio(id, isFajr);
  if (r) {
    try { const b = await r.blob(); if (currentObjUrl) URL.revokeObjectURL(currentObjUrl); currentObjUrl = URL.createObjectURL(b); return currentObjUrl; } catch (e) {}
  }
  return audioUrls(id, isFajr)[0] || null; // direkt streamen
}
const adhanAudio = new Audio();
adhanAudio.preload = 'auto';
function silentWavUrl() {
  const n = 2205, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 22050, true); v.setUint32(28, 44100, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
const SILENT = silentWavUrl();
async function probeAudio() { // Test, ob Ton ohne Tippen erlaubt ist (z. B. nach Neuladen)
  try { adhanAudio.src = SILENT; adhanAudio.volume = 0.01; await adhanAudio.play(); adhanAudio.pause(); setAudioUnlocked(true); }
  catch (e) { setAudioUnlocked(false); }
}
function setAudioUnlocked(v) { audioState.unlocked = v; document.body.classList.toggle('audio-locked', !v && !S.adhanVisualOnly); }
async function unlockAudio() {
  try {
    if (!audioState.ctx && (window.AudioContext || window.webkitAudioContext)) audioState.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioState.ctx && audioState.ctx.state === 'suspended') await audioState.ctx.resume();
  } catch (e) {}
  if (adhanState.playing) return;
  try { adhanAudio.src = SILENT; adhanAudio.volume = 0.01; await adhanAudio.play(); adhanAudio.pause(); setAudioUnlocked(true); } catch (e) { setAudioUnlocked(false); }
  applyAudioKeepAlive();
}

const adhanState = { showing: false, playing: false, prayer: null, test: false, fadeTimer: null, hideTimer: null, stopTimer: null };
function playedKey(dayKey, p) { return dayKey + ':' + p; }
function markPlayed(k) { const m = LS.get('played', {}); m[k] = Date.now(); const ks = Object.keys(m).sort(); while (ks.length > 30) delete m[ks.shift()]; LS.set('played', m); }
function wasPlayed(k) { return !!LS.get('played', {})[k]; }
function checkAdhan(st) {
  if (!st.today.times) return;
  const nt = nowMs();
  for (const p of FIVE) {
    const tm = st.today.times[p].getTime();
    if (nt >= tm && nt - tm < 120000) {         // 2-Minuten-Fenster (falls ein Tick verspätet ist)
      const k = playedKey(st.today.key, p);
      if (wasPlayed(k)) continue;
      markPlayed(k);
      triggerPrayer(p, st);
    }
  }
}
async function triggerPrayer(p, st, test) {
  const nameKey = p === 'dhuhr' && st && st.isFriday ? 'jumuah' : p;
  adhanState.showing = true; adhanState.prayer = p; adhanState.test = !!test;
  $('#aName').textContent = NAMES[nameKey].ar;
  $('#aDe').textContent = S.lang === 'ar' ? t('timeFor') : t('timeFor') + ' · ' + NAMES[nameKey].de;
  $('#aTime').textContent = hhmm(now());
  $('#aStop').textContent = t('stop');
  $('#aPlay').textContent = t('play');
  $('#aPlay').style.display = 'none';
  $('#adhanOv').classList.add('show');
  clearTimeout(adhanState.hideTimer);
  const wantSound = test || (S.adhanOn[p] && !S.adhanVisualOnly);
  if (!wantSound) { $('#aMuezzin').textContent = t('adhanOff'); adhanState.hideTimer = setTimeout(hideAdhan, 90000); return; }
  const id = muezzinFor(p);
  const m = muezzinById(id);
  $('#aMuezzin').textContent = id === 'custom' ? 'Eigene Audiodatei' : (m ? (S.lang === 'ar' ? m.ar : m.de) : '');
  await startAdhanAudio(id, p === 'fajr', test);
}
async function startAdhanAudio(id, isFajr, test) {
  const src = await audioSrcFor(id, isFajr);
  if (!src) { $('#aMuezzin').textContent = 'Audio nicht verfügbar – bitte Muezzin/URL prüfen'; adhanState.hideTimer = setTimeout(hideAdhan, 120000); return; }
  adhanAudio.src = src;
  adhanAudio.currentTime = 0;
  const target = Math.max(0, Math.min(1, +S.volume));
  adhanAudio.volume = S.fadeIn ? Math.min(target, 0.05) : target;
  try {
    await adhanAudio.play();
    adhanState.playing = true; setAudioUnlocked(true);
    if (S.fadeIn) {
      clearInterval(adhanState.fadeTimer);
      const t0 = Date.now();
      adhanState.fadeTimer = setInterval(() => { const k = Math.min(1, (Date.now() - t0) / 4000); adhanAudio.volume = Math.max(0, Math.min(1, 0.05 + (target - 0.05) * k)); if (k >= 1) clearInterval(adhanState.fadeTimer); }, 100);
    }
    if (test) adhanState.stopTimer = setTimeout(() => stopAdhan(), 25000);
  } catch (e) {
    // Autoplay blockiert: sichtbarer Hinweis + Knopf
    audioState.lastError = 'Autoplay blockiert: ' + (e && e.name);
    setAudioUnlocked(false);
    $('#aPlay').style.display = '';
    adhanState.hideTimer = setTimeout(hideAdhan, 10 * 60000);
  }
}
adhanAudio.addEventListener('ended', () => { adhanState.playing = false; clearTimeout(adhanState.hideTimer); adhanState.hideTimer = setTimeout(hideAdhan, 45000); });
function stopAdhan() { clearInterval(adhanState.fadeTimer); clearTimeout(adhanState.stopTimer); try { adhanAudio.pause(); } catch (e) {} adhanState.playing = false; hideAdhan(); }
function hideAdhan() { $('#adhanOv').classList.remove('show'); adhanState.showing = false; adhanState.playing = false; clearTimeout(adhanState.hideTimer); applyAudioKeepAlive(); }

/* =========================================================
 * 11. Bildschirm wach halten (Wake Lock, Video, Audio, Vollbild)
 * ========================================================= */
const keep = { wl: null, wakeState: 'aus', ka: null, lastVideoT: -1 };
async function requestWakeLock() {
  if (!S.wakeLock) { if (keep.wl) { try { await keep.wl.release(); } catch (e) {} } keep.wl = null; keep.wakeState = 'aus'; return; }
  if (!('wakeLock' in navigator)) { keep.wakeState = 'nicht unterstützt'; return; }
  if (keep.wl && !keep.wl.released) { keep.wakeState = 'aktiv'; return; }
  try {
    keep.wl = await navigator.wakeLock.request('screen');
    keep.wakeState = 'aktiv';
    keep.wl.addEventListener('release', () => { keep.wakeState = 'freigegeben'; });
  } catch (e) { keep.wakeState = 'verweigert (' + (e && e.name) + ')'; }
}
function ensureVideo() {
  const v = $('#logoVid'), logo = $('#logo');
  if (!S.videoKeepAlive) { try { v.pause(); } catch (e) {} logo.classList.remove('vid'); return; }
  logo.classList.add('vid');
  v.muted = true;
  if (v.paused || v.currentTime === keep.lastVideoT) { const p = v.play(); if (p && p.catch) p.catch(() => logo.classList.remove('vid')); }
  keep.lastVideoT = v.currentTime;
}
function applyAudioKeepAlive() {
  const ctx = audioState.ctx;
  if (!S.audioKeepAlive || !ctx) { if (keep.ka) { try { keep.ka.stop(); } catch (e) {} keep.ka = null; } return; }
  if (keep.ka) return;
  try {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.frequency.value = 40; g.gain.value = 0.0008;   // praktisch unhörbar
    osc.connect(g).connect(ctx.destination); osc.start(); keep.ka = osc;
  } catch (e) {}
}
function goFullscreen() {
  const el = document.documentElement;
  const f = el.requestFullscreen || el.webkitRequestFullscreen;
  if (f && !document.fullscreenElement && !document.webkitFullscreenElement) { try { const p = f.call(el, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
}
function pixelShift() {
  if (!S.pixelShift) { document.documentElement.style.setProperty('--shift-x', '0px'); document.documentElement.style.setProperty('--shift-y', '0px'); return; }
  const r = () => (Math.round(Math.random() * 6) - 3) + 'px';
  document.documentElement.style.setProperty('--shift-x', r()); document.documentElement.style.setProperty('--shift-y', r());
}

/* =========================================================
 * 12. Start-Bildschirm & Aktivierung
 * ========================================================= */
let activated = false;
async function activate(fromGesture) {
  $('#start').classList.remove('show');
  if (fromGesture) { goFullscreen(); await unlockAudio(); }
  activated = true;
  requestWakeLock(); ensureVideo();
}
function setupStart() {
  $('#startHint').textContent = t('start'); $('#startSmall').textContent = t('startSmall');
  $('#start').addEventListener('click', () => activate(true));
  const sec = Math.max(5, +S.autoStartSec || 20);
  setTimeout(() => { if (!activated) activate(false); }, sec * 1000);
}

/* =========================================================
 * 13. Einstellungen (Oberfläche)
 * ========================================================= */
const L = (de, ar) => (S.lang === 'ar' && ar ? ar : de);
const TABS = [
  ['general', 'Allgemein', 'عام'], ['times', 'Gebetszeiten', 'المواقيت'], ['adhan', 'Adhan', 'الأذان'],
  ['display', 'Anzeige', 'العرض'], ['device', 'Bildschirm wach halten', 'إبقاء الشاشة'], ['info', 'Info & Diagnose', 'معلومات']
];
let curTab = 'general';
function openSettings(tab) { curTab = tab || curTab; renderSettings(); $('#settings').classList.add('show'); }
function closeSettings() { $('#settings').classList.remove('show'); invalidate(); render(); showVerse(window.__noorState, true); }
function changed(reloadData) {
  saveSettings();
  if (reloadData) { CAL = calStore(); invalidate(); nextRetryAt = 0; ensureData(); }
  invalidate(); applyLang(); setAudioUnlocked(audioState.unlocked);
  render();
}
function row(label, hint, ctl, badge) {
  const r = document.createElement('div'); r.className = 'row';
  const l = document.createElement('div');
  l.innerHTML = '<div class="lbl">' + label + (badge ? ' <span class="badge ' + (badge === 'experimentell' || badge === 'تجريبي' ? 'exp' : '') + '">' + badge + '</span>' : '') + '</div>' + (hint ? '<div class="hint">' + hint + '</div>' : '');
  const c = document.createElement('div'); c.className = 'ctl';
  if (ctl instanceof Node) c.appendChild(ctl); else if (Array.isArray(ctl)) ctl.forEach((x) => c.appendChild(x));
  r.appendChild(l); r.appendChild(c); return r;
}
function el(tag, props, children) { const e = document.createElement(tag); Object.assign(e, props || {}); (children || []).forEach((c) => e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c)); return e; }
function toggle(get, set) { const b = el('button', { className: 'toggle' + (get() ? ' on' : '') }); b.onclick = () => { set(!get()); b.classList.toggle('on', get()); }; return b; }
function select(opts, val, on) { const s = el('select'); for (const [v, lbl] of opts) { const o = el('option', { value: v, textContent: lbl }); if (String(v) === String(val)) o.selected = true; s.appendChild(o); } s.onchange = () => on(s.value); return s; }
function stepper(get, set, min, max, unit) {
  const val = el('span', { className: 'val num' });
  const upd = () => { const v = get(); val.textContent = (v > 0 ? '+' : '') + v + (unit || ''); };
  const minus = el('button', { textContent: '−' }), plus = el('button', { textContent: '+' });
  minus.onclick = () => { set(Math.max(min, get() - 1)); upd(); }; plus.onclick = () => { set(Math.min(max, get() + 1)); upd(); };
  upd(); return el('div', { className: 'stepper' }, [minus, val, plus]);
}
function textInput(val, on, type, ph) { const i = el('input', { type: type || 'text', value: val || '', placeholder: ph || '' }); i.onchange = () => on(i.value); return i; }
function range(val, min, max, step, on, fmt) { const out = el('span', { className: 'num', textContent: fmt(val) }); const r = el('input', { type: 'range', min, max, step, value: val }); r.oninput = () => { out.textContent = fmt(+r.value); }; r.onchange = () => on(+r.value); return [r, out]; }
function btn(txt, on, primary) { const b = el('button', { className: 'btn small' + (primary ? ' primary' : ''), textContent: txt }); b.onclick = on; return b; }

function renderSettings() {
  const nav = $('#setNav'); nav.innerHTML = '';
  nav.appendChild(el('h2', { textContent: 'NOOR' }));
  for (const [id, de, ar] of TABS) { const b = el('button', { className: id === curTab ? 'on' : '', textContent: L(de, ar) }); b.onclick = () => { curTab = id; renderSettings(); }; nav.appendChild(b); }
  const c = el('button', { className: 'close', textContent: L('Fertig', 'تم') }); c.onclick = closeSettings; nav.appendChild(c);
  const body = $('#setBody'); body.innerHTML = ''; body.scrollTop = 0;
  const H3 = (txt) => body.appendChild(el('h3', { textContent: txt }));
  const H4 = (txt) => body.appendChild(el('h4', { textContent: txt }));
  const NOTE = (html) => { const d = el('div', { className: 'note' }); d.innerHTML = html; body.appendChild(d); };

  if (curTab === 'general') {
    H3(L('Allgemein', 'عام'));
    body.appendChild(row(L('Name', 'الاسم'), L('Wird im Gruß angezeigt: „Assalamu alaikum, …“', ''), textInput(S.name, (v) => { S.name = v.trim(); changed(); }, 'text', 'z. B. Amina')));
    body.appendChild(row(L('Eigener Gruß', 'تحية مخصصة'), L('Optional – ersetzt den Standardgruß komplett.', ''), textInput(S.greeting, (v) => { S.greeting = v.trim(); changed(); }, 'text', 'z. B. Möge dein Tag gesegnet sein')));
    body.appendChild(row(L('Sprache', 'اللغة'), '', select([['de', 'Deutsch'], ['ar', 'العربية']], S.lang, (v) => { S.lang = v; changed(); renderSettings(); })));
    H4(L('Wohnort', 'الموقع'));
    body.appendChild(row(L('Ort', 'المدينة'), (+S.lat).toFixed(4) + ', ' + (+S.lon).toFixed(4) + ' · ' + S.tz, textInput(S.city, (v) => { S.city = v.trim(); changed(); })));
    const q = textInput('', () => {}, 'text', L('Stadt suchen …', 'ابحث عن مدينة …'));
    const res = el('div', { className: 'results' });
    const go = btn(L('Suchen', 'بحث'), async () => {
      res.innerHTML = '<div class="note">…</div>';
      try {
        const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=6&accept-language=de&q=' + encodeURIComponent(q.value));
        const j = await r.json(); res.innerHTML = '';
        if (!j.length) res.innerHTML = '<div class="note">Kein Ergebnis.</div>';
        for (const p of j) {
          const b = el('button', { textContent: p.display_name });
          b.onclick = () => { S.lat = +(+p.lat).toFixed(5); S.lon = +(+p.lon).toFixed(5); S.city = p.display_name.split(',')[0]; changed(true); renderSettings(); };
          res.appendChild(b);
        }
      } catch (e) { res.innerHTML = '<div class="note">Suche nicht möglich (offline?). Koordinaten unten manuell eingeben.</div>'; }
    });
    body.appendChild(row(L('Ort suchen', 'بحث'), L('Suche über OpenStreetMap (Nominatim).', ''), [q, go]));
    body.appendChild(res);
    body.appendChild(row(L('Breitengrad', 'خط العرض'), '', textInput(S.lat, (v) => { const n = parseFloat(String(v).replace(',', '.')); if (n >= -66 && n <= 66) { S.lat = n; changed(true); } }, 'number')));
    body.appendChild(row(L('Längengrad', 'خط الطول'), '', textInput(S.lon, (v) => { const n = parseFloat(String(v).replace(',', '.')); if (n >= -180 && n <= 180) { S.lon = n; changed(true); } }, 'number')));
    body.appendChild(row(L('Zeitzone', 'المنطقة الزمنية'), L('IANA-Name, z. B. Europe/Berlin. Sommer-/Winterzeit wird automatisch berücksichtigt.', ''), textInput(S.tz, (v) => { try { new Intl.DateTimeFormat('en', { timeZone: v }); S.tz = v; changed(true); } catch (e) { alertNote('Unbekannte Zeitzone'); } })));
    body.appendChild(row('Dinslaken', L('Auf Dinslaken zurücksetzen', ''), btn(L('Übernehmen', 'تطبيق'), () => { S.city = 'Dinslaken'; S.lat = 51.5622; S.lon = 6.7432; S.tz = 'Europe/Berlin'; changed(true); renderSettings(); })));
  }

  if (curTab === 'times') {
    H3(L('Gebetszeiten', 'المواقيت'));
    body.appendChild(row(L('Datenquelle', 'المصدر'), L('Automatisch: AlAdhan-API, bei Ausfall lokale astronomische Berechnung (adhan.js). Beide nutzen dieselbe Methode.', ''),
      select([['auto', L('Automatisch (AlAdhan + Offline-Ersatz)', 'تلقائي')], ['local', L('Nur lokale Berechnung', 'حساب محلي فقط')]], S.source, (v) => { S.source = v; changed(true); })));
    body.appendChild(row(L('Berechnungsmethode', 'طريقة الحساب'), L('Tipp: Wähle die Methode deiner Moschee und gleiche danach mit den Korrekturen unten ab.', ''),
      select(Object.entries(METHODS).map(([k, m]) => [k, S.lang === 'ar' ? m.ar : m.de]), S.method, (v) => { S.method = v; changed(true); })));
    body.appendChild(row(L('Asr-Berechnung', 'حساب العصر'), '', select([[0, L('Standard (Schafiʿi, Maliki, Hanbali)', 'الجمهور')], [1, L('Hanafi', 'الحنفي')]], S.school, (v) => { S.school = +v; changed(true); })));
    body.appendChild(row(L('Hohe Breitengrade', 'خطوط العرض العليا'), L('Regel für Sommernächte, in denen die Dämmerung nicht endet (Dinslaken liegt auf 51,6° N).', ''),
      select(Object.entries(HIGHLAT).map(([k, m]) => [k, S.lang === 'ar' ? m.ar : m.de]), S.highLat, (v) => { S.highLat = v; changed(true); })));
    H4(L('Korrekturen in Minuten (Anpassung an die Moschee)', 'تعديل بالدقائق'));
    for (const p of PRAYERS) body.appendChild(row(NAMES[p].de + ' · <span class="ar">' + NAMES[p].ar + '</span>', '', stepper(() => S.offsets[p], (v) => { S.offsets[p] = v; changed(); }, -60, 60, ' Min.')));
    H4(L('Islamisches Datum & Ramadan', 'التاريخ الهجري ورمضان'));
    body.appendChild(row(L('Hijri-Korrektur', 'تعديل التاريخ الهجري'), L('Falls die Gemeinde den Monatsbeginn anders festlegt.', ''), stepper(() => S.hijriAdj, (v) => { S.hijriAdj = v; changed(); }, -2, 2, L(' Tag', ' يوم'))));
    body.appendChild(row(L('Ramadan-Modus', 'وضع رمضان'), L('Automatisch im Monat Ramadan; zeigt Suhoor- und Iftar-Countdown.', ''), select([['auto', L('Automatisch', 'تلقائي')], ['on', L('Immer an', 'مفعّل')], ['off', L('Aus', 'معطّل')]], S.ramadan, (v) => { S.ramadan = v; changed(); })));
    body.appendChild(row(L('Suhoor-Ende (Imsak) vor Fajr', 'الإمساك قبل الفجر'), L('0 = Suhoor endet genau zur Fajr-Zeit.', ''), stepper(() => S.imsakMin, (v) => { S.imsakMin = Math.max(0, v); changed(); }, 0, 30, ' Min.')));
  }

  if (curTab === 'adhan') {
    H3('Adhan');
    NOTE(L('Der Adhan ertönt nur, solange NOOR in Silk geöffnet und im Vordergrund ist (Silk spielt im Hintergrund keinen Ton ab). Nach dem Öffnen einmal auf den Bildschirm tippen, damit der Browser Ton erlaubt. Die Grundlautstärke des Echo Show („Alexa, Lautstärke 6“) wirkt zusätzlich.', ''));
    for (const p of FIVE) body.appendChild(row(L('Adhan zu ', 'الأذان لصلاة ') + (S.lang === 'ar' ? NAMES[p].ar : NAMES[p].de), p === 'fajr' ? L('Fajr separat abschaltbar – z. B. um nachts niemanden zu wecken.', '') : '', toggle(() => S.adhanOn[p], (v) => { S.adhanOn[p] = v; changed(); })));
    body.appendChild(row(L('Nur visuell (stumm)', 'تنبيه مرئي فقط'), L('Zeigt zur Gebetszeit nur die Einblendung, ohne Ton.', ''), toggle(() => S.adhanVisualOnly, (v) => { S.adhanVisualOnly = v; changed(); })));
    H4('Muezzin');
    const gen = MUEZZINS.filter((m) => !m.fajr).map((m) => [m.id, (S.lang === 'ar' ? m.ar : m.de) + ' (' + m.len + ')']).concat([['custom', L('Eigene Audio-URL', 'رابط مخصص')]]);
    body.appendChild(row(L('Muezzin (Dhuhr – Isha)', 'المؤذن'), '', select(gen, S.muezzin, (v) => { S.muezzin = v; changed(); cacheAudio(v, false).then(renderSettingsIfOpen); })));
    const fj = [['same', L('Wie oben', 'كما في الأعلى')]].concat(MUEZZINS.filter((m) => m.fajr).map((m) => [m.id, (S.lang === 'ar' ? m.ar : m.de) + ' (' + m.len + ')'])).concat(MUEZZINS.filter((m) => !m.fajr).map((m) => [m.id, (S.lang === 'ar' ? m.ar : m.de)])).concat([['custom', L('Eigene Audio-URL', 'رابط مخصص')]]);
    body.appendChild(row(L('Muezzin für Fajr', 'مؤذن الفجر'), L('Fajr-Adhan enthält „aṣ-ṣalātu khayrun mina n-naum“.', ''), select(fj, S.fajrMuezzin, (v) => { S.fajrMuezzin = v; changed(); cacheAudio(v, true).then(renderSettingsIfOpen); })));
    body.appendChild(row(L('Eigene Audio-URL', 'رابط مخصص'), L('HTTPS-Link zu einer MP3-Datei (z. B. Adhan deiner Moschee).', ''), textInput(S.customUrl, (v) => { S.customUrl = v.trim(); changed(); }, 'url', 'https://…/adhan.mp3')));
    body.appendChild(row(L('Eigene Fajr-Audio-URL', ''), L('Optional; sonst wird die obige URL verwendet.', ''), textInput(S.customFajrUrl, (v) => { S.customFajrUrl = v.trim(); changed(); }, 'url', 'https://…/fajr.mp3')));
    H4(L('Lautstärke', 'مستوى الصوت'));
    body.appendChild(row(L('Lautstärke', 'مستوى الصوت'), '', range(Math.round(S.volume * 100), 5, 100, 5, (v) => { S.volume = v / 100; changed(); adhanAudio.volume = S.volume; }, (v) => v + ' %')));
    body.appendChild(row(L('Sanft einblenden', 'تدرج الصوت'), L('Lautstärke steigt in den ersten 4 Sekunden an.', ''), toggle(() => S.fadeIn, (v) => { S.fadeIn = v; changed(); })));
    H4(L('Test', 'تجربة'));
    const st = window.__noorState;
    const status = el('div', { className: 'note' });
    status.textContent = 'Offline gespeichert: ' + ([S.muezzin, muezzinFor('fajr')].map((id) => (id === 'custom' ? 'Eigene URL' : (muezzinById(id) || {}).de) + (audioState.cached[id] ? ' ✓' : ' – noch nicht')).join(' · ')) + (audioState.lastError ? '\nLetzter Fehler: ' + audioState.lastError : '');
    body.appendChild(row(L('Adhan-Test (25 Sekunden)', 'تجربة الأذان'), L('Spielt den gewählten Muezzin mit der eingestellten Lautstärke.', ''),
      [btn('Dhuhr', () => { closeSettings(); triggerPrayer('dhuhr', st, true); }, true), btn('Fajr', () => { closeSettings(); triggerPrayer('fajr', st, true); })]));
    body.appendChild(status);
  }

  if (curTab === 'display') {
    H3(L('Anzeige', 'العرض'));
    body.appendChild(row(L('Nachtmodus', 'الوضع الليلي'), L('Automatisch: ab Isha + Verzögerung bis kurz vor Fajr gedimmt.', ''), select([['auto', L('Automatisch (nach Gebetszeiten)', 'تلقائي')], ['schedule', L('Feste Uhrzeiten', 'أوقات ثابتة')], ['off', L('Aus', 'معطّل')]], S.night, (v) => { S.night = v; changed(); renderSettings(); })));
    if (S.night === 'auto') {
      body.appendChild(row(L('Beginn nach Isha', 'يبدأ بعد العشاء'), '', stepper(() => S.nightAfterIsha, (v) => { S.nightAfterIsha = v; changed(); }, 0, 240, ' Min.')));
      body.appendChild(row(L('Ende vor Fajr', 'ينتهي قبل الفجر'), '', stepper(() => S.nightBeforeFajr, (v) => { S.nightBeforeFajr = v; changed(); }, 0, 180, ' Min.')));
    }
    if (S.night === 'schedule') {
      body.appendChild(row(L('Von', 'من'), '', textInput(S.nightFrom, (v) => { if (/^\d\d:\d\d$/.test(v)) { S.nightFrom = v; changed(); } }, 'time')));
      body.appendChild(row(L('Bis', 'إلى'), '', textInput(S.nightTo, (v) => { if (/^\d\d:\d\d$/.test(v)) { S.nightTo = v; changed(); } }, 'time')));
    }
    body.appendChild(row(L('Abdunkelung nachts', 'درجة التعتيم'), '', range(Math.round(S.nightDim * 100), 10, 85, 5, (v) => { S.nightDim = v / 100; changed(); }, (v) => v + ' %')));
    body.appendChild(row(L('Vers wechselt alle', 'تغيير الآية كل'), '', select([[60, '1 Min.'], [120, '2 Min.'], [300, '5 Min.'], [600, '10 Min.'], [1800, '30 Min.']], S.verseInterval, (v) => { S.verseInterval = +v; changed(); })));
    body.appendChild(row(L('Sekunden anzeigen', 'إظهار الثواني'), '', toggle(() => S.showSeconds, (v) => { S.showSeconds = v; changed(); })));
    body.appendChild(row(L('Einbrenn-Schutz', 'حماية الشاشة'), L('Verschiebt die Anzeige alle paar Minuten um wenige Pixel.', ''), toggle(() => S.pixelShift, (v) => { S.pixelShift = v; changed(); pixelShift(); })));
  }

  if (curTab === 'device') {
    H3(L('Bildschirm wach halten', 'إبقاء الشاشة مضاءة'));
    NOTE(L('Echo Show schließt Silk erfahrungsgemäß nach einigen Minuten ohne Berührung. NOOR kombiniert deshalb mehrere Mechanismen. Was auf deinem Gerät wirkt, lässt sich nur dort prüfen – die Diagnose unter „Info“ zeigt den Status.', ''));
    body.appendChild(row('Screen Wake Lock API', L('Offizielle Browser-Schnittstelle gegen Bildschirmabschaltung. Status: ', 'الحالة: ') + keep.wakeState, toggle(() => S.wakeLock, (v) => { S.wakeLock = v; changed(); requestWakeLock(); }), L('Standard', 'قياسي')));
    body.appendChild(row(L('Video-Keepalive (animiertes Logo)', 'فيديو للإبقاء'), L('Das NOOR-Logo ist ein stummes Endlosvideo. Laufende Medien halten Silk nach Community-Berichten im Vordergrund.', ''), toggle(() => S.videoKeepAlive, (v) => { S.videoKeepAlive = v; changed(); ensureVideo(); }), L('experimentell', 'تجريبي')));
    body.appendChild(row(L('Audio-Keepalive', 'صوت للإبقاء'), L('Spielt einen praktisch unhörbaren Ton dauerhaft. Nur testen, falls das Video allein nicht reicht.', ''), toggle(() => S.audioKeepAlive, (v) => { S.audioKeepAlive = v; changed(); unlockAudio(); }), L('experimentell', 'تجريبي')));
    body.appendChild(row(L('Vollbild', 'ملء الشاشة'), L('Blendet die Adressleiste aus (nur nach Tippen möglich).', ''), btn(L('Vollbild jetzt', 'ملء الشاشة'), () => goFullscreen())));
    body.appendChild(row(L('Nächtlicher Neustart (03:30)', 'إعادة تحميل ليلية'), L('Lädt die Seite nachts neu, falls Silk nach 1–2 Tagen hängt. Achtung: Danach ist der Ton evtl. erst nach einem Tippen wieder frei.', ''), toggle(() => S.nightlyReload, (v) => { S.nightlyReload = v; changed(); }), L('experimentell', 'تجريبي')));
    body.appendChild(row(L('Start ohne Tippen nach', 'بدء تلقائي بعد'), L('Startbildschirm schließt sich automatisch (z. B. nach Neustart).', ''), stepper(() => S.autoStartSec, (v) => { S.autoStartSec = v; changed(); }, 5, 120, ' s')));
  }

  if (curTab === 'info') {
    H3(L('Info & Diagnose', 'معلومات'));
    const d = el('div', { className: 'diag' }); d.textContent = diagnostics(); body.appendChild(d);
    body.appendChild(row(L('Gebetszeiten neu laden', 'تحديث المواقيت'), '', btn(L('Jetzt laden', 'تحديث'), async () => { await ensureData(true); renderSettings(); })));
    body.appendChild(row(L('Alle Einstellungen zurücksetzen', 'إعادة الضبط'), L('Löscht Einstellungen und Zwischenspeicher auf diesem Gerät.', ''), btn(L('Zurücksetzen', 'إعادة الضبط'), () => {
      if (!confirmReset.armed) { confirmReset.armed = true; alertNote(L('Zum Bestätigen erneut tippen.', 'اضغط مرة أخرى للتأكيد')); setTimeout(() => (confirmReset.armed = false), 5000); return; }
      LS.keys('').forEach((k) => LS.del(k)); location.reload();
    })));
    H4(L('Quellen & Lizenzen', 'المصادر'));
    NOTE('Gebetszeiten: <b>AlAdhan API</b> (api.aladhan.com) · Offline: <b>adhan.js</b> 4.4 (MIT, Batoul Apps)<br>' +
      'Arabischer Korantext: <b>quran-json</b> 3.1.2 (CC BY 4.0) nach The Noble Qur’an Encyclopedia (quranenc.com)<br>' +
      'Deutsche Übersetzung: <b>Bubenheim &amp; Elyas</b>, geladen über api.alquran.cloud bzw. quranenc.com<br>' +
      'Adhan-Aufnahmen: Sammlung <b>mohsalvi/adhan-audio</b> (GitHub, über jsDelivr); Rechte bei den jeweiligen Urhebern<br>' +
      'Schriften: Amiri, Amiri Quran, Cormorant Garamond, Inter (SIL Open Font License)<br>' +
      'Ortssuche: OpenStreetMap Nominatim · NOOR ' + VERSION);
  }
}
const confirmReset = { armed: false };
function renderSettingsIfOpen() { if ($('#settings').classList.contains('show')) renderSettings(); }
function alertNote(msg) { const n = el('div', { className: 'note', textContent: msg }); n.style.color = '#e9c27a'; $('#setBody').prepend(n); setTimeout(() => n.remove(), 5000); }
function diagnostics() {
  const st = window.__noorState || {};
  const lines = [];
  const months = Object.entries(CAL.months).map(([k, v]) => k + ' (' + new Date(v.fetchedAt).toLocaleString('de-DE') + ')').join(', ') || '–';
  lines.push('Version            ' + VERSION + (TEST_MODE ? '  [TESTMODUS]' : ''));
  lines.push('Browser            ' + navigator.userAgent);
  lines.push('Fenster            ' + innerWidth + ' × ' + innerHeight + ' CSS-px · DPR ' + (window.devicePixelRatio || 1) + ' · Bildschirm ' + screen.width + ' × ' + screen.height);
  lines.push('Online             ' + (navigator.onLine ? 'ja' : 'nein'));
  lines.push('Datenquelle heute  ' + (st.today ? st.today.src : '–') + (st.today && st.today.deviation ? ' (Abweichung ' + st.today.deviation + ' Min.)' : ''));
  lines.push('AlAdhan-Cache      ' + months);
  lines.push('Letzter Fehler     ' + (net.lastErr || '–') + (net.failures ? ' · Fehlversuche ' + net.failures : ''));
  lines.push('Hijri-Quelle       ' + (st.hijri ? st.hijri.src : '–'));
  lines.push('Wake Lock          ' + keep.wakeState);
  const v = $('#logoVid');
  lines.push('Video-Keepalive    ' + (S.videoKeepAlive ? (v.paused ? 'pausiert' : 'läuft') + ' · t=' + v.currentTime.toFixed(1) + 's' : 'aus'));
  lines.push('Audio freigegeben  ' + (audioState.unlocked ? 'ja' : 'nein (einmal tippen)') + (audioState.ctx ? ' · AudioContext ' + audioState.ctx.state : ''));
  lines.push('Audio-Cache        ' + Object.keys(audioState.cached).join(', '));
  lines.push('Vollbild           ' + (document.fullscreenElement || document.webkitFullscreenElement ? 'ja' : 'nein'));
  lines.push('Service Worker     ' + (navigator.serviceWorker && navigator.serviceWorker.controller ? 'aktiv (offline-fähig)' : 'nicht aktiv'));
  lines.push('Laufzeit           ' + fmtDur(Date.now() - REAL_START) + ' seit dem Laden');
  lines.push('Gespeicherte Verse ' + LS.keys('tr.de.').length + ' Übersetzungen');
  return lines.join('\n');
}

/* =========================================================
 * 14. Sprache & Start
 * ========================================================= */
function applyLang() {
  document.documentElement.lang = S.lang;
  document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
  $('#audioPillTxt').textContent = t('tapAudio');
}
function wire() {
  $('#btnSettings').addEventListener('click', () => openSettings());
  $('#btnFull').addEventListener('click', () => { goFullscreen(); unlockAudio(); requestWakeLock(); });
  $('#audioPill').addEventListener('click', (e) => { e.stopPropagation(); unlockAudio(); goFullscreen(); requestWakeLock(); });
  $('#aStop').addEventListener('click', stopAdhan);
  $('#aPlay').addEventListener('click', async () => { $('#aPlay').style.display = 'none'; await unlockAudio(); const id = muezzinFor(adhanState.prayer); startAdhanAudio(id, adhanState.prayer === 'fajr', adhanState.test); });
  // Jede Berührung: Ton freigeben, Wake Lock erneuern, Silk "aktiv" halten
  document.addEventListener('pointerdown', () => { if (!audioState.unlocked) unlockAudio(); if (S.wakeLock && keep.wakeState !== 'aktiv') requestWakeLock(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { requestWakeLock(); ensureVideo(); invalidate(); render(); ensureData(); } });
  window.addEventListener('online', () => { nextRetryAt = 0; ensureData(); prefetchTranslations(); });
  window.addEventListener('pageshow', () => { requestWakeLock(); ensureVideo(); });
  // Langes Drücken auf die Uhr öffnet ebenfalls die Einstellungen
  let lp = null;
  $('main').addEventListener('pointerdown', () => { lp = setTimeout(() => openSettings(), 1200); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => $('main').addEventListener(ev, () => clearTimeout(lp)));
}

let lastDayKey = '', lastTick = Date.now();
function tick() {
  const realGap = Date.now() - lastTick; lastTick = Date.now();
  if (realGap > 120000) invalidate(); // Gerät war eingefroren → alles neu berechnen
  const st = render();
  if (st.today.key !== lastDayKey) { // Tageswechsel (Mitternacht) → neu berechnen + Daten sicherstellen
    lastDayKey = st.today.key; invalidate(); render(); ensureData(); showVerse(st, true);
  }
  checkAdhan(st);
  // Planung des nächsten Ticks exakt zur nächsten Sekunde
  const ms = nowMs();
  setTimeout(tick, Math.max(50, (1000 - (ms % 1000)) / clockSpeed + 5));
}
function slowLoop() { // alle 30 s
  const st = window.__noorState;
  if (st) showVerse(st);
  ensureVideo();
  if (S.wakeLock && keep.wakeState !== 'aktiv' && document.visibilityState === 'visible') requestWakeLock();
  ensureData();
  const z = zparts(now());
  if (S.nightlyReload && z.h === 3 && z.mi === 30 && !adhanState.showing && Date.now() - REAL_START > 3600000) location.reload();
}

function init() {
  applyLang();
  buildTiles();
  wire();
  setupStart();
  probeAudio();
  ensureVideo();
  const st = render();
  lastDayKey = st.today.key;
  showVerse(st, true);
  ensureData().then(() => { invalidate(); render(); });
  setTimeout(tick, 1000 - (nowMs() % 1000));
  setInterval(slowLoop, 30000);
  setInterval(pixelShift, 180000);
  setTimeout(() => { cacheAudio(S.muezzin, false); cacheAudio(muezzinFor('fajr'), true); }, 8000);
  setTimeout(prefetchTranslations, 15000);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  window.NOOR = { S, getDay, computeState, triggerPrayer, diagnostics, now, version: VERSION };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
