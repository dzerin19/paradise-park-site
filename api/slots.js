const L = require('./_lib');
module.exports = async (req, res) => {
  let counts = {}, online = true;
  try { counts = L.countBySlot(await L.paidOrders()); } catch (e) { online = false; }
  const now = Date.now();
  const days = L.DAYS.map(d => ({
    date: d.date, label: d.label, short: d.short, prices: L.pricesFor(d.date),
    slots: L.slotsOf(d).map(t => {
      const past = L.slotStart(d.date, t) - now < 10 * 60 * 1000;
      return { t, free: !past && (counts[L.key(d.date, t)] || 0) < L.CAP };
    }),
  }));
  res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=20');
  res.status(200).json({ online, step: L.STEP, max: L.MAX, days });
};
