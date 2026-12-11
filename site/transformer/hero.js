// Hero: one token travels through a decoder block. Each position has its own
// lane (the residual stream). Masked attention is the only step where lanes
// exchange information, and the last token only looks back; the MLP works on
// each lane alone; the final vector becomes next-token probabilities.
import { d3, svgIn, C, whileVisible, reducedMotion, rng } from "../shared/js/viz.js";
import { chip, vecColor, makeRunner, quiet } from "./util.js";

const TOKS = ["The", "dog", "bites", "the"];
const YS = [92, 148, 204, 280];
const FOCAL = 3;
const ATTN = [0.1, 0.45, 0.3, 0.15]; // where the last "the" looks (illustrative)
const NEXT = [
  ["person", 0.38],
  ["man", 0.24],
  ["cat", 0.12],
  ["ball", 0.07],
];
const X = { start: 165, pre: 222, add1: 420, mlp: 510, add2: 600, out: 700 };

export function mountHero(sel) {
  const W = 1000;
  const H = 400;
  const svg = svgIn(sel, W, H);
  const rand = rng(11);
  const base = TOKS.map(() => d3.range(5).map(() => rand() * 2.2 - 1.1));

  /* ---- block bracket and stage labels ---- */
  svg.append("path").attr("d", "M262,30 V22 H640 V30").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("text").attr("class", "viz-label").attr("x", 451).attr("y", 15).attr("text-anchor", "middle").text("one decoder block (stacked × N)");
  const top = (x, a, b) => {
    svg.append("text").attr("class", "viz-label").attr("x", x).attr("y", 48).attr("text-anchor", "middle").text(a);
    if (b) svg.append("text").attr("class", "viz-label").attr("x", x).attr("y", 62).attr("text-anchor", "middle").text(b);
  };
  top(150, "embed +", "position");
  top(330, "masked", "attention");
  top(420, "", "add");
  top(510, "MLP", "per token");
  top(600, "", "add");

  /* ---- attention band (behind the lanes) ---- */
  svg.append("rect").attr("x", 270).attr("y", 72).attr("width", 120).attr("height", 228).attr("fill", C.rose).attr("fill-opacity", 0.1).attr("stroke", C.rose).attr("stroke-width", 2);

  /* ---- lanes ---- */
  const lanes = svg.append("g");
  TOKS.forEach((t, i) => {
    const focal = i === FOCAL;
    lanes
      .append("line")
      .attr("x1", 86)
      .attr("x2", focal ? 650 : 625)
      .attr("y1", YS[i])
      .attr("y2", YS[i])
      .attr("stroke", C.ink)
      .attr("stroke-width", focal ? 4 : 2)
      .attr("opacity", focal ? 1 : 0.4);
    const c = chip(svg, t, { x: 50, y: YS[i], w: 68, h: 30, size: 14, sw: focal ? 3 : 2 });
    if (focal) c.select("rect").attr("stroke", C.orange);
    svg.append("text").attr("class", "viz-mono").attr("x", 100).attr("y", YS[i] - 9).style("font-size", "10px").text(`+p${i}`);
  });
  svg.append("text").attr("class", "viz-label").attr("x", 112).attr("y", 308).style("font-size", "11px").text("residual stream →");
  svg.append("text").attr("class", "viz-text").attr("x", 330).attr("y", 318).attr("text-anchor", "middle").style("font-size", "11px").text("looks back only");

  /* ---- attention arcs: keys on earlier lanes feed the last lane's query ---- */
  const arcPath = (j) =>
    j === FOCAL ? `M300,${YS[j]} C312,${YS[j] + 22} 348,${YS[j] + 22} 360,${YS[j]}` : `M300,${YS[j]} C342,${YS[j]} 322,${YS[FOCAL]} 360,${YS[FOCAL]}`;
  const arcG = svg.append("g").style("opacity", 0);
  arcG
    .selectAll("path")
    .data(ATTN)
    .join("path")
    .attr("d", (w, j) => arcPath(j))
    .attr("fill", "none")
    .attr("stroke", C.rose)
    .attr("stroke-linecap", "round")
    .attr("stroke-width", (w) => 1.5 + w * 14)
    .attr("opacity", 0.8);
  arcG
    .selectAll("circle")
    .data(ATTN)
    .join("circle")
    .attr("cx", 300)
    .attr("cy", (w, j) => YS[j])
    .attr("r", 4)
    .attr("fill", C.rose);
  arcG.append("circle").attr("cx", 360).attr("cy", YS[FOCAL]).attr("r", 7).attr("fill", C.white).attr("stroke", C.rose).attr("stroke-width", 3);

  /* ---- add nodes and per-lane MLP boxes ---- */
  const plus = (x, y) => {
    const g = svg.append("g").attr("class", "plus").attr("transform", `translate(${x},${y})`);
    g.append("circle").attr("r", 9).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("path").attr("d", "M-5,0H5M0,-5V5").attr("stroke", C.ink).attr("stroke-width", 2);
    return g;
  };
  const adds1 = YS.map((y) => plus(X.add1, y));
  const adds2 = YS.map((y) => plus(X.add2, y));
  const mlps = svg
    .append("g")
    .selectAll("rect")
    .data(YS)
    .join("rect")
    .attr("x", X.mlp - 45)
    .attr("y", (y) => y - 15)
    .attr("width", 90)
    .attr("height", 30)
    .attr("fill", C.magenta)
    .attr("fill-opacity", (y, i) => (i === FOCAL ? 0.35 : 0.18))
    .attr("stroke", C.ink)
    .attr("stroke-width", (y, i) => (i === FOCAL ? 2.5 : 1.5));

  /* ---- unembed + next-token bars ---- */
  svg.append("rect").attr("x", 650).attr("y", YS[FOCAL] - 17).attr("width", 100).attr("height", 34).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  svg.append("text").attr("class", "viz-label").attr("x", 700).attr("y", YS[FOCAL] + 4).attr("text-anchor", "middle").style("font-size", "11px").text("unembed");
  svg.append("path").attr("d", `M752,${YS[FOCAL]} H780`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", "url(#hero-arrow)");
  svg
    .append("defs")
    .append("marker")
    .attr("id", "hero-arrow")
    .attr("viewBox", "0 0 10 10")
    .attr("refX", 8)
    .attr("refY", 5)
    .attr("markerWidth", 6)
    .attr("markerHeight", 6)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,0L10,5L0,10z")
    .attr("fill", C.ink);
  const by = d3.scaleBand().domain(d3.range(NEXT.length)).range([220, 340]).padding(0.25);
  const bx = 842;
  const bw = 140 / NEXT[0][1] * 0.95;
  svg.append("text").attr("class", "viz-label").attr("x", bx).attr("y", 206).text("next token");
  const rows = svg
    .append("g")
    .selectAll("g")
    .data(NEXT)
    .join("g")
    .attr("transform", (d, i) => `translate(${bx},${by(i)})`);
  rows.append("text").attr("class", "viz-mono").attr("x", -8).attr("y", by.bandwidth() / 2 + 4).attr("text-anchor", "end").style("font-size", "13px").text((d) => d[0]);
  rows.append("rect").attr("width", 140).attr("height", by.bandwidth()).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const fills = rows
    .append("rect")
    .attr("height", by.bandwidth())
    .attr("width", 0)
    .attr("fill", (d, i) => (i === 0 ? C.orange : C.banana))
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5);
  const pcts = rows.append("text").attr("class", "viz-mono").attr("y", by.bandwidth() / 2 + 4).style("font-size", "11px");

  svg
    .append("text")
    .attr("class", "viz-text")
    .attr("x", 500)
    .attr("y", 376)
    .attr("text-anchor", "middle")
    .style("font-size", "13px")
    .text("Every position flows through at once. Only the last one's vector becomes the prediction.");

  /* ---- travelling vectors ---- */
  const size = (i) => (i === FOCAL ? 13 : 10);
  const glyphs = TOKS.map((t, i) => {
    const s = size(i);
    const g = svg.append("g").style("opacity", 0);
    const cells = g
      .selectAll("rect")
      .data(base[i])
      .join("rect")
      .attr("x", (d, k) => k * s - (5 * s) / 2)
      .attr("y", -s / 2)
      .attr("width", s)
      .attr("height", s)
      .attr("fill", (d) => vecColor(d))
      .attr("stroke", i === FOCAL ? C.orange : C.ink)
      .attr("stroke-width", i === FOCAL ? 2 : 1);
    return { g, cells, i };
  });
  const place = (gl, x) => gl.g.attr("transform", `translate(${x},${YS[gl.i]})`);

  // What attention and the MLP do to each vector (illustrative arithmetic).
  const mixed = base.map((v, i) =>
    v.map((x, k) => {
      const ctx = d3.range(i + 1).reduce((s, j) => s + (i === FOCAL ? ATTN[j] : 1 / (i + 1)) * base[j][k], 0);
      return 0.45 * x + 0.75 * ctx;
    })
  );
  const after = mixed.map((v) => v.map((x, k) => Math.tanh(1.5 * (x - 0.6 * v[(k + 2) % 5]))));

  function recolour(vals, dur) {
    glyphs.forEach((gl) => gl.cells.data(vals[gl.i]).transition("hero").duration(dur).attr("fill", (d) => vecColor(d)));
  }
  function pulse(nodes) {
    nodes.forEach((n) =>
      n
        .select("circle")
        .transition("hero")
        .duration(220)
        .attr("fill", C.banana)
        .transition()
        .duration(400)
        .attr("fill", C.white)
    );
  }
  function setBars(on, dur) {
    fills.transition("hero").duration(dur).attr("width", (d) => (on ? bw * d[1] : 0));
    pcts.attr("x", (d) => (on ? bw * d[1] + 5 : 5)).text((d) => (on ? `${Math.round(d[1] * 100)}%` : ""));
  }

  function reset() {
    glyphs.forEach((gl) => {
      gl.g.interrupt("hero").style("opacity", 0);
      place(gl, X.start);
    });
    recolour(base, 0);
    arcG.interrupt("hero").style("opacity", 0);
    setBars(false, 0);
  }

  const run = makeRunner();
  const move = (x, dur, which = glyphs) => which.forEach((gl) => gl.g.transition("hero").duration(dur).ease(d3.easeCubicInOut).attr("transform", `translate(${x},${YS[gl.i]})`));

  async function loop(id) {
    for (;;) {
      reset();
      glyphs.forEach((gl) => gl.g.transition("hero").duration(400).style("opacity", 1));
      await run.wait(700, id);
      move(X.pre, 600);
      await run.wait(750, id);
      arcG.transition("hero").duration(600).style("opacity", 1);
      await run.wait(900, id);
      move(X.add1, 800);
      await run.wait(800, id);
      recolour(mixed, 400);
      pulse(adds1);
      await run.wait(700, id);
      move(X.mlp, 600);
      await run.wait(650, id);
      mlps.transition("hero").duration(200).attr("fill-opacity", 0.75).transition().duration(500).attr("fill-opacity", (y, i) => (i === FOCAL ? 0.35 : 0.18));
      recolour(after, 500);
      await run.wait(700, id);
      move(X.add2, 600);
      await run.wait(650, id);
      pulse(adds2);
      await run.wait(500, id);
      glyphs.filter((gl) => gl.i !== FOCAL).forEach((gl) => gl.g.transition("hero").duration(400).style("opacity", 0.25));
      move(X.out, 600, [glyphs[FOCAL]]);
      await run.wait(650, id);
      glyphs[FOCAL].g.transition("hero").duration(300).style("opacity", 0);
      setBars(true, 700);
      await run.wait(2600, id);
      glyphs.forEach((gl) => gl.g.transition("hero").duration(400).style("opacity", 0));
      arcG.transition("hero").duration(400).style("opacity", 0);
      setBars(false, 400);
      await run.wait(700, id);
    }
  }

  reset();
  if (reducedMotion) {
    // A still frame with every stage visible: lanes after the block, the
    // attention pattern, and the resulting distribution.
    glyphs.forEach((gl) => {
      place(gl, X.add2);
      gl.g.style("opacity", gl.i === FOCAL ? 1 : 0.6);
    });
    recolour(after, 0);
    arcG.style("opacity", 1);
    setBars(true, 0);
    return;
  }
  whileVisible(
    svg.node(),
    () => loop(run.next()).catch(quiet),
    () => {
      run.cancel();
      svg.selectAll("*").interrupt("hero");
    }
  );
}
