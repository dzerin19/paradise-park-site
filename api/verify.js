// Перевірка QR на вході: ?key=ADMIN_KEY&ref=PP:MK-...-abc123/2  (кожен гість має свій QR)
const L = require('./_lib');
const U = require('./_used');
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
    const dest = String(x.destination || ''), W = L.parseWho(dest), s = W.s, n = W.n;
    if (i > n) return res.status(200).json({ ok: false, reason: `Такого квитка немає: у замовленні їх ${n}` });
    if (i === 0 && !/^(MK|TK)-12/.test(ref)) return res.status(200).json({ ok: false, reason: `Скануйте QR конкретної людини (у листі їх ${n}) або введіть код з номером, напр. ${ref.split('-').pop().toUpperCase()}-1` });
    const type = i === 0 ? 'Уся група' : W.list[i - 1] + (/Пенс|УБД/.test(W.list[i - 1]) ? ' · перевірте посвідчення' : '');
    const day = ref.slice(3, 7), any = L.isOpen(ref);
    if (any && Date.now() > L.VALID_TO) return res.status(200).json({ ok: false, reason: 'Термін дії квитка минув 28 лютого' });
    const prev = i ? await U.info(ref, i) : null, passed = await U.countFor(ref).catch(() => null);
    if (q.use === '1' && i) { const m = await U.mark(ref, i); if (!m.ok) return res.status(200).json({ ok: false, used: true, at: m.at, reason: `Цей QR уже пройшов о ${m.at}` }); return res.status(200).json({ ok: true, marked: true, at: m.at, server: U.on() }); }
    res.status(200).json({ ok: true, ref, i, n, type, used: !!prev, usedAt: prev ? prev.at : '', passed, server: U.on(), small: s, any, week: L.isWeek(ref), weekendNow: L.isWeekend(), day: day.slice(2) + '.' + day.slice(0, 2), destination: dest, amount: x.amount / 100 });
  } catch (e) { res.status(502).json({ ok: false, reason: 'Немає зв’язку з monobank' }); }
};
