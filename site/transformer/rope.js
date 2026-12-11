// RoPE: rotate each 2-D pair of q by m·θ and of k by n·θ. The dot product
// depends only on the angle between them, so only on the offset m − n.
// Two pairs with different (illustrative) frequencies; shifting both
// positions leaves the score unchanged.
import { d3, svgIn, C, slider, button, reducedMotion } from "../shared/js/viz.js";
import { QKV, arrowMarker, num } from "./util.js";

const MAXP = 24;
const PAIRS = [
  { name: "pair 1 · fast", theta: 0.6, q: [1.0, 0.25], k: [0.75, 0.6] },
  { name: "pair 2 · slow", theta: 0.15, q: [0.9, -0.3], k: [0.8, 0.4] },
].map((p) => ({ ...p, nq: Math.hypot(...p.q), nk: Math.hypot(...p.k), aq: Math.atan2(p.q[1], p.q[0]), ak: Math.atan2(p.k[1], p.k[0]) }));

const pairScore = (p, off) => p.nq * p.nk * Math.cos(p.aq - p.ak + off * p.theta);
const score = (off) => d3.sum(PAIRS, (p) => pairScore(p, off));
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function mountRope() {
  const W = 1000;
  const H = 420;
  const svg = svgIn("#rope-viz", W, H, { label: "Rotary position embeddings: rotating query and key by position" });
  const controls = document.querySelector("#rope-controls");
  const qArrow = arrowMarker(svg, "rope-q", QKV.q.stroke, 5);
  const kArrow = arrowMarker(svg, "rope-k", QKV.k.stroke, 5);

  /* ---- dials ---- */
  const R = 88;
  const dials = PAIRS.map((p, i) => {
    const cx = 140 + i * 235;
    const cy = 212;
    const g = svg.append("g").attr("transform", `translate(${cx},${cy})`);
    svg.append("text").attr("class", "viz-label").attr("x", cx).attr("y", 84).attr("text-anchor", "middle").text(p.name);
    svg.append("text").attr("class", "viz-text").attr("x", cx).attr("y", 102).attr("text-anchor", "middle").style("font-size", "12px").text(`turns ${p.theta} rad per position`);
    g.append("circle").attr("r", R).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("path").attr("d", `M${-R},0H${R}M0,${-R}V${R}`).attr("stroke", C.ink).attr("stroke-opacity", 0.15);
    const arc = g.append("path").attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 4);
    const L = (n) => (R - 8) * (n / 1.1);
    const kG = g.append("g");
    kG.append("line").attr("x2", L(p.nk)).attr("stroke", QKV.k.stroke).attr("stroke-width", 3.5).attr("marker-end", kArrow);
    const qG = g.append("g");
    qG.append("line").attr("x2", L(p.nq)).attr("stroke", QKV.q.stroke).attr("stroke-width", 3.5).attr("marker-end", qArrow);
    g.append("circle").attr("r", 4).attr("fill", C.ink);
    const kL = g.append("text").attr("class", "viz-label halo").attr("text-anchor", "middle").style("font-size", "14px").style("fill", QKV.k.stroke).text("k");
    const qL = g.append("text").attr("class", "viz-label halo").attr("text-anchor", "middle").style("font-size", "14px").style("fill", QKV.q.stroke).text("q");
    const angT = svg.append("text").attr("class", "viz-mono").attr("x", cx).attr("y", 330).attr("text-anchor", "middle").style("font-size", "12px");
    const scT = svg.append("text").attr("class", "viz-mono").attr("x", cx).attr("y", 350).attr("text-anchor", "middle").style("font-size", "12px");
    return { p, arc, qG, kG, qL, kL, len: { q: L(p.nq) + 16, k: L(p.nk) + 16 }, angT, scT };
  });

  /* ---- right: score against offset ---- */
  const px0 = 560;
  const px1 = 960;
  const py0 = 110;
  const py1 = 320;
  const offs = d3.range(-MAXP, MAXP + 1);
  const ext = d3.extent(offs, score);
  const x = d3.scaleLinear().domain([-MAXP, MAXP]).range([px0, px1]);
  const y = d3.scaleLinear().domain([ext[0] - 0.2, ext[1] + 0.2]).range([py1, py0]);
  svg.append("text").attr("class", "viz-label").attr("x", px0 - 40).attr("y", 40).text("score q·k (both pairs) against offset");
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${py1})`).call(d3.axisBottom(x).tickValues([-24, -16, -8, 0, 8, 16, 24]).tickFormat((d) => num(d, 0)));
  svg.append("g").attr("class", "axis").attr("transform", `translate(${px0},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((d) => num(d, 1)));
  svg.append("text").attr("class", "viz-label").attr("x", (px0 + px1) / 2).attr("y", py1 + 38).attr("text-anchor", "middle").text("offset m − n");
  svg
    .append("line")
    .attr("x1", px0)
    .attr("x2", px1)
    .attr("y1", y(0))
    .attr("y2", y(0))
    .attr("stroke", C.ink)
    .attr("stroke-opacity", 0.25)
    .attr("stroke-dasharray", "3 4");
  svg
    .append("path")
    .datum(offs)
    .attr("d", d3.line().x((d) => x(d)).y((d) => y(score(d))).curve(d3.curveMonotoneX))
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 2);
  svg
    .append("g")
    .selectAll("circle")
    .data(offs)
    .join("circle")
    .attr("cx", (d) => x(d))
    .attr("cy", (d) => y(score(d)))
    .attr("r", 2.2)
    .attr("fill", C.ink);
  const vline = svg.append("line").attr("y1", py0 - 6).attr("y2", py1).attr("stroke", C.orange).attr("stroke-width", 2).attr("stroke-dasharray", "4 3");
  const dot = svg.append("circle").attr("r", 7).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2);
  const readout = svg.append("text").attr("class", "viz-mono").attr("x", px0 - 40).attr("y", 72).style("font-size", "14px");

  const footer = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 400).attr("text-anchor", "middle").style("font-size", "13px");

  let m = 7;
  let n = 4;
  function render(mf, nf) {
    const off = mf - nf;
    dials.forEach((d) => {
      const aq = d.p.aq + mf * d.p.theta;
      const ak = d.p.ak + nf * d.p.theta;
      d.qG.attr("transform", `rotate(${(-aq * 180) / Math.PI})`);
      d.kG.attr("transform", `rotate(${(-ak * 180) / Math.PI})`);
      d.qL.attr("x", d.len.q * Math.cos(aq)).attr("y", -d.len.q * Math.sin(aq) + 5);
      d.kL.attr("x", d.len.k * Math.cos(ak)).attr("y", -d.len.k * Math.sin(ak) + 5);
      const delta = wrapPi(aq - ak);
      const r = 30;
      const p0 = [r * Math.cos(ak), -r * Math.sin(ak)];
      const p1 = [r * Math.cos(ak + delta), -r * Math.sin(ak + delta)];
      d.arc.attr("d", `M${p0[0]},${p0[1]} A${r},${r} 0 0 ${delta > 0 ? 0 : 1} ${p1[0]},${p1[1]}`);
      d.angT.text(`angle between: ${Math.round(Math.abs((delta * 180) / Math.PI))}°`);
      d.scT.text(`this pair adds ${num(pairScore(d.p, off), 2)}`);
    });
    const s = score(off);
    vline.attr("x1", x(off)).attr("x2", x(off));
    dot.attr("cx", x(off)).attr("cy", y(s));
    readout.text(`m − n = ${num(off, 0)}  →  q·k = ${num(s, 2)}`);
    footer.text(`Query at position m = ${Math.round(mf)}, key at position n = ${Math.round(nf)}. Same offset, same score, wherever the pair sits.`);
  }

  function go(m2, n2) {
    const m0 = m;
    const n0 = n;
    m = m2;
    n = n2;
    mS.set(m);
    nS.set(n);
    if (reducedMotion) return render(m, n);
    svg
      .transition("rope")
      .duration(700)
      .ease(d3.easeCubicInOut)
      .tween("mn", () => (t) => render(m0 + (m2 - m0) * t, n0 + (n2 - n0) * t));
  }

  const mS = slider(controls, {
    label: "Query position m",
    min: 0,
    max: MAXP,
    value: m,
    onInput: (v) => {
      svg.interrupt("rope");
      m = v;
      render(m, n);
    },
  });
  const nS = slider(controls, {
    label: "Key position n",
    min: 0,
    max: MAXP,
    value: n,
    onInput: (v) => {
      svg.interrupt("rope");
      n = v;
      render(m, n);
    },
  });
  button(controls, "Shift both +4", () => {
    if (Math.max(m, n) + 4 > MAXP) {
      const back = Math.min(m, n);
      go(m - back, n - back);
    } else go(m + 4, n + 4);
  });
  render(m, n);
}
