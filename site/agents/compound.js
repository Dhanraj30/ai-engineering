// Compounding errors: task success = p^n. Left, the exact curve; right, 100
// simulated runs that each fail at the first step whose random draw exceeds p.
import { d3, svgIn, C, slider, button, rng } from "../shared/js/viz.js";

const MAX_STEPS = 40;
const RUNS = 100;

const sup = (n) => String(n).replace(/\d/g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[c]);

export function mountCompound() {
  const frame = document.querySelector("#compound-viz");
  frame.classList.add("ag-split");
  const left = document.createElement("div");
  const right = document.createElement("div");
  frame.append(left, right);

  let p = 0.95;
  let n = 10;
  let seed = 11;
  let draws;
  const roll = () => {
    const r = rng(seed);
    // Common random numbers: run r, step s uses the same draw for every p and n,
    // so dragging a slider changes outcomes smoothly instead of reshuffling.
    draws = d3.range(RUNS).map(() => d3.range(MAX_STEPS).map(() => r()));
  };
  roll();

  /* ---------------- curve ---------------- */
  const W = 600;
  const H = 400;
  const m = { l: 66, r: 70, t: 40, b: 56 };
  const svg = svgIn(left, W, H, { label: "Task success rate as the number of steps grows" });
  const x = d3.scaleLinear().domain([1, MAX_STEPS]).range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
  svg.append("g").attr("class", "gridline").selectAll("line").data([0.25, 0.5, 0.75, 1]).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues([1, 5, 10, 15, 20, 25, 30, 35, 40]).tickSizeOuter(0)).selectAll("text").style("font-size", "14px");
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")).tickSizeOuter(0)).selectAll("text").style("font-size", "14px");
  svg.append("text").attr("class", "viz-label").attr("x", m.l).attr("y", 22).style("font-size", "14px").text("chance the whole task succeeds");
  svg.append("text").attr("class", "viz-text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 10).attr("text-anchor", "middle").style("font-size", "15px").text("steps in the task (n)");

  const line = (pp) => d3.line().x((k) => x(k)).y((k) => y(pp ** k))(d3.range(1, MAX_STEPS + 1));
  [0.9, 0.99].forEach((rp) => {
    svg.append("path").attr("d", line(rp)).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-dasharray", "5 4").attr("opacity", 0.45);
    svg
      .append("text")
      .attr("class", "viz-mono halo")
      .attr("x", x(MAX_STEPS) + 6)
      .attr("y", y(rp ** MAX_STEPS) + 4)
      .style("font-size", "13px")
      .attr("opacity", 0.7)
      .text(`${Math.round(rp * 100)}%`);
  });
  const curve = svg.append("path").attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 4);
  const curveLabel = svg.append("text").attr("class", "viz-mono halo").style("font-size", "13px").style("font-weight", 600);
  const guideV = svg.append("line").attr("stroke", C.ink).attr("stroke-dasharray", "3 3").attr("opacity", 0.6);
  const guideH = svg.append("line").attr("stroke", C.ink).attr("stroke-dasharray", "3 3").attr("opacity", 0.6);
  const dot = svg.append("circle").attr("r", 7).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const readout = svg.append("text").attr("class", "viz-mono halo").style("font-size", "18px").style("font-weight", 600);

  /* ---------------- runs ---------------- */
  const RW = 380;
  const RH = 412;
  const svg2 = svgIn(right, RW, RH, { label: "One hundred simulated runs of the task" });
  svg2.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 22).style("font-size", "14px").text("100 simulated runs");
  const S = 27;
  const G = 4;
  const gx = 20 + (340 - (10 * S + 9 * G)) / 2;
  const gridBottom = 40 + 10 * S + 9 * G;
  const cells = svg2
    .append("g")
    .selectAll("g")
    .data(d3.range(RUNS))
    .join("g")
    .attr("transform", (i) => `translate(${gx + (i % 10) * (S + G)},${40 + Math.floor(i / 10) * (S + G)})`);
  cells.append("rect").attr("width", S).attr("height", S).attr("rx", 2).attr("stroke", C.ink).attr("stroke-width", 1.5);
  cells.append("text").attr("class", "viz-mono").attr("x", S / 2).attr("y", S / 2 + 4.5).attr("text-anchor", "middle").style("font-size", "12.5px").style("font-weight", 600);
  const tally = svg2.append("text").attr("class", "viz-text").attr("x", 20).attr("y", gridBottom + 26).style("font-size", "15px");
  const legend = svg2.append("g").attr("transform", `translate(20,${gridBottom + 52})`);
  [
    [C.mint, "finished all steps"],
    [C.red, "failed at step k"],
  ].forEach(([fill, label], i) => {
    const g = legend.append("g").attr("transform", `translate(${i * 170},0)`);
    g.append("rect").attr("y", -11).attr("width", 13).attr("height", 13).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
    g.append("text").attr("class", "viz-text").attr("x", 19).style("font-size", "13.5px").text(label);
  });

  function render() {
    const P = p ** n;
    curve.attr("d", line(p));
    curveLabel.attr("x", x(MAX_STEPS) + 6).attr("y", y(p ** MAX_STEPS) - 8).text(`${(p * 100).toFixed(1)}%`);
    const cx = x(n);
    const cy = y(P);
    guideV.attr("x1", cx).attr("x2", cx).attr("y1", H - m.b).attr("y2", cy);
    guideH.attr("x1", m.l).attr("x2", cx).attr("y1", cy).attr("y2", cy);
    dot.attr("cx", cx).attr("cy", cy);
    const pStr = p.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
    const onRight = cx < W - m.r - 190;
    readout
      .attr("x", onRight ? cx + 14 : cx - 14)
      .attr("y", cy < m.t + 30 ? cy + 26 : cy - 14)
      .attr("text-anchor", onRight ? "start" : "end")
      .text(`${pStr}${sup(n)} ≈ ${P.toFixed(2)}`);

    let ok = 0;
    const fails = draws.map((row) => {
      for (let s = 0; s < n; s++) if (row[s] > p) return s + 1;
      ok++;
      return 0;
    });
    cells.select("rect").attr("fill", (i) => (fails[i] ? C.red : C.mint));
    cells.select("text").text((i) => (fails[i] ? fails[i] : ""));
    tally.selectAll("*").remove();
    tally.append("tspan").style("font-weight", 700).text(`${ok} of 100`);
    tally.append("tspan").text(` finished · expected ${Math.round(P * 100)}`);
  }

  const controls = document.querySelector("#compound-controls");
  slider(controls, {
    label: "Per-step success",
    min: 0.8,
    max: 0.995,
    step: 0.005,
    value: p,
    format: (v) => `${(v * 100).toFixed(1)}%`,
    onInput: (v) => {
      p = v;
      render();
    },
  });
  slider(controls, {
    label: "Steps",
    min: 1,
    max: MAX_STEPS,
    step: 1,
    value: n,
    onInput: (v) => {
      n = v;
      render();
    },
  });
  button(
    controls,
    "New random runs",
    () => {
      seed += 1;
      roll();
      render();
    },
    { small: true }
  );
  render();
}
