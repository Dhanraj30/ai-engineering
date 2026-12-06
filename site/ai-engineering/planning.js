// Planning figures: "what does a wrong answer cost?" and the 60% → 95% long tail.
import { d3, svgIn, C, slider, whileVisible, reducedMotion } from "../shared/js/viz.js";

/** Greedy word-wrap into lines of at most `n` characters. */
export function wrap(text, n) {
  const out = [];
  let line = "";
  for (const w of text.split(" ")) {
    if ((line + " " + w).trim().length > n) {
      out.push(line.trim());
      line = w;
    } else line += " " + w;
  }
  if (line.trim()) out.push(line.trim());
  return out;
}

/* ---------------- what does a wrong answer cost? ---------------- */
const LEVELS = [
  {
    name: "Low",
    example: "Suggest subject lines for a newsletter",
    hitl: "Optional. A person picks from the suggestions anyway.",
    guard: "Basic content and safety filters.",
    evals: "A small set of realistic examples, spot-checked.",
  },
  {
    name: "Moderate",
    example: "Draft replies to support tickets",
    hitl: "The model drafts; a human approves before anything is sent.",
    guard: "Format and policy checks on every draft.",
    evals: "50–100 hand-labelled realistic examples, scored on every change.",
  },
  {
    name: "High",
    example: "Issue customer refunds",
    hitl: "Auto-approve below a limit only once accuracy is proven; a human approves the rest.",
    guard: "Action limits, approvals and an audit log.",
    evals: "An eval set agreed with the business, sliced by case type, with an acceptance bar.",
  },
  {
    name: "Severe",
    example: "Answer patients' medication questions",
    hitl: "A human decides. AI assists, and uncertain cases are routed to experts.",
    guard: "Confidence thresholds, grounding with citations, audit log.",
    evals: "Expert-labelled eval set, judges validated against humans, review before every release.",
  },
];

export function mountCost() {
  const W = 760;
  const H = 316;
  const svg = svgIn("#cost-viz", W, H, { label: "How the cost of a wrong answer drives human review, guardrails and evaluation depth" });

  // scale across the top
  const sx = d3.scaleBand().domain(d3.range(4)).range([30, W - 30]).paddingInner(0.06);
  svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 28).text("cost of a wrong answer");
  const segs = svg
    .selectAll("g.seg")
    .data(LEVELS)
    .join("g")
    .attr("class", "seg")
    .attr("transform", (d, i) => `translate(${sx(i)},40)`)
    .style("cursor", "pointer")
    .on("click", (e, d) => {
      level = LEVELS.indexOf(d);
      sl.set(level);
      draw();
    });
  const RAMP = [C.mint, C.banana, C.orange, C.red];
  segs.append("rect").attr("width", sx.bandwidth()).attr("height", 30).attr("stroke", C.ink).attr("stroke-width", 2);
  segs.append("text").attr("class", "viz-label").attr("x", sx.bandwidth() / 2).attr("y", 20).attr("text-anchor", "middle").style("font-size", "11.5px").text((d) => d.name);
  const exBox = svg.append("g").attr("transform", "translate(30,84)");
  exBox.append("text").attr("class", "viz-text").attr("y", 18).style("font-size", "13px").text("e.g.");
  const exT = exBox.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 18).style("font-size", "16px").style("font-weight", 700);

  // three decision cards
  const CARDS = [
    ["Human in the loop", "hitl"],
    ["Guardrails", "guard"],
    ["Evaluation depth", "evals"],
  ];
  const cw = (W - 60 - 2 * 16) / 3;
  const cards = svg
    .selectAll("g.card")
    .data(CARDS)
    .join("g")
    .attr("class", "card")
    .attr("transform", (d, i) => `translate(${30 + i * (cw + 16)},126)`);
  cards.append("rect").attr("width", cw).attr("height", 178).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  cards.append("text").attr("class", "viz-label").attr("x", 14).attr("y", 26).style("font-size", "12px").text((d) => d[0]);
  // meter: 4 cells
  const cell = (cw - 28 - 9) / 4;
  cards.each(function () {
    const g = d3.select(this);
    d3.range(4).forEach((k) =>
      g.append("rect").attr("class", `m m${k}`).attr("x", 14 + k * (cell + 3)).attr("y", 40).attr("width", cell).attr("height", 16).attr("stroke", C.ink).attr("stroke-width", 1.5)
    );
  });
  cards.append("text").attr("class", "viz-mono").attr("x", 14).attr("y", 74).style("font-size", "10.5px").attr("opacity", 0.6).text((d, i) => ["more human control →", "stricter →", "deeper →"][i]);
  const body = cards.append("g").attr("transform", "translate(14,104)");

  let level = 1;
  function draw() {
    const L = LEVELS[level];
    segs.select("rect").attr("fill", (d, i) => (i === level ? RAMP[i] : C.white)).attr("stroke-width", (d, i) => (i === level ? 3.5 : 2));
    exT.text(`“${L.example}”`);
    cards.each(function () {
      d3.select(this)
        .selectAll("rect.m")
        .transition("m")
        .delay((d, k) => k * 60)
        .duration(250)
        .attr("fill", (d, k) => (k <= level ? RAMP[level] : C.white));
    });
    body.each(function (d) {
      const lines = wrap(L[d[1]], 30);
      d3.select(this)
        .selectAll("text")
        .data(lines)
        .join("text")
        .attr("class", "viz-text")
        .attr("y", (t, i) => i * 19)
        .style("font-size", "13.5px")
        .text((t) => t)
        .style("opacity", 0)
        .transition("txt")
        .duration(300)
        .style("opacity", 1);
    });
  }

  const sl = slider(document.querySelector("#cost-controls"), {
    label: "What does a wrong answer cost?",
    min: 0,
    max: 3,
    step: 1,
    value: level,
    format: (v) => LEVELS[v].name,
    onInput: (v) => {
      level = v;
      draw();
    },
  });
  draw();
}

/* ---------------- the long tail ---------------- */
// Illustrative diminishing-returns curve q(e) = e / (e + 2/3), so the weekend
// demo (e = 1) lands at 60%.
const K = 2 / 3;
const q = (e) => e / (e + K);
const effortFor = (p) => (K * p) / (1 - p);

export function mountTail() {
  const W = 760;
  const H = 400;
  const svg = svgIn("#tail-viz", W, H, { label: "Quality versus effort: 0 to 60% is fast, 60% to 95% is the long tail" });
  const m = { l: 64, r: 24, t: 34, b: 110 };
  const x = d3.scaleLinear().domain([0, 17]).range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);

  svg.append("g").attr("class", "gridline").selectAll("line").data([0.2, 0.4, 0.6, 0.8, 1]).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(8).tickFormat((d) => (d === 0 ? "0" : `${d}×`)));
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")));
  svg.append("text").attr("class", "viz-label").attr("x", m.l).attr("y", 20).text("quality");
  svg.append("text").attr("class", "viz-text").attr("x", W - m.r).attr("y", H - m.b + 36).attr("text-anchor", "end").style("font-size", "12px").text("effort, in multiples of the weekend demo →");

  const area = d3.area().x((d) => x(d)).y0(y(0)).y1((d) => y(q(d))).curve(d3.curveMonotoneX);
  const demoArea = svg.append("path").attr("fill", C.peach).attr("stroke", "none");
  const tailArea = svg.append("path").attr("fill", C.magenta).attr("fill-opacity", 0.35).attr("stroke", "none");
  svg
    .append("path")
    .attr("d", d3.line().x((d) => x(d)).y((d) => y(q(d))).curve(d3.curveMonotoneX)(d3.range(0, 17.01, 0.1)))
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 3);

  // demo marker
  svg.append("line").attr("x1", m.l).attr("x2", x(1)).attr("y1", y(0.6)).attr("y2", y(0.6)).attr("stroke", C.ink).attr("stroke-dasharray", "4 4");
  svg.append("circle").attr("cx", x(1)).attr("cy", y(0.6)).attr("r", 7).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2.5);
  svg.append("text").attr("class", "viz-text halo").attr("x", x(1) + 12).attr("y", y(0.6) + 22).style("font-size", "12.5px").style("font-weight", 700).text("60%: a demo in a weekend");

  const tLine = svg.append("line").attr("x1", m.l).attr("stroke", C.ink).attr("stroke-dasharray", "4 4");
  const tDrop = svg.append("line").attr("stroke", C.ink).attr("stroke-dasharray", "4 4");
  const tDot = svg.append("circle").attr("r", 8).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const tLab = svg.append("text").attr("class", "viz-label halo").style("font-size", "12px");

  // effort split bar
  const by = H - 56;
  svg.append("text").attr("class", "viz-label").attr("x", m.l).attr("y", by - 10).style("font-size", "11px").text("where the effort goes");
  const bw = W - m.l - m.r;
  const barDemo = svg.append("rect").attr("x", m.l).attr("y", by).attr("height", 22).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2);
  const barTail = svg.append("rect").attr("y", by).attr("height", 22).attr("fill", C.magenta).attr("fill-opacity", 0.55).attr("stroke", C.ink).attr("stroke-width", 2);
  // The tail label sits under the bar, right-aligned: the tail segment is too
  // narrow to hold it when the target is just above the demo.
  const barT = svg.append("text").attr("class", "viz-mono").attr("x", m.l + bw).attr("y", by + 38).attr("text-anchor", "end").style("font-size", "11.5px");
  const barD = svg.append("text").attr("class", "viz-mono").attr("x", m.l).attr("y", by + 38).style("font-size", "11.5px");

  let target = 0.95;
  function draw(p = target, dur = 0) {
    const e = effortFor(p);
    const demoE = Math.min(1, e);
    demoArea.attr("d", area(d3.range(0, demoE + 0.001, 0.02)));
    tailArea.attr("d", e > 1 ? area(d3.range(1, e + 0.001, 0.05).concat([e])) : null);
    const t = (s) => (dur ? s.transition("tail").duration(dur) : s);
    t(tLine).attr("x2", x(e)).attr("y1", y(p)).attr("y2", y(p));
    t(tDrop).attr("x1", x(e)).attr("x2", x(e)).attr("y1", y(p)).attr("y2", y(0));
    t(tDot).attr("cx", x(e)).attr("cy", y(p));
    const right = x(e) > W - 260;
    t(tLab)
      .attr("x", right ? x(e) - 14 : x(e) + 14)
      .attr("y", y(p) - 12)
      .attr("text-anchor", right ? "end" : "start");
    tLab.text(`${Math.round(p * 100)}% → ${e.toFixed(1)}× the demo effort`);

    const total = Math.max(e, 1);
    const wDemo = (bw * demoE) / total;
    barDemo.attr("width", wDemo);
    barTail.attr("x", m.l + wDemo).attr("width", Math.max(0, bw - wDemo)).style("opacity", e > 1 ? 1 : 0);
    barT.text(e > 1 ? `long tail, 60% → ${Math.round(p * 100)}%: ${((100 * (e - 1)) / e).toFixed(0)}% of the effort ↑` : "still inside the weekend demo");
    barD.text(e > 1 ? `↑ demo, 0 → 60%: ${((100 * 1) / e).toFixed(0)}%` : "");
  }

  const s = slider(document.querySelector("#tail-controls"), {
    label: "Target quality",
    min: 0.3,
    max: 0.96,
    step: 0.01,
    value: target,
    format: (v) => `${Math.round(v * 100)}%`,
    onInput: (v) => {
      anim?.stop();
      target = v;
      draw(v);
    },
  });

  let anim = null;
  draw(target);
  if (reducedMotion) return;
  // Once, on first view: climb the curve from the demo to 95%.
  const off = whileVisible(svg.node(), () => {
    off();
    const t0 = performance.now();
    anim = d3.timer((el) => {
      const k = Math.min(1, (performance.now() - t0) / 2600);
      const p = 0.3 + (target - 0.3) * d3.easeCubicInOut(k);
      draw(p);
      if (k >= 1) anim.stop();
    });
    void s;
  });
}
