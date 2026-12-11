// Noise and sample size: two agent versions with true pass rates 60% and 75%
// (illustrative). Each run samples n tasks; 95% intervals shrink as 1/sqrt(n).
import { d3, svgIn, C, slider, button, rng } from "../shared/js/viz.js";
import { binom } from "./util.js";

const W = 1100;
const H = 430;
const NS = [10, 20, 30, 50, 75, 100, 150, 200, 300, 500];
const VERS = [
  { name: "version A", p: 0.6, col: C.sky, x: 210 },
  { name: "version B", p: 0.75, col: C.magenta, x: 430 },
];
const GAP = VERS[1].p - VERS[0].p;
const Z = 1.96;
const hw = (p, n) => Z * Math.sqrt((p * (1 - p)) / n);

export function mountNoise() {
  const svg = svgIn("#noise-viz", W, H, { label: "Measured pass rates with 95% intervals for two agent versions" });
  let ni = 1;
  let seed = 11;
  let history = [];
  let current = null;

  /* ---------- left: the two measured scores ---------- */
  const y = d3.scaleLinear().domain([0.2, 1]).range([360, 56]);
  const L = 80;
  const R = 560;
  const title = svg.append("text").attr("class", "viz-label").attr("x", L).attr("y", 30).style("font-size", "12px");
  svg.append("g").attr("class", "gridline").selectAll("line").data([0.4, 0.6, 0.8, 1]).join("line").attr("x1", L).attr("x2", R).attr("y1", y).attr("y2", y);
  svg.append("g").attr("class", "axis").attr("transform", `translate(${L},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d3.format(".0%")));
  svg.append("line").attr("x1", L).attr("x2", R).attr("y1", 360).attr("y2", 360).attr("stroke", C.ink).attr("stroke-width", 2);
  VERS.forEach((v) => {
    svg.append("text").attr("class", "viz-label").attr("x", v.x).attr("y", 384).attr("text-anchor", "middle").style("font-size", "12px").text(v.name);
    svg.append("line").attr("x1", v.x - 70).attr("x2", v.x + 70).attr("y1", y(v.p)).attr("y2", y(v.p)).attr("stroke", v.col).attr("stroke-width", 2).attr("stroke-dasharray", "6 5").attr("opacity", 0.9);
    svg.append("text").attr("class", "viz-text").attr("x", v.x - 74).attr("y", y(v.p) + 4).attr("text-anchor", "end").style("font-size", "11px").style("font-style", "italic").text(`true ${Math.round(v.p * 100)}%`);
  });
  const histG = svg.append("g");
  const curG = svg.append("g");
  const verdict = svg.append("text").attr("class", "viz-text").attr("x", L).attr("y", 414).style("font-size", "13.5px").style("font-weight", 700);

  /* ---------- right: width of the error bars vs n ---------- */
  const RX0 = 660;
  const RX1 = 1060;
  const xn = d3.scaleLog().domain([10, 500]).range([RX0, RX1]);
  const yw = d3.scaleLinear().domain([0, 0.6]).range([360, 56]);
  svg.append("text").attr("class", "viz-label").attr("x", RX0).attr("y", 30).style("font-size", "12px").text("when do the intervals separate?");
  svg.append("g").attr("class", "gridline").selectAll("line").data([0.15, 0.3, 0.45, 0.6]).join("line").attr("x1", RX0).attr("x2", RX1).attr("y1", yw).attr("y2", yw);
  svg.append("g").attr("class", "axis").attr("transform", "translate(0,360)").call(d3.axisBottom(xn).tickValues([10, 20, 50, 100, 200, 500]).tickFormat(d3.format("d")));
  svg.append("g").attr("class", "axis").attr("transform", `translate(${RX0},0)`).call(d3.axisLeft(yw).ticks(4).tickFormat((v) => `±${Math.round(v * 100)}`));
  svg.append("text").attr("class", "viz-text").attr("x", RX1).attr("y", 394).attr("text-anchor", "end").style("font-size", "12px").text("tasks in the suite, n (log scale) →");
  const both = (n) => hw(VERS[0].p, n) + hw(VERS[1].p, n);
  const nCross = Math.pow((Z * (Math.sqrt(VERS[0].p * (1 - VERS[0].p)) + Math.sqrt(VERS[1].p * (1 - VERS[1].p)))) / GAP, 2);
  const ns = d3.range(0, 101).map((i) => 10 * Math.pow(50, i / 100));
  const ln = d3.line().x((n) => xn(n)).y((n) => yw(both(n)));
  svg.append("path").attr("d", ln(ns.filter((n) => n <= nCross))).attr("fill", "none").attr("stroke", C.rose).attr("stroke-width", 3.5);
  svg.append("path").attr("d", ln(ns.filter((n) => n >= nCross))).attr("fill", "none").attr("stroke", C.good).attr("stroke-width", 3.5);
  svg.append("line").attr("x1", RX0).attr("x2", RX1).attr("y1", yw(GAP)).attr("y2", yw(GAP)).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "6 4");
  svg.append("text").attr("class", "viz-text halo").attr("x", RX1).attr("y", yw(GAP) - 8).attr("text-anchor", "end").style("font-size", "12px").style("font-weight", 700).text(`true gap: ${Math.round(GAP * 100)} points`);
  svg.append("text").attr("class", "viz-text halo").attr("x", xn(11)).attr("y", yw(both(11)) - 14).style("font-size", "12px").text("A's margin + B's margin");
  svg.append("line").attr("x1", xn(nCross)).attr("x2", xn(nCross)).attr("y1", yw(GAP)).attr("y2", 360).attr("stroke", C.good).attr("stroke-width", 1.5).attr("stroke-dasharray", "3 3");
  svg.append("text").attr("class", "viz-text halo").attr("x", xn(nCross) + 6).attr("y", 344).style("font-size", "11.5px").text(`separate beyond ≈ ${Math.round(nCross)} tasks`);
  const nDot = svg.append("circle").attr("r", 8).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const nLab = svg.append("text").attr("class", "viz-text halo").style("font-size", "13px").style("font-weight", 700);
  svg.append("text").attr("class", "viz-text").attr("x", W - 14).attr("y", H - 8).attr("text-anchor", "end").style("font-size", "11px").style("font-style", "italic").style("opacity", 0.6).text("illustrative");

  function sample() {
    const n = NS[ni];
    const r = rng(seed++);
    return VERS.map((v) => {
      const c = binom(n, v.p, r);
      const ph = c / n;
      const pAdj = c === 0 || c === n ? (c + 0.5) / (n + 1) : ph; // keep the bar visible at 0 or n
      const h = hw(pAdj, n);
      return { ph, lo: Math.max(0, ph - h), hi: Math.min(1, ph + h), h };
    });
  }

  function render(dur = 350) {
    const n = NS[ni];
    title.text(`one run of the eval on n = ${n} tasks`);
    // history: faint dots
    histG
      .selectAll("circle")
      .data(history.flatMap((run, ri) => run.map((s, vi) => ({ s, vi, ri }))))
      .join("circle")
      .attr("r", 4)
      .attr("cx", (d) => VERS[d.vi].x - 26 - ((d.ri * 37) % 28))
      .attr("cy", (d) => y(d.s.ph))
      .attr("fill", (d) => VERS[d.vi].col)
      .attr("opacity", 0.35);

    const g = curG.selectAll("g.v").data(current).join((e) => {
      const gg = e.append("g").attr("class", "v");
      gg.append("line").attr("class", "w").attr("stroke-width", 3.5);
      gg.append("line").attr("class", "c1").attr("stroke-width", 3.5);
      gg.append("line").attr("class", "c2").attr("stroke-width", 3.5);
      gg.append("circle").attr("r", 9).attr("stroke", C.ink).attr("stroke-width", 2.5);
      gg.append("text").attr("class", "viz-label halo").style("font-size", "13px");
      return gg;
    });
    g.each(function (d, i) {
      const v = VERS[i];
      const s = d3.select(this);
      s.select(".w").attr("stroke", v.col).attr("x1", v.x).attr("x2", v.x).transition("ci").duration(dur).attr("y1", y(d.lo)).attr("y2", y(d.hi));
      s.select(".c1").attr("stroke", v.col).attr("x1", v.x - 14).attr("x2", v.x + 14).transition("ci").duration(dur).attr("y1", y(d.lo)).attr("y2", y(d.lo));
      s.select(".c2").attr("stroke", v.col).attr("x1", v.x - 14).attr("x2", v.x + 14).transition("ci").duration(dur).attr("y1", y(d.hi)).attr("y2", y(d.hi));
      s.select("circle").attr("fill", v.col).attr("cx", v.x).transition("ci").duration(dur).attr("cy", y(d.ph));
      s.select("text").attr("x", v.x + 20).transition("ci").duration(dur).attr("y", y(d.ph) + 5);
      s.select("text").text(`${Math.round(d.ph * 100)}% ± ${Math.round(d.h * 100)}`);
    });

    const [a, b] = current;
    const diff = Math.round((b.ph - a.ph) * 100);
    const sep = a.hi < b.lo || b.hi < a.lo;
    if (sep && b.ph > a.ph) verdict.text(`Measured gap ${diff > 0 ? "+" : ""}${diff} points. Intervals separate: B is better.`).style("fill", C.good);
    else if (sep) verdict.text(`Measured gap ${diff} points. Intervals separate, the wrong way round: a rare unlucky run.`).style("fill", C.rose);
    else verdict.text(`Measured gap ${diff > 0 ? "+" : ""}${diff} points. Intervals overlap: you cannot tell A from B yet.`).style("fill", C.rose);

    nDot.transition("ci").duration(dur).attr("cx", xn(n)).attr("cy", yw(both(n)));
    const right = xn(n) > RX1 - 120;
    nLab.attr("text-anchor", right ? "end" : "start")
      .transition("ci")
      .duration(dur)
      .attr("x", xn(n) + (right ? -14 : 14))
      .attr("y", yw(both(n)) - 12);
    nLab.text(`n = ${n}`);
  }

  function run(keep = true) {
    if (current && keep) history = [...history, current].slice(-30);
    current = sample();
  }

  const ctr = document.querySelector("#noise-controls");
  slider(ctr, {
    label: "Tasks in the suite n",
    min: 0,
    max: NS.length - 1,
    value: ni,
    format: (i) => NS[i],
    onInput: (i) => {
      ni = i;
      history = [];
      run(false);
      render(250);
    },
  });
  button(ctr, "Run the eval again", () => {
    run();
    render();
  });
  button(ctr, "Run it 20 times", () => {
    for (let t = 0; t < 20; t++) run();
    render();
  });

  run(false);
  render(0);
}
