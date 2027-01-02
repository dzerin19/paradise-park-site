// Онлайн-квитки без дати: один вхід до кінця сезону (VALID_TO), ціна −10% від каси.
// До 3 січня — один квиток за святковою ціною. З TWO_FROM — два: «Будь-який день» і дешевший «Будній» (пн–пт).
// Номер TK-MMDD-0000-… (будь-який день) або TK-MMDD-0001-… (будній); MMDD — день покупки.
const TWO_FROM = Date.parse('2027-01-04T00:00:00+02:00');
// Оголошення на сайті: поки текст не порожній, він висить зверху, а онлайн-оплата на паузі
const NOTICE = 'Через погоду парк не працює 2, 3 та 4 січня. Онлайн-продаж на паузі. Про відкриття повідомимо.';
const SALE_END = Date.parse('2027-02-28T20:00:00+02:00');
const VALID_TO = Date.parse('2027-02-28T23:59:59+02:00');
const isWeek = ref => /^TK-(?!12)\d{4}-0001-/.test(String(ref || ''));
const validText = ref => isWeek(ref) ? 'Будній день (пн–пт) до 28 лютого' : 'Будь-який день до 28 лютого';
const typesNow = () => Date.now() >= TWO_FROM ? ['week', 'any'] : ['any'];
const isWeekend = (t = Date.now()) => ['Sat', 'Sun'].includes(new Date(t).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'Europe/Kyiv' }));
const isOpen = ref => /^TK-(?!12)/.test(String(ref || '')); // грудневі квитки були на конкретний день
const DAYS = [];
const MYK = false;
const STEP = 10;           // хвилин на родину (для Миколая)
const CAP = 1;
const BREAK_AT = 50;
const BASES = { any: { adult: 450, child: 300, pens: 300 }, week: { adult: 350, child: 250, pens: 250 } }; // каса: вихідні та святкові / будні
const UBD_SHARE = 0.5;     // УБД −50% від дорослого, без додаткових −10%
const DISCOUNT = 0.10;
function pricesFor(type) {
  const BASE = BASES[type] || BASES.any;
  const on = v => Math.round(v * (1 - DISCOUNT));
  return { adult: on(BASE.adult), child: on(BASE.child), pens: on(BASE.pens), ubd: Math.round(BASE.adult * UBD_SHARE),
    adultBase: BASE.adult, childBase: BASE.child, pensBase: BASE.pens, ubdBase: BASE.adult, discount: DISCOUNT };
}
// Склад замовлення з опису платежу: «2 дор. + 1 діт. + 1 пенс. + 1 УБД + 1 до 120 см»
const TYPES = [['a', /(\d+) дор\./, 'Дорослий'], ['k', /(\d+) діт\./, 'Дитина'], ['p', /(\d+) пенс\./, 'Пенсіонер'], ['u', /(\d+) УБД/, 'УБД']];
function parseWho(dest) {
  const d = String(dest || ''), g = re => { const m = d.match(re); return m ? +m[1] : 0; };
  const o = { s: g(/(\d+) до 120/), list: [] };
  for (const [k, re, label] of TYPES) { o[k] = g(re); for (let i = 0; i < o[k]; i++) o.list.push(label); }
  o.n = o.list.length;
  return o;
}
const MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const dayName = mmdd => (+mmdd.slice(2)) + ' ' + MONTHS[+mmdd.slice(0, 2) - 1]; // '0101' → '1 січня'
const MAX = { adults: 8, kids: 6, small: 6, pens: 8, ubd: 8 };
const API = 'https://api.monobank.ua/api/merchant';
const FROM_TS = Math.floor(Date.parse('2026-12-15T00:00:00+02:00') / 1000);
const pad = n => String(n).padStart(2, '0');

function slotsOf(day) {
  const out = [];
  const [fh, fm] = day.from.split(':').map(Number);
  const [th, tm] = day.to.split(':').map(Number);
  for (let m = fh * 60 + fm; m + STEP <= th * 60 + tm; m += STEP) {
    if (m % 60 >= BREAK_AT) continue;
    out.push(pad(Math.floor(m / 60)) + ':' + pad(m % 60));
  }
  return out;
}
function slotStart(date, time) { return Date.parse(`${date}T${time}:00+02:00`); }
function key(date, time) { return date.slice(5).replace('-', '') + '-' + (time ? time.replace(':', '') : '0000'); } // 1219-1610

async function mono(path, opts = {}) {
  const token = process.env.MONO_TOKEN;
  if (!token) { const e = new Error('no_token'); e.code = 'no_token'; throw e; }
  const r = await fetch(API + path, { ...opts, headers: { 'X-Token': token, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  const txt = await r.text();
  let j; try { j = JSON.parse(txt); } catch { j = { raw: txt }; }
  if (!r.ok) { const e = new Error('mono_' + r.status); e.code = 'mono'; e.status = r.status; e.body = j; throw e; }
  return j;
}
// Оплачені замовлення з виписки monobank. Префікси: MK- з Миколаєм, TK- лише квитки.
async function paidOrders() {
  // monobank віддає виписку не більш як за 31 день — беремо частинами по 30
  const now = Math.floor(Date.now() / 1000), W = 30 * 86400, parts = [];
  for (let f = FROM_TS; f <= now; f += W) parts.push(mono(`/statement?from=${f}` + (f + W <= now ? `&to=${f + W - 1}` : '')));
  const list = (await Promise.all(parts)).flatMap(j => j.list || []);
  return list.filter(x => x.status === 'success' && /^(MK|TK)-/.test(String(x.reference || '')));
}
function countBySlot(list) {
  const c = {};
  for (const x of list) { const r = String(x.reference); if (!r.startsWith('MK-')) continue; const k = r.split('-').slice(1, 3).join('-'); c[k] = (c[k] || 0) + 1; }
  return c;
}
const GIFT = 500;
module.exports = { NOTICE, SALE_END, VALID_TO, validText, isWeek, isWeekend, typesNow, isOpen, GIFT, MYK, parseWho, dayName, DAYS, STEP, CAP, pricesFor, MAX, slotsOf, slotStart, key, mono, paidOrders, countBySlot };
