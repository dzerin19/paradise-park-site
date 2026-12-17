const L = require('./_lib');
module.exports = async (req, res) => {
  let counts = {}, online = true;
  try { counts = L.countBySlot(await L.paidBookings()); }
  catch (e) { online = false; }
  const now = Date.now();
  const days = L.DAYS.map(d => ({
    date: d.date, label: d.label, prices: L.pricesFor(d.date),
    slots: L.slotsOf(d).map(t => {
      const used = counts[L.key(d.date, t)] || 0;
      const past = L.slotStart(d.date, t) - now < 10 * 60 * 1000;
      return { t, left: past ? 0 : Math.max(0, L.CAP - used), past };
    }),
  }));
  res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=30');
  res.status(200).json({ online, cap: L.CAP, max: L.MAX, days });
};
