/*
 * tools-budget.js — page glue for /tools/budget-matcher.html (M3 T3).
 * Reads income/deposit from the form (or the query string), renders the
 * shortlist, and mirrors the state into the URL so results are shareable.
 * All math lives in matcher.js, which mirrors budget_matcher_uk.py.
 */
(function () {
  "use strict";
  const form = document.getElementById("budget-form");
  const incomeInput = document.getElementById("income");
  const depositInput = document.getElementById("deposit");
  const summary = document.getElementById("budget-summary");
  const errorBox = document.getElementById("budget-error");
  const table = document.getElementById("budget-results");
  const empty = document.getElementById("budget-empty");
  let areas = [];

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function money(v) {
    return "£" + Math.round(v).toLocaleString("en-GB");
  }

  function cell(v, fmt) {
    return v === undefined ? "<td>—</td>" : "<td>" + (fmt ? fmt(v) : esc(v)) + "</td>";
  }

  function render(rows, budget) {
    errorBox.hidden = true;
    summary.hidden = false;
    summary.innerHTML = "Budget cap: <strong>" + money(budget) + "</strong> — " +
      rows.length + " of " + areas.length + " areas have an average price at or below " +
      "it. Sorted by Market Score; areas without a published score follow.";
    empty.hidden = rows.length > 0;
    table.hidden = rows.length === 0;
    table.tBodies[0].innerHTML = rows.map(r =>
      "<tr><td><a href=\"../areas/" + encodeURIComponent(r.slug) + ".html\">" +
      esc(r.name) + "</a></td>" +
      "<td>" + money(r.price) + "</td>" +
      "<td>" + money(r.headroom) + "</td>" +
      cell(r.market_score, v => String(Math.round(v))) +
      cell(r.verdict) +
      cell(r.gross_yield, v => v.toFixed(1) + "%") +
      cell(r.flood_pct, v => v.toFixed(1) + "%") +
      "</tr>").join("");
  }

  function run(income, deposit, updateUrl) {
    const i = Number(income);
    const d = Number(deposit);
    if (!isFinite(i) || !isFinite(d) || i <= 0 || d < 0) {
      summary.hidden = true;
      table.hidden = true;
      empty.hidden = true;
      errorBox.hidden = false;
      errorBox.textContent = "Enter a positive income and a deposit of zero or more.";
      return;
    }
    if (updateUrl) {
      const u = new URL(window.location.href);
      u.searchParams.set("income", String(Math.round(i)));
      u.searchParams.set("deposit", String(Math.round(d)));
      window.history.replaceState({}, "", u);
    }
    render(matcherMatch(areas, i, d), matcherMaxPrice(i, d));
  }

  form.addEventListener("submit", ev => {
    ev.preventDefault();
    run(incomeInput.value, depositInput.value, true);
  });

  const q = new URLSearchParams(window.location.search);
  if (q.get("income") !== null && q.get("deposit") !== null) {
    incomeInput.value = q.get("income");
    depositInput.value = q.get("deposit");
  }

  fetch(form.dataset.assetUrl)
    .then(res => {
      if (!res.ok) throw new Error("asset " + res.status);
      return res.json();
    })
    .then(asset => {
      areas = asset.areas || [];
      if (q.get("income") !== null && q.get("deposit") !== null) {
        run(q.get("income"), q.get("deposit"), false);
      }
    })
    .catch(() => {
      errorBox.hidden = false;
      errorBox.textContent = "The area data failed to load — please refresh the page.";
    });
})();
