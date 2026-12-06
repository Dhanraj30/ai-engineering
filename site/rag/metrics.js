// Retrieval metrics computed live on one ranked list. The reader toggles which
// results are relevant and moves k. Illustrative results for one query.
import { slider } from "../shared/js/viz.js";

const QUERY = "How many days do I have to request a refund?";
const RESULTS = [
  "Refunds go back to your original payment method.",
  "You can request a refund within 30 days of purchase.",
  "Annual plans: refunds within 30 days, pro-rated after that.",
  "Returns and exchanges for hardware.",
  "How to cancel your plan.",
  "Billing discounts on annual plans.",
  "Refund requests after 30 days need manager approval.",
  "Payment methods we accept.",
  "Invoices and receipts.",
  "Contacting support.",
];
const MISSED = ["Gift-card refunds: a 14-day window.", "Refunds for orders paid by bank transfer.", "EU customers: statutory withdrawal period."];

/** Pure metric maths. rel: boolean[] in rank order; missed: relevant chunks not in the list. */
export function retrievalMetrics(rel, k, missed) {
  const totalRel = rel.filter(Boolean).length + missed;
  const hits = rel.slice(0, k).filter(Boolean).length;
  const first = rel.findIndex(Boolean);
  const dcg = rel.slice(0, k).reduce((s, r, i) => s + (r ? 1 / Math.log2(i + 2) : 0), 0);
  let idcg = 0;
  for (let i = 0; i < Math.min(k, totalRel); i++) idcg += 1 / Math.log2(i + 2);
  return {
    hits,
    totalRel,
    recall: totalRel ? hits / totalRel : 0,
    precision: hits / k,
    rr: first >= 0 ? 1 / (first + 1) : 0,
    firstRank: first + 1,
    ndcg: idcg ? dcg / idcg : 0,
  };
}

export function mountMetrics() {
  const host = document.querySelector("#metrics-viz");
  host.innerHTML = `<div class="mx">
      <p class="mx-q">Query: <code>${QUERY}</code></p>
      <div class="mx-list" role="list"></div>
      <p class="mx-missed"></p>
      <div class="rag-stats" aria-live="polite"></div>
    </div>`;
  const list = host.querySelector(".mx-list");
  const missedEl = host.querySelector(".mx-missed");
  const stats = host.querySelector(".rag-stats");

  const rel = RESULTS.map((_, i) => [1, 2, 6].includes(i));
  let k = 5;
  let missed = 1;

  const rows = RESULTS.map((text, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mx-row";
    b.setAttribute("role", "listitem");
    b.innerHTML = `<span class="mx-rank">#${i + 1}</span><span>${text}</span><span class="mx-flag"></span>`;
    b.addEventListener("click", () => {
      rel[i] = !rel[i];
      render();
    });
    return b;
  });
  const cut = document.createElement("div");
  cut.className = "mx-cut";
  cut.innerHTML = "<span></span>";

  function render() {
    list.replaceChildren(...rows.slice(0, k), cut, ...rows.slice(k));
    rows.forEach((b, i) => {
      b.classList.toggle("is-rel", rel[i]);
      b.classList.toggle("is-out", i >= k);
      b.setAttribute("aria-pressed", rel[i]);
      b.querySelector(".mx-flag").textContent = rel[i] ? "✓ relevant" : "not relevant";
    });
    cut.firstChild.textContent = `top-k cut · k = ${k}`;
    missedEl.innerHTML = missed
      ? `<b>+ ${missed} relevant chunk${missed > 1 ? "s" : ""} never retrieved:</b> ${MISSED.slice(0, missed).join(" · ")}`
      : "Every relevant chunk is somewhere in this list.";

    const m = retrievalMetrics(rel, k, missed);
    const pct = (v) => `${Math.round(v * 100)}%`;
    stats.innerHTML = `
      <div><b>${pct(m.recall)}</b><span>Recall@${k}</span><small>${m.hits} of ${m.totalRel} found</small></div>
      <div><b>${pct(m.precision)}</b><span>Precision@${k}</span><small>${m.hits} of ${k} relevant</small></div>
      <div><b>${m.rr.toFixed(2)}</b><span>Reciprocal rank</span><small>${m.firstRank > 0 ? `first relevant at #${m.firstRank}` : "no relevant result"}</small></div>
      <div><b>${m.ndcg.toFixed(2)}</b><span>nDCG@${k}</span><small>rank-aware, 0 to 1</small></div>`;
  }

  const ctr = document.querySelector("#metrics-controls");
  slider(ctr, { label: "k", min: 1, max: 10, value: k, onInput: (v) => ((k = v), render()) });
  slider(ctr, { label: "Relevant chunks never retrieved", min: 0, max: 3, value: missed, onInput: (v) => ((missed = v), render()) });
  render();
}
