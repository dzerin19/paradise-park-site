const L = require('./_lib');
module.exports = async (req, res) => {
  const id = String((req.query && req.query.id) || '').replace(/[^\w-]/g, '').slice(0, 64);
  if (!id) return res.status(400).json({ error: 'id' });
  try {
    const s = await L.mono('/invoice/status?invoiceId=' + encodeURIComponent(id));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ status: s.status, reference: s.reference, destination: s.destination, amount: s.amount });
  } catch (e) { res.status(502).json({ error: 'status' }); }
};
