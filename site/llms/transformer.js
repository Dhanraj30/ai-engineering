// Scrollytelling scene: one next-token prediction through a decoder-only transformer.
import { d3, svgIn, C } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";

const TOKENS = [
  { t: "The", id: 791 },
  { t: "cat", id: 8415 },
  { t: "sat", id: 7731 },
  { t: "on", id: 389 },
  { t: "the", id: 279 },
];
const OUT = [
  ["mat", 0.42],
  ["floor", 0.18],
  ["sofa", 0.11],
  ["bed", 0.09],
  ["roof", 0.05],
  ["pineapple", 0.0004],
];
// attention of the last token ("the") over the sequence
const ATTN_LAST = [0.06, 0.14, 0.33, 0.39, 0.08];

export function mountTransformer() {
  const W = 700;
  const H = 660;
  const svg = svgIn("#transformer-viz", W, H, { label: "A decoder-only transformer predicting the next token" });
  const defs = svg.append("defs");
  defs
    .append("marker")
    .attr("id", "tf-arrow")
    .attr("viewBox", "0 0 10 10")
    .attr("refX", 8)
    .attr("refY", 5)
    .attr("markerWidth", 6)
    .attr("markerHeight", 6)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,0L10,5L0,10z")
    .attr("fill", C.ink);

  const xs = d3.range(6).map((i) => 95 + i * 102); // 6 slots, 5 used until the loop step
  const g = {}; // named groups, shown/hidden per step
  const layer = (name) => (g[name] = svg.append("g").attr("class", `tf-${name}`).style("opacity", 0));

  /* ---- 0. text + tokens ---- */
  layer("text");
  g.text.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 30).text("input text");
  g.text
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", W / 2)
    .attr("y", 32)
    .attr("text-anchor", "middle")
    .style("font-size", "18px")
    .text("“The cat sat on the”");

  layer("tokens");
  const tok = g.tokens
    .selectAll("g")
    .data(TOKENS)
    .join("g")
    .attr("transform", (d, i) => `translate(${xs[i]},75)`);
  tok.append("rect").attr("x", -38).attr("y", -17).attr("width", 76).attr("height", 34).attr("rx", 3).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2);
  tok.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").attr("y", 5).style("font-size", "15px").text((d) => d.t);
  tok.append("text").attr("class", "viz-mono tf-id").attr("text-anchor", "middle").attr("y", 32).style("font-size", "10px").attr("opacity", 0.7).text((d) => `id ${d.id}`);

  /* ---- 1. embeddings ---- */
  layer("vectors");
  const color = d3.scaleDiverging(d3.interpolateRgbBasis([C.sky, C.white, C.coral])).domain([-1, 0, 1]);
  const vecVals = TOKENS.map((_, i) => d3.range(8).map((j) => Math.sin(i * 1.7 + j * 0.9) * Math.cos(j * 0.4 + i)));
  const vec = g.vectors
    .selectAll("g")
    .data(vecVals)
    .join("g")
    .attr("transform", (d, i) => `translate(${xs[i] - 9},118)`);
  vec
    .selectAll("rect")
    .data((d) => d)
    .join("rect")
    .attr("y", (d, j) => j * 10)
    .attr("width", 18)
    .attr("height", 10)
    .attr("fill", (d) => color(d))
    .attr("stroke", C.ink)
    .attr("stroke-width", 1);
  g.vectors.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 160).text("embed");

  /* ---- 2. position (RoPE dials) ---- */
  layer("pos");
  const dial = g.pos
    .selectAll("g")
    .data(TOKENS)
    .join("g")
    .attr("transform", (d, i) => `translate(${xs[i] + 30},158)`);
  dial.append("circle").attr("r", 12).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
  dial.append("line").attr("class", "hand").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", -10).attr("stroke", C.coral).attr("stroke-width", 3).attr("stroke-linecap", "round");
  dial.append("text").attr("class", "viz-mono").attr("y", 26).attr("text-anchor", "middle").style("font-size", "10px").text((d, i) => `pos ${i}`);

  /* ---- block frame (attention + MLP) with stacked shadows ---- */
  layer("stack");
  [3, 2, 1].forEach((k) =>
    g.stack
      .append("rect")
      .attr("x", 30 + k * 9)
      .attr("y", 220 - k * 9)
      .attr("width", 600)
      .attr("height", 250)
      .attr("fill", C.white)
      .attr("stroke", C.ink)
      .attr("stroke-width", 2)
      .attr("opacity", 0.9)
  );
  g.stack.append("text").attr("class", "viz-label").attr("x", 618).attr("y", 240).attr("text-anchor", "end").style("font-size", "14px").text("× 32 blocks");

  layer("block");
  g.block.append("rect").attr("x", 30).attr("y", 220).attr("width", 600).attr("height", 250).attr("fill", "rgba(255,255,255,0.92)").attr("stroke", C.ink).attr("stroke-width", 3);
  g.block.append("text").attr("class", "viz-label").attr("x", 42).attr("y", 240).text("transformer block");

  /* ---- 3. attention arcs ---- */
  layer("attn");
  g.attn.append("rect").attr("x", 44).attr("y", 252).attr("width", 572).attr("height", 112).attr("fill", C.magenta).attr("fill-opacity", 0.12).attr("stroke", C.magenta).attr("stroke-width", 2);
  g.attn.append("text").attr("class", "viz-label").attr("x", 56).attr("y", 272).text("multi-head attention");
  const arcY = 290;
  const arc = (i, j) => {
    const x1 = xs[i];
    const x2 = xs[j];
    if (i === j) return `M${x1 - 4},${arcY} C${x1 - 24},${arcY + 40} ${x1 + 24},${arcY + 40} ${x1 + 4},${arcY}`;
    const dy = 16 + Math.abs(x2 - x1) * 0.15;
    return `M${x1},${arcY} C${x1},${arcY + dy} ${x2},${arcY + dy} ${x2},${arcY}`;
  };
  const arcs = g.attn
    .selectAll("path.arc")
    .data(ATTN_LAST.map((w, j) => ({ w, j })))
    .join("path")
    .attr("class", "arc")
    .attr("d", (d) => arc(4, d.j))
    .attr("fill", "none")
    .attr("stroke", C.rose)
    .attr("stroke-linecap", "round")
    .attr("stroke-width", (d) => 1.5 + d.w * 22)
    .attr("opacity", 0.85);
  const arcLabels = g.attn
    .selectAll("text.w")
    .data(ATTN_LAST.map((w, j) => ({ w, j })))
    .join("text")
    .attr("class", "w viz-mono halo")
    .attr("x", (d) => xs[d.j])
    .attr("y", 358)
    .attr("text-anchor", "middle")
    .style("font-size", "11px")
    .text((d) => d.w.toFixed(2));
  g.attn.selectAll("circle.anchor").data(xs.slice(0, 5)).join("circle").attr("class", "anchor").attr("cx", (d) => d).attr("cy", arcY).attr("r", 4).attr("fill", C.ink);

  /* ---- 4. causal mask ---- */
  layer("mask");
  // arcs for "sat" (index 2): allowed to 0,1,2; forbidden to 3,4
  const maskArcs = [0, 1, 3, 4].map((j) => ({ j, ok: j < 2 }));
  g.mask
    .selectAll("path")
    .data(maskArcs)
    .join("path")
    .attr("d", (d) => arc(2, d.j))
    .attr("fill", "none")
    .attr("stroke", (d) => (d.ok ? C.sky : C.ink))
    .attr("stroke-width", (d) => (d.ok ? 5 : 2))
    .attr("stroke-dasharray", (d) => (d.ok ? null : "5 5"))
    .attr("opacity", (d) => (d.ok ? 0.9 : 0.5));
  g.mask
    .selectAll("text.x")
    .data(maskArcs.filter((d) => !d.ok))
    .join("text")
    .attr("class", "x")
    .attr("x", (d) => (xs[2] + xs[d.j]) / 2)
    .attr("y", (d) => arcY + 19 + Math.abs(xs[d.j] - xs[2]) * 0.1125)
    .attr("text-anchor", "middle")
    .attr("fill", C.red)
    .style("font", "900 22px var(--font-heavy)")
    .text("✕");
  g.mask.append("text").attr("class", "viz-text halo").attr("x", xs[3]).attr("y", 280).attr("text-anchor", "middle").style("font-size", "12px").text("future: masked");

  /* ---- 5. MLP ---- */
  layer("mlp");
  g.mlp.append("rect").attr("x", 44).attr("y", 376).attr("width", 572).attr("height", 82).attr("fill", C.banana).attr("fill-opacity", 0.2).attr("stroke", C.orange).attr("stroke-width", 2);
  g.mlp.append("text").attr("class", "viz-label").attr("x", 56).attr("y", 396).text("feed-forward (per token)");
  xs.slice(0, 5).forEach((x) => {
    const a = [-10, 0, 10].map((dx) => [x - 22, 418 + dx]);
    const b = [-15, -5, 5, 15].map((dx) => [x, 418 + dx]);
    const c = [-10, 0, 10].map((dx) => [x + 22, 418 + dx]);
    const mg = g.mlp.append("g");
    for (const p of a) for (const q of b) mg.append("line").attr("x1", p[0]).attr("y1", p[1]).attr("x2", q[0]).attr("y2", q[1]).attr("stroke", C.ink).attr("opacity", 0.35);
    for (const p of b) for (const q of c) mg.append("line").attr("x1", p[0]).attr("y1", p[1]).attr("x2", q[0]).attr("y2", q[1]).attr("stroke", C.ink).attr("opacity", 0.35);
    [...a, ...c].forEach((p) => mg.append("circle").attr("cx", p[0]).attr("cy", p[1]).attr("r", 3.5).attr("fill", C.peach).attr("stroke", C.ink));
    b.forEach((p) => mg.append("circle").attr("cx", p[0]).attr("cy", p[1]).attr("r", 3.5).attr("fill", C.magenta).attr("stroke", C.ink));
  });

  /* ---- 7. output distribution ---- */
  layer("out");
  g.out.append("path").attr("d", `M${xs[4]},472 V500`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", "url(#tf-arrow)");
  g.out.append("text").attr("class", "viz-label").attr("x", 42).attr("y", 516).text("softmax over vocabulary");
  const ox = 250;
  const ow = 380;
  const oy = d3.scaleBand().domain(d3.range(OUT.length)).range([526, 650]).padding(0.22);
  const orow = g.out
    .selectAll("g.o")
    .data(OUT)
    .join("g")
    .attr("class", "o")
    .attr("transform", (d, i) => `translate(${ox},${oy(i)})`);
  orow.append("rect").attr("class", "bar").attr("height", oy.bandwidth()).attr("width", 0).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 1.5);
  orow
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", -10)
    .attr("y", oy.bandwidth() / 2 + 4)
    .attr("text-anchor", "end")
    .style("font-size", "13px")
    .text((d) => d[0]);
  orow
    .append("text")
    .attr("class", "viz-mono pct")
    .attr("y", oy.bandwidth() / 2 + 4)
    .style("font-size", "11px")
    .attr("x", (d) => Math.max(ow * d[1] / 0.45, 2) + 6)
    .text((d) => (d[1] < 0.01 ? "0.04%" : `${Math.round(d[1] * 100)}%`));

  /* ---- 8. loop: append "mat" ---- */
  layer("loop");
  const newTok = g.loop.append("g").attr("class", "newtok").attr("transform", `translate(${ox + 40},${oy(0) + oy.bandwidth() / 2})`);
  newTok.append("rect").attr("x", -38).attr("y", -17).attr("width", 76).attr("height", 34).attr("rx", 3).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2.5);
  newTok.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").attr("y", 5).style("font-size", "15px").text("mat");
  g.loop
    .append("path")
    .attr("class", "loop-path")
    .attr("d", `M${ox + ow + 10},${oy(0) + 12} C 688 560, 688 150, ${xs[5] + 40},92`)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 2.5)
    .attr("stroke-dasharray", "7 6")
    .attr("marker-end", "url(#tf-arrow)");
  g.loop.append("text").attr("class", "viz-label").attr("x", 694).attr("y", 330).attr("text-anchor", "middle").attr("transform", "rotate(90 694 330)").text("append & repeat");

  /* ---------------- step logic ---------------- */
  const ORDER = ["text", "tokens", "vectors", "pos", "stack", "block", "attn", "mask", "mlp", "out", "loop"];
  // which layers are visible at each step, and which is in focus
  const STEPS = [
    { show: ["text", "tokens"], focus: ["tokens"] },
    { show: ["text", "tokens", "vectors"], focus: ["vectors"] },
    { show: ["text", "tokens", "vectors", "pos"], focus: ["pos"] },
    { show: ["text", "tokens", "vectors", "pos", "block", "attn"], focus: ["attn"] },
    { show: ["text", "tokens", "vectors", "pos", "block", "attn", "mask"], focus: ["mask"] },
    { show: ["text", "tokens", "vectors", "pos", "block", "attn", "mlp"], focus: ["mlp"] },
    { show: ["text", "tokens", "vectors", "pos", "stack", "block", "attn", "mlp"], focus: ["stack", "block"] },
    { show: ["text", "tokens", "vectors", "pos", "stack", "block", "attn", "mlp", "out"], focus: ["out"] },
    { show: ["text", "tokens", "vectors", "pos", "stack", "block", "attn", "mlp", "out", "loop"], focus: ["loop", "tokens"] },
  ];

  function go(step, dir) {
    const s = STEPS[step];
    ORDER.forEach((name) => {
      const visible = s.show.includes(name);
      const focused = s.focus.includes(name);
      g[name]
        .interrupt()
        .transition()
        .duration(500)
        .style("opacity", visible ? (focused || name === "block" || name === "text" ? 1 : 0.38) : 0);
    });

    // per-step flourishes
    dial
      .select(".hand")
      .transition()
      .duration(step >= 2 ? 900 : 300)
      .attr("transform", (d, i) => `rotate(${step >= 2 ? i * 52 : 0})`);

    if (step === 3) {
      arcs
        .attr("stroke-dasharray", function () {
          const L = this.getTotalLength();
          return `${L} ${L}`;
        })
        .attr("stroke-dashoffset", function () {
          return this.getTotalLength();
        })
        .transition("draw")
        .delay((d, i) => i * 90)
        .duration(700)
        .attr("stroke-dashoffset", 0);
    }
    // in the mask step the "the" arcs fade so the "sat" arcs read clearly
    arcs.transition("fade").duration(400).attr("opacity", step === 4 ? 0.12 : 0.85);
    arcLabels
      .transition("fade")
      .delay(step === 3 ? 500 : 0)
      .duration(400)
      .style("opacity", step === 4 ? 0 : 1);

    orow
      .select(".bar")
      .transition()
      .duration(step >= 7 ? 800 : 300)
      .delay((d, i) => (step >= 7 ? i * 60 : 0))
      .attr("width", (d) => (step >= 7 ? Math.max((ow * d[1]) / 0.45, 2) : 0))
      .attr("fill", (d, i) => (step >= 8 && i === 0 ? C.orange : C.banana));

    // Loop: fly the new token up into slot 6
    const start = `translate(${ox + 40},${oy(0) + oy.bandwidth() / 2})`;
    const end = `translate(${xs[5]},75)`;
    if (step === 8 && dir === "down") {
      newTok.attr("transform", start).transition().delay(300).duration(1100).ease(d3.easeCubicInOut).attr("transform", end);
    } else newTok.attr("transform", step === 8 ? end : start);
  }

  scrolly(document.querySelector("#transformer-scrolly"), { onStep: go });
}
