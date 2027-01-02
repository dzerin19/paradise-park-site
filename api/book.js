const crypto = require('crypto');
const L = require('./_lib');
const clean = (s, n) => String(s || '').replace(/[<>\n\r\t|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};
  const type = L.typesNow().includes(b.type) ? b.type : 'any';
  const day = { date: new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Kyiv' }) }; // день покупки; квиток загальний
  const time = b.time ? String(b.time) : '';
  const n = (v, mx) => Math.max(0, Math.min(mx, parseInt(v, 10) || 0));
  const adults = n(b.adults, L.MAX.adults), kids = n(b.kids, L.MAX.kids), small = n(b.small, L.MAX.small), pens = n(b.pens, L.MAX.pens), ubd = n(b.ubd, L.MAX.ubd);
  const name = clean(b.name, 40), child = clean(b.child, 60);
  const email = String(b.email || '').trim().toLowerCase().slice(0, 80);
  const gifts = n(b.gifts, 6);
  const phone = String(b.phone || '').replace(/[^\d+]/g, '').slice(0, 15);
  if (L.NOTICE) return res.status(400).json({ error: L.NOTICE });
  if (Date.now() > L.SALE_END) return res.status(400).json({ error: 'Онлайн-продаж цього сезону завершився' });
  if (adults + kids + pens + ubd < 1) return res.status(400).json({ error: 'Додайте щонайменше один квиток' });
  if (!L.MYK && (time || gifts)) return res.status(400).json({ error: 'У ці дні запису до Миколая немає' });
  if (name.length < 2 || phone.replace(/\D/g, '').length < 9) return res.status(400).json({ error: 'Вкажіть ім’я і телефон' });
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(email)) return res.status(400).json({ error: 'Вкажіть пошту — надішлемо туди квиток' });
  if (gifts && !time) return res.status(400).json({ error: 'Подарунок з мішка — під час зустрічі з Миколаєм: оберіть час' });
  if (gifts > kids + small) return res.status(400).json({ error: 'Подарунків не може бути більше, ніж дітей' });
  if (time) {
    if (!L.slotsOf(day).includes(time)) return res.status(400).json({ error: 'Оберіть час у Миколая' });
    if (kids + small < 1) return res.status(400).json({ error: 'До Миколая — з дітьми: вкажіть, скільки дітей' });
    if (L.slotStart(day.date, time) - Date.now() < 10 * 60 * 1000) return res.status(400).json({ error: 'Цей час уже минув, оберіть інший' });
  }
  try {
    if (time) {
      const counts = L.countBySlot(await L.paidOrders());
      if ((counts[L.key(day.date, time)] || 0) >= L.CAP) return res.status(409).json({ error: 'Цей час у Миколая щойно зайняли — оберіть інший' });
    }
    const ref = (time ? 'MK-' : 'TK-') + (type === 'week' ? L.key(day.date, '00:01') : L.key(day.date, time)) + '-' + crypto.randomBytes(3).toString('hex');
    const dd = type === 'week' ? 'до 28.02, будні пн–пт' : 'до 28.02, будь-який день';
    const P = L.pricesFor(type);
    const test = !!process.env.ADMIN_KEY && String(b.test || '') === process.env.ADMIN_KEY;
    const total = test ? 1 : adults * P.adult + kids * P.child + pens * P.pens + ubd * P.ubd + gifts * L.GIFT;
    const who = [adults && `${adults} дор.`, kids && `${kids} діт.`, pens && `${pens} пенс.`, ubd && `${ubd} УБД`].filter(Boolean).join(' + ') + (small ? ` + ${small} до 120 см` : '') + (gifts ? ` · Подарунок з мішка ×${gifts}` : '');
    const dest = clean(`${test ? 'ТЕСТ 1 грн · ' : ''}Квитки ${dd}${time ? ' · Миколай о ' + time : ''} · ${who} · ${name} ${phone} ${email}${child ? ' · ' + child : ''}`, 250);
    const basket = [];
    if (adults) basket.push({ name: `Вхід дорослий, ${dd} (−10% онлайн)`, qty: adults, sum: P.adult * 100, total: adults * P.adult * 100, code: 'ADULT', unit: 'шт.' });
    if (pens) basket.push({ name: `Вхід пенсійний, ${dd} (−10% онлайн)`, qty: pens, sum: P.pens * 100, total: pens * P.pens * 100, code: 'PENS', unit: 'шт.' });
    if (ubd) basket.push({ name: `Вхід УБД, ${dd} (−50%)`, qty: ubd, sum: P.ubd * 100, total: ubd * P.ubd * 100, code: 'UBD', unit: 'шт.' });
    if (kids) basket.push({ name: `Вхід дитячий, ${dd} (−10% онлайн)`, qty: kids, sum: P.child * 100, total: kids * P.child * 100, code: 'CHILD', unit: 'шт.' });
    if (gifts) basket.push({ name: 'Подарунок з мішка Миколая', qty: gifts, sum: L.GIFT * 100, total: gifts * L.GIFT * 100, code: 'GIFT', unit: 'шт.' });
    if (test) basket.splice(0, basket.length, { name: 'Тестовий квиток', qty: 1, sum: 100, total: 100, code: 'TEST', unit: 'шт.' });
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'parkparadise.com.ua';
    const inv = await L.mono('/invoice/create', {
      method: 'POST',
      body: JSON.stringify({
        amount: total * 100, ccy: 980, validity: 900,
        merchantPaymInfo: { reference: ref, destination: dest, basketOrder: basket },
        redirectUrl: `https://${host}/mykolai?ref=${ref}`,
        webHookUrl: `https://${host}/api/hook`,
      }),
    });
    res.status(200).json({ pageUrl: inv.pageUrl, invoiceId: inv.invoiceId, ref });
  } catch (e) {
    if (e.code === 'no_token') return res.status(503).json({ error: 'Онлайн-оплата ще підключається. Подзвоніть 066 840 81 35.' });
    console.error('book', e.message, JSON.stringify(e.body || {}));
    res.status(502).json({ error: 'Не вдалося створити оплату. Спробуйте ще раз або подзвоніть 066 840 81 35.' });
  }
};
