// Вебхук Telegram-бота. Одноразове підключення: /api/tg?setup=ADMIN_KEY
const T = require('./_tg');
const same = (a, b) => !!a && !!b && String(a) === String(b);
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const q = req.query || {};
  if (req.method === 'GET') {
    if (!same(q.setup, process.env.ADMIN_KEY)) return res.status(403).send('Доступ заборонено');
    if (!T.on()) return res.status(200).send('Бракує TG_TOKEN у Vercel. Додайте змінну і зробіть Redeploy.');
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const r = await T.call('setWebhook', { url: `https://${host}/api/tg`, secret_token: T.secret(), allowed_updates: ['message', 'callback_query'] });
    await T.call('setMyCommands', { commands: [{ command: 'today', description: 'Оплати за сьогодні' }, { command: 'all', description: 'Усі оплати з 1 січня' }, { command: 'stop', description: 'Вимкнути сповіщення' }] });
    const me = await T.call('getMe', {});
    return res.status(200).send(r.ok ? `Готово. Бот @${me.result && me.result.username} підключений. Напишіть йому: /start і ключ каси.` : 'Telegram не прийняв токен. Перевірте TG_TOKEN.');
  }
  if (!T.on() || !same(req.headers['x-telegram-bot-api-secret-token'], T.secret())) return res.status(403).send('no');
  let u = req.body; if (typeof u === 'string') { try { u = JSON.parse(u); } catch { u = {}; } }
  try {
    const cb = u.callback_query, m = cb ? cb.message : u.message;
    if (!m || !m.chat) return res.status(200).send('ok');
    const id = String(m.chat.id), txt = cb ? '/' + cb.data : String(m.text || '').trim();
    if (cb) await T.call('answerCallbackQuery', { callback_query_id: cb.id });
    const [cmd, arg] = txt.replace(/^(\/\w+)@\w+/, '$1').split(/\s+/);
    const known = (await T.chats()).includes(id);
    if (cmd === '/start') {
      if (arg) await T.call('deleteMessage', { chat_id: id, message_id: m.message_id }); // ключ не лишаємо в чаті
      if (known || same(arg, process.env.ADMIN_KEY)) { if (!known) await T.addChat(id); await T.send(id, 'Підключено ✓ Сюди приходитиме кожна онлайн-оплата.\n\n' + await T.report('today')); }
      else await T.call('sendMessage', { chat_id: id, text: 'Доступ лише для команди парку. Напишіть: /start і ключ каси через пробіл.' });
    } else if (known && cmd === '/today') await T.send(id, await T.report('today'));
    else if (known && cmd === '/all') await T.send(id, await T.report('all'));
    else if (known && cmd === '/stop') { await T.dropChat(id); await T.call('sendMessage', { chat_id: id, text: 'Сповіщення вимкнено. Повернути: /start і ключ.' }); }
  } catch (e) { console.error('tg', e.message); }
  res.status(200).send('ok');
};
