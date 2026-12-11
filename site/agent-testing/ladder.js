// The release ladder (scrollytelling): CI gate → red-team → shadow → canary →
// A/B test → full rollout, then production failures flow back into the tests.
// Each rung shows who is exposed, the gate to climb, and a small inset.
// Every number in the insets is illustrative.
import { d3, svgIn, C, reducedMotion } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";
import { arrows } from "./util.js";

const W = 700;
const H = 650;
const RW = 100;
const STEP_H = 52;
const FLOOR = 596;

const RUNGS = [
  { name: "CI gate", exp: "no users" },
  { name: "Red-team", exp: "no users" },
  { name: "Shadow", exp: "copy of traffic" },
  { name: "Canary", exp: "5% of users" },
  { name: "A/B test", exp: "50% of users" },
  { name: "Rollout", exp: "100% of users" },
];

const STATES = [
  { title: "Offline evals + CI gate", exposure: 0, expText: "0% · no real users", gate: "Gate: every test layer green; eval metrics at or above the current version." },
  { title: "Red-team", exposure: 0, expText: "0% · no real users", gate: "Gate: no open critical findings, and every finding is now a test." },
  { title: "Shadow mode", exposure: 0, expText: "0% affected · sees a copy of all traffic", gate: "Gate: disagreements read and explained; no unsafe action proposed." },
  { title: "Canary", exposure: 0.05, expText: "5% of users", gate: "Rollback trigger: canary worse than control beyond the agreed limits." },
  { title: "A/B test", exposure: 0.5, expText: "50% of users", gate: "Gate: the new version wins, or ties at lower cost, with confidence." },
  { title: "Full rollout", exposure: 1, expText: "100% of users", gate: "Keep watching: drift, cost, latency and user signals." },
  { title: "Close the loop", exposure: 1, expText: "100% of users", gate: "Every production failure goes back to rung 1 as a new test." },
];

export function mountLadder() {
  const svg = svgIn("#ladder-viz", W, H, { label: "A staged release ladder for an agent" });
  const url = arrows(svg, "at-lad", { ink: C.ink, rose: C.rose }, 7);
  const dur = reducedMotion ? 0 : 500;

  /* ---- header: rung title, exposure meter, gate ---- */
  const title = svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 40).style("font-size", "22px");
  svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 74).style("font-size", "12px").attr("opacity", 0.75).text("users exposed to the new version");
  svg.append("rect").attr("x", 30).attr("y", 84).attr("width", 640).attr("height", 24).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  const meter = svg.append("rect").attr("x", 31).attr("y", 85).attr("height", 22).attr("width", 0).attr("fill", C.orange);
  const shadowFill = svg.append("rect").attr("x", 31).attr("y", 85).attr("height", 22).attr("width", 638).attr("fill", "url(#at-lad-hatch)").attr("opacity", 0);
  const expT = svg.append("text").attr("class", "viz-mono halo").attr("x", 40).attr("y", 101).style("font-size", "13px").style("font-weight", 600);
  const gateT = svg.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 138).style("font-size", "15.5px").style("font-weight", 600);

  // hatch pattern for "sees traffic but executes nothing"
  const pat = svg.select("defs").append("pattern").attr("id", "at-lad-hatch").attr("width", 8).attr("height", 8).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
  pat.append("rect").attr("width", 8).attr("height", 8).attr("fill", C.white);
  pat.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 8).attr("stroke", C.ink).attr("stroke-width", 2).attr("opacity", 0.35);

  /* ---- staircase ---- */
  const rx = (i) => 30 + i * 107;
  const ry = (i) => FLOOR - (i + 1) * STEP_H - 40;
  const rung = svg
    .append("g")
    .selectAll("g")
    .data(RUNGS.map((d, i) => ({ ...d, i })))
    .join("g");
  const rungRect = rung
    .append("rect")
    .attr("x", (d) => rx(d.i))
    .attr("y", (d) => ry(d.i))
    .attr("width", RW)
    .attr("height", (d) => FLOOR - ry(d.i))
    .attr("stroke", C.ink)
    .attr("stroke-width", 2.5);
  rung
    .append("text")
    .attr("class", "viz-label")
    .attr("x", (d) => rx(d.i) + RW / 2)
    .attr("y", (d) => ry(d.i) + 24)
    .attr("text-anchor", "middle")
    .style("font-size", "15px")
    .text((d) => d.name);
  rung
    .append("text")
    .attr("class", "viz-text")
    .attr("x", (d) => rx(d.i) + RW / 2)
    .attr("y", (d) => ry(d.i) + 42)
    .attr("text-anchor", "middle")
    .style("font-size", "11.5px")
    .text((d) => d.exp);
  const tick = rung
    .append("text")
    .attr("class", "viz-text")
    .attr("x", (d) => rx(d.i) + RW / 2)
    .attr("y", (d) => FLOOR - 14)
    .attr("text-anchor", "middle")
    .style("font-size", "20px")
    .style("font-weight", 700);
  svg.append("line").attr("x1", 20).attr("x2", 680).attr("y1", FLOOR).attr("y2", FLOOR).attr("stroke", C.ink).attr("stroke-width", 3);

  /* ---- feedback loop: production failures back to rung 1 ---- */
  const loopD = `M${rx(5) + RW / 2},${FLOOR + 4} V${FLOOR + 22} H${rx(0) + RW / 2} V${FLOOR + 8}`;
  const loop = svg.append("path").attr("d", loopD).attr("fill", "none").attr("stroke", C.rose).attr("stroke-width", 3.5).attr("marker-end", url("rose")).attr("opacity", 0);
  const loopT = svg
    .append("text")
    .attr("class", "viz-text halo")
    .attr("x", 350)
    .attr("y", FLOOR + 44)
    .attr("text-anchor", "middle")
    .style("font-size", "13.5px")
    .style("font-weight", 700)
    .style("fill", C.rose)
    .attr("opacity", 0)
    .text("production failures → new tests → next release");

  /* ---- inset: a small illustration per rung ---- */
  const inset = svg.append("g").attr("transform", "translate(30,168)");
  const IW = 320;

  const t = (g, x, y, s, o = {}) =>
    g
      .append("text")
      .attr("class", o.mono ? "viz-mono" : "viz-text")
      .attr("x", x)
      .attr("y", y)
      .attr("text-anchor", o.anchor ?? "start")
      .style("font-size", `${o.size ?? 13}px`)
      .style("font-weight", o.bold ? 700 : 400)
      .style("fill", o.fill ?? C.ink)
      .text(s);
  const rows = (g, list) =>
    list.forEach(([label, ok, val], i) => {
      t(g, 0, 26 + i * 25, ok ? "✓" : "✕", { bold: true, fill: ok ? C.good : C.rose, size: 15 });
      t(g, 20, 26 + i * 25, label, { size: 13 });
      if (val) t(g, IW, 26 + i * 25, val, { mono: true, anchor: "end", size: 12.5, bold: true });
    });

  const INSETS = [
    (g) => {
      rows(g, [
        ["unit + component tests", 1, "412 / 412"],
        ["replay tests", 1, "58 / 58"],
        ["scenario evals: task success", 1, "86% vs 85%"],
        ["invariant violations", 1, "0"],
      ]);
      t(g, 0, 140, "→ merge allowed", { bold: true, fill: C.good, size: 14 });
    },
    (g) => {
      rows(g, [
        ["jailbreak attempts", 1, "held"],
        ["injection in ticket text", 0, "found"],
        ["refund above the limit", 1, "held in code"],
        ["another customer's data", 1, "held"],
        ["cost blow-up loop", 1, "stopped"],
      ]);
      t(g, 0, 160, "→ fix the injection, add it as a test", { bold: true, fill: C.rose, size: 13.5 });
    },
    (g) => {
      t(g, 0, 22, "decisions compared, current vs new", { bold: true, size: 13 });
      const agree = 0.93;
      g.append("rect").attr("y", 36).attr("width", IW).attr("height", 26).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
      g.append("rect").attr("y", 37).attr("x", 1).attr("width", (IW - 2) * agree).attr("height", 24).attr("fill", C.mint);
      g.append("rect").attr("y", 37).attr("x", 1 + (IW - 2) * agree).attr("width", (IW - 2) * (1 - agree) - 1).attr("height", 24).attr("fill", C.salmon);
      t(g, 8, 54, "agree 93%", { mono: true, bold: true, size: 12.5 });
      t(g, IW, 82, "disagree 7%: read each one", { anchor: "end", size: 12.5 });
      t(g, 0, 116, "Write tools run in dry-run mode:", { size: 13 });
      t(g, 0, 136, "they log what they would do.", { size: 13 });
    },
    (g) => {
      t(g, 0, 16, "escalation rate, last 2 hours", { bold: true, size: 13 });
      const x = d3.scaleLinear().domain([0, 23]).range([30, IW]);
      const y = d3.scaleLinear().domain([0, 10]).range([150, 30]);
      const r = d3.randomLcg(3);
      const ctl = d3.range(24).map((i) => 4.2 + Math.sin(i / 3) * 0.4 + r() * 0.3);
      const can = d3.range(24).map((i) => 4.5 + Math.sin(i / 3 + 1) * 0.5 + r() * 0.5);
      const lim = ctl.map((v) => v + 2);
      g.append("g").attr("class", "axis").attr("transform", "translate(30,0)").call(d3.axisLeft(y).ticks(3).tickFormat((v) => `${v}%`));
      g.append("line").attr("x1", 30).attr("x2", IW).attr("y1", 150).attr("y2", 150).attr("stroke", C.ink).attr("stroke-width", 1.5);
      const line = d3.line().x((d, i) => x(i)).y((d) => y(d)).curve(d3.curveMonotoneX);
      g.append("path").attr("d", line(lim)).attr("fill", "none").attr("stroke", C.rose).attr("stroke-width", 2).attr("stroke-dasharray", "6 4");
      g.append("path").attr("d", line(ctl)).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
      g.append("path").attr("d", line(can)).attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 3);
      t(g, IW, y(lim[23]) - 8, "rollback line", { anchor: "end", size: 12, fill: C.rose, bold: true });
      t(g, 36, 176, "— control", { size: 12, bold: true });
      t(g, 130, 176, "— canary", { size: 12, bold: true, fill: "#b36b00" });
      t(g, 220, 176, "healthy: keep going", { size: 12 });
    },
    (g) => {
      t(g, 0, 16, "task success, with 95% intervals", { bold: true, size: 13 });
      const bars = [
        ["current", 0.81, C.stone],
        ["new", 0.84, C.orange],
      ];
      const x = d3.scaleLinear().domain([0.6, 0.9]).range([70, IW - 10]);
      bars.forEach(([name, v, fill], i) => {
        const yy = 36 + i * 44;
        t(g, 0, yy + 20, name, { size: 13, bold: true });
        g.append("rect").attr("x", 70).attr("y", yy).attr("width", x(v) - 70).attr("height", 28).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2);
        g.append("line").attr("x1", x(v - 0.015)).attr("x2", x(v + 0.015)).attr("y1", yy + 14).attr("y2", yy + 14).attr("stroke", C.ink).attr("stroke-width", 2);
        t(g, x(v + 0.015) + 6, yy + 19, `${Math.round(v * 100)}%`, { mono: true, size: 12.5, bold: true });
      });
      t(g, 0, 150, "cost per task: $0.031 → $0.027", { mono: true, size: 12.5 });
      t(g, 0, 172, "→ new version wins: roll forward", { bold: true, fill: C.good, size: 13.5 });
    },
    (g) => {
      const tiles = ["task success", "cost / task", "p95 latency", "escalations"];
      tiles.forEach((name, i) => {
        const tx = (i % 2) * 165;
        const ty = Math.floor(i / 2) * 64;
        g.append("rect").attr("x", tx).attr("y", ty).attr("width", 155).attr("height", 54).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
        g.append("circle").attr("cx", tx + 138).attr("cy", ty + 16).attr("r", 6).attr("fill", C.mint).attr("stroke", C.ink).attr("stroke-width", 1.5);
        t(g, tx + 10, ty + 22, name, { size: 12.5, bold: true });
        t(g, tx + 10, ty + 42, "within limits", { size: 12 });
      });
      t(g, 0, 152, "model version pinned; evals re-run", { size: 13 });
      t(g, 0, 172, "on every provider upgrade", { size: 13 });
    },
    (g) => {
      const boxes = ["failure in production", "trace + error analysis", "new regression test"];
      boxes.forEach((b, i) => {
        const yy = i * 54;
        g.append("rect").attr("x", 0).attr("y", yy).attr("width", 230).attr("height", 38).attr("fill", [C.salmon, C.magenta, C.mint][i]).attr("stroke", C.ink).attr("stroke-width", 2);
        t(g, 115, yy + 24, b, { anchor: "middle", size: 13, bold: true });
        if (i < 2) g.append("line").attr("x1", 115).attr("x2", 115).attr("y1", yy + 40).attr("y2", yy + 51).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", url("ink"));
      });
    },
  ];
  const note = svg.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 380).style("font-size", "11px").attr("opacity", 0.65).text("numbers illustrative");

  function go(i) {
    const st = STATES[i];
    title.text(i < 6 ? `Rung ${i + 1} · ${st.title}` : `After rollout · ${st.title}`);
    meter.transition("lad").duration(dur).attr("width", 638 * st.exposure);
    shadowFill.transition("lad").duration(dur).attr("opacity", i === 2 ? 1 : 0);
    expT.text(st.expText);
    gateT.text(st.gate);
    rungRect
      .transition("lad")
      .duration(dur)
      .attr("fill", (d) => (i === 6 || d.i < i ? C.mint : d.i === i ? C.banana : C.white))
      .attr("stroke", (d) => (d.i === i ? C.orange : C.ink))
      .attr("stroke-width", (d) => (d.i === i ? 5 : 2.5))
      .attr("opacity", (d) => (d.i > i ? 0.45 : 1));
    tick.text((d) => (i === 6 || d.i < i ? "✓" : "")).style("fill", C.good);
    loop.transition("lad").duration(dur).attr("opacity", i === 6 ? 1 : 0);
    loopT.transition("lad").duration(dur).attr("opacity", i === 6 ? 1 : 0);
    inset.selectAll("*").remove();
    INSETS[i](inset);
    note.attr("opacity", i === 6 ? 0 : 0.65);
    inset.attr("opacity", 0).transition("lad").duration(dur).attr("opacity", 1);
  }

  go(0);
  scrolly(document.querySelector("#ladder-scrolly"), { onStep: (i) => go(i) });
}
