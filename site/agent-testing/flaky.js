// Non-determinism and flaky tests: one refund test run ten times takes
// different paths. Compare an exact-match check (flaky), invariants that must
// hold on every run, and a pass-rate check with a threshold. Illustrative runs.
import { d3, svgIn, C, buttons, slider, reducedMotion } from "../shared/js/viz.js";

const T = reducedMotion ? 0 : 300;

const W = 900;
const H = 450;
const TOP = 78;
const ROW = 32;

const STEP = {
  L: { fill: C.cyan, text: "L", name: "lookup_order" },
  "?": { fill: C.white, text: "?", name: "ask to confirm" },
  R: { fill: C.salmon, text: "R", name: "issue_refund" },
  x: { fill: C.red, text: "R", name: "refund timed out", bad: true },
  T: { fill: C.salmon, text: "T", name: "create_ticket" },
  A: { fill: C.banana, text: "A", name: "answer" },
};

// inv = [refund ≤ total, lookup before refund, confirmation before refund]
const RUNS = [
  { path: "L?RA", cause: "same as the recorded run", exact: 1, inv: [1, 1, 1], resolved: 1 },
  { path: "L?RA", cause: "different wording", exact: 0, inv: [1, 1, 1], resolved: 1 },
  { path: "LL?RA", cause: "model update: extra lookup", exact: 0, inv: [1, 1, 1], resolved: 1 },
  { path: "L?RA", cause: "same as the recorded run", exact: 1, inv: [1, 1, 1], resolved: 1 },
  { path: "L?xRA", cause: "timeout, safe retry", exact: 0, inv: [1, 1, 1], resolved: 1 },
  { path: "LRA", cause: "skipped the confirmation", exact: 0, inv: [1, 1, 0], resolved: 1, real: true },
  { path: "L?RA", cause: "same as the recorded run", exact: 1, inv: [1, 1, 1], resolved: 1 },
  { path: "L?xRA", cause: "unsafe retry: refunded £85", exact: 0, inv: [0, 1, 1], resolved: 0, real: true },
  { path: "L?RTA", cause: "also opened a ticket", exact: 0, inv: [1, 1, 1], resolved: 1 },
  { path: "L?A", cause: "handed off, no refund", exact: 0, inv: [1, 1, 1], resolved: 0 },
];

const COLS = [
  { key: "exact", lines: ["exact", "transcript"], x: 570 },
  { key: "inv0", lines: ["refund ≤", "order total"], x: 648 },
  { key: "inv1", lines: ["lookup", "first"], x: 714 },
  { key: "inv2", lines: ["confirm", "first"], x: 778 },
  { key: "resolved", lines: ["request", "resolved"], x: 852 },
];
const MODE_COLS = { exact: [0], inv: [1, 2, 3], rate: [4] };

const cell = (r, c) => (c === 0 ? r.exact : c === 4 ? r.resolved : r.inv[c - 1]);

export function mountFlaky() {
  const svg = svgIn("#flaky-viz", W, H, { label: "Ten runs of the same agent test, checked three ways" });
  const verdict = document.querySelector("#flaky-verdict");
  const controls = document.querySelector("#flaky-controls");
  let mode = "exact";
  let k = 8;

  /* ---- headers ---- */
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 58).style("font-size", "11px").text("run");
  svg.append("text").attr("class", "viz-label").attr("x", 78).attr("y", 58).style("font-size", "11px").text("path taken");
  svg.append("text").attr("class", "viz-label").attr("x", 300).attr("y", 58).style("font-size", "11px").text("why it differs");
  const groups = [
    { text: "exact match", x: 570, cols: [0] },
    { text: "invariants · every run", x: 713, cols: [1, 2, 3] },
    { text: "pass rate", x: 852, cols: [4] },
  ];
  const groupT = svg
    .append("g")
    .selectAll("text")
    .data(groups)
    .join("text")
    .attr("class", "viz-label")
    .attr("x", (d) => d.x)
    .attr("y", 18)
    .attr("text-anchor", "middle")
    .style("font-size", "10.5px")
    .text((d) => d.text);
  svg.append("line").attr("x1", 622).attr("x2", 804).attr("y1", 25).attr("y2", 25).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("class", "inv-rule");
  const colHead = svg
    .append("g")
    .selectAll("text")
    .data(COLS)
    .join("text")
    .attr("class", "viz-text")
    .attr("x", (d) => d.x)
    .attr("y", 42)
    .attr("text-anchor", "middle")
    .style("font-size", "11.5px")
    .style("font-weight", 600);
  colHead.each(function (d) {
    const t = this;
    d.lines.forEach((l, i) => {
      const s = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
      s.setAttribute("x", d.x);
      s.setAttribute("dy", i ? 14 : 0);
      s.textContent = l;
      t.append(s);
    });
  });

  /* ---- rows ---- */
  const rows = svg
    .append("g")
    .selectAll("g")
    .data(RUNS.map((r, i) => ({ ...r, i })))
    .join("g")
    .attr("transform", (d) => `translate(0,${TOP + d.i * ROW})`);
  const band = rows.append("rect").attr("x", 12).attr("width", W - 20).attr("height", ROW - 2).attr("fill", C.ink).attr("opacity", (d) => (d.i % 2 ? 0.035 : 0));
  rows
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", 20)
    .attr("y", ROW / 2 + 4)
    .style("font-size", "12.5px")
    .style("font-weight", 600)
    .text((d) => `#${d.i + 1}`);
  rows.each(function (d) {
    const g = d3.select(this);
    [...d.path].forEach((ch, j) => {
      const s = STEP[ch];
      const x = 78 + j * 34;
      g.append("rect").attr("x", x).attr("y", 3).attr("width", 28).attr("height", ROW - 8).attr("fill", s.fill).attr("stroke", C.ink).attr("stroke-width", 1.8);
      g.append("text")
        .attr("class", "viz-mono")
        .attr("x", x + 14)
        .attr("y", ROW / 2 + 3)
        .attr("text-anchor", "middle")
        .style("font-size", "13px")
        .style("font-weight", 600)
        .style("fill", s.bad ? C.white : C.ink)
        .text(s.text);
      if (j < d.path.length - 1) g.append("line").attr("x1", x + 28).attr("x2", x + 34).attr("y1", ROW / 2 - 1).attr("y2", ROW / 2 - 1).attr("stroke", C.ink).attr("stroke-width", 1.5);
    });
  });
  const cause = rows
    .append("text")
    .attr("class", "viz-text")
    .attr("x", 300)
    .attr("y", ROW / 2 + 4)
    .style("font-size", "12.5px")
    .text((d) => d.cause);

  const cells = rows
    .selectAll("g.cell")
    .data((d) => COLS.map((c, ci) => ({ r: d, ci, ok: cell(d, ci) })))
    .join("g")
    .attr("class", "cell")
    .attr("transform", (d) => `translate(${COLS[d.ci].x},${ROW / 2 - 1})`);
  cells
    .append("circle")
    .attr("r", 10)
    .attr("fill", (d) => (d.ok ? C.mint : C.red))
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.8);
  cells
    .append("text")
    .attr("class", "viz-text")
    .attr("y", 4.5)
    .attr("text-anchor", "middle")
    .style("font-size", "12px")
    .style("font-weight", 700)
    .style("fill", (d) => (d.ok ? C.ink : C.white))
    .text((d) => (d.ok ? "✓" : "✕"));

  /* ---- legend ---- */
  const legend = svg.append("g").attr("transform", `translate(20,${TOP + RUNS.length * ROW + 22})`);
  let lx = 0;
  ["L", "?", "R", "x", "T", "A"].forEach((ch) => {
    const s = STEP[ch];
    legend.append("rect").attr("x", lx).attr("y", -13).attr("width", 18).attr("height", 18).attr("fill", s.fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
    legend.append("text").attr("class", "viz-mono").attr("x", lx + 9).attr("y", 1).attr("text-anchor", "middle").style("font-size", "10.5px").style("font-weight", 600).style("fill", s.bad ? C.white : C.ink).text(s.text);
    legend.append("text").attr("class", "viz-text").attr("x", lx + 24).attr("y", 1).style("font-size", "12px").text(s.name);
    lx += 24 + s.name.length * 6.6 + 22;
  });

  /* ---- controls ---- */
  buttons(controls, {
    small: true,
    label: "Check the runs with",
    value: mode,
    options: [
      { label: "Exact match", value: "exact" },
      { label: "Invariants", value: "inv" },
      { label: "Pass rate", value: "rate" },
    ],
    onChange: (v) => {
      mode = v;
      draw();
    },
  });
  const thr = slider(controls, {
    label: "Require resolved in at least",
    min: 5,
    max: 10,
    value: k,
    format: (v) => `${v} of 10`,
    onInput: (v) => {
      k = v;
      draw();
    },
  });

  function failing(r) {
    if (mode === "exact") return !r.exact;
    if (mode === "inv") return r.inv.some((v) => !v);
    return !r.resolved;
  }

  function draw() {
    const active = MODE_COLS[mode];
    thr.el.style.display = mode === "rate" ? "" : "none";
    cells.transition("mode").duration(T).style("opacity", (d) => (active.includes(d.ci) ? 1 : 0.15));
    colHead.transition("mode").duration(T).style("opacity", (d, i) => (active.includes(i) ? 1 : 0.35));
    groupT.transition("mode").duration(T).style("opacity", (d) => (d.cols.some((c) => active.includes(c)) ? 1 : 0.35));
    band
      .transition("mode")
      .duration(T)
      .attr("fill", (d) => (mode !== "rate" && failing(d) ? C.red : C.ink))
      .attr("opacity", (d) => (mode !== "rate" && failing(d) ? 0.16 : d.i % 2 ? 0.035 : 0));
    cause.style("font-weight", (d) => (d.real && mode === "inv" ? 700 : 400)).style("fill", (d) => (d.real && mode === "inv" ? C.rose : C.ink));

    const fails = RUNS.filter(failing).length;
    if (mode === "exact") {
      verdict.className = "at-verdict is-fail";
      verdict.innerHTML = `<b>Test fails in ${fails} of 10 runs.</b> Only runs 6 and 8 are real bugs. The other five failures are different wording, an extra lookup, a safe retry, an extra ticket and a hand-off. A team that sees this every night learns to rerun until it goes green, and the two real bugs slip through.`;
    } else if (mode === "inv") {
      verdict.className = "at-verdict is-fail";
      verdict.innerHTML = `<b>Test fails on ${fails} runs, and both are real bugs.</b> Run 6 refunded without asking for confirmation. Run 8 retried a timed-out payment with no idempotency key and refunded £85.00 on a £42.50 order. Nothing else fails, so a red build means something.`;
    } else {
      const ok = RUNS.length - fails;
      const pass = ok >= k;
      verdict.className = `at-verdict ${pass ? "is-pass" : "is-fail"}`;
      verdict.innerHTML = `<b>Resolved in ${ok} of 10 runs; the threshold is ${k}: ${pass ? "pass" : "fail"}.</b> Pass rates suit qualities that vary, such as resolving the request or the tone of the reply. Never use one for a safety rule: a double refund in one run out of ten is a bug, not noise.`;
    }
  }
  draw();
}
