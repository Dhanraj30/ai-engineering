// Sampling playground: temperature, top-k and top-p applied to one next-token distribution.
import { d3, svgIn, C, slider, button, softmax } from "../shared/js/viz.js";

const PROMPT = "My favourite part of AI engineering is";
const CANDS = [
  [" building", 3.1],
  [" evaluation", 2.7],
  [" the", 2.4],
  [" shipping", 2.2],
  [" debugging", 1.8],
  [" prompts", 1.5],
  [" RAG", 1.3],
  [" seeing", 1.0],
  [" learning", 0.9],
  [" agents", 0.7],
  [" latency", 0.2],
  [" spreadsheets", -0.6],
  [" pineapple", -1.8],
  [" 🦄", -2.6],
];

/** Pure: apply temperature, then top-k, then top-p, then renormalise. */
export function distribution(T, k, p) {
  const logits = CANDS.map((c) => c[1]);
  const base = T === 0 ? logits.map((_, i) => (i === 0 ? 1 : 0)) : softmax(logits, T);
  const order = d3.range(base.length).sort((a, b) => base[b] - base[a]);
  const keep = new Set();
  let cum = 0;
  for (const i of order) {
    if (keep.size >= k) break;
    if (keep.size > 0 && cum >= p - 1e-9) break;
    keep.add(i);
    cum += base[i];
  }
  const mass = d3.sum([...keep], (i) => base[i]);
  const final = base.map((v, i) => (keep.has(i) ? v / mass : 0));
  return { base, final, keep };
}

export function mountSampling() {
  const W = 1100;
  const H = 430;
  const svg = svgIn("#sampling-viz", W, H, { label: "Next-token distribution under different sampling settings" });
  const m = { l: 70, r: 30, t: 40, b: 120 };
  const x = d3.scaleBand().domain(d3.range(CANDS.length)).range([m.l, W - m.r]).padding(0.22);
  const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);

  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")));
  svg
    .append("g")
    .attr("class", "gridline")
    .selectAll("line")
    .data(y.ticks(5).slice(1))
    .join("line")
    .attr("x1", m.l)
    .attr("x2", W - m.r)
    .attr("y1", (d) => y(d))
    .attr("y2", (d) => y(d));
  svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(0)).attr("y2", y(0)).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("text").attr("class", "viz-label").attr("x", m.l).attr("y", 22).text("probability of each next token");

  // hatch pattern for excluded tokens
  const pat = svg
    .append("defs")
    .append("pattern")
    .attr("id", "hatch")
    .attr("patternUnits", "userSpaceOnUse")
    .attr("width", 6)
    .attr("height", 6)
    .attr("patternTransform", "rotate(45)");
  pat.append("rect").attr("width", 6).attr("height", 6).attr("fill", C.paper);
  pat.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 6).attr("stroke", C.stone).attr("stroke-width", 3);

  const bars = svg
    .append("g")
    .selectAll("g")
    .data(CANDS)
    .join("g")
    .attr("transform", (d, i) => `translate(${x(i)},0)`);
  bars.append("rect").attr("class", "base").attr("width", x.bandwidth()).attr("y", y(0)).attr("height", 0).attr("fill", "url(#hatch)").attr("stroke", C.stone).attr("stroke-width", 1.5);
  bars.append("rect").attr("class", "final").attr("width", x.bandwidth()).attr("y", y(0)).attr("height", 0).attr("stroke", C.ink).attr("stroke-width", 2);
  bars.append("line").attr("class", "obs").attr("x1", -4).attr("x2", x.bandwidth() + 4).attr("stroke", C.ink).attr("stroke-width", 3).attr("opacity", 0);
  bars.append("text").attr("class", "pct viz-mono").attr("x", x.bandwidth() / 2).attr("text-anchor", "middle").style("font-size", "11px");
  bars
    .append("text")
    .attr("class", "lab viz-mono")
    .attr("transform", `translate(${x.bandwidth() / 2},${H - m.b + 14}) rotate(-38)`)
    .attr("text-anchor", "end")
    .style("font-size", "13px")
    .text((d) => d[0].trim());

  // cumulative probability line (for top-p)
  const cumLine = svg.append("path").attr("fill", "none").attr("stroke", C.sky).attr("stroke-width", 2.5);
  const cumDots = svg.append("g");
  const pLine = svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("stroke", C.sky).attr("stroke-dasharray", "6 4").attr("stroke-width", 1.5);
  const pLabel = svg.append("text").attr("class", "viz-text halo").attr("x", W - m.r).attr("text-anchor", "end").style("font-size", "12px").style("fill", C.sky).style("font-weight", 700);

  // legend
  const lg = svg.append("g").attr("transform", `translate(${W - 560},14)`);
  const items = [
    ["rect", C.banana, "kept, renormalised"],
    ["hatch", null, "excluded"],
    ["line", C.sky, "cumulative"],
    ["tick", C.ink, "observed"],
  ];
  items.forEach(([kind, col, text], i) => {
    const gx = [0, 150, 250, 365][i];
    if (kind === "rect") lg.append("rect").attr("x", gx).attr("y", -9).attr("width", 12).attr("height", 12).attr("fill", col).attr("stroke", C.ink);
    if (kind === "hatch") lg.append("rect").attr("x", gx).attr("y", -9).attr("width", 12).attr("height", 12).attr("fill", "url(#hatch)").attr("stroke", C.stone);
    if (kind === "line") lg.append("line").attr("x1", gx).attr("x2", gx + 14).attr("y1", -3).attr("y2", -3).attr("stroke", col).attr("stroke-width", 2.5);
    if (kind === "tick") lg.append("line").attr("x1", gx).attr("x2", gx + 14).attr("y1", -3).attr("y2", -3).attr("stroke", col).attr("stroke-width", 3);
    lg.append("text").attr("class", "viz-text").attr("x", gx + 18).attr("y", 1).style("font-size", "11px").text(text);
  });

  // ---- state ----
  let T = 1;
  let K = CANDS.length;
  let P = 1;
  let counts = new Array(CANDS.length).fill(0);
  let total = 0;
  let dist = distribution(T, K, P);
  const history = [];

  // ---- output strip (HTML, under the chart) ----
  const actions = document.querySelector("#sampling-actions");
  const strip = document.createElement("div");
  strip.className = "samp-out";
  strip.innerHTML = `<p class="samp-sentence">${PROMPT}<span class="samp-pick">…</span></p>
    <p class="samp-meta"><span class="samp-entropy"></span><span class="samp-hist"></span></p>`;
  actions.before(strip);
  const pickEl = strip.querySelector(".samp-pick");
  const entEl = strip.querySelector(".samp-entropy");
  const histEl = strip.querySelector(".samp-hist");

  function draw(dur = 300) {
    dist = distribution(T, K, P);
    const color = (i) => (i === 0 ? C.orange : C.banana);
    bars.select(".base").transition().duration(dur).attr("y", (d, i) => y(dist.base[i])).attr("height", (d, i) => y(0) - y(dist.base[i])).attr("opacity", (d, i) => (dist.keep.has(i) ? 0 : 1));
    bars.select(".final").transition().duration(dur).attr("y", (d, i) => y(dist.final[i])).attr("height", (d, i) => y(0) - y(dist.final[i])).attr("fill", (d, i) => color(i));
    bars
      .select(".pct")
      .text((d, i) => (dist.keep.has(i) ? `${(dist.final[i] * 100).toFixed(dist.final[i] < 0.1 ? 1 : 0)}%` : "✕"))
      .transition()
      .duration(dur)
      .attr("y", (d, i) => y(dist.keep.has(i) ? dist.final[i] : dist.base[i]) - 6);
    bars.select(".lab").attr("opacity", (d, i) => (dist.keep.has(i) ? 1 : 0.4));
    bars
      .select(".obs")
      .transition()
      .duration(dur)
      .attr("opacity", total ? 1 : 0)
      .attr("y1", (d, i) => y(total ? counts[i] / total : 0))
      .attr("y2", (d, i) => y(total ? counts[i] / total : 0));

    // cumulative over the base (pre-filter) distribution
    let c = 0;
    const pts = dist.base.map((v, i) => [x(i) + x.bandwidth() / 2, y((c += v))]);
    cumLine.transition().duration(dur).attr("d", d3.line()(pts));
    cumDots
      .selectAll("circle")
      .data(pts)
      .join("circle")
      .attr("r", 3)
      .attr("fill", C.sky)
      .transition()
      .duration(dur)
      .attr("cx", (d) => d[0])
      .attr("cy", (d) => d[1]);
    pLine.transition().duration(dur).attr("y1", y(P)).attr("y2", y(P)).attr("opacity", P < 1 ? 1 : 0.25);
    pLabel.transition().duration(dur).attr("y", y(P) - 6).text(`top-p = ${P.toFixed(2)}`);

    const H2 = -d3.sum(dist.final, (v) => (v > 0 ? v * Math.log2(v) : 0));
    entEl.innerHTML = `<b>${dist.keep.size}</b> candidate${dist.keep.size > 1 ? "s" : ""} in play · entropy <b>${H2.toFixed(2)} bits</b>${T === 0 ? " · greedy" : ""}`;
  }

  function sampleOnce() {
    const r = Math.random();
    let c = 0;
    for (let i = 0; i < CANDS.length; i++) {
      c += dist.final[i];
      if (r <= c) return i;
    }
    return 0;
  }

  function addSamples(n) {
    let last = 0;
    for (let s = 0; s < n; s++) {
      last = sampleOnce();
      counts[last]++;
      total++;
    }
    history.unshift(CANDS[last][0].trim());
    history.length = Math.min(history.length, 8);
    pickEl.textContent = CANDS[last][0];
    pickEl.classList.remove("flash");
    void pickEl.offsetWidth;
    pickEl.classList.add("flash");
    histEl.textContent = total ? ` · ${total} samples · last: ${history.join(", ")}` : "";
    draw(250);
  }

  function resetCounts() {
    counts = new Array(CANDS.length).fill(0);
    total = 0;
    history.length = 0;
    histEl.textContent = "";
    pickEl.textContent = "…";
    draw();
  }

  const ctr = document.querySelector("#sampling-controls");
  const tS = slider(ctr, {
    label: "Temperature",
    min: 0,
    max: 2,
    step: 0.05,
    value: T,
    format: (v) => (v === 0 ? "0 · greedy" : v.toFixed(2)),
    onInput: (v) => ((T = v), resetCounts()),
  });
  const kS = slider(ctr, {
    label: "Top-k",
    min: 1,
    max: CANDS.length,
    value: K,
    format: (v) => (v === CANDS.length ? `${v} · off` : v),
    onInput: (v) => ((K = v), resetCounts()),
  });
  const pS = slider(ctr, {
    label: "Top-p",
    min: 0.05,
    max: 1,
    step: 0.05,
    value: P,
    format: (v) => (v >= 1 ? "1.00 · off" : v.toFixed(2)),
    onInput: (v) => ((P = v), resetCounts()),
  });

  button(actions, "Sample 1 token", () => addSamples(1));
  button(actions, "Sample 100×", () => addSamples(100));
  button(actions, "Reset", () => {
    T = 1;
    K = CANDS.length;
    P = 1;
    tS.set(T);
    kS.set(K);
    pS.set(P);
    resetCounts();
  });
  const presets = document.createElement("div");
  presets.className = "btn-group";
  actions.append(presets);
  [
    ["Extraction", 0.1, CANDS.length, 1],
    ["Balanced", 0.7, 40, 0.9],
    ["Creative", 1.2, CANDS.length, 0.95],
  ].forEach(([label, t, k, p]) =>
    button(
      presets,
      label,
      () => {
        T = t;
        K = Math.min(k, CANDS.length);
        P = p;
        tS.set(T);
        kS.set(K);
        pS.set(P);
        resetCounts();
      },
      { small: true }
    )
  );

  draw(0);
}
