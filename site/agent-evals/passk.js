// pass@k vs pass^k for a per-trial success rate p: one curve rises, one falls.
// Right: ten simulated tasks tried k times each, so you can count both metrics.
import { d3, svgIn, C, slider, button, rng } from "../shared/js/viz.js";

const W = 1100;
const H = 430;
const KMAX = 20;
const ROWS = 10;

export const passAt = (p, k) => 1 - Math.pow(1 - p, k);
export const passHat = (p, k) => Math.pow(p, k);

const pct = (v) => (v > 0.999 ? ">99.9%" : v < 0.001 ? "<0.1%" : `${(v * 100).toFixed(v > 0.99 || v < 0.1 ? 1 : 0)}%`);

export function mountPassK() {
  const svg = svgIn("#passk-viz", W, H, { label: "pass@k and pass^k as k grows" });
  const AT = C.good;
  const HAT = C.rose;

  /* ---------- chart ---------- */
  const m = { l: 74, r: 560, t: 56, b: 350 };
  const x = d3.scaleLinear().domain([1, KMAX]).range([m.l, m.r]);
  const y = d3.scaleLinear().domain([0, 1]).range([m.b, m.t]);
  const titleT = svg.append("text").attr("class", "viz-label").attr("x", m.l).attr("y", 30).style("font-size", "12px");
  svg.append("g").attr("class", "gridline").selectAll("line").data([0.25, 0.5, 0.75, 1]).join("line").attr("x1", m.l).attr("x2", m.r).attr("y1", y).attr("y2", y);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${m.b})`).call(d3.axisBottom(x).ticks(10).tickFormat(d3.format("d")));
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")));
  svg.append("text").attr("class", "viz-text").attr("x", m.r).attr("y", m.b + 38).attr("text-anchor", "end").style("font-size", "12px").text("k (trials of the same task) →");

  const atLine = svg.append("path").attr("fill", "none").attr("stroke", AT).attr("stroke-width", 3.5);
  const hatLine = svg.append("path").attr("fill", "none").attr("stroke", HAT).attr("stroke-width", 3.5);
  const atDots = svg.append("g");
  const hatDots = svg.append("g");
  const kLine = svg.append("line").attr("stroke", C.ink).attr("stroke-dasharray", "4 4");
  const atDot = svg.append("circle").attr("r", 8).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const hatDot = svg.append("circle").attr("r", 8).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const atLab = svg.append("text").attr("class", "viz-label halo").style("font-size", "12.5px").attr("fill", AT).style("fill", AT);
  const hatLab = svg.append("text").attr("class", "viz-label halo").style("font-size", "12.5px").attr("fill", HAT).style("fill", HAT);

  // legend
  const lg = svg.append("g").attr("transform", `translate(${m.l},${H - 14})`);
  [
    [AT, "pass@k: at least one of k succeeds"],
    [HAT, "pass^k: all k succeed"],
  ].forEach(([col, t], i) => {
    lg.append("line").attr("x1", i * 270).attr("x2", i * 270 + 22).attr("y1", -4).attr("y2", -4).attr("stroke", col).attr("stroke-width", 3.5);
    lg.append("text").attr("class", "viz-text").attr("x", i * 270 + 30).attr("y", 0).style("font-size", "12px").text(t);
  });

  /* ---------- simulated tasks ---------- */
  const GX = 640;
  const GY = 64;
  const CS = 14;
  const CP = 18;
  const RP = 22;
  const RX1 = GX + KMAX * CP + 22;
  const RX2 = RX1 + 34;
  const simTitle = svg.append("text").attr("class", "viz-label").attr("x", GX).attr("y", 30).style("font-size", "12px");
  svg.append("text").attr("class", "viz-mono").attr("x", RX1).attr("y", GY - 10).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", 700).style("fill", AT).text("@k");
  svg.append("text").attr("class", "viz-mono").attr("x", RX2).attr("y", GY - 10).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", 700).style("fill", HAT).text("^k");
  const rowsG = svg
    .append("g")
    .selectAll("g")
    .data(d3.range(ROWS))
    .join("g")
    .attr("transform", (r) => `translate(0,${GY + r * RP})`);
  rowsG.append("text").attr("class", "viz-mono").attr("x", GX - 8).attr("y", CS - 2).attr("text-anchor", "end").style("font-size", "10px").text((r) => `t${r + 1}`);
  const cellsSel = rowsG
    .selectAll("rect.c")
    .data((r) => d3.range(KMAX).map((c) => ({ r, c })))
    .join("rect")
    .attr("class", "c")
    .attr("x", (d) => GX + d.c * CP)
    .attr("width", CS)
    .attr("height", CS)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.2);
  const atMark = rowsG.append("text").attr("x", RX1).attr("y", CS - 1).attr("text-anchor", "middle").style("font", "900 14px var(--font-heavy)");
  const hatMark = rowsG.append("text").attr("x", RX2).attr("y", CS - 1).attr("text-anchor", "middle").style("font", "900 14px var(--font-heavy)");
  const sumAt = svg.append("text").attr("class", "viz-text").attr("x", GX).attr("y", GY + ROWS * RP + 26).style("font-size", "13px");
  const sumHat = svg.append("text").attr("class", "viz-text").attr("x", GX).attr("y", GY + ROWS * RP + 48).style("font-size", "13px");
  const useAt = svg.append("text").attr("class", "viz-text").attr("x", GX).attr("y", GY + ROWS * RP + 86).style("font-size", "12.5px");
  const useHat = svg.append("text").attr("class", "viz-text").attr("x", GX).attr("y", GY + ROWS * RP + 106).style("font-size", "12.5px");
  useAt.append("tspan").style("font-weight", 700).attr("fill", AT).text("pass@k fits ");
  useAt.append("tspan").text("code with tests, or a user who can retry.");
  useHat.append("tspan").style("font-weight", 700).attr("fill", HAT).text("pass^k fits ");
  useHat.append("tspan").text("customer-facing agents that must work every time.");

  let p = 0.8;
  let k = 5;
  let seed = 3;
  let U = [];
  const draw = () => {
    const r = rng(seed);
    U = d3.range(ROWS).map(() => d3.range(KMAX).map(() => r()));
  };

  function render(dur = 250) {
    titleT.text(`both metrics at p = ${Math.round(p * 100)}% per trial`);
    simTitle.text(`ten tasks, each tried k = ${k} times`);
    const ks = d3.range(1, KMAX + 1);
    const ptsAt = ks.map((kk) => [kk, passAt(p, kk)]);
    const ptsHat = ks.map((kk) => [kk, passHat(p, kk)]);
    const ln = d3.line().x((d) => x(d[0])).y((d) => y(d[1]));
    atLine.transition("c").duration(dur).attr("d", ln(ptsAt));
    hatLine.transition("c").duration(dur).attr("d", ln(ptsHat));
    [
      [atDots, ptsAt, AT],
      [hatDots, ptsHat, HAT],
    ].forEach(([g, pts, col]) =>
      g
        .selectAll("circle")
        .data(pts)
        .join("circle")
        .attr("r", 3.2)
        .attr("fill", col)
        .transition("c")
        .duration(dur)
        .attr("cx", (d) => x(d[0]))
        .attr("cy", (d) => y(d[1]))
    );
    const va = passAt(p, k);
    const vh = passHat(p, k);
    kLine.transition("c").duration(dur).attr("x1", x(k)).attr("x2", x(k)).attr("y1", y(0)).attr("y2", y(1));
    atDot.transition("c").duration(dur).attr("cx", x(k)).attr("cy", y(va));
    hatDot.transition("c").duration(dur).attr("cx", x(k)).attr("cy", y(vh));
    const right = x(k) > m.r - 170;
    const ax = right ? x(k) - 14 : x(k) + 14;
    const anchor = right ? "end" : "start";
    // pass@k sits below its curve near the top; pass^k sits below its curve unless it is near the floor
    let ya = va > 0.82 ? y(va) + 24 : y(va) - 12;
    let yh = vh < 0.14 ? y(vh) - 12 : y(vh) + 24;
    if (Math.abs(ya - yh) < 20) {
      const mid = (ya + yh) / 2;
      ya = va >= vh ? mid - 11 : mid + 11;
      yh = va >= vh ? mid + 11 : mid - 11;
    }
    atLab.attr("text-anchor", anchor).transition("c").duration(dur).attr("x", ax).attr("y", ya);
    hatLab.attr("text-anchor", anchor).transition("c").duration(dur).attr("x", ax).attr("y", Math.min(yh, m.b - 6));
    atLab.text(`pass@${k} = ${pct(va)}`);
    hatLab.text(`pass^${k} = ${pct(vh)}`);

    // simulated grid
    cellsSel
      .attr("visibility", (d) => (d.c < k ? "visible" : "hidden"))
      .transition("cell")
      .duration(dur)
      .attr("fill", (d) => (U[d.r][d.c] < p ? C.mint : C.white));
    let nAt = 0;
    let nHat = 0;
    atMark.each(function (r) {
      const row = U[r].slice(0, k);
      const any = row.some((u) => u < p);
      const all = row.every((u) => u < p);
      nAt += any;
      nHat += all;
      this.textContent = any ? "✓" : "✗";
      this.setAttribute("fill", any ? C.good : C.rose);
    });
    hatMark.each(function (r) {
      const all = U[r].slice(0, k).every((u) => u < p);
      this.textContent = all ? "✓" : "✗";
      this.setAttribute("fill", all ? C.good : C.rose);
    });
    sumAt.text(`At least one pass: ${nAt} of 10 tasks (formula: ${pct(va)})`);
    sumHat.text(`Every trial passes: ${nHat} of 10 tasks (formula: ${pct(vh)})`);
  }

  const ctr = document.querySelector("#passk-controls");
  slider(ctr, {
    label: "Per-trial success p",
    min: 0.05,
    max: 0.99,
    step: 0.01,
    value: p,
    format: (v) => `${Math.round(v * 100)}%`,
    onInput: (v) => {
      p = v;
      render(120);
    },
  });
  slider(ctr, {
    label: "Trials k",
    min: 1,
    max: KMAX,
    value: k,
    onInput: (v) => {
      k = v;
      render(120);
    },
  });
  button(ctr, "New simulation", () => {
    seed += 1;
    draw();
    render(200);
  });

  draw();
  render(0);
}
