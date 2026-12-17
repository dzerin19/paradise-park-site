// /api/qr?r=MK-1219-1630-abc123 → GIF з QR "PP:<ref>"
const qrcode = require('./_qrcode.js');
module.exports = (req, res) => {
  const r = String((req.query && req.query.r) || '');
  if (!/^(MK|TK)-\d{4}-\d{4}-[0-9a-f]{6}$/.test(r)) return res.status(400).send('bad');
  const i = parseInt((req.query && req.query.i) || '0', 10);
  if (!(i >= 0 && i <= 20)) return res.status(400).send('bad');
  const q = qrcode(0, 'M'); q.addData('PP:' + r + (i ? '/' + i : '')); q.make();
  const buf = Buffer.from(q.createDataURL(8, 16).split(',')[1], 'base64');
  res.setHeader('Content-Type', 'image/gif');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.status(200).send(buf);
};
