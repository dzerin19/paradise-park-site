// Лист з квитком через Resend (потрібен RESEND_API_KEY у Vercel)
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function sendTicket({ to, ref, destination, amount, host }) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !to) return { skipped: true };
  const L = require('./_lib');
  const p = ref.split('-'), code = p[3].toUpperCase(), mk = p[0] === 'MK';
  const dd = L.isOpen(ref) ? L.validText(ref) : L.dayName(p[1]);
  const time = mk ? p[2].slice(0, 2) + ':' + p[2].slice(2) : '';
  const who = String(destination).split(' · ').filter(s => /дор\.|діт\.|пенс\.|УБД|Подарунок/.test(s)).join(' · ');
  const site = 'https://' + (host || 'parkparadise.com.ua');
  const W = L.parseWho(destination), n = W.n, g = re => { const m = String(destination).match(re); return m ? +m[1] : 0; };
  let qrs = '';
  for (let i = 1; i <= n; i++) qrs += `<div style="border-top:${i > 1 ? '2px dashed #E2DED3' : '0'};padding:${i > 1 ? '20px' : '0'} 0 18px">
<div style="font:700 15px Arial,sans-serif;color:#5C6B61;margin-bottom:10px">Квиток ${i} з ${n} · ${W.list[i - 1]}</div>
<img src="${site}/api/qr?r=${ref}&i=${i}" width="200" height="200" alt="QR квитка ${i}" style="display:block;margin:0 auto">
<div style="font:800 26px Arial,sans-serif;letter-spacing:4px;color:#B4530A;margin-top:10px">${code}-${i}</div></div>`;
  const html = `<!doctype html><html><body style="margin:0;background:#F4F2EC;font-family:Inter,Arial,sans-serif;color:#14231A">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table width="100%" style="max-width:460px;background:#fff;border-radius:20px;overflow:hidden" cellpadding="0" cellspacing="0">
<tr><td style="background:#0E1F16;color:#fff;padding:18px 24px;font:700 20px Arial,sans-serif"><img src="${site}/logo.png" width="44" height="44" alt="" style="vertical-align:middle;border-radius:50%;margin-right:10px">Paradise<span style="color:#F6C945">.</span>Park · ваш квиток</td></tr>
<tr><td style="padding:24px;text-align:center">
<div style="font:700 26px Arial,sans-serif;margin-bottom:6px">${dd}${mk ? ' · Миколай о ' + time : ''}</div>
<div style="color:#5C6B61;font-size:15px;margin-bottom:18px">${esc(who)} · ${amount} грн</div>
${qrs}
<p style="font-size:15px;line-height:1.5;text-align:left;margin:22px 0 0">${L.isOpen(ref) ? '' + (L.isWeek(ref) ? 'Приїжджайте в будь-який будній день, з понеділка по п’ятницю. У вихідні з цим квитком потрібна доплата на касі.' : 'Приїжджайте, коли зручно, у будь-який день.') + ' Парк працює 16:00–21:00, останній вхід о 20:00. Квиток діє на один вхід до 28 лютого.<br><br>' : ''}Кожен QR — для однієї людини, можна переслати кожному його квиток. На касі скануємо QR або вводимо код під ним.${g(/(\d+) до 120/) ? ' Малюки до 120 см проходять без квитка.' : ''}${W.p || W.u ? ' Пенсійний і УБД квитки — покажіть на вході посвідчення.' : ''}${mk ? '<br><br>До Миколая підходьте за 5 хвилин до свого часу. Якщо принесли подарунок з ім’ям дитини — залиште його на касі, Миколай вручить його сам.' : ''}</p>
<p style="font-size:14px;color:#5C6B61;text-align:left;margin:16px 0 0">Paradise Park · Тийглаш, траса М06, 15 км від Ужгорода<br>066 840 81 35</p>
<p style="margin:22px 0 0"><a href="https://www.google.com/maps/search/?api=1&query=Paradise+Park+%D0%A2%D0%B8%D0%B9%D0%B3%D0%BB%D0%B0%D1%88" style="display:inline-block;background:#F6C945;color:#0E1F16;font-weight:800;text-decoration:none;padding:14px 24px;border-radius:999px">Прокласти маршрут</a></p>
</td></tr></table></td></tr></table></body></html>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', 'Idempotency-Key': 'ticket-' + ref },
    body: JSON.stringify({
      from: process.env.MAIL_FROM || 'Paradise Park <kvytky@parkparadise.com.ua>',
      to: [to], subject: `Ваш квиток у Paradise Park · ${dd}${mk ? ' · Миколай о ' + time : ''}`, html,
      reply_to: process.env.MAIL_REPLY || undefined,
    }),
  });
  const t = await r.text();
  if (!r.ok) throw new Error('resend ' + r.status + ' ' + t);
  return { sent: true };
}
module.exports = { sendTicket };
