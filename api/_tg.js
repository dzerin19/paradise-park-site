// Telegram-бот продажів. Потрібні TG_TOKEN (від @BotFather) і ADMIN_KEY у Vercel.
const crypto = require('crypto');
const L = require('./_lib');
let B = null; try { B = require('@vercel/blob'); } catch (e) { }
const esc = s => String(s || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const on = () => !!(process.env.TG_TOKEN && B && process.env.BLOB_READ_WRITE_TOKEN);
const secret = () => crypto.createHash('sha256').update('pp-tg:' + process.env.TG_TOKEN).digest('hex').slice(0, 48);
async function call(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${process.env.TG_TOKEN}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json().catch(() => ({ ok: false }));
}
// Підключені чати — приватні записи tg/chat/<id>
const chatPath = id => `tg/chat/${id}.json`;
async function chats() { const r = await B.list({ prefix: 'tg/chat/', limit: 100 }); return r.blobs.map(b => b.pathname.slice(8).replace(/\.json$/, '')); }
const addChat = id => B.put(chatPath(id), '{}', { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
async function dropChat(id) { const r = await B.list({ prefix: chatPath(id), limit: 1 }); if (r.blobs[0]) await B.del(r.blobs[0].url); }
// Одне повідомлення на одну оплату, навіть якщо monobank надішле вебхук кілька разів
async function once(ref) {
  try { await B.put(`tg/sent/${ref}.json`, '{}', { access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'application/json' }); return true; }
  catch (e) { return false; }
}
const kyiv = t => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Kyiv' });
const money = n => Math.round(n).toLocaleString('uk-UA').replace(/\u00a0/g, ' ') + ' грн';
const isTest = x => /^ТЕСТ/.test(String(x.destination || ''));
function soldOn(x) { const t = Date.parse(x.date); if (t) return kyiv(t); const p = String(x.reference).split('-')[1]; return (p.startsWith('12') ? '2026-' : '2027-') + p.slice(0, 2) + '-' + p.slice(2); }
function sum(list) {
  const t = { o: 0, sum: 0, a: 0, k: 0, p: 0, u: 0, s: 0 };
  for (const x of list) { const w = L.parseWho(x.destination); t.o++; t.sum += x.amount / 100; for (const k of ['a', 'k', 'p', 'u', 's']) t[k] += w[k]; }
  t.n = t.a + t.k + t.p + t.u; return t;
}
const parts = t => [t.a && `${t.a} дор.`, t.k && `${t.k} діт.`, t.p && `${t.p} пенс.`, t.u && `${t.u} УБД`, t.s && `${t.s} до 120 см`].filter(Boolean).join(' · ');
async function passedToday() {
  let c, n = 0; const d = kyiv(Date.now());
  do { const r = await B.list({ prefix: 'used/', limit: 1000, cursor: c }); n += r.blobs.filter(b => kyiv(b.uploadedAt) === d).length; c = r.hasMore ? r.cursor : null; } while (c);
  return n;
}
async function report(kind) {
  const all = (await L.paidOrders()).filter(x => !isTest(x)), today = kyiv(Date.now());
  const line = (h, t) => `<b>${h}</b>\n${money(t.sum)} · оплат: ${t.o} · квитків: ${t.n}` + (t.n ? `\n${parts(t)}` : '');
  if (kind === 'all') {
    const jan = all.filter(x => soldOn(x) >= '2027-01-01'), by = {};
    for (const x of jan) (by[soldOn(x)] = by[soldOn(x)] || []).push(x);
    const rows = Object.keys(by).sort().reverse().slice(0, 14).map(d => { const t = sum(by[d]); return `${L.dayName(d.slice(5).replace('-', ''))}: ${money(t.sum)} · ${t.n} кв.`; });
    return line('Усього з 1 січня', sum(jan)) + (rows.length ? '\n\n' + rows.join('\n') : '');
  }
  const p = await passedToday().catch(() => null);
  return line('Сьогодні онлайн', sum(all.filter(x => soldOn(x) === today))) + (p == null ? '' : `\n\nПройшли за QR сьогодні: ${p}`);
}
const KEYS = { inline_keyboard: [[{ text: 'Сьогодні', callback_data: 'today' }, { text: 'Усього', callback_data: 'all' }]] };
const send = (chat_id, text) => call('sendMessage', { chat_id, text, parse_mode: 'HTML', reply_markup: KEYS });
// Викликається з вебхука monobank після підтвердженої оплати
async function notifyPaid({ ref, destination, amount }) {
  if (!on() || !(await once(ref))) return;
  const t = sum([{ destination, amount: amount * 100 }]), seg = String(destination).split(' · ');
  const phoneAt = seg.find(s => /\+?\d{9,}/.test(s)) || '', name = phoneAt.replace(/\s*\+?\d{9,}.*$/, '');
  let text = `${/^ТЕСТ/.test(destination) ? '🧪 Тестова оплата' : '✅ Нова оплата'} <b>${money(amount)}</b>\n${parts(t)}${/пн–пт/.test(destination) ? ' · будні' : ''}${name ? '\n' + esc(name) : ''}\nКод ${ref.split('-').pop().toUpperCase()}`;
  const day = await report('today').catch(() => '');
  if (day) text += '\n\n' + day;
  await Promise.all((await chats()).map(id => send(id, text)));
}
module.exports = { on, secret, call, chats, addChat, dropChat, report, send, notifyPaid, KEYS };
