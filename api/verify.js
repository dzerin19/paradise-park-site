// Перевірка QR на вході: ?key=ADMIN_KEY&ref=PP:MK-...-abc123/2  (кожен гість має свій QR)
const L = require('./_lib');
const cnt = (s, re) => { const m = String(s).match(re); return m ? +m[1] : 0; };
module.exports = async (req, res) => {
  const q = req.query || {};
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.ADMIN_KEY || String(q.key || '') !== process.env.ADMIN_KEY) return res.status(403).json({ error: 'key' });
  let raw = String(q.ref || '').trim().replace(/^PP:/i, ''), i = 0;
  const m = raw.match(/^(.*?)[\/-](\d{1,2})$/);
  if (m && /^((MK|TK)-\d{4}-\d{4}-)?[0-9a-f]{6}$/i.test(m[1])) { raw = m[1]; i = +m[2]; }
  let ref = raw;
  const short = /^[0-9a-f]{6}$/i.test(ref);
  if (!short && !/^(MK|TK)-\d{4}-\d{4}-[0-9a-f]{6}$/.test(ref)) return res.status(200).json({ ok: false, reason: 'Це не наш квиток' });
  try {
    const x = (await L.paidOrders()).find(o => short ? String(o.reference).endsWith('-' + ref.toLowerCase()) : o.reference === ref);
    if (!x) return res.status(200).json({ ok: false, reason: 'Оплату не знайдено' });
    ref = x.reference;
    const dest = String(x.destination || ''), a = cnt(dest, /(\d+) дор\./), k = cnt(dest, /(\d+) діт\./), s = cnt(dest, /(\d+) до 120/), n = a + k;
    if (i > n) return res.status(200).json({ ok: false, reason: `Такого квитка немає: у замовленні їх ${n}` });
    const type = i === 0 ? 'Уся група' : i <= a ? 'Дорослий' : 'Дитина';
    const day = ref.slice(3, 7);
    res.status(200).json({ ok: true, ref, i, n, type, small: s, day: day.slice(2) + '.' + day.slice(0, 2), destination: dest, amount: x.amount / 100 });
  } catch (e) { res.status(502).json({ ok: false, reason: 'Немає зв’язку з monobank' }); }
};
