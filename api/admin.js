const L = require('./_lib');
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
module.exports = async (req, res) => {
  const k = String((req.query && req.query.key) || '');
  if (!process.env.ADMIN_KEY || k !== process.env.ADMIN_KEY) return res.status(403).send('Доступ заборонено');
  let list = [];
  try { list = await L.paidBookings(); } catch (e) { return res.status(502).send('Немає зв’язку з monobank: ' + esc(e.message)); }
  list.sort((a, b) => String(a.reference).localeCompare(String(b.reference)));
  let rows = '', last = '';
  for (const x of list) {
    const slot = String(x.reference).split('-').slice(1, 3).join('-');
    if (slot !== last) { rows += `<tr class="h"><td colspan="3">${esc(slot.slice(2, 4) + '.' + slot.slice(0, 2) + ' о ' + slot.slice(5, 7) + ':' + slot.slice(7, 9))}</td></tr>`; last = slot; }
    rows += `<tr><td>${esc(x.destination)}</td><td>${(x.amount / 100).toFixed(0)} грн</td><td>${esc(x.reference.split('-')[3])}</td></tr>`;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><meta name=robots content=noindex><title>Квитки онлайн і Миколай</title>
<style>body{font:16px/1.4 system-ui;margin:16px;color:#17301F}table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #ddd;padding:8px 6px;vertical-align:top}tr.h td{background:#0E1F16;color:#F6C945;font-weight:700}</style>
<h2>Онлайн-квитки і запис до Миколая — оплачено: ${list.length}</h2><p>Код у кінці рядка = код на екрані в гостя.</p><table>${rows || '<tr><td>Поки немає</td></tr>'}</table>`);
};
