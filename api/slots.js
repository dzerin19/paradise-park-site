// Ціни онлайн і чи відкритий продаж (загальний квиток, без вибору дня)
const L = require('./_lib');
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=20');
  res.status(200).json({ online: !!process.env.MONO_TOKEN, open: Date.now() <= L.SALE_END, max: L.MAX, prices: L.pricesFor() });
};
