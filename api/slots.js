// Ціни онлайн, види квитків і чи відкритий продаж
const L = require('./_lib');
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=20');
  res.status(200).json({ online: !!process.env.MONO_TOKEN, open: !L.NOTICE && Date.now() <= L.SALE_END, notice: L.NOTICE, weekend: L.isWeekend(), max: L.MAX,
    types: L.typesNow().map(id => ({ id, prices: L.pricesFor(id) })) });
};
