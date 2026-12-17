// Запис до Миколая: спільні налаштування і доступ до monobank acquiring
const DAYS = [
  { date: '2026-12-18', label: 'Пт, 18 грудня', from: '17:00', to: '20:00' },
  { date: '2026-12-19', label: 'Сб, 19 грудня', from: '16:00', to: '20:00' },
  { date: '2026-12-20', label: 'Нд, 20 грудня', from: '16:00', to: '20:00' },
];
const STEP = 15;           // хвилин на слот
const CAP = 5;             // родин на слот
// Вхідні квитки (Миколай і вручення подарунка — у ціні квитка)
const WEEKDAY = { adult: 350, child: 250 };
const WEEKEND = { adult: 450, child: 300 };
const DISCOUNT = 0.10;    // знижка за онлайн-оплату
function pricesFor(date) {
  const d = new Date(date + 'T12:00:00+02:00').getUTCDay();
  const base = (d === 0 || d === 6) ? WEEKEND : WEEKDAY;
  const on = v => Math.round(v * (1 - DISCOUNT));
  return { adult: on(base.adult), child: on(base.child), adultBase: base.adult, childBase: base.child, discount: DISCOUNT };
}
const MAX = { adults: 8, kids: 6, small: 6 };
const API = 'https://api.monobank.ua/api/merchant';
const FROM_TS = Math.floor(Date.parse('2026-12-15T00:00:00+02:00') / 1000);

function slotsOf(day) {
  const out = [];
  const [fh, fm] = day.from.split(':').map(Number);
  const [th, tm] = day.to.split(':').map(Number);
  for (let m = fh * 60 + fm; m + STEP <= th * 60 + tm; m += STEP) {
    out.push(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
  }
  return out;
}
function slotStart(date, time) { return Date.parse(`${date}T${time}:00+02:00`); }
function key(date, time) { return date.slice(5).replace('-', '') + '-' + time.replace(':', ''); } // 1219-1615

async function mono(path, opts = {}) {
  const token = process.env.MONO_TOKEN;
  if (!token) { const e = new Error('no_token'); e.code = 'no_token'; throw e; }
  const r = await fetch(API + path, { ...opts, headers: { 'X-Token': token, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  const txt = await r.text();
  let j; try { j = JSON.parse(txt); } catch { j = { raw: txt }; }
  if (!r.ok) { const e = new Error('mono_' + r.status); e.code = 'mono'; e.status = r.status; e.body = j; throw e; }
  return j;
}

// Оплачені записи: рахуємо з виписки monobank (reference починається з MK-)
async function paidBookings() {
  const j = await mono('/statement?from=' + FROM_TS);
  return (j.list || []).filter(x => x.status === 'success' && String(x.reference || '').startsWith('MK-'));
}
function countBySlot(list) {
  const c = {};
  for (const x of list) { const k = String(x.reference).split('-').slice(1, 3).join('-'); c[k] = (c[k] || 0) + 1; }
  return c;
}
module.exports = { DAYS, STEP, CAP, pricesFor, MAX, slotsOf, slotStart, key, mono, paidBookings, countBySlot };
