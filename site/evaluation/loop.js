// Dark scrollytelling scene: one turn of the eval-driven development loop for a
// support bot. A ring shows where we are; the panel below shows the data. Illustrative.
import { d3, svgIn, C } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";

const W = 700;
const H = 660;
const PAPER = C.paper;
const STEPS = ["collect inputs", "run the system", "read & label", "group failures", "fix the biggest", "add to eval set", "re-run in CI"];
const ROWS = [
  ["Can I get a refund after 30 days?", "Yes, refunds are available anytime.", false, "outdated policy"],
  ["Where is my order #5521?", "It shipped Monday; tracking link sent.", true, ""],
  ["Change my delivery address", "I can't find that order.", false, "retrieval miss"],
  ["Do you ship to Canada?", "We ship to many countries.", false, "retrieval miss"],
  ["Cancel my subscription", "Done: your plan ends on the 30th.", true, ""],
  ["Is the blue jacket waterproof?", '{"answer": Yes', false, "bad format"],
];
const CATS = [
  ["retrieval miss", 9],
  ["outdated policy", 4],
  ["bad format", 3],
  ["wrong tone", 2],
];

export function mountLoop() {
  const svg = svgIn("#loop-viz", W, H, { label: "The eval-driven development loop" });
  const txt = (g, x, y, t, size = 12.5, extra = {}) => {
    const e = g.append("text").attr("x", x).attr("y", y).attr("fill", PAPER).style("font-family", "var(--font-main)").style("font-size", `${size}px`).text(t);
    Object.entries(extra).forEach(([k, v]) => e.style(k, v));
    return e;
  };
  const label = (g, x, y, t, size = 11, anchor = "start") =>
    g.append("text").attr("class", "viz-label").attr("x", x).attr("y", y).attr("text-anchor", anchor).style("font-size", `${size}px`).text(t);

  /* ---------- ring ---------- */
  const RC = [350, 160];
  const RR = 112;
  const ang = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / STEPS.length;
  const at = (i, r = RR) => [RC[0] + r * Math.cos(ang(i)), RC[1] + r * Math.sin(ang(i))];
  svg.append("circle").attr("cx", RC[0]).attr("cy", RC[1]).attr("r", RR).attr("fill", "none").attr("stroke", PAPER).attr("stroke-opacity", 0.3).attr("stroke-width", 2).attr("stroke-dasharray", "4 6");
  const progress = svg.append("path").attr("fill", "none").attr("stroke", C.banana).attr("stroke-width", 4);
  const nodes = svg
    .selectAll("g.node")
    .data(STEPS)
    .join("g")
    .attr("class", "node")
    .attr("transform", (d, i) => `translate(${at(i)})`);
  nodes.append("circle").attr("r", 17).attr("stroke", PAPER).attr("stroke-width", 2.5);
  nodes.append("text").attr("class", "num").attr("text-anchor", "middle").attr("y", 5).style("font", "900 14px var(--font-heavy)");
  nodes.select(".num").text((d, i) => i + 1);
  const nodeLabels = svg
    .selectAll("text.nl")
    .data(STEPS)
    .join("text")
    .attr("class", "nl viz-label")
    .attr("x", (d, i) => at(i, RR + 32)[0])
    .attr("y", (d, i) => at(i, RR + 32)[1] + 4)
    .attr("text-anchor", (d, i) => {
      const c = Math.cos(ang(i));
      return Math.abs(c) < 0.2 ? "middle" : c > 0 ? "start" : "end";
    })
    .style("font-size", "10.5px")
    .text((d) => d);
  const centre1 = label(svg, RC[0], RC[1] - 6, "eval-driven", 13, "middle");
  const centre2 = label(svg, RC[0], RC[1] + 12, "development", 13, "middle");
  void centre1;
  void centre2;
  const passCentre = svg.append("text").attr("class", "viz-mono").attr("x", RC[0]).attr("y", RC[1] + 34).attr("text-anchor", "middle").attr("fill", C.banana).style("font-size", "12px");

  /* ---------- panel ---------- */
  const PY = 318;
  const panels = {};
  const panel = (k) => (panels[k] = svg.append("g").style("opacity", 0));

  // table (steps 1–3)
  panel("table");
  label(panels.table, 20, PY, "inputs (6 of 60 shown)");
  const outHead = label(panels.table, 282, PY, "outputs");
  const labHead = label(panels.table, 556, PY, "error analysis");
  const rowY = (i) => PY + 22 + i * 46;
  const rowsG = panels.table
    .selectAll("g.r")
    .data(ROWS)
    .join("g")
    .attr("class", "r")
    .attr("transform", (d, i) => `translate(0,${rowY(i)})`);
  rowsG.append("rect").attr("x", 14).attr("width", 672).attr("height", 38).attr("fill", PAPER).attr("fill-opacity", 0.05).attr("stroke", PAPER).attr("stroke-opacity", 0.25);
  rowsG.each(function (d) {
    txt(d3.select(this), 24, 24, d[0], 12.5);
  });
  const outT = rowsG.append("text").attr("x", 282).attr("y", 24).attr("fill", PAPER).style("font-family", "var(--font-mono)").style("font-size", "11.5px");
  const verdict = rowsG.append("text").attr("x", 540).attr("y", 25).attr("text-anchor", "middle").style("font", "900 15px var(--font-heavy)");
  const tag = rowsG.append("g").attr("transform", "translate(556,8)");
  const tagR = tag.append("rect").attr("height", 22).attr("fill", C.salmon).attr("stroke", C.ink);
  const tagT = tag.append("text").attr("x", 7).attr("y", 15).attr("fill", C.ink).style("font-family", "var(--font-mono)").style("font-size", "11px");

  // categories (steps 4–5)
  panel("cats");
  label(panels.cats, 20, PY, "failures by category (18 of 60 inputs failed)");
  const cx = d3.scaleLinear().domain([0, 10]).range([0, 420]);
  const catG = panels.cats
    .selectAll("g")
    .data(CATS)
    .join("g")
    .attr("transform", (d, i) => `translate(0,${PY + 30 + i * 52})`);
  catG.each(function (d) {
    txt(d3.select(this), 20, 24, d[0], 13.5, { "font-weight": 600 });
  });
  const catBar = catG.append("rect").attr("x", 170).attr("y", 4).attr("height", 30).attr("stroke", PAPER).attr("stroke-width", 1.5);
  const catN = catG.append("text").attr("y", 25).attr("fill", PAPER).style("font-family", "var(--font-mono)").style("font-size", "13px");
  const lever = panels.cats.append("g").attr("transform", `translate(170,${PY + 258})`).style("opacity", 0);
  lever.append("rect").attr("width", 300).attr("height", 34).attr("fill", C.banana).attr("stroke", PAPER).attr("stroke-width", 2);
  lever.append("text").attr("x", 12).attr("y", 22).attr("fill", C.ink).style("font", "800 12px var(--font-heavy)").style("letter-spacing", "0.06em").text("LEVER PULLED: RETRIEVAL");
  const leverNote = txt(panels.cats, 170, PY + 316, "prompt? retrieval? a tool? the model? pick the one that fits", 12.5, { opacity: 0.8 });

  // eval set (step 6)
  panel("evalset");
  label(panels.evalset, 20, PY, "the eval set");
  const ES = { x: 24, y: PY + 24, cols: 14, s: 30, g: 6 };
  const esCells = panels.evalset
    .selectAll("rect")
    .data(d3.range(69))
    .join("rect")
    .attr("x", (i) => ES.x + (i % ES.cols) * (ES.s + ES.g))
    .attr("y", (i) => ES.y + Math.floor(i / ES.cols) * (ES.s + ES.g))
    .attr("width", ES.s)
    .attr("height", ES.s)
    .attr("fill", (i) => (i < 60 ? PAPER : C.orange))
    .attr("fill-opacity", (i) => (i < 60 ? 0.18 : 1))
    .attr("stroke", PAPER)
    .attr("stroke-width", 1.2);
  const esT = label(panels.evalset, 24, PY + 236, "", 14);
  const esT2 = txt(panels.evalset, 24, PY + 260, "The 9 fixed retrieval failures are now permanent test cases.", 13);

  // CI (step 7)
  panel("ci");
  label(panels.ci, 20, PY, "re-run all 69 cases on the change");
  const ciX = d3.scaleLinear().domain([0, 1]).range([0, 360]);
  const ciRows = [
    ["before the fix", 0.7, C.stone],
    ["after the fix", 0.81, C.mint],
  ];
  const ciG = panels.ci
    .selectAll("g")
    .data(ciRows)
    .join("g")
    .attr("transform", (d, i) => `translate(0,${PY + 28 + i * 48})`);
  ciG.each(function (d) {
    txt(d3.select(this), 20, 24, d[0], 13.5, { "font-weight": 600 });
  });
  ciG.append("rect").attr("x", 160).attr("y", 4).attr("width", ciX(1)).attr("height", 30).attr("fill", "none").attr("stroke", PAPER).attr("stroke-opacity", 0.4);
  const ciBar = ciG.append("rect").attr("x", 160).attr("y", 4).attr("height", 30).attr("fill", (d) => d[2]).attr("stroke", PAPER).attr("stroke-width", 1.5);
  const ciN = ciG.append("text").attr("y", 25).attr("fill", PAPER).style("font-family", "var(--font-mono)").style("font-size", "13px");
  const reg = panels.ci.append("g").attr("transform", `translate(20,${PY + 140})`);
  reg.append("rect").attr("width", 660).attr("height", 52).attr("fill", C.salmon).attr("stroke", PAPER).attr("stroke-width", 2);
  reg.append("text").attr("x", 14).attr("y", 21).attr("fill", C.ink).style("font", "800 12px var(--font-heavy)").style("letter-spacing", "0.06em").text("✗ CI GATE: REGRESSION CAUGHT");
  reg.append("text").attr("x", 14).attr("y", 41).attr("fill", C.ink).style("font-family", "var(--font-main)").style("font-size", "13px").text("“bad format” rose from 3 to 5 cases. The change can't merge until it's fixed.");
  const ok = panels.ci.append("g").attr("transform", `translate(20,${PY + 206})`).style("opacity", 0);
  ok.append("rect").attr("width", 660).attr("height", 52).attr("fill", C.mint).attr("stroke", PAPER).attr("stroke-width", 2);
  ok.append("text").attr("x", 14).attr("y", 21).attr("fill", C.ink).style("font", "800 12px var(--font-heavy)").style("letter-spacing", "0.06em").text("✓ FIXED AND RE-RUN: 84% · MERGED");
  ok.append("text").attr("x", 14).attr("y", 41).attr("fill", C.ink).style("font-family", "var(--font-main)").style("font-size", "13px").text("…and the loop starts again from step 1 with fresh production inputs.");

  txt(svg, W - 14, H - 10, "illustrative data", 11, { opacity: 0.55, "text-anchor": "end", "font-style": "italic" });

  /* ---------- steps ---------- */
  let okTimer = null;
  function go(step) {
    // ring
    nodes
      .select("circle")
      .transition("ring")
      .duration(400)
      .attr("fill", (d, i) => (i === step ? C.banana : i < step ? "rgba(255,223,80,0.25)" : C.inkDark));
    nodes.select(".num").attr("fill", (d, i) => (i === step ? C.ink : PAPER));
    nodeLabels.transition("ring").duration(400).style("opacity", (d, i) => (i === step ? 1 : 0.5)).style("fill", (d, i) => (i === step ? C.banana : PAPER));
    const a0 = ang(0);
    const a1 = ang(step);
    progress.attr("d", step === 0 ? null : d3.arc().innerRadius(RR).outerRadius(RR).startAngle(a0 + Math.PI / 2).endAngle(a1 + Math.PI / 2)()).attr("transform", `translate(${RC})`);
    passCentre.text(step >= 6 ? "70% → 81% → 84%" : step >= 1 ? "pass rate 70%" : "");

    const show = { table: step <= 2, cats: step === 3 || step === 4, evalset: step === 5, ci: step === 6 };
    Object.entries(panels).forEach(([k, p]) => p.interrupt("vis").transition("vis").duration(450).style("opacity", show[k] ? 1 : 0));

    // table detail
    outHead.style("opacity", step >= 1 ? 1 : 0.3);
    labHead.style("opacity", step >= 2 ? 1 : 0.3);
    outT.text((d) => (step >= 1 ? d[1] : "…"));
    verdict.text((d) => (step >= 2 ? (d[2] ? "✓" : "✗") : "")).attr("fill", (d) => (d[2] ? C.mint : C.salmon));
    tag.style("opacity", (d) => (step >= 2 && d[3] ? 1 : 0));
    tagT.text((d) => d[3]);
    tagR.attr("width", (d) => d[3].length * 7 + 14);

    // categories
    catBar
      .transition("bar")
      .delay((d, i) => (step === 3 ? i * 80 : 0))
      .duration(600)
      .attr("width", (d, i) => cx(step === 4 && i === 0 ? 2 : d[1]))
      .attr("fill", (d, i) => (i === 0 ? (step === 4 ? C.mint : C.orange) : C.salmon));
    catN
      .transition("bar")
      .duration(600)
      .attr("x", (d, i) => 170 + cx(step === 4 && i === 0 ? 2 : d[1]) + 10)
      .text((d, i) => (step === 4 && i === 0 ? `${d[1]} → 2` : d[1]));
    lever.transition("vis").duration(400).style("opacity", step === 4 ? 1 : 0);
    leverNote.style("opacity", step === 4 ? 0.8 : 0);

    // eval set
    esCells
      .transition("es")
      .delay((i) => (step === 5 && i >= 60 ? 300 + (i - 60) * 90 : 0))
      .duration(300)
      .style("opacity", (i) => (i < 60 || step >= 5 ? 1 : 0));
    esT.text(step >= 5 ? "60 → 69 cases" : "60 cases");
    void esT2;

    // CI
    ciBar
      .transition("ci")
      .delay((d, i) => (step === 6 ? i * 400 : 0))
      .duration(700)
      .attr("width", (d) => (step === 6 ? ciX(d[1]) : 0));
    ciN
      .transition("ci")
      .delay((d, i) => (step === 6 ? i * 400 : 0))
      .duration(700)
      .attr("x", (d) => 160 + (step === 6 ? ciX(d[1]) : 0) + 10)
      .text((d) => `${Math.round(d[1] * 100)}%`);
    clearTimeout(okTimer);
    ok.interrupt("ok").style("opacity", 0);
    if (step === 6) okTimer = setTimeout(() => ok.transition("ok").duration(500).style("opacity", 1), 1600);
  }

  scrolly(document.querySelector("#loop-scrolly"), { onStep: go });
}
