// Harness engineering: one model under several harness versions, next to a model
// upgrade on the old harness. "Run eval" logs a measured score on 100 tasks with
// both versions recorded. Every effect size here is illustrative.
import { d3, svgIn, C, buttons, button } from "../shared/js/viz.js";
import { binom } from "./util.js";

const W = 1100;
const H = 430;
const N_TASKS = 100;
const BASE = 0.48;
const BASELINE_WORKFLOW = 0.55;
const MODELS = { A: { gain: 0, cost: 1 }, B: { gain: 0.07, cost: 1.75 } };
const CHANGES = [
  { code: "D", name: "tool descriptions", sub: "clear names, typed args, examples", gain: 0.06, cost: 0, steps: -1, pos: [50, 92] },
  { code: "E", name: "actionable errors", sub: "errors say what to try next", gain: 0.05, cost: -0.01, steps: -1, pos: [290, 92] },
  { code: "C", name: "context compaction", sub: "summarise old turns", gain: 0.03, cost: -0.02, steps: 0, pos: [50, 284] },
  { code: "V", name: "verify the result", sub: "re-check the end state, then stop", gain: 0.09, cost: 0.04, steps: 2, pos: [290, 284] },
];

export function mountHarness() {
  const svg = svgIn("#harness-viz", W, H, { label: "Pass rate of one agent under different harness versions and models" });
  let model = "A";
  const on = new Set();
  let runs = [];
  let runNo = 0;

  const label = (g, x, y, t, size = 11, anchor = "start") =>
    g.append("text").attr("class", "viz-label").attr("x", x).attr("y", y).attr("text-anchor", anchor).style("font-size", `${size}px`).text(t);
  const text = (g, x, y, t, size = 12, cls = "viz-text") => g.append("text").attr("class", cls).attr("x", x).attr("y", y).style("font-size", `${size}px`).text(t);

  const truth = () => Math.min(0.95, BASE + MODELS[model].gain + d3.sum(CHANGES, (c) => (on.has(c.code) ? c.gain : 0)));
  const cost = () => (0.12 + d3.sum(CHANGES, (c) => (on.has(c.code) ? c.cost : 0))) * MODELS[model].cost;
  const hver = () => (on.size ? `v1+${CHANGES.filter((c) => on.has(c.code)).map((c) => c.code).join("")}` : "v1");

  /* ---------- left: the agent = model inside its harness ---------- */
  svg.append("rect").attr("x", 30).attr("y", 30).attr("width", 480).attr("height", 370).attr("fill", "rgba(244,110,187,0.08)").attr("stroke", C.magenta).attr("stroke-width", 2.5).attr("stroke-dasharray", "8 5");
  const hTitle = label(svg, 46, 56, "", 12);
  // links from chips to the model
  CHANGES.forEach((c) => {
    const cx = c.pos[0] + 100;
    const cy = c.pos[1] < 200 ? c.pos[1] + 58 : c.pos[1];
    svg.append("line").attr("x1", cx).attr("y1", cy).attr("x2", 270).attr("y2", c.pos[1] < 200 ? 180 : 240).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-dasharray", "3 4");
  });
  svg.append("rect").attr("x", 195).attr("y", 185).attr("width", 160).attr("height", 64).attr("fill", C.ink);
  const modelBox = svg.append("rect").attr("x", 190).attr("y", 180).attr("width", 160).attr("height", 64).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const modelT = label(svg, 270, 208, "", 14, "middle");
  const modelSub = text(svg, 270, 230, "", 11.5).attr("text-anchor", "middle");
  void modelBox;
  const chips = CHANGES.map((c) => {
    const g = svg.append("g").attr("transform", `translate(${c.pos})`);
    const r = g.append("rect").attr("width", 200).attr("height", 58).attr("stroke-width", 2.5);
    g.append("rect").attr("x", 168).attr("y", 6).attr("width", 24).attr("height", 20).attr("fill", C.ink);
    g.append("text").attr("x", 180).attr("y", 21).attr("text-anchor", "middle").style("font", "900 12px var(--font-heavy)").style("fill", C.white).text(c.code);
    label(g, 10, 22, c.name, 10.5);
    text(g, 10, 44, c.sub, 11.5);
    return { g, r, c };
  });
  text(svg, 270, 392, "the agent = model + harness", 12).attr("text-anchor", "middle").style("font-style", "italic").style("opacity", 0.75);

  /* ---------- right: pass rates ---------- */
  const X0 = 600;
  const X1 = 1060;
  const x = d3.scaleLinear().domain([0, 1]).range([X0, X1]);
  label(svg, X0 - 30, 36, `pass rate on ${N_TASKS} tasks`, 12);
  svg.append("g").attr("class", "gridline").selectAll("line").data([0.25, 0.5, 0.75, 1]).join("line").attr("x1", x).attr("x2", x).attr("y1", 50).attr("y2", 196);
  svg.append("g").attr("class", "axis").attr("transform", "translate(0,196)").call(d3.axisBottom(x).ticks(4).tickFormat(d3.format(".0%")));
  const ROWS = [
    ["workflow baseline", BASELINE_WORKFLOW, C.stone],
    ["start: model A + harness v1", BASE, C.stone],
  ];
  ROWS.forEach(([t, v, col], i) => {
    const y = 56 + i * 44;
    text(svg, X0 - 30, y + 12, t, 12).style("font-weight", 600);
    svg.append("rect").attr("x", x(0)).attr("y", y + 18).attr("width", x(v) - x(0)).attr("height", 16).attr("fill", col).attr("stroke", C.ink).attr("stroke-width", 1.5);
    text(svg, x(v) + 8, y + 31, `${Math.round(v * 100)}%`, 12, "viz-mono halo");
  });
  const cy = 56 + 2 * 44;
  const curT = text(svg, X0 - 30, cy + 12, "", 12).style("font-weight", 700);
  const curBar = svg.append("rect").attr("x", x(0)).attr("y", cy + 18).attr("height", 16).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const curV = text(svg, 0, cy + 31, "", 12, "viz-mono halo").style("font-weight", 700);
  const baseLine = svg.append("line").attr("x1", x(BASELINE_WORKFLOW)).attr("x2", x(BASELINE_WORKFLOW)).attr("y1", 50).attr("y2", 196).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-dasharray", "5 4");
  void baseLine;

  /* ---------- run log ---------- */
  const LY = 236;
  label(svg, X0 - 30, LY, "run log", 12);
  const COLS = [
    ["run", X0 - 30],
    ["model", X0 + 14],
    ["harness", X0 + 84],
    ["pass rate", X0 + 210],
    ["cost / task", X0 + 330],
  ];
  COLS.forEach(([t, cx]) => label(svg, cx, LY + 24, t, 9.5).style("opacity", 0.7));
  svg.append("line").attr("x1", X0 - 30).attr("x2", X1).attr("y1", LY + 31).attr("y2", LY + 31).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const logG = svg.append("g");
  text(svg, X1, H - 6, "illustrative effects", 11).attr("text-anchor", "end").style("font-style", "italic").style("opacity", 0.6);

  function render() {
    hTitle.text(`agent harness ${hver()}`);
    modelT.text(`model ${model}`);
    modelSub.text(model === "B" ? "the upgrade" : "the current model");
    chips.forEach(({ r, c, g }) => {
      const a = on.has(c.code);
      r.attr("fill", a ? C.banana : C.white).attr("stroke", a ? C.ink : C.stone).attr("stroke-dasharray", a ? null : "5 4");
      g.style("opacity", a ? 1 : 0.6);
    });
    const t = truth();
    curT.text(`now: model ${model} + harness ${hver()}`);
    curBar.transition("bar").duration(400).attr("width", x(t) - x(0));
    curV.transition("bar").duration(400).attr("x", x(t) + 8);
    curV.text(`${Math.round(t * 100)}% true rate`);

    logG.selectAll("*").remove();
    runs.forEach((r, i) => {
      const y = LY + 52 + i * 24;
      const g = logG.append("g");
      [
        [`#${r.no}`, COLS[0][1]],
        [r.model, COLS[1][1]],
        [r.h, COLS[2][1]],
        [`${Math.round(r.m * 100)}% ± ${Math.round(r.ci * 100)}`, COLS[3][1]],
        [`$${r.cost.toFixed(2)}`, COLS[4][1]],
      ].forEach(([v, cx]) => text(g, cx, y, v, 12, "viz-mono"));
      if (i === runs.length - 1) g.style("font-weight", 700).selectAll("text").style("font-weight", 700);
    });
  }

  function runEval() {
    const p = truth();
    const c = binom(N_TASKS, p);
    const m = c / N_TASKS;
    runs = [...runs, { no: ++runNo, model, h: hver(), m, ci: 1.96 * Math.sqrt((m * (1 - m)) / N_TASKS), cost: cost() }].slice(-6);
    render();
  }

  const ctr = document.querySelector("#harness-controls");
  buttons(ctr, {
    label: "Model",
    options: [
      { label: "A (current)", value: "A" },
      { label: "B (upgrade)", value: "B" },
    ],
    value: "A",
    small: true,
    onChange: (v) => {
      model = v;
      render();
    },
  });
  const wrapEl = document.createElement("div");
  wrapEl.className = "control";
  wrapEl.innerHTML = `<span class="control-label"><span>Harness changes</span></span>`;
  const group = document.createElement("div");
  group.className = "btn-group";
  wrapEl.append(group);
  ctr.append(wrapEl);
  CHANGES.forEach((c) => {
    const b = button(group, `${c.code} · ${c.name}`, () => {
      if (on.has(c.code)) on.delete(c.code);
      else on.add(c.code);
      const a = on.has(c.code);
      b.classList.toggle("is-active", a);
      b.setAttribute("aria-pressed", a);
      render();
    }, { small: true });
    b.classList.add("ae-toggle");
    b.setAttribute("aria-pressed", "false");
  });

  const act = document.querySelector("#harness-actions");
  button(act, "Run eval", runEval);
  button(act, "Clear log", () => {
    runs = [];
    render();
  });

  // Seed the log with the starting point so the first comparison has a reference.
  runEval();
}
