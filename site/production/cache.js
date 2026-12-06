// Exact vs semantic cache. A threshold slider shows the core tension: low enough
// to catch paraphrases is low enough for "cancel order 124" to hit "cancel order 123".
// Stored entries, answers and similarity scores are illustrative.
import { d3, svgIn, C, slider, buttons } from "../shared/js/viz.js";

const ME = "u_17";
const ENTRIES = [
  { q: "cancel order 123", owner: "u_17", a: "Order 123 has been cancelled." },
  { q: "How can I reset my password?", owner: "all", a: "Settings → Security → Reset password." },
  { q: "What is your refund policy?", owner: "all", a: "Refunds go back to the original payment method." },
  { q: "What's my account balance?", owner: "u_42", a: "Your balance is $2,140." },
  { q: "track my parcel", owner: "u_17", a: "Your parcel is out for delivery." },
];
const QUERIES = [
  { q: "cancel order 124", short: "cancel order 124", sims: [0.97, 0.18, 0.41, 0.22, 0.48], correct: null },
  { q: "how do I reset my password", short: "reset my password", sims: [0.16, 0.94, 0.3, 0.27, 0.21], correct: 1 },
  { q: "What is your refund policy?", short: "refund policy", sims: [0.39, 0.28, 1.0, 0.31, 0.33], correct: 2 },
  { q: "show my account balance", short: "account balance", sims: [0.25, 0.26, 0.35, 0.93, 0.29], correct: null },
];

const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
// FNV-1a, shown as 8 hex digits: a real hash of the normalised prompt.
function hash(s) {
  let h = 0x811c9dc5;
  for (const ch of s) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** Pure: outcome of one query for a threshold and scoping policy. */
export function outcome(qi, tau, scoped) {
  const Q = QUERIES[qi];
  const allowed = ENTRIES.map((e) => !scoped || e.owner === "all" || e.owner === ME);
  let best = -1;
  Q.sims.forEach((s, i) => {
    if (allowed[i] && (best < 0 || s > Q.sims[best])) best = i;
  });
  const hit = best >= 0 && Q.sims[best] >= tau - 1e-9;
  const exact = ENTRIES.findIndex((e, i) => allowed[i] && norm(e.q) === norm(Q.q));
  let kind;
  if (hit) {
    if (ENTRIES[best].owner !== "all" && ENTRIES[best].owner !== ME) kind = "leak";
    else kind = best === Q.correct ? "hit" : "false";
  } else kind = Q.correct != null && allowed[Q.correct] ? "lost" : "miss";
  return { best, hit, exact, kind, allowed };
}

const VERDICT = {
  hit: { text: "✓ Correct hit: right answer, no model call", color: C.good, short: "correct hit" },
  false: { text: "✕ False hit: similar words, different meaning, wrong answer", color: C.rose, short: "false hit ✕" },
  leak: { text: "✕ Cross-user leak: another user's private answer served", color: C.rose, short: "cross-user leak ✕" },
  lost: { text: "Miss on a valid paraphrase → full model call (slower, costs tokens)", color: C.ink, short: "missed paraphrase" },
  miss: { text: "✓ Correct miss → full model call", color: C.good, short: "correct miss" },
};

export function mountCache() {
  const W = 900;
  const H = 486;
  const svg = svgIn("#cache-viz", W, H, { label: "Exact and semantic cache lookups for a new query" });
  const defs = svg.append("defs");
  const pat = defs
    .append("pattern")
    .attr("id", "pa-cache-hatch")
    .attr("patternUnits", "userSpaceOnUse")
    .attr("width", 6)
    .attr("height", 6)
    .attr("patternTransform", "rotate(45)");
  pat.append("rect").attr("width", 6).attr("height", 6).attr("fill", C.paper);
  pat.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 6).attr("stroke", C.stone).attr("stroke-width", 3);

  // ---- query ----
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 32).text("new query");
  const qT = svg.append("text").attr("class", "viz-mono").attr("x", 130).attr("y", 33).style("font-size", "17px").style("font-weight", 600);
  svg.append("text").attr("class", "viz-text").attr("x", 880).attr("y", 32).attr("text-anchor", "end").style("font-size", "12.5px").text(`from user ${ME}`);

  // ---- exact ----
  svg.append("line").attr("x1", 20).attr("x2", 880).attr("y1", 52).attr("y2", 52).attr("stroke", C.ink).attr("opacity", 0.15);
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 84).text("exact cache");
  const exT = svg.append("text").attr("class", "viz-mono").attr("x", 160).attr("y", 84).style("font-size", "12.5px");
  const exBadge = svg.append("g").attr("transform", "translate(780,64)");
  const exRect = exBadge.append("rect").attr("width", 100).attr("height", 30).attr("stroke", C.ink).attr("stroke-width", 2);
  const exBadgeT = exBadge.append("text").attr("class", "viz-label").attr("x", 50).attr("y", 20).attr("text-anchor", "middle").style("font-size", "13px");
  svg.append("line").attr("x1", 20).attr("x2", 880).attr("y1", 110).attr("y2", 110).attr("stroke", C.ink).attr("opacity", 0.15);

  // ---- semantic ----
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 140).text("semantic cache");
  svg.append("text").attr("class", "viz-text").attr("x", 160).attr("y", 140).style("font-size", "12.5px").text("cosine similarity between the new query and each stored query");
  const x = d3.scaleLinear().domain([0, 1]).range([330, 800]);
  const rowY = (i) => 170 + i * 42;
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${rowY(4) + 30})`)
    .call(d3.axisBottom(x).ticks(5).tickSize(4));
  const rows = svg
    .append("g")
    .selectAll("g")
    .data(ENTRIES)
    .join("g")
    .attr("transform", (d, i) => `translate(0,${rowY(i)})`);
  rows.append("text").attr("class", "viz-mono").attr("x", 20).attr("y", 5).style("font-size", "13px").text((d) => d.q);
  rows.append("rect").attr("class", "owner").attr("x", 262).attr("y", -10).attr("width", 50).attr("height", 20).attr("rx", 2).attr("stroke", C.ink).attr("stroke-width", 1.2);
  rows.append("text").attr("class", "owner-t viz-mono").attr("x", 287).attr("y", 4).attr("text-anchor", "middle").style("font-size", "10.5px").text((d) => d.owner);
  rows.append("rect").attr("class", "track").attr("x", x(0)).attr("y", -11).attr("width", x(1) - x(0)).attr("height", 22).attr("fill", C.white).attr("stroke", C.stone);
  rows.append("rect").attr("class", "bar").attr("x", x(0)).attr("y", -11).attr("height", 22).attr("width", 0).attr("stroke", C.ink).attr("stroke-width", 1.5);
  rows.append("text").attr("class", "score viz-mono").attr("y", 4).style("font-size", "11.5px");
  rows.append("text").attr("class", "note viz-text").attr("x", x(0) + 8).attr("y", 4).style("font-size", "11px").style("font-style", "italic");

  const tauLine = svg.append("line").attr("y1", 150).attr("y2", rowY(4) + 24).attr("stroke", C.orange).attr("stroke-width", 3).attr("stroke-dasharray", "6 4");
  const tauT = svg.append("text").attr("class", "viz-mono halo").attr("y", 152).attr("text-anchor", "middle").style("font-size", "12.5px").style("font-weight", 600);

  // ---- result ----
  svg.append("line").attr("x1", 20).attr("x2", 880).attr("y1", 382).attr("y2", 382).attr("stroke", C.ink).attr("opacity", 0.15);
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 406).text("semantic cache returns");
  const ansT = svg.append("text").attr("class", "viz-mono").attr("x", 20).attr("y", 432).style("font-size", "14px");
  const verdictT = svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 460).style("font-size", "13.5px").style("font-weight", 700);

  // ---- scoreboard across all four queries ----
  const sbTitle = svg.append("text").attr("class", "viz-label").attr("x", 560).attr("y", 406);
  sbTitle.append("tspan").text("all four queries at ");
  const sbTau = sbTitle.append("tspan").style("text-transform", "none").style("font-family", "var(--font-mono)");
  const sb = svg
    .append("g")
    .selectAll("g")
    .data(QUERIES)
    .join("g")
    .attr("transform", (d, i) => `translate(560,${424 + i * 17})`);
  sb.append("rect").attr("y", -9).attr("width", 10).attr("height", 10).attr("stroke", C.ink);
  sb.append("text").attr("class", "viz-mono").attr("x", 16).attr("y", 0).style("font-size", "11px");

  // ---- state ----
  let qi = 0;
  let tau = 0.9;
  let scoped = true;

  function draw(dur = 350) {
    const Q = QUERIES[qi];
    const o = outcome(qi, tau, scoped);
    qT.text(`“${Q.q}”`);

    // exact
    const key = norm(Q.q);
    exT.text(`key = hash("${key}") = ${hash(key)}`);
    const exHit = o.exact >= 0;
    exRect.attr("fill", exHit ? C.mint : C.stone);
    exBadgeT.text(exHit ? "hit" : "miss");

    // semantic rows
    rows
      .select(".bar")
      .transition()
      .duration(dur)
      .attr("width", (d, i) => (o.allowed[i] ? x(Q.sims[i]) - x(0) : 0))
      .attr("fill", (d, i) => {
        if (i === o.best && o.hit) return o.kind === "hit" ? C.mint : C.red;
        return Q.sims[i] >= tau ? C.banana : C.stone;
      });
    rows.select(".track").attr("fill", (d, i) => (o.allowed[i] ? C.white : "url(#pa-cache-hatch)"));
    rows
      .select(".score")
      .text((d, i) => (o.allowed[i] ? Q.sims[i].toFixed(2) : ""))
      .transition()
      .duration(dur)
      // Scores near 1 would run into the end of the track: park them just past it.
      .attr("x", (d, i) => (Q.sims[i] > 0.92 ? x(1) + 6 : x(Q.sims[i]) + 6));
    rows.select(".note").text((d, i) => (o.allowed[i] ? "" : `another user's entry: excluded by per-user scoping`));
    rows.select(".owner").attr("fill", (d) => (d.owner === "all" ? C.white : d.owner === ME ? C.peach : C.salmon));
    rows.select("text").attr("opacity", (d, i) => (o.allowed[i] ? 1 : 0.45));

    tauLine.transition().duration(dur).attr("x1", x(tau)).attr("x2", x(tau));
    tauT.transition().duration(dur).attr("x", x(tau)).text(`τ = ${tau.toFixed(2)}`);

    // result
    if (o.hit) ansT.text(`“${ENTRIES[o.best].a}”`);
    else ansT.text(`nothing ≥ τ → call the model`);
    const v = VERDICT[o.kind];
    verdictT.text(v.text).style("fill", v.color);

    sbTau.text(`τ = ${tau.toFixed(2)}`);
    sb.each(function (d, i) {
      const r = outcome(i, tau, scoped);
      const g = d3.select(this);
      const col = r.kind === "hit" || r.kind === "miss" ? C.mint : r.kind === "lost" ? C.stone : C.red;
      g.select("rect").attr("fill", col).attr("stroke-width", i === qi ? 2.5 : 1);
      g.select("text").style("font-weight", i === qi ? 700 : 400).text(`${d.short} → ${VERDICT[r.kind].short}`);
    });
  }

  buttons(document.querySelector("#cache-queries"), {
    small: true,
    label: "Pick a query",
    value: 0,
    options: QUERIES.map((q, i) => ({ label: q.q, value: i })),
    onChange: (v) => {
      qi = v;
      draw();
    },
  });
  const ctr = document.querySelector("#cache-controls");
  slider(ctr, {
    label: "Similarity threshold",
    min: 0.8,
    max: 0.99,
    step: 0.01,
    value: tau,
    format: (v) => `τ = ${v.toFixed(2)}`,
    onInput: (v) => {
      tau = v;
      draw(150);
    },
  });
  buttons(ctr, {
    small: true,
    label: "Per-user scoping",
    value: true,
    options: [
      { label: "On", value: true },
      { label: "Off", value: false },
    ],
    onChange: (v) => {
      scoped = v;
      draw();
    },
  });
  draw(0);
}
