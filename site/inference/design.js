// Design walkthrough (scrollytelling): a batching system for one GPU, at most
// 100 inputs per batch, callers waiting synchronously. The top half is the
// architecture (callers -> bounded queue -> scheduler -> GPU -> futures); the
// bottom panel zooms into the idea of the current step. Request dots flow
// through the diagram while it is on screen.
import { d3, svgIn, C, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";
import { arrowMarker, hatchPattern } from "./util.js";

const W = 700;
const H = 640;
const CAP = 10; // drawn queue capacity
const DUR = reducedMotion ? 0 : 500;

const HEAD = [
  ["1 · clarify the workload", "the numbers that decide the design"],
  ["2 · a queue and a scheduler", "dynamic batching: full batch or window, whichever first"],
  ["3 · one pass, results back", "each caller holds a future the scheduler resolves"],
  ["4 · continuous batching", "admit and evict sequences at every decode step"],
  ["5 · efficiency details", "less padding, paged KV memory, shared prefixes"],
  ["6 · back-pressure and failure", "a bounded queue: reject early instead of melting down"],
  ["7 · measure the dial", "the wait window trades latency for throughput"],
];
// which architecture parts are in focus at each step
const FOCUS = [
  [],
  ["callers", "queue", "sched"],
  ["sched", "gpu", "ret", "callers"],
  ["gpu", "queue", "ret"],
  ["gpu", "queue"],
  ["queue", "callers"],
  ["callers", "queue", "sched", "gpu", "ret"],
];

function T(g, x, y, s, { size = 13, cls = "viz-text", anchor = "start", fill = null, weight = null } = {}) {
  const t = g.append("text").attr("class", cls).attr("x", x).attr("y", y).attr("text-anchor", anchor).style("font-size", `${size}px`).text(s);
  if (fill) t.style("fill", fill);
  if (weight) t.style("font-weight", weight);
  return t;
}
function box(g, x, y, w, h, fill = C.white, sw = 2) {
  return g.append("rect").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", sw);
}

export function mountDesign() {
  const svg = svgIn("#design-viz", W, H, { label: "Architecture of a batching system for one GPU, built up step by step" });
  const arrow = arrowMarker(svg, "ds-arrow", C.ink, 6);
  const hatch = hatchPattern(svg, "ds-hatch");
  let step = 0;

  const head = T(svg, 20, 26, "", { cls: "viz-label", size: 14, fill: C.coral });
  const sub = T(svg, 20, 45, "", { size: 13 });

  /* ================= architecture ================= */
  const parts = {};
  const part = (name) => (parts[name] = svg.append("g").attr("class", `ds-${name}`));
  const AY = 112;
  const mid = 226;

  // callers
  part("callers");
  T(parts.callers, 20, AY - 12, "callers", { cls: "viz-label", size: 11 });
  const callerY = (i) => AY + i * 39;
  const futures = d3.range(6).map((i) => {
    box(parts.callers, 20, callerY(i), 96, 28);
    T(parts.callers, 30, callerY(i) + 18, `caller ${i + 1}`, { cls: "viz-mono", size: 11.5 });
    return parts.callers
      .append("circle")
      .attr("cx", 102)
      .attr("cy", callerY(i) + 14)
      .attr("r", 7)
      .attr("fill", C.white)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.5)
      .attr("stroke-dasharray", "2 2");
  });
  const metricTags = svg.append("g").style("opacity", 0);

  // queue
  part("queue");
  const qx = 160;
  const qw = 84;
  const qh = 230;
  const slotH = qh / CAP;
  T(parts.queue, qx, AY - 12, `queue (max ${CAP})`, { cls: "viz-label", size: 11 });
  box(parts.queue, qx, AY, qw, qh, C.paper, 2.5);
  const qChips = parts.queue.append("g");
  const fullT = T(parts.queue, qx + qw / 2, AY + qh + 20, "", { cls: "viz-label", size: 11, anchor: "middle", fill: C.rose });
  svg.append("path").attr("d", `M118,${mid} H${qx - 4}`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow);

  // scheduler
  part("sched");
  const sx = 280;
  box(parts.sched, sx, 160, 152, 132, C.white, 2.5);
  T(parts.sched, sx + 10, 180, "scheduler", { cls: "viz-label", size: 12 });
  T(parts.sched, sx + 10, 200, "fire when 100 waiting", { size: 11.5 });
  T(parts.sched, sx + 10, 216, "or the window ends", { size: 11.5 });
  const ring = d3.arc().innerRadius(13).outerRadius(19).startAngle(0);
  parts.sched.append("circle").attr("cx", sx + 34).attr("cy", 254).attr("r", 16).attr("fill", "none").attr("stroke", C.stone).attr("stroke-width", 6);
  const ringP = parts.sched.append("path").attr("transform", `translate(${sx + 34},254)`).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 1);
  const countT = T(parts.sched, sx + 62, 252, "waiting: 0", { cls: "viz-mono", size: 12, weight: 600 });
  T(parts.sched, sx + 62, 268, "window 5–20 ms", { cls: "viz-mono", size: 10.5 });
  svg.append("path").attr("d", `M${qx + qw + 2},${mid} H${sx - 4}`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow);

  // GPU
  part("gpu");
  const gx = 470;
  const gw = 210;
  box(parts.gpu, gx, AY, gw, qh, C.white, 2.5);
  parts.gpu.append("rect").attr("x", gx).attr("y", AY).attr("width", gw).attr("height", 24).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const gpuT = T(parts.gpu, gx + 10, AY + 17, "GPU · forward pass", { cls: "viz-label on-light", size: 11 });
  const rowX = gx + 14;
  const rowW = gw - 28;
  const rowY = (j) => AY + 36 + j * 22;
  const rowsBg = d3.range(6).map((j) => parts.gpu.append("rect").attr("x", rowX).attr("y", rowY(j)).attr("width", rowW).attr("height", 16).attr("fill", C.paper).attr("stroke", C.stone));
  void rowsBg;
  const rowsFg = d3.range(6).map((j) => parts.gpu.append("rect").attr("x", rowX).attr("y", rowY(j)).attr("width", 0).attr("height", 16).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 1));
  const gpuNote = T(parts.gpu, gx + gw / 2, AY + 186, "", { size: 11.5, anchor: "middle" });
  // KV memory meter (paged blocks)
  const memG = parts.gpu.append("g").style("opacity", 0);
  T(memG, gx + 14, AY + 176, "KV memory · paged blocks", { cls: "viz-label", size: 10 });
  const memCells = d3.range(24).map((k) =>
    memG
      .append("rect")
      .attr("x", gx + 14 + (k % 12) * 15)
      .attr("y", AY + 184 + Math.floor(k / 12) * 15)
      .attr("width", 13)
      .attr("height", 13)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1)
      .attr("fill", [0, 1, 2, 5, 6, 9, 13, 14, 15, 17, 20].includes(k) ? C.orange : C.white)
  );
  void memCells;
  svg.append("path").attr("d", `M${sx + 154},${mid} H${gx - 4}`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow);

  // return path
  part("ret");
  parts.ret
    .append("path")
    .attr("d", `M${gx + gw / 2},${AY - 2} C${gx + gw / 2},${AY - 44} 68,${AY - 44} 68,${AY - 22}`)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("stroke-dasharray", "6 4")
    .attr("marker-end", arrow);
  T(parts.ret, 375, AY - 46, "results go back: each caller's future resolves", { size: 11.5, anchor: "middle" }).attr("class", "viz-text halo");

  // metric tags (step 7)
  const tag = (x, y, s) => {
    const g = metricTags.append("g").attr("transform", `translate(${x},${y})`);
    const w = s.length * 6.6 + 12;
    g.append("rect").attr("width", w).attr("height", 18).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 1.2);
    T(g, 6, 13, s, { cls: "viz-mono", size: 10.5, weight: 600 });
  };
  tag(20, AY + qh + 8, "TTFT · TPOT");
  tag(qx, AY + qh + 8, "queue time");
  tag(sx, 296, "batch-size distribution");
  tag(gx, AY + qh + 8, "GPU utilisation");

  const flowG = svg.append("g"); // moving dots live here

  /* ================= detail panel ================= */
  const PY = 378;
  const PH = 250;
  box(svg, 20, PY, 660, PH, C.white, 2);
  const panels = d3.range(7).map(() => svg.append("g").style("opacity", 0));
  const px = 36;

  // 0 · clarify
  [
    ["request rate", "requests per second"],
    ["latency SLO at p95", "how long may 95% of callers wait?"],
    ["input / output lengths", "short or long prompts and answers?"],
    ["a single model?", "one model on this GPU, or several?"],
  ].forEach(([t, s], i) => {
    const g = panels[0].append("g").attr("transform", `translate(${px + (i % 2) * 316},${PY + 18 + Math.floor(i / 2) * 112})`);
    box(g, 0, 0, 298, 96, C.paper, 1.5);
    T(g, 22, 64, "?", { cls: "viz-label", size: 44, fill: C.coral });
    T(g, 64, 38, t, { cls: "viz-label", size: 12 });
    T(g, 64, 60, s, { size: 12.5 });
  });

  // 1 · dynamic batching: two traffic patterns against the same rule
  {
    const g = panels[1];
    const tx = d3.scaleLinear().domain([0, 20]).range([px + 110, 640]);
    g.append("g").attr("class", "axis").attr("transform", `translate(0,${PY + 186})`).call(d3.axisBottom(tx).ticks(5).tickFormat((v) => `${v} ms`));
    [
      { y: PY + 60, label: "busy traffic", n: 100, end: 6, note: "100 waiting: fire at once" },
      { y: PY + 136, label: "quiet traffic", n: 37, end: 20, note: "window ends: fire with fewer (e.g. 37)" },
    ].forEach((r) => {
      T(g, px, r.y + 5, r.label, { cls: "viz-label", size: 11 });
      const ticks = d3.range(r.n).map((i) => ((i + 0.5) / r.n) * r.end);
      ticks.forEach((t) => g.append("line").attr("x1", tx(t)).attr("x2", tx(t)).attr("y1", r.y - 12).attr("y2", r.y + 12).attr("stroke", C.sky).attr("stroke-width", 1.2));
      g.append("path").attr("d", d3.symbol(d3.symbolDiamond, 140)()).attr("transform", `translate(${tx(r.end)},${r.y})`).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2);
      T(g, tx(r.end) + (r.end > 15 ? -12 : 12), r.y - 18, r.note, { size: 12, anchor: r.end > 15 ? "end" : "start", weight: 700 });
    });
    g.append("line").attr("x1", tx(20)).attr("x2", tx(20)).attr("y1", PY + 30).attr("y2", PY + 186).attr("stroke", C.rose).attr("stroke-width", 2).attr("stroke-dasharray", "5 4");
    T(g, tx(20) - 4, PY + 26, "window", { cls: "viz-label", size: 10, anchor: "end", fill: C.rose });
    T(g, px, PY + 26, "illustrative arrivals", { size: 10.5 }).attr("opacity", 0.6);
    T(g, px, PY + 232, "Whichever comes first: a full batch, or the oldest request reaching the window.", { size: 12.5 });
  }

  // 2 · one pass, results back to futures
  {
    const g = panels[2];
    const y0 = PY + 28;
    d3.range(6).forEach((i) => {
      box(g, px, y0 + i * 24, 60, 18, C.peach, 1.2);
      T(g, px + 30, y0 + i * 24 + 13, `req ${i + 1}`, { cls: "viz-mono on-light", size: 10.5, anchor: "middle" });
      box(g, px + 250, y0 + i * 24, 60, 18, C.banana, 1.2);
      T(g, px + 280, y0 + i * 24 + 13, `out ${i + 1}`, { cls: "viz-mono on-light", size: 10.5, anchor: "middle" });
      g.append("circle").attr("cx", px + 336).attr("cy", y0 + i * 24 + 9).attr("r", 7).attr("fill", C.mint).attr("stroke", C.ink).attr("stroke-width", 1.5);
      g.append("path").attr("d", `M${px + 312},${y0 + i * 24 + 9} H${px + 326}`).attr("stroke", C.ink).attr("stroke-width", 1.5);
    });
    box(g, px + 90, y0 + 30, 130, 80, C.magenta, 2);
    T(g, px + 155, y0 + 66, "one forward", { cls: "viz-label on-light", size: 11, anchor: "middle" });
    T(g, px + 155, y0 + 82, "pass", { cls: "viz-label on-light", size: 11, anchor: "middle" });
    g.append("path").attr("d", `M${px + 64},${y0 + 70} H${px + 86}`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow);
    g.append("path").attr("d", `M${px + 222},${y0 + 70} H${px + 246}`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow);
    T(g, px + 336, y0 + 162, "futures resolved", { size: 11.5, anchor: "middle" });
    const code = [
      "fut = scheduler.submit(req)",
      "out = await fut   # caller waits",
      "",
      "# scheduler, per batch:",
      "outs = model(batch)",
      "for f, o in zip(futs, outs):",
      "    f.set_result(o)",
    ];
    box(g, px + 384, y0 - 6, 244, 168, C.paper, 1.5);
    code.forEach((l, i) => T(g, px + 396, y0 + 16 + i * 21, l, { cls: "viz-mono", size: 11.5, fill: l.startsWith("#") ? "#5b6b7c" : null }).style("white-space", "pre"));
    T(g, px, PY + 226, "Callers block on a future (a promise); the scheduler resolves each with its slice of the output.", { size: 12.5 });
  }

  // 3 · fixed batches vs continuous batching
  {
    const g = panels[3];
    const tx = d3.scaleLinear().domain([0, 16]).range([px + 120, 640]);
    const lens = [5, 9, 3, 7];
    const later = [4, 6, 2, 5];
    const rowsAt = (y0, mode) => {
      lens.forEach((L, j) => {
        const y = y0 + j * 20;
        g.append("rect").attr("x", tx(0)).attr("y", y).attr("width", tx(16) - tx(0)).attr("height", 15).attr("fill", C.paper).attr("stroke", C.stone);
        g.append("rect").attr("x", tx(0)).attr("y", y).attr("width", tx(L) - tx(0)).attr("height", 15).attr("fill", C.sky).attr("stroke", C.ink);
        if (mode === "fixed") {
          g.append("rect").attr("x", tx(L)).attr("y", y).attr("width", tx(9) - tx(L)).attr("height", 15).attr("fill", hatch).attr("stroke", C.ink).attr("stroke-dasharray", "3 2");
          g.append("rect").attr("x", tx(9)).attr("y", y).attr("width", tx(9 + later[j]) - tx(9)).attr("height", 15).attr("fill", C.orange).attr("stroke", C.ink);
        } else {
          g.append("rect").attr("x", tx(L)).attr("y", y).attr("width", tx(Math.min(16, L + later[j])) - tx(L)).attr("height", 15).attr("fill", C.orange).attr("stroke", C.ink);
        }
      });
    };
    T(g, px, PY + 40, "fixed batches", { cls: "viz-label", size: 11 });
    T(g, px, PY + 56, "idle until the", { size: 11.5 });
    T(g, px, PY + 70, "longest finishes", { size: 11.5 });
    rowsAt(PY + 24, "fixed");
    T(g, px, PY + 136, "continuous", { cls: "viz-label", size: 11 });
    T(g, px, PY + 152, "a free slot is", { size: 11.5 });
    T(g, px, PY + 166, "refilled next step", { size: 11.5 });
    rowsAt(PY + 120, "cont");
    T(g, px, PY + 226, "LLM outputs end at different times; continuous batching keeps every slot busy.", { size: 12.5 });
  }

  // 4 · efficiency details
  {
    const g = panels[4];
    const cw = 200;
    const cols = [px, px + 214, px + 428];
    ["group by length", "paged KV blocks", "prefix caching"].forEach((t, i) => T(g, cols[i], PY + 28, t, { cls: "viz-label", size: 11 }));
    // (a) padding: mixed lengths vs grouped
    const mixed = [30, 120, 55, 140, 40, 100];
    const grouped = [30, 40, 55, 100, 120, 140];
    [mixed, grouped].forEach((arr, k) => {
      const y0 = PY + 42 + k * 84;
      T(g, cols[0], y0 + 10, k === 0 ? "mixed: pad to the longest" : "grouped: little padding", { size: 11 });
      arr.forEach((L, j) => {
        const pad = k === 0 ? 140 : j < 3 ? 55 : 140;
        const y = y0 + 16 + j * 10;
        g.append("rect").attr("x", cols[0]).attr("y", y).attr("width", (pad / 140) * (cw - 20)).attr("height", 8).attr("fill", hatch).attr("stroke", C.stone);
        g.append("rect").attr("x", cols[0]).attr("y", y).attr("width", (L / 140) * (cw - 20)).attr("height", 8).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 1);
      });
    });
    // (b) paged blocks with an admission check
    const owner = [0, 0, 1, -1, 2, 2, 0, -1, 1, 3, -1, 2, 3, 0, -1, 1, -1, -1, 3, -1];
    const pc = [C.magenta, C.sky, C.orange, C.violet];
    owner.forEach((o, k) =>
      g
        .append("rect")
        .attr("x", cols[1] + (k % 5) * 30)
        .attr("y", PY + 46 + Math.floor(k / 5) * 30)
        .attr("width", 26)
        .attr("height", 26)
        .attr("fill", o < 0 ? C.white : pc[o])
        .attr("stroke", o < 0 ? C.stone : C.ink)
        .attr("stroke-width", 1.2)
    );
    T(g, cols[1], PY + 186, "7 blocks free: admit a new", { size: 11.5 });
    T(g, cols[1], PY + 201, "sequence only if its blocks fit", { size: 11.5 });
    // (c) shared prefix
    [0, 1, 2].forEach((r) => {
      const y = PY + 50 + r * 40;
      g.append("rect").attr("x", cols[2]).attr("y", y).attr("width", 130).attr("height", 24).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 1.5);
      g.append("rect").attr("x", cols[2] + 130).attr("y", y).attr("width", [22, 34, 16][r]).attr("height", 24).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 1.5);
      if (r === 0) T(g, cols[2] + 8, y + 16, "shared system prompt", { size: 11, cls: "viz-text on-light" });
    });
    T(g, cols[2], PY + 186, "prefix computed once,", { size: 11.5 });
    T(g, cols[2], PY + 201, "reused by every request", { size: 11.5 });
    T(g, px, PY + 232, "Each one lets more useful sequences share the same GPU.", { size: 12.5 });
  }

  // 5 · back-pressure
  {
    const g = panels[5];
    T(g, px, PY + 28, "bounded queue", { cls: "viz-label", size: 11 });
    d3.range(CAP).forEach((k) => g.append("rect").attr("x", px + k * 20).attr("y", PY + 40).attr("width", 17).attr("height", 26).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 1.2));
    g.append("line").attr("x1", px + CAP * 20 + 2).attr("x2", px + CAP * 20 + 2).attr("y1", PY + 34).attr("y2", PY + 72).attr("stroke", C.rose).attr("stroke-width", 3);
    g.append("rect").attr("x", px + CAP * 20 + 26).attr("y", PY + 40).attr("width", 17).attr("height", 26).attr("fill", C.white).attr("stroke", C.rose).attr("stroke-width", 2).attr("stroke-dasharray", "3 2");
    T(g, px + CAP * 20 + 54, PY + 52, "full → reject with 429", { size: 12.5, fill: C.rose, weight: 700 });
    T(g, px + CAP * 20 + 54, PY + 68, "or shed load, instead of letting latency explode", { size: 12 });
    // timeouts
    T(g, px, PY + 106, "timeouts", { cls: "viz-label", size: 11 });
    g.append("circle").attr("cx", px + 14).attr("cy", PY + 130).attr("r", 12).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("path").attr("d", `M${px + 14},${PY + 130} V${PY + 121} M${px + 14},${PY + 130} H${px + 21}`).attr("stroke", C.ink).attr("stroke-width", 2);
    T(g, px + 34, PY + 134, "give up on requests that waited too long", { size: 12 });
    // fairness + priority
    T(g, px + 340, PY + 106, "per-tenant fairness", { cls: "viz-label", size: 11 });
    const ten = [C.magenta, C.sky, C.mint];
    ["A", "B", "C", "A", "B", "C", "A", "B"].forEach((t, k) => {
      g.append("rect").attr("x", px + 340 + k * 34).attr("y", PY + 118).attr("width", 28).attr("height", 22).attr("fill", ten["ABC".indexOf(t)]).attr("stroke", C.ink).attr("stroke-width", 1.2);
      T(g, px + 354 + k * 34, PY + 133, t, { cls: "viz-label", size: 11, anchor: "middle", fill: t === "B" ? C.white : C.ink });
    });
    T(g, px, PY + 172, "priority lanes", { cls: "viz-label", size: 11 });
    [
      ["high", 3, C.orange],
      ["normal", 8, C.peach],
    ].forEach(([l, n, f], r) => {
      T(g, px, PY + 196 + r * 24, l, { cls: "viz-mono", size: 11 });
      d3.range(n).forEach((k) => g.append("rect").attr("x", px + 60 + k * 20).attr("y", PY + 184 + r * 24).attr("width", 17).attr("height", 16).attr("fill", f).attr("stroke", C.ink).attr("stroke-width", 1));
    });
    T(g, px + 340, PY + 196, "one noisy tenant cannot starve the rest;", { size: 12 });
    T(g, px + 340, PY + 214, "urgent traffic skips the long line", { size: 12 });
  }

  // 6 · measure the dial
  {
    const g = panels[6];
    const metrics = ["TTFT", "TPOT", "queue time", "batch-size distribution", "GPU utilisation", "goodput vs SLO"];
    T(g, px, PY + 28, "track", { cls: "viz-label", size: 11 });
    metrics.forEach((m, i) => {
      const x = px + (i % 2) * 182;
      const y = PY + 42 + Math.floor(i / 2) * 34;
      box(g, x, y, 174, 24, i === 5 ? C.mint : C.banana, 1.5);
      T(g, x + 8, y + 16, m, { cls: "viz-mono on-light", size: 11 });
    });
    // the dial
    const cx = px + 470;
    const cy = PY + 150;
    const R = 92;
    const ang = d3.scaleLinear().domain([5, 20]).range([-Math.PI / 2, Math.PI / 2]);
    const arc = d3.arc().innerRadius(R - 16).outerRadius(R);
    g.append("path").attr("transform", `translate(${cx},${cy})`).attr("d", arc({ startAngle: -Math.PI / 2, endAngle: 0 })).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 1.5);
    g.append("path").attr("transform", `translate(${cx},${cy})`).attr("d", arc({ startAngle: 0, endAngle: Math.PI / 2 })).attr("fill", C.salmon).attr("stroke", C.ink).attr("stroke-width", 1.5);
    T(g, cx, PY + 30, "wait window", { cls: "viz-label", size: 11, anchor: "middle" });
    T(g, cx - R, cy + 18, "5 ms", { cls: "viz-mono", size: 11, anchor: "middle" });
    T(g, cx + R, cy + 18, "20 ms", { cls: "viz-mono", size: 11, anchor: "middle" });
    const needle = g.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", -(R - 22)).attr("stroke", C.ink).attr("stroke-width", 4).attr("stroke-linecap", "round").attr("transform", `translate(${cx},${cy}) rotate(${(ang(12) * 180) / Math.PI})`);
    g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 7).attr("fill", C.ink);
    T(g, cx - R - 8, cy + 44, "shorter: lower latency,", { size: 12, anchor: "start" }).attr("x", cx - 160);
    T(g, cx - 160, cy + 60, "smaller batches", { size: 12 });
    T(g, cx + 160, cy + 44, "longer: bigger batches,", { size: 12, anchor: "end" });
    T(g, cx + 160, cy + 60, "more throughput, all wait", { size: 12, anchor: "end" });
    T(g, px, PY + 232, "Set the window from the SLO, then watch goodput, not just throughput.", { size: 12.5 });
    // the needle sweeps slowly while the panel is visible (a dial being turned)
    g.node().__needle = { needle, cx, cy, ang };
  }

  /* ================= live flow ================= */
  let qCount = 4;
  let tickN = 0;
  const rows = d3.range(6).map((j) => ({ len: 3 + ((j * 5) % 7), prog: (j * 2) % 5 }));

  function drawQueue(dur = 300) {
    const full = step === 5;
    const n = full ? CAP : qCount;
    const lens = step === 4 ? [0.35, 0.4, 0.5, 0.55, 0.7, 0.75, 0.85, 0.9, 1, 1] : null;
    qChips
      .selectAll("rect")
      .data(d3.range(n))
      .join((enter) => enter.append("rect").attr("height", slotH - 5).attr("stroke", C.ink).attr("stroke-width", 1.2).attr("x", qx + 6).style("opacity", 0))
      .transition("q")
      .duration(dur)
      .style("opacity", 1)
      .attr("y", (k) => AY + qh - (k + 1) * slotH + 2.5)
      .attr("width", (k) => (lens ? lens[k] * (qw - 12) : qw - 12))
      .attr("fill", (k) => (step === 5 && k >= CAP - 3 ? C.salmon : C.peach));
    fullT.text(full ? "full" : "");
  }

  function drawGpu(dur = 300) {
    const cont = step === 3;
    rows.forEach((r, j) => {
      rowsFg[j]
        .transition("g")
        .duration(dur)
        .attr("width", cont ? (r.prog / r.len) * rowW : step >= 1 && step !== 3 ? (tickN % 6 < 3 ? rowW : 0) : 0)
        .attr("fill", cont ? (r.prog === 0 ? C.orange : C.sky) : C.banana);
    });
    gpuT.text(cont ? "GPU · decode step by step" : "GPU · forward pass");
    gpuNote.text(cont ? "finished rows refill at the next step" : step === 4 ? "" : step >= 1 ? "one pass over the whole batch" : "");
    memG.transition("f").duration(DUR).style("opacity", step === 4 ? 1 : 0);
  }

  function dot(from, to, color, { delay = 0, dur = 600, bounce = false } = {}) {
    const c = flowG.append("circle").attr("r", 6).attr("cx", from[0]).attr("cy", from[1]).attr("fill", color).attr("stroke", C.ink).attr("stroke-width", 1.5);
    const t = c.transition("flow").delay(delay).duration(dur).ease(d3.easeCubicInOut).attr("cx", to[0]).attr("cy", to[1]);
    if (bounce) {
      t.transition("flow").duration(400).attr("cx", to[0] - 40).attr("cy", to[1] + 30).style("opacity", 0).remove();
      const lab = flowG.append("text").attr("class", "viz-label halo").attr("x", to[0] - 8).attr("y", to[1] - 10).attr("text-anchor", "end").style("fill", C.rose).style("font-size", "12px").style("opacity", 0).text("429");
      lab.transition("flow").delay(delay + dur).duration(150).style("opacity", 1).transition("flow").delay(500).duration(300).style("opacity", 0).remove();
    } else t.remove();
  }

  function resolve(i) {
    futures[i]
      .interrupt()
      .attr("fill", C.mint)
      .attr("stroke-dasharray", null)
      .transition()
      .delay(700)
      .duration(400)
      .attr("fill", C.white)
      .attr("stroke-dasharray", "2 2");
  }

  function tick() {
    tickN++;
    const caller = tickN % 6;
    const cy = callerY(caller) + 14;
    if (step >= 1) {
      if (step === 5) {
        dot([116, cy], [qx - 6, mid], C.salmon, { bounce: true });
      } else if (qCount < CAP - 1) {
        dot([116, cy], [qx + qw / 2, AY + qh - (qCount + 0.5) * slotH], C.peach);
        setTimeout(() => {
          qCount = Math.min(CAP - 1, qCount + 1);
          drawQueue();
        }, 600);
      }
    }
    if (step === 3) {
      // continuous: every row advances one step; finished rows return a result and take a queued request
      rows.forEach((r, j) => {
        r.prog++;
        if (r.prog > r.len) {
          r.prog = 0;
          r.len = 3 + ((r.len * 3 + j) % 7);
          if (qCount > 0) qCount--;
          dot([gx + gw / 2, AY], [68, callerY(j) + 14], C.banana, { dur: 900 });
          resolve(j);
        }
      });
      drawQueue();
    } else if (step >= 1 && tickN % 6 === 0) {
      // the window fires: the queue empties into one forward pass
      const n = qCount;
      d3.range(Math.min(n, 6)).forEach((k) => dot([qx + qw / 2, AY + qh - (k + 0.5) * slotH], [gx + 20, rowY(k) + 8], C.peach, { delay: k * 40, dur: 700 }));
      if (step !== 5) qCount = 0;
      drawQueue();
      if (step >= 2) {
        d3.range(6).forEach((k) => {
          setTimeout(() => {
            if (step < 2 || step === 3) return;
            dot([gx + gw / 2, AY], [68, callerY(k) + 14], C.banana, { delay: k * 60, dur: 900 });
            resolve(k);
          }, 1100);
        });
      }
    }
    if (step >= 1) {
      const frac = step === 3 ? 0 : (tickN % 6) / 6;
      ringP.attr("d", ring.endAngle(frac * 2 * Math.PI)());
      countT.text(step === 3 ? "every step" : `waiting: ${step === 5 ? CAP : qCount}`);
    }
    drawGpu();
    // step 7: the dial turns slowly
    if (step === 6) {
      const d = panels[6].node().__needle;
      const v = 12 + 6 * Math.sin(tickN / 2.2);
      d.needle.transition("dial").duration(650).attr("transform", `translate(${d.cx},${d.cy}) rotate(${(d.ang(v) * 180) / Math.PI})`);
    }
  }

  /* ================= steps ================= */
  function go(i) {
    step = i;
    head.text(HEAD[i][0]);
    sub.text(HEAD[i][1]);
    Object.entries(parts).forEach(([name, g]) => {
      const on = FOCUS[i].includes(name);
      g.transition("fade").duration(DUR).style("opacity", i === 0 ? 0.2 : on ? 1 : 0.3);
    });
    panels.forEach((p, k) => p.transition("fade").duration(DUR).style("opacity", k === i ? 1 : 0));
    metricTags.transition("fade").duration(DUR).style("opacity", i === 6 ? 1 : 0);
    if (i === 5) qCount = CAP;
    else if (qCount >= CAP) qCount = 5;
    drawQueue(DUR);
    drawGpu(DUR);
    ringP.attr("d", ring.endAngle(i === 0 ? 0 : 0.4 * 2 * Math.PI)());
    countT.text(i === 3 ? "every step" : `waiting: ${i === 0 ? 0 : i === 5 ? CAP : qCount}`);
  }

  go(0);
  scrolly(document.querySelector("#design-scrolly"), { onStep: (i) => go(i) });

  if (!reducedMotion) {
    let id = null;
    whileVisible(
      svg.node(),
      () => {
        clearInterval(id);
        id = setInterval(tick, 700);
      },
      () => {
        clearInterval(id);
        flowG.selectAll("*").interrupt("flow").remove();
      }
    );
  }
}
