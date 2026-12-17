const L = require('./_lib');
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
module.exports = async (req, res) => {
  const k = String((req.query && req.query.key) || '');
  if (!process.env.ADMIN_KEY || k !== process.env.ADMIN_KEY) return res.status(403).send('Доступ заборонено');
  let list = [];
  try { list = await L.paidOrders(); } catch (e) { return res.status(502).send('Немає зв’язку з monobank: ' + esc(e.message)); }
  const sk = r => { const p = String(r).split('-'); return p[1] + '-' + (p[2] === '0000' ? '9999' : p[2]); };
  list.sort((a, b) => sk(a.reference).localeCompare(sk(b.reference)));
  let rows = '', last = '';
  for (const x of list) {
    const p = String(x.reference).split('-');
    const head = p[1].slice(2) + '.' + p[1].slice(0, 2) + (p[2] === '0000' ? ' · без Миколая' : ' · Миколай о ' + p[2].slice(0, 2) + ':' + p[2].slice(2));
    if (head !== last) { rows += `<tr class="h"><td colspan="3">${esc(head)}</td></tr>`; last = head; }
    rows += `<tr><td>${esc(x.destination)}</td><td>${(x.amount / 100).toFixed(0)} грн</td><td><b>${esc(p[3].toUpperCase())}</b></td></tr>`;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><meta name=robots content=noindex><title>Онлайн-квитки</title>
<style>body{font:16px/1.4 system-ui;margin:16px;color:#17301F}table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #ddd;padding:8px 6px;vertical-align:top}tr.h td{background:#0E1F16;color:#F6C945;font-weight:700}a{color:#17301F}</style>
<h2>Онлайн-квитки — оплачено: ${list.length}</h2><p><a href="/kasa?key=${encodeURIComponent(k)}">→ Сканер на вході</a></p><table>${rows || '<tr><td>Поки немає</td></tr>'}</table>`);
};
