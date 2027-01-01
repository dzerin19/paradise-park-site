// Онлайн-квитки 1–3 січня (−10%). Оплата — monobank acquiring. Миколая в січні немає (MYK=false).
const DAYS = [
  { date: '2027-01-01', label: 'Пт, 1 січня', short: 'Пт 1', from: '16:00', to: '20:00' },
  { date: '2027-01-02', label: 'Сб, 2 січня', short: 'Сб 2', from: '16:00', to: '20:00' },
  { date: '2027-01-03', label: 'Нд, 3 січня', short: 'Нд 3', from: '16:00', to: '20:00' },
];
const MYK = false;
const STEP = 10;           // хвилин на родину (для Миколая)
const CAP = 1;
const BREAK_AT = 50;
const BASE = { adult: 450, child: 300, pens: 300 }; // святкові дні
const UBD_SHARE = 0.5;     // УБД −50% від дорослого, без додаткових −10%
const DISCOUNT = 0.10;
function pricesFor(date) {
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
  const j = await mono('/statement?from=' + FROM_TS);
  return (j.list || []).filter(x => x.status === 'success' && /^(MK|TK)-/.test(String(x.reference || '')));
}
function countBySlot(list) {
  const c = {};
  for (const x of list) { const r = String(x.reference); if (!r.startsWith('MK-')) continue; const k = r.split('-').slice(1, 3).join('-'); c[k] = (c[k] || 0) + 1; }
  return c;
}
const GIFT = 500;
module.exports = { GIFT, MYK, parseWho, dayName, DAYS, STEP, CAP, pricesFor, MAX, slotsOf, slotStart, key, mono, paidOrders, countBySlot };
