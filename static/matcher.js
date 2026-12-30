/*
 * matcher.js — client-side engine for the UK tool pages (M3).
 *
 * Mirrors scripts/budget_matcher_uk.py exactly (same stated parameters, same
 * formulas); a pytest runs this file under Node and asserts numeric parity.
 * Plain browser-global script: no dependencies, no build step.
 *
 * The affordability model is a stated, documented parameter set (see the
 * methodology link on the tool pages) — not a data claim. Missing inputs
 * drop clauses; nothing here prints null/NaN.
 */
const MATCHER_PARAMS = {
  income_multiple: 4.5,      // loan capped at this multiple of gross income
  min_deposit_share: 0.10,   // deposit must cover this share of the price
  stress_rate: 0.08,         // annual rate used for the payment stress test
  term_years: 25,            // repayment term for the stress test
  max_payment_share: 0.40,   // stressed payment ≤ share of gross monthly income
};

function matcherMonthlyPayment(principal, annualRate, years) {
  const n = Math.round(years) * 12;
  if (!(principal > 0) || n <= 0) return 0.0;
  const r = annualRate / 12.0;
  if (r === 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

function matcherPrincipalForPayment(payment, annualRate, years) {
  const n = Math.round(years) * 12;
  if (!(payment > 0) || n <= 0) return 0.0;
  const r = annualRate / 12.0;
  if (r === 0) return payment * n;
  return (payment * (1 - Math.pow(1 + r, -n))) / r;
}

function matcherMaxPrice(income, deposit) {
  if (income === null || income === undefined ||
      deposit === null || deposit === undefined) return null;
  const i = Number(income);
  const d = Number(deposit);
  if (!isFinite(i) || !isFinite(d)) return null;
  if (i <= 0 || d < 0) return null;
  const incomeCap = i * MATCHER_PARAMS.income_multiple + d;
  const depositCap = d / MATCHER_PARAMS.min_deposit_share;
  const paymentCap = (MATCHER_PARAMS.max_payment_share * i) / 12.0;
  const stressCap = matcherPrincipalForPayment(
    paymentCap, MATCHER_PARAMS.stress_rate, MATCHER_PARAMS.term_years);
  return Math.min(incomeCap, depositCap, stressCap);
}

/* Areas whose average price fits the budget, best Market Score first.
 * Missing flags stay absent from the row — never null. */
function matcherMatch(areas, income, deposit, limit) {
  const budget = matcherMaxPrice(income, deposit);
  if (budget === null || !(budget > 0)) return [];
  const rows = [];
  for (const rec of areas || []) {
    if (rec.price === undefined || rec.price === null) continue;
    const price = Number(rec.price);
    if (!isFinite(price) || price > budget) continue;
    const row = {
      name: rec.name,
      slug: rec.slug,
      country: rec.country || "",
      price: price,
      headroom: budget - price,
    };
    // Flags copy through under their asset key names (the asset is the
    // contract); absent flags stay absent — never null.
    const flags = [
      "market_score",
      "verdict",
      "fv_gap",
      "gross_yield",
      "flood_pct",
      "epc_headroom",
      "price_to_income",
    ];
    for (const key of flags) {
      if (rec[key] !== undefined && rec[key] !== null) row[key] = rec[key];
    }
    rows.push(row);
  }
  rows.sort((a, b) => {
    const an = a.market_score === undefined;
    const bn = b.market_score === undefined;
    if (an !== bn) return an ? 1 : -1;
    if (!an && a.market_score !== b.market_score) return b.market_score - a.market_score;
    return a.price - b.price;
  });
  if (limit !== undefined && limit !== null) return rows.slice(0, limit);
  return rows;
}

function matcherFormatGBP(v) {
  return "£" + Math.round(v).toLocaleString("en-GB");
}
