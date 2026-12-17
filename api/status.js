const L = require('./_lib');
module.exports = async (req, res) => {
  const id = String((req.query && req.query.id) || '').replace(/[^\w-]/g, '').slice(0, 64);
  if (!id) return res.status(400).json({ error: 'id' });
  try {
    const s = await L.mono('/invoice/status?invoiceId=' + encodeURIComponent(id));
    res.setHeader('Cache-Control', 'no-store');
    const mail = !!process.env.RESEND_API_KEY, em = (String(s.destination || '').match(/[\w.+-]+@[\w-]+\.[\w.-]+/) || [''])[0];
    // коли пошта налаштована — QR лише в листі, на сайті не показуємо
    res.status(200).json(mail ? { status: s.status, reference: s.reference, amount: s.amount, mail: true, email: em.replace(/^(.{2}).*(@.*)$/, '$1***$2') } : { status: s.status, reference: s.reference, destination: s.destination, amount: s.amount });
  } catch (e) { res.status(502).json({ error: 'status' }); }
};
