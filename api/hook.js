// Вебхук monobank: після успішної оплати надсилаємо квиток на пошту
const L = require('./_lib');
const { sendTicket } = require('./_mail');
const { notifyPaid } = require('./_tg');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).send('ok');
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  const id = b && b.invoiceId;
  if (!id || b.status !== 'success') return res.status(200).send('ok');
  try {
    // не віримо тілу запиту — перепитуємо статус у monobank
    const s = await L.mono('/invoice/status?invoiceId=' + encodeURIComponent(id));
    if (s.status !== 'success' || !/^(MK|TK)-/.test(s.reference || '')) return res.status(200).send('ok');
    const dest = String(s.destination || '');
    const m = dest.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
    const amount = (s.finalAmount || s.amount) / 100;
    if (m) await sendTicket({ to: m[0], ref: s.reference, destination: dest, amount, host: req.headers['x-forwarded-host'] || req.headers.host }).catch(e => console.error('mail', e.message));
    await notifyPaid({ ref: s.reference, destination: dest, amount }).catch(e => console.error('tg', e.message));
  } catch (e) { console.error('hook', e.message); }
  res.status(200).send('ok');
};
