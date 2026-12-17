// Перевірка QR на вході: ?key=ADMIN_KEY&ref=MK-...  → оплачено чи ні, на кого і на коли
const L = require('./_lib');
module.exports = async (req, res) => {
  const q = req.query || {};
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.ADMIN_KEY || String(q.key || '') !== process.env.ADMIN_KEY) return res.status(403).json({ error: 'key' });
  let ref = String(q.ref || '').trim().replace(/^PP:/, '');
  const short = /^[0-9a-f]{6}$/i.test(ref);
  if (!short && !/^(MK|TK)-\d{4}-\d{4}-[0-9a-f]{6}$/.test(ref)) return res.status(200).json({ ok: false, reason: 'Це не наш квиток' });
  try {
    const x = (await L.paidOrders()).find(o => short ? String(o.reference).endsWith('-' + ref.toLowerCase()) : o.reference === ref);
    if (x) ref = x.reference;
    if (!x) return res.status(200).json({ ok: false, reason: 'Оплату не знайдено' });
    const day = ref.slice(3, 7);
    res.status(200).json({ ok: true, ref, day: day.slice(2) + '.' + day.slice(0, 2), destination: x.destination, amount: x.amount / 100 });
  } catch (e) { res.status(502).json({ ok: false, reason: 'Немає зв’язку з monobank' }); }
};
