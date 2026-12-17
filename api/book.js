const crypto = require('crypto');
const L = require('./_lib');
const clean = (s, n) => String(s || '').replace(/[<>\n\r\t|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};
  const day = L.DAYS.find(d => d.date === b.date);
  const time = String(b.time || '');
  const kids = Math.max(1, Math.min(L.MAX_KIDS, parseInt(b.kids, 10) || 1));
  const name = clean(b.name, 40), child = clean(b.child, 60);
  const phone = String(b.phone || '').replace(/[^\d+]/g, '').slice(0, 15);
  if (!day || !L.slotsOf(day).includes(time)) return res.status(400).json({ error: 'Оберіть день і час' });
  if (name.length < 2 || phone.replace(/\D/g, '').length < 9) return res.status(400).json({ error: 'Вкажіть ім’я і телефон' });
  if (L.slotStart(day.date, time) - Date.now() < 10 * 60 * 1000) return res.status(400).json({ error: 'Цей час уже минув, оберіть інший' });
  try {
    const counts = L.countBySlot(await L.paidBookings());
    if ((counts[L.key(day.date, time)] || 0) >= L.CAP) return res.status(409).json({ error: 'На цей час місць уже немає — оберіть інший' });
    const ref = 'MK-' + L.key(day.date, time) + '-' + crypto.randomBytes(3).toString('hex');
    const dd = day.date.slice(8) + '.' + day.date.slice(5, 7);
    const dest = clean(`Миколай ${dd} о ${time} · ${kids} дит. · ${name} ${phone}${child ? ' · ' + child : ''}`, 250);
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'parkparadise.com.ua';
    const inv = await L.mono('/invoice/create', {
      method: 'POST',
      body: JSON.stringify({
        amount: kids * L.PRICE * 100, ccy: 980, validity: 900,
        merchantPaymInfo: {
          reference: ref, destination: dest,
          basketOrder: [{ name: `Миколай вручає подарунок, ${dd} о ${time}`, qty: kids, sum: L.PRICE * 100, total: kids * L.PRICE * 100, code: 'MYKOLAI', unit: 'дит.' }],
        },
        redirectUrl: `https://${host}/mykolai?ref=${ref}`,
      }),
    });
    res.status(200).json({ pageUrl: inv.pageUrl, invoiceId: inv.invoiceId, ref });
  } catch (e) {
    if (e.code === 'no_token') return res.status(503).json({ error: 'Онлайн-оплата ще підключається. Запишіться за телефоном 066 840 81 35.' });
    console.error('book', e.message, JSON.stringify(e.body || {}));
    res.status(502).json({ error: 'Не вдалося створити оплату. Спробуйте ще раз або подзвоніть 066 840 81 35.' });
  }
};
