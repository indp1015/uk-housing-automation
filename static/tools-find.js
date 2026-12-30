/*
 * tools-find.js — page glue for /tools/find-my-area.html (M3 T4).
 * Filters and sorts the per-area asset in the browser; the filter state is
 * mirrored into the query string so any result set has a shareable URL.
 * No math beyond filtering/sorting — prices and flags come straight from the
 * build-time asset (data/matcher_areas.json).
 */
(function () {
  "use strict";
  const form = document.getElementById("find-form");
  const fields = {
    country: document.getElementById("f-country"),
    minPrice: document.getElementById("f-min-price"),
    maxPrice: document.getElementById("f-max-price"),
    minYield: document.getElementById("f-min-yield"),
    minScore: document.getElementById("f-min-score"),
    maxFlood: document.getElementById("f-max-flood"),
    sort: document.getElementById("f-sort"),
  };
  const count = document.getElementById("find-count");
  const errorBox = document.getElementById("find-error");
  const table = document.getElementById("find-results");
  const empty = document.getElementById("find-empty");
  let areas = [];

  const SORTS = {
    score: (a, b) => (b.market_score ?? -1) - (a.market_score ?? -1),
    priceAsc: (a, b) => a.price - b.price,
    priceDesc: (a, b) => b.price - a.price,
    yield: (a, b) => (b.gross_yield ?? -1) - (a.gross_yield ?? -1),
  };

  const PARAMS = ["country", "minPrice", "maxPrice", "minYield", "minScore", "maxFlood", "sort"];

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function money(v) {
    return "£" + Math.round(v).toLocaleString("en-GB");
  }

  function num(v) {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return isFinite(n) ? n : null;
  }

  function passes(r, f) {
    if (f.country && r.country !== f.country) return false;
    if (f.minPrice !== null && !(r.price >= f.minPrice)) return false;
    if (f.maxPrice !== null && !(r.price <= f.maxPrice)) return false;
    // Threshold filters need the figure to exist — absent facts drop out.
    if (f.minYield !== null && !(r.gross_yield !== undefined && r.gross_yield >= f.minYield)) return false;
    if (f.minScore !== null && !(r.market_score !== undefined && r.market_score >= f.minScore)) return false;
    if (f.maxFlood !== null && !(r.flood_pct !== undefined && r.flood_pct <= f.maxFlood)) return false;
    return true;
  }

  function readForm() {
    const f = {};
    for (const k of PARAMS) {
      f[k] = fields[k].value;
    }
    f.minPrice = num(f.minPrice);
    f.maxPrice = num(f.maxPrice);
    f.minYield = num(f.minYield);
    f.minScore = num(f.minScore);
    f.maxFlood = num(f.maxFlood);
    return f;
  }

  function applyFilters(f) {
    const rows = areas.filter(r => passes(r, f)).sort(SORTS[f.sort] || SORTS.score);
    errorBox.hidden = true;
    count.hidden = false;
    count.textContent = rows.length + " of " + areas.length + " areas match.";
    empty.hidden = rows.length > 0;
    table.hidden = rows.length === 0;
    table.tBodies[0].innerHTML = rows.map(r =>
      "<tr><td><a href=\"../areas/" + encodeURIComponent(r.slug) + ".html\">" +
      esc(r.name) + "</a></td>" +
      "<td>" + esc(r.country) + "</td>" +
      "<td>" + money(r.price) + "</td>" +
      (r.market_score === undefined ? "<td>—</td>" : "<td>" + Math.round(r.market_score) + "</td>") +
      (r.gross_yield === undefined ? "<td>—</td>" : "<td>" + r.gross_yield.toFixed(1) + "%</td>") +
      (r.verdict === undefined ? "<td>—</td>" : "<td>" + esc(r.verdict) + "</td>") +
      (r.flood_pct === undefined ? "<td>—</td>" : "<td>" + r.flood_pct.toFixed(1) + "%</td>") +
      "</tr>").join("");
  }

  function run(updateUrl) {
    const f = readForm();
    if (updateUrl) {
      const u = new URL(window.location.href);
      for (const k of PARAMS) {
        if (fields[k].value !== "") u.searchParams.set(k, fields[k].value);
        else u.searchParams.delete(k);
      }
      window.history.replaceState({}, "", u);
    }
    applyFilters(f);
  }

  form.addEventListener("submit", ev => {
    ev.preventDefault();
    run(true);
  });

  const q = new URLSearchParams(window.location.search);
  for (const k of PARAMS) {
    if (q.get(k) !== null && fields[k].options) {
      for (const opt of fields[k].options) {
        if (opt.value === q.get(k)) fields[k].value = opt.value;
      }
    } else if (q.get(k) !== null) {
      fields[k].value = q.get(k);
    }
  }

  fetch(form.dataset.assetUrl)
    .then(res => {
      if (!res.ok) throw new Error("asset " + res.status);
      return res.json();
    })
    .then(asset => {
      areas = asset.areas || [];
      run(false);
    })
    .catch(() => {
      count.hidden = true;
      table.hidden = true;
      empty.hidden = true;
      errorBox.hidden = false;
      errorBox.textContent = "The area data failed to load — please refresh the page.";
    });
})();
