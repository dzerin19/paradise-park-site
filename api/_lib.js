// Онлайн-квитки 18–20.12 (−10%) + запис до Миколая за бажанням. Оплата — monobank acquiring.
const DAYS = [
  { date: '2026-12-18', label: 'Пт, 18 грудня', short: 'Пт 18', from: '17:00', to: '20:00' },
  { date: '2026-12-19', label: 'Сб, 19 грудня', short: 'Сб 19', from: '16:00', to: '20:00' },
  { date: '2026-12-20', label: 'Нд, 20 грудня', short: 'Нд 20', from: '16:00', to: '20:00' },
];
const STEP = 10;           // хвилин на родину
const CAP = 1;             // одна родина за раз
const BREAK_AT = 50;       // :50–:00 — перерва Миколая
const WEEKDAY = { adult: 350, child: 250 };
const WEEKEND = { adult: 450, child: 300 };
const DISCOUNT = 0.10;
function pricesFor(date) {
  const d = new Date(date + 'T12:00:00+02:00').getUTCDay();
  const base = (d === 0 || d === 6) ? WEEKEND : WEEKDAY;
  const on = v => Math.round(v * (1 - DISCOUNT));
  return { adult: on(base.adult), child: on(base.child), adultBase: base.adult, childBase: base.child, discount: DISCOUNT };
}
const MAX = { adults: 8, kids: 6, small: 6 };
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
module.exports = { GIFT, DAYS, STEP, CAP, pricesFor, MAX, slotsOf, slotStart, key, mono, paidOrders, countBySlot };
