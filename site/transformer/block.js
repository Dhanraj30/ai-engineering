// Scrollytelling: the decoder block as a residual stream. A vector rides up
// the stream; each sublayer reads a normalised copy and adds its result back.
// The last step morphs the diagram into the original 2017 post-norm layout.
import { d3, svgIn, C, reducedMotion } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";
import { arrowMarker, vecColor } from "./util.js";

const SX = 170; // x of the residual stream

export function mountBlock() {
  const W = 640;
  const H = 710;
  const svg = svgIn("#block-viz", W, H, { label: "A pre-norm decoder block drawn as a residual stream" });
  const arrow = arrowMarker(svg, "blk-arrow", C.paper, 6);
  const dur = reducedMotion ? 0 : 600;

  const parts = {};
  const part = (key) => (parts[key] = svg.append("g").attr("class", `blk-${key}`));

  function box(g, { x, y, w, h, fill, lines, size = 11 }) {
    g.append("rect").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2);
    lines.forEach((l, i) =>
      g
        .append("text")
        .attr("class", "viz-label")
        .attr("x", x + w / 2)
        .attr("y", y + h / 2 + 4 + (i - (lines.length - 1) / 2) * 14)
        .attr("text-anchor", "middle")
        .style("font-size", `${size}px`)
        .style("fill", C.ink)
        .text(l)
    );
  }
  const line = (g, d, marker = true, w = 2.5) =>
    g
      .append("path")
      .attr("d", d)
      .attr("fill", "none")
      .attr("stroke", C.paper)
      .attr("stroke-width", w)
      .attr("marker-end", marker ? arrow : null);
  function plus(g, y) {
    g.append("circle").attr("cx", SX).attr("cy", y).attr("r", 11).attr("fill", C.paper).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("path").attr("d", `M${SX - 6},${y}H${SX + 6}M${SX},${y - 6}V${y + 6}`).attr("stroke", C.ink).attr("stroke-width", 2.5);
  }

  /* ---- stack shadows (only in the "stack" step) ---- */
  part("stack");
  [3, 2, 1].forEach((k) =>
    parts.stack
      .append("rect")
      .attr("x", 34 + k * 8)
      .attr("y", 236 - k * 8)
      .attr("width", 578)
      .attr("height", 392)
      .attr("fill", C.inkDark)
      .attr("stroke", C.paper)
      .attr("stroke-opacity", 0.55)
      .attr("stroke-width", 1.5)
  );
  parts.stack.append("text").attr("class", "viz-label").attr("x", 636).attr("y", 222).attr("text-anchor", "end").style("font-size", "15px").text("× N blocks");

  part("frame");
  parts.frame.append("rect").attr("x", 34).attr("y", 236).attr("width", 578).attr("height", 392).attr("fill", C.inkDark).attr("stroke", C.paper).attr("stroke-width", 2).attr("stroke-dasharray", "7 5");
  parts.frame.append("text").attr("class", "viz-label").attr("x", 600).attr("y", 256).attr("text-anchor", "end").text("decoder block");

  /* ---- the stream ---- */
  part("stream");
  line(parts.stream, `M${SX},652 V168`, false, 6);
  parts.stream
    .append("text")
    .attr("class", "viz-label")
    .attr("transform", `translate(${SX - 44},560) rotate(-90)`)
    .attr("text-anchor", "middle")
    .text("residual stream");

  part("embed");
  box(parts.embed, { x: 60, y: 652, w: 220, h: 40, fill: C.peach, lines: ["token embedding (+ position)"] });

  /* ---- attention sublayer ---- */
  part("branch1");
  line(parts.branch1, `M${SX},590 H366`);
  line(parts.branch1, `M485,560 V505 H${SX + 16}`);
  part("norm1");
  box(parts.norm1, { x: 246, y: 576, w: 84, h: 28, fill: C.cyan, lines: ["norm"] });
  part("attn");
  box(parts.attn, { x: 370, y: 560, w: 230, h: 60, fill: C.salmon, lines: ["masked multi-head", "attention"], size: 12 });
  part("add1");
  plus(parts.add1, 505);

  /* ---- MLP sublayer ---- */
  part("branch2");
  line(parts.branch2, `M${SX},450 H366`);
  line(parts.branch2, `M485,322 V292 H${SX + 16}`);
  part("norm2");
  box(parts.norm2, { x: 246, y: 436, w: 84, h: 28, fill: C.cyan, lines: ["norm"] });
  part("mlp");
  const mg = parts.mlp;
  mg.append("rect").attr("x", 370).attr("y", 322).attr("width", 230).attr("height", 150).attr("fill", C.magenta).attr("fill-opacity", 0.25).attr("stroke", C.magenta).attr("stroke-width", 2);
  const bar = (y, w, h) => mg.append("rect").attr("x", 485 - w / 2).attr("y", y).attr("width", w).attr("height", h).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 1.5);
  mg.append("path").attr("d", "M455,456 L375,414 H595 L515,456 Z").attr("fill", C.pink).attr("fill-opacity", 0.55);
  mg.append("path").attr("d", "M375,394 L455,352 H515 L595,394 Z").attr("fill", C.pink).attr("fill-opacity", 0.55);
  bar(456, 60, 12);
  bar(394, 220, 20);
  bar(340, 60, 12);
  const mt = (y, t, size = 11, fill = C.ink) =>
    mg.append("text").attr("class", "viz-label").attr("x", 485).attr("y", y).attr("text-anchor", "middle").style("font-size", `${size}px`).style("fill", fill).text(t);
  mt(438, "expand d → 4d");
  mt(408, "nonlinearity", 10);
  mt(378, "project 4d → d");
  mg.append("text").attr("class", "viz-label").attr("x", 600).attr("y", 488).attr("text-anchor", "end").style("font-size", "11px").text("MLP · each position alone");
  part("add2");
  plus(parts.add2, 292);

  /* ---- post-norm variant: norms on the stream, after each add ---- */
  part("post");
  box(parts.post, { x: SX - 40, y: 466, w: 80, h: 24, fill: C.cyan, lines: ["norm"] });
  box(parts.post, { x: SX - 40, y: 250, w: 80, h: 24, fill: C.cyan, lines: ["norm"] });
  parts.post.style("opacity", 0);

  /* ---- output end ---- */
  part("fnorm");
  box(parts.fnorm, { x: SX - 60, y: 176, w: 120, h: 28, fill: C.cyan, lines: ["final norm"] });
  part("unembed");
  box(parts.unembed, { x: SX - 90, y: 122, w: 180, h: 34, fill: C.white, lines: ["unembed  d → vocab"] });
  part("logits");
  const lv = [0.3, 0.55, 0.2, 0.95, 0.4, 0.25, 0.65, 0.15, 0.35];
  parts.logits
    .selectAll("rect")
    .data(lv)
    .join("rect")
    .attr("x", (d, i) => SX - 81 + i * 18)
    .attr("y", (d) => 104 - d * 70)
    .attr("width", 14)
    .attr("height", (d) => d * 70)
    .attr("fill", (d) => (d === 0.95 ? C.orange : C.banana))
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5);
  parts.logits.append("text").attr("class", "viz-label").attr("x", SX + 100).attr("y", 66).text("logits → softmax");
  parts.logits.append("text").attr("class", "viz-text").attr("x", SX + 100).attr("y", 84).style("font-size", "12px").text("one score per vocabulary token");
  line(parts.logits, `M${SX},122 V110`);

  /* ---- labels for the current layout ---- */
  const layoutT = svg.append("text").attr("class", "viz-label").attr("x", 46).attr("y", 30).style("font-size", "13px");
  const formulaT = svg.append("text").attr("class", "viz-mono").attr("x", 330).attr("y", 160).style("font-size", "13px").style("fill", C.paper);
  const formulaT2 = svg.append("text").attr("class", "viz-mono").attr("x", 330).attr("y", 180).style("font-size", "13px").style("fill", C.paper);

  /* ---- travelling vector ---- */
  const glyph = svg.append("g");
  glyph
    .selectAll("rect")
    .data([0.8, -0.6, 0.3, 1.0, -0.2, 0.5])
    .join("rect")
    .attr("x", (d, i) => i * 11 - 33)
    .attr("y", -6)
    .attr("width", 11)
    .attr("height", 12)
    .attr("fill", (d) => vecColor(d))
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5);

  const STEPS = [
    { focus: ["stream", "embed"], y: 628 },
    { focus: ["stream", "branch1", "norm1"], y: 590 },
    { focus: ["branch1", "attn"], y: 590 },
    { focus: ["stream", "add1", "branch1"], y: 480 },
    { focus: ["branch2", "norm2", "mlp"], y: 450 },
    { focus: ["stream", "add2", "branch2"], y: 266 },
    { focus: ["stack", "frame", "stream"], y: 222 },
    { focus: ["fnorm", "unembed", "logits", "stream"], y: 214 },
    { focus: ["post", "stream", "add1", "add2", "attn", "mlp", "branch1", "branch2"], y: 292, post: true },
  ];

  function go(i) {
    const s = STEPS[i];
    Object.entries(parts).forEach(([k, g]) => {
      let o = s.focus.includes(k) ? 1 : 0.28;
      if (k === "stack") o = i === 6 ? 1 : 0;
      if (k === "post") o = s.post ? 1 : 0;
      if (s.post && ["norm1", "norm2", "fnorm"].includes(k)) o = 0.08;
      if (k === "frame" && i !== 6) o = Math.max(o, 0.6);
      g.transition("blk").duration(dur).style("opacity", o);
    });
    glyph
      .transition("blk")
      .duration(dur)
      .ease(d3.easeCubicInOut)
      .attr("transform", `translate(${SX},${s.y})`)
      .style("opacity", i === 8 ? 0 : 1);
    layoutT.text(s.post ? "2017 layout: post-norm" : "modern layout: pre-norm");
    formulaT.text(s.post ? "x = Norm(x + Attn(x))" : "x = x + Attn(Norm(x))");
    formulaT2.text(s.post ? "x = Norm(x + MLP(x))" : "x = x + MLP(Norm(x))");
  }

  glyph.attr("transform", `translate(${SX},${STEPS[0].y})`);
  go(0);
  scrolly(document.querySelector("#block-scrolly"), { onStep: (i) => go(i) });
}
