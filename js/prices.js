/* Real Azerbaijani prices by in-game calendar year (data/prices.json).
   Every money amount in the game code is written at 2025 level ("base"); nominal(x, kind) turns it into the
   manat of the current game year: CPI × the category's real level (wages, rent, housing, cars, tech…).
   Wages grow ~1.5%/yr faster than CPI after 2025; tech gets cheaper; before 2006 amounts are new-manat equivalents.
   Amounts already stored in a life (money, asset values, loans, a job's salary) are nominal and never rescaled. */
"use strict";

let PRICES = null;
const PRICE_CACHE = {};
function loadPrices(d) { PRICES = d; for (const k in PRICE_CACHE) delete PRICE_CACHE[k]; }
// the game's calendar year (2025 outside a life, e.g. on the menu)
function priceYear() { return typeof P !== "undefined" && P && P.day != null ? Cal.toYMD(P.day).y : 2025; }
// log-linear interpolation over {year: value} knots; before the first / after the last knot: held flat
function knotAt(knots, y) {
  const ks = knots._k || Object.defineProperty(knots, "_k", { value: Object.keys(knots).map(Number).sort((a, b) => a - b) })._k;
  if (!ks.length) return 1;
  if (y <= ks[0]) return knots[ks[0]];
  if (y >= ks[ks.length - 1]) return knots[ks[ks.length - 1]];
  let i = 1; while (ks[i] < y) i++;
  const a = ks[i - 1], b = ks[i], t = (y - a) / (b - a);
  return Math.exp(Math.log(knots[a]) * (1 - t) + Math.log(knots[b]) * t);
}
// compound a list of [untilYear, rate] segments from the base year to y
function grow(segs, y, base) { let v = 1, from = base; for (const [until, r] of segs || []) { if (y <= from) break; const n = Math.min(y, until) - from; v *= Math.pow(1 + r, n); from = until; } return v; }
function cpiOf(y) {
  if (!PRICES) return 1;
  y = Math.round(y); const B = PRICES.base;
  return y <= B ? knotAt(PRICES.cpi, y) : knotAt(PRICES.cpi, B) * grow(PRICES.cpi_proj, y, B);
}
// real level of a category (2025 = 1): measured knots up to the base year, then real growth
function realOf(kind, y) {
  if (!PRICES) return 1;
  const I = PRICES.idx[kind] || PRICES.idx.cpi, B = PRICES.base;
  y = Math.round(y);
  return y <= B ? knotAt(I.real, y) : knotAt(I.real, B) * grow(I.g, y, B);
}
// nominal price level of a category in year y, relative to 2025
function priceIdx(kind, y) {
  y = Math.round(y == null ? priceYear() : y); const k = (kind || "cpi") + y;
  return PRICE_CACHE[k] ?? (PRICE_CACHE[k] = cpiOf(y) * realOf(kind || "cpi", y));
}
const wageIdx = y => priceIdx("wage", y);
// a sensible rounding: whole manats from 20 ₼, qəpik below
const priceRound = v => !isFinite(v) ? 0 : Math.abs(v) >= 20 ? Math.round(v) : Math.round(v * 100) / 100;
// a 2025 amount in the manat of the game year (kind: cpi | wage | food | rent | house | car | tech | util | edu | ceremony | med | gold)
function nominal(a2025, kind, y) { return priceRound((+a2025 || 0) * priceIdx(kind || "cpi", y)); }
// back to 2025 manat (e.g. to compare a stored salary with the career bands)
function real2025(a, kind, y) { return (+a || 0) / priceIdx(kind || "cpi", y); }
// a reference price (data/prices.json ref): price("rent_baku_1room"), price("wedding", {year: 2010}), price("m2_baku_new", {n: 70})
function price(key, opts) {
  const o = opts || {}, r = PRICES && PRICES.ref[key];
  if (!r) return 0;
  return priceRound(r[0] * (o.n || 1) * priceIdx(o.kind || r[1], o.year));
}
// turn plain 2025 numbers on game objects into getters that always answer in the current year's manat;
// kind may be a function of the object. Arrays ([lo, hi]) are scaled element by element. Writing sets the 2025 base.
function priceify(list, fields, kind) {
  for (const o of [].concat(list)) for (const f of [].concat(fields)) {
    if (!o || typeof o[f] !== "number" && !Array.isArray(o[f])) continue;
    let base = o[f]; const k = typeof kind === "function" ? kind(o) : kind;
    Object.defineProperty(o, f, { enumerable: true, configurable: true,
      get: () => Array.isArray(base) ? base.map(v => nominal(v, k)) : nominal(base, k),
      set: v => { base = Array.isArray(v) ? v.map(x => real2025(x, k)) : real2025(v, k); } });
    Object.defineProperty(o, f + "2025", { enumerable: false, configurable: true, get: () => base });
  }
  return list;
}
// "1 500 ₼" written in event text at 2025 level → the same sum in the game year's manat
function priceText(s, kind) {
  if (!PRICES || typeof s !== "string" || s.indexOf("₼") < 0) return s;
  if (Math.abs(priceIdx(kind || "cpi") - 1) < 0.005) return s;
  const num = n => parseFloat(n.replace(/[\s\u00a0\u202f]/g, "").replace(",", "."));
  return s.replace(/(?:(\d[\d\u00a0\u202f ]*)\s?([–-])\s?)?(\d[\d\u00a0\u202f ]*(?:[.,]\d+)?)\s?₼/g, (m, lo, dash, n) => {
    const v = num(n); if (!isFinite(v)) return m;
    const a = lo != null ? num(lo) : NaN;
    return (isFinite(a) ? fmtMoney(nominal(a, kind)).replace(/\s?₼$/, "") + dash : "") + fmtMoney(nominal(v, kind));
  });
}
// before 2006: amounts are shown in new manat; a note can give the old-manat figure
const oldManat = (v, y) => ((y == null ? priceYear() : y) < 2006 ? Math.round(v * 5000).toLocaleString("az").replace(/,/g, " ") + " köhnə manat" : "");

// event-library hooks (js/interp.js): calendar-year conditions, the savings hit, money text
globalThis.INTERP_EXT = (globalThis.INTERP_EXT || []).concat([{
  cond: {
    cal_year_gte: v => priceYear() >= v,
    cal_year_lt: v => priceYear() < v,
    // [year, month, months]: the game date lies within that many months after year-month (one-off history events)
    cal_window: v => { if (typeof P === "undefined" || !P) return false; const x = Cal.toYMD(P.day), d = x.y * 12 + x.m - (v[0] * 12 + v[1]); return d >= 0 && d <= (v[2] || 12); }
  },
  act: {
    // 2015: savings moved to dollars in February are worth more manat after December
    deval_usd(f, ctx) { const m = Math.max(0, P.money); const gain = Math.round(m * (f - 1) * 0.8); P.money = Math.round((P.money + gain) * 100) / 100; ctx.vars.amount = fmtMoney(gain); ctx.changes.push(["money", gain]); }
  },
  text: {
    cal_year: () => String(priceYear()),
    cash: () => fmtMoney(Math.max(0, Math.round(typeof P !== "undefined" && P ? P.money : 0))),
    old_amount: () => Math.round(Math.max(0, P.money) * 5000).toLocaleString("az").replace(/,/g, " ") + " köhnə manat",
    usd_078: () => "$" + Math.round(Math.max(0, P.money) / 0.78), usd_105: () => "$" + Math.round(Math.max(0, P.money) / 1.05), usd_155: () => "$" + Math.round(Math.max(0, P.money) / 1.55)
  }
}]);

if (typeof module !== "undefined") module.exports = { loadPrices, cpiOf, realOf, priceIdx, nominal, price, priceText };
