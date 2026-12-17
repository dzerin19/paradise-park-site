// Панель продажів: /api/admin?key=ADMIN_KEY
const L = require('./_lib');
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (s, re) => { const m = String(s).match(re); return m ? +m[1] : 0; };
module.exports = async (req, res) => {
  const k = String((req.query && req.query.key) || '');
  if (!process.env.ADMIN_KEY || k !== process.env.ADMIN_KEY) return res.status(403).send('Доступ заборонено');
  let list = [];
  try { list = await L.paidOrders(); } catch (e) { return res.status(502).send('Немає зв’язку з monobank: ' + esc(e.message)); }
  const days = {};
  for (const x of list) {
    const p = String(x.reference).split('-'), d = p[1];
    const D = days[d] || (days[d] = { orders: 0, sum: 0, a: 0, k: 0, s: 0, myk: [], plain: [] });
    const dest = String(x.destination || '');
    const o = { ref: p[3].toUpperCase(), time: p[2] === '0000' ? '' : p[2].slice(0, 2) + ':' + p[2].slice(2), dest, sum: x.amount / 100,
      a: num(dest, /(\d+) дор\./), k: num(dest, /(\d+) діт\./), s: num(dest, /(\d+) до 120/) };
    D.orders++; D.sum += o.sum; D.a += o.a; D.k += o.k; D.s += o.s;
    (o.time ? D.myk : D.plain).push(o);
  }
  const keys = Object.keys(days).sort();
  const T = keys.reduce((t, d) => { const D = days[d]; t.o += D.orders; t.sum += D.sum; t.p += D.a + D.k + D.s; return t; }, { o: 0, sum: 0, p: 0 });
  const label = d => { const day = L.DAYS.find(x => x.date.slice(5).replace('-', '') === d); return day ? day.label : d.slice(2) + '.' + d.slice(0, 2); };
  const who = o => o.dest.split(' · ').filter(s => !/^Квитки|^Миколай/.test(s)).join(' · ');
  let html = '';
  for (const d of keys) {
    const D = days[d];
    html += `<section><h2>${esc(label(d))}</h2>
<div class="kpi"><div><b>${D.sum.toLocaleString('uk-UA')} грн</b><small>виручка</small></div><div><b>${D.a + D.k + D.s}</b><small>гостей (${D.a} дор. · ${D.k} діт. · ${D.s} до 120 см)</small></div><div><b>${D.myk.length}</b><small>зустрічей з Миколаєм</small></div></div>`;
    if (D.myk.length) html += '<h3>Розклад Миколая</h3><table>' + D.myk.sort((a, b) => a.time.localeCompare(b.time)).map(o => `<tr><td class="t">${o.time}</td><td>${esc(who(o))}</td><td class="c">${o.ref}</td></tr>`).join('') + '</table>';
    if (D.plain.length) html += '<h3>Квитки без Миколая</h3><table>' + D.plain.map(o => `<tr><td>${esc(who(o))}</td><td>${o.sum} грн</td><td class="c">${o.ref}</td></tr>`).join('') + '</table>';
    html += '</section>';
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><meta name=robots content=noindex><title>Продажі · Paradise Park</title>
<style>body{font:15px/1.45 system-ui;margin:0;background:#F4F2EC;color:#14231A}header{background:#0E1F16;color:#fff;padding:18px}header h1{margin:0;font-size:20px}header p{margin:4px 0 0;opacity:.75;font-size:13px}
.tot{display:flex;gap:10px;padding:14px 14px 0}.tot div,.kpi div{flex:1;background:#fff;border-radius:16px;padding:12px}.tot b,.kpi b{display:block;font-size:22px}.tot small,.kpi small{color:#5C6B61;font-size:12px}
section{background:#fff;margin:14px;border-radius:20px;padding:14px}section h2{margin:0 0 10px;font-size:18px}.kpi{display:flex;gap:8px}.kpi div{background:#F4F2EC}
h3{font-size:14px;margin:16px 0 6px;color:#5C6B61;text-transform:uppercase;letter-spacing:.05em}table{border-collapse:collapse;width:100%}td{border-top:1px solid #eee;padding:8px 4px;vertical-align:top}td.t{font-weight:800;white-space:nowrap;color:#B4530A}td.c{font-weight:800;letter-spacing:.08em;text-align:right}
.bar{display:flex;gap:8px;padding:14px}.bar a{flex:1;text-align:center;background:#0E1F16;color:#F6C945;text-decoration:none;font-weight:800;border-radius:14px;padding:12px}</style>
<header><h1>Продажі онлайн · Paradise Park</h1><p>Оновлено ${new Date().toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv' })} · дані з monobank</p></header>
<div class="tot"><div><b>${T.sum.toLocaleString('uk-UA')} грн</b><small>усього</small></div><div><b>${T.o}</b><small>замовлень</small></div><div><b>${T.p}</b><small>гостей</small></div></div>
${html || '<section><p>Поки продажів немає.</p></section>'}
<div class="bar"><a href="">Оновити</a><a href="/kasa?key=${encodeURIComponent(k)}">Сканер на вході</a></div>`);
};
