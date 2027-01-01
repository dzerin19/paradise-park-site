// Серверний облік пройдених QR (Vercel Blob). Один QR = один прохід, з будь-якого телефону каси.
let B = null; try { B = require('@vercel/blob'); } catch (e) { }
const on = () => !!(B && process.env.BLOB_READ_WRITE_TOKEN);
const path = (ref, i) => `used/${ref}-${i}.json`;
const hm = t => new Date(t).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' });
async function info(ref, i) {
  if (!on()) return null;
  try { const h = await B.head(path(ref, i)); return { at: hm(h.uploadedAt) }; }
  catch (e) { if (e instanceof B.BlobNotFoundError || /not.?found/i.test(e.message)) return false; throw e; }
}
// Атомарно: put без перезапису. Якщо файл уже є — квиток уже пройшов.
async function mark(ref, i) {
  if (!on()) return { ok: true, local: true };
  try {
    await B.put(path(ref, i), JSON.stringify({ at: new Date().toISOString() }), { access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'application/json' });
    return { ok: true, at: hm(Date.now()) };
  } catch (e) {
    const prev = await info(ref, i).catch(() => null);
    if (prev) return { ok: false, at: prev.at };
    throw e;
  }
}
async function countFor(ref, n) {
  if (!on()) return null;
  const r = await B.list({ prefix: `used/${ref}-`, limit: 100 });
  return r.blobs.length;
}
module.exports = { on, info, mark, countFor };
