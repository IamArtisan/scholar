// Formulas used by the Electricity bill page's labs and examples, checked by tests/electricity-bill.test.mjs.
// Pure functions. Power in watts, energy in kWh ("units"), money in taka, VAT in percent.
// EXAMPLE holds round illustrative rates, NOT a published tariff: the page says so wherever it shows them.
// Works in the browser (window.ElectricityBill) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ElectricityBill = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const clean = x => (Math.abs(x) < 1e-9 ? 0 : x);
  // Any missing, negative or non-numeric input counts as 0, so an empty input box never produces NaN.
  const pos = x => (Number.isFinite(+x) && +x > 0 ? +x : 0);

  // Upper limit of each slab in units; the last slab has no limit.
  const LIMITS = [75, 200, 300, 400, 600, Infinity];
  const LIFELINE_MAX = 50;
  const EXAMPLE = { lifeline: 5, rates: [6, 8, 9, 10, 15, 17], demand: 40, vat: 5 };

  /* ---------- energy ---------- */
  // E (kWh) = P (W) × quantity × hours per day × days / 1000
  const energy = (watts, hours, days = 30, qty = 1) => clean(pos(watts) * pos(qty) * Math.min(24, pos(hours)) * pos(days) / 1000);
  // items: [{ w, qty, h }] -> kWh of each, their exact total, and the whole units that get billed
  function usage(items, days = 30) {
    const each = items.map(a => energy(a.w, a.h, days, a.qty));
    const total = clean(each.reduce((s, e) => s + e, 0));
    return { each, total, units: Math.round(total), connectedKW: items.reduce((s, a) => s + pos(a.w) * pos(a.qty), 0) / 1000 };
  }
  // Units used between two meter readings; null if the readings are the wrong way round.
  const meterUnits = (previous, current) => (pos(current) >= pos(previous) ? clean(pos(current) - pos(previous)) : null);

  /* ---------- slabs ---------- */
  // Lifeline rule: a month of at most 50 units is billed entirely at the lifeline rate. Above that, the
  // units fill the slabs from the bottom and each slab's units are billed at that slab's own rate.
  function slabs(units, tariff = EXAMPLE) {
    const u = pos(units);
    if (u === 0) return [];
    if (u <= LIFELINE_MAX) return [{ slab: 'lifeline', from: 0, to: u, units: u, rate: pos(tariff.lifeline), cost: clean(u * pos(tariff.lifeline)) }];
    const rows = []; let from = 0;
    for (let i = 0; i < LIMITS.length && u > from; i++) {
      const to = Math.min(u, LIMITS[i]), rate = pos(tariff.rates[i]);
      rows.push({ slab: i, from, to, units: to - from, rate, cost: clean((to - from) * rate) });
      from = LIMITS[i];
    }
    return rows;
  }
  const energyCharge = (units, tariff = EXAMPLE) => clean(slabs(units, tariff).reduce((s, r) => s + r.cost, 0));
  // Rate of the last unit used (0 when nothing is used).
  const topRate = (units, tariff = EXAMPLE) => { const r = slabs(units, tariff); return r.length ? r[r.length - 1].rate : 0; };

  /* ---------- the bill ---------- */
  // total = (energy charge + demand charge) × (1 + VAT/100), demand charge = sanctioned kW × rate per kW
  function bill(units, loadKW, tariff = EXAMPLE) {
    const energyCost = energyCharge(units, tariff);
    const demand = clean(pos(loadKW) * pos(tariff.demand));
    const subtotal = energyCost + demand;
    const vat = clean(subtotal * pos(tariff.vat) / 100);
    const total = clean(subtotal + vat), u = pos(units);
    return { units: u, energy: energyCost, demand, subtotal, vat, total, average: u > 0 ? total / u : null };
  }
  // Change in the monthly bill when an appliance drawing oldW is replaced by one drawing newW.
  // The removed units can't exceed what the home uses. A thirstier replacement gives negative savings.
  function saving(units, oldW, newW, hours, days = 30, tariff = EXAMPLE) {
    const before = Math.round(pos(units));
    const wanted = Math.round(energy(oldW, hours, days)) - Math.round(energy(newW, hours, days));
    const saved = Math.min(before, wanted), after = before - saved;
    const energySaved = clean(energyCharge(before, tariff) - energyCharge(after, tariff));
    const money = clean(energySaved * (1 + pos(tariff.vat) / 100));
    return { before, after, saved, capped: wanted > before, energySaved, money, perUnit: saved !== 0 ? money / saved : null };
  }

  /* ---------- formatting ---------- */
  // South Asian digit grouping: 123456.5 -> "৳1,23,456.50". Whole amounts drop the decimals.
  function taka(x) {
    if (!Number.isFinite(x)) return '—';
    const v = Math.round(Math.abs(x) * 100 + 1e-7) / 100;
    let [int, frac] = v.toFixed(2).split('.');
    if (int.length > 3) int = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + int.slice(-3);
    return (x < 0 && v > 0 ? '−' : '') + '৳' + int + (frac === '00' ? '' : '.' + frac);
  }

  return { LIMITS, LIFELINE_MAX, EXAMPLE, energy, usage, meterUnits, slabs, energyCharge, topRate, bill, saving, taka };
});
