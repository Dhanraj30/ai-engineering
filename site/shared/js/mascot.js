// "Dot", the AIE mascot, and the hand-drawn classroom scene on the home page.
//
// Dot is a single neuron: a plain round node like the ones in our network
// figures, with one small node on a stalk (the next neuron it talks to),
// two dot eyes, stick limbs and a marker. Deliberately simple: a few strokes
// that still read at thumbnail size.
//
// Everything is drawn with rough.js so lines wobble like a marker on a board.
// Seeds are fixed so the drawing is identical on every load.
import rough from "roughjs";
import { d3, C, reducedMotion, visibleInterval, rng } from "./viz.js";
import "../styles/mascot.css";

const INK = "#232f3e";
const HAND = "Kalam, 'Segoe Print', 'Comic Sans MS', cursive";

/** A seeded rough.js pen that appends shapes to d3 groups. */
function pen(svg, seed = 3) {
  const rc = rough.svg(svg.node());
  let s = seed;
  const o = (opts) => ({ roughness: 1.1, bowing: 0.7, stroke: INK, strokeWidth: 3, seed: s++, ...opts });
  const put = (g, node, cls) => {
    if (cls) node.setAttribute("class", cls);
    g.node().appendChild(node);
    return node;
  };
  return {
    rect: (g, x, y, w, h, opts = {}, cls) => put(g, rc.rectangle(x, y, w, h, o(opts)), cls),
    circle: (g, cx, cy, d, opts = {}, cls) => put(g, rc.circle(cx, cy, d, o(opts)), cls),
    line: (g, x1, y1, x2, y2, opts = {}, cls) => put(g, rc.line(x1, y1, x2, y2, o(opts)), cls),
    path: (g, d, opts = {}, cls) => put(g, rc.path(d, o(opts)), cls),
    poly: (g, pts, opts = {}, cls) => put(g, rc.polygon(pts, o(opts)), cls),
    curve: (g, pts, opts = {}, cls) => put(g, rc.curve(pts, o(opts)), cls),
  };
}

/** A group whose local origin sits at (x, y): CSS rotations pivot there. */
const pivot = (parent, x, y, cls) => parent.append("g").attr("transform", `translate(${x},${y})`).append("g").attr("class", cls);

const hand = (g, x, y, text, size, opts = {}) =>
  g
    .append("text")
    .attr("x", x)
    .attr("y", y)
    .attr("font-family", HAND)
    .attr("font-size", size)
    .attr("fill", opts.fill ?? INK)
    .attr("font-weight", opts.weight ?? 400)
    .attr("text-anchor", opts.anchor ?? "start")
    .text(text);

/**
 * Draw Dot into `parent` (a d3 selection inside an SVG drawn with `p`), feet
 * on the ground at (x, y), body radius 70 * k. `point` adds the marker arm
 * (up and to the left); `reach` is how far the marker extends.
 */
export function drawDot(parent, p, { x, y, k = 1, point = true, reach = 110 } = {}) {
  const root = parent.append("g").attr("class", "dot").attr("transform", `translate(${x},${y}) scale(${k})`);
  const R = 70;
  const cy = -R - 58; // body centre; legs run from the body down to y = 0

  // Legs and feet.
  p.line(root, -22, cy + R - 6, -26, -4, { strokeWidth: 4.5 });
  p.line(root, 22, cy + R - 6, 26, -4, { strokeWidth: 4.5 });
  p.line(root, -40, 0, -14, 0, { strokeWidth: 5 });
  p.line(root, 14, 0, 40, 0, { strokeWidth: 5 });

  // Stalk with one small node: the neuron this one talks to.
  const stalk = pivot(root, 0, cy - R + 4, "dot-stalk");
  p.line(stalk, 0, 0, 10, -38, { strokeWidth: 3 });
  p.circle(stalk, 12, -46, 18, { fill: C.banana, fillStyle: "solid", strokeWidth: 3 });

  // Resting arm (behind the body).
  p.line(root, R - 12, cy + 16, R + 28, cy + 64, { strokeWidth: 4.5 });

  // Body: flat fill, one wobbly outline.
  p.circle(root, 0, cy, R * 2, { fill: C.magenta, fillStyle: "solid", strokeWidth: 4, roughness: 1.2 });

  // Face: two dots and a smile.
  const eyes = pivot(root, 0, cy - 10, "dot-eyes");
  eyes.append("circle").attr("cx", -22).attr("cy", 0).attr("r", 7).attr("fill", INK);
  eyes.append("circle").attr("cx", 22).attr("cy", 0).attr("r", 7).attr("fill", INK);
  p.path(root, `M -14 ${cy + 22} Q 0 ${cy + 36} 14 ${cy + 22}`, { strokeWidth: 3 });

  // Marker arm (in front), pointing up and to the left.
  if (point) {
    const arm = pivot(root, -R + 12, cy + 16, "dot-point");
    p.line(arm, 0, 0, -44, -50, { strokeWidth: 4.5 });
    const hx = -46;
    const hy = -54;
    const ux = -0.64;
    const uy = -0.77;
    const nx = -uy;
    const ny = ux;
    const w = 8;
    const at = (t, s) => [hx + ux * t + nx * s, hy + uy * t + ny * s];
    p.poly(arm, [at(-14, -w), at(reach, -w), at(reach, w), at(-14, w)], { fill: C.orange, fillStyle: "solid", strokeWidth: 2.5 });
    p.poly(arm, [at(reach, -w), at(reach + 14, -2), at(reach + 14, 2), at(reach, w)], { fill: INK, fillStyle: "solid", strokeWidth: 2 });
  }
  return root;
}

// Next-token distribution for "the cat sat on the ___" (same numbers as the
// transformer figure in the LLM explainer).
const NEXT = [
  ["mat", 0.42],
  ["floor", 0.18],
  ["sofa", 0.11],
  ["bed", 0.09],
];

/** Home-page illustration: Dot at a whiteboard, explaining next-token prediction. */
export function mountClassroom(sel) {
  const W = 940;
  const H = 720;
  const svg = d3
    .select(sel)
    .append("svg")
    .attr("class", "classroom")
    .attr("viewBox", `0 0 ${W} ${H}`)
    .attr("role", "img")
    .attr(
      "aria-label",
      "Dot, the AIE mascot, a round pink neuron with two dot eyes, points a marker at a whiteboard that shows how a language model picks its next word."
    );
  const p = pen(svg, 5);

  // ---- easel + board ----
  const easel = svg.append("g");
  p.line(easel, 170, 530, 134, 712, { strokeWidth: 7, stroke: "#5d6876" });
  p.line(easel, 770, 530, 806, 712, { strokeWidth: 7, stroke: "#5d6876" });
  p.line(easel, 152, 622, 788, 622, { strokeWidth: 4, stroke: "#5d6876" });

  const board = svg.append("g");
  board.append("rect").attr("x", 66).attr("y", 36).attr("width", 788).attr("height", 500).attr("fill", "#fffdf8");
  // Ghosts of an old lesson, never quite erased.
  const smudge = board.append("g").attr("opacity", 0.14);
  p.curve(smudge, [[130, 440], [230, 424], [330, 450], [430, 432]], { stroke: "#7b8794", strokeWidth: 16, roughness: 2.4 });
  p.curve(smudge, [[620, 128], [700, 116], [790, 140]], { stroke: "#7b8794", strokeWidth: 10, roughness: 2.2 });
  p.rect(board, 66, 36, 788, 500, { strokeWidth: 9, stroke: "#5d6876", roughness: 0.9 });
  p.line(board, 78, 92, 842, 92, { strokeWidth: 2.5, stroke: "#5d6876" });
  [C.coral, C.banana, C.mint].forEach((c, i) => p.circle(board, 104 + i * 26, 70, 16, { fill: c, fillStyle: "solid", strokeWidth: 2 }));
  hand(board, 826, 78, "how a language model picks the next word", 21, { anchor: "end", fill: "#5d6876" });
  p.rect(board, 96, 536, 740, 14, { fill: "#9aa5b1", fillStyle: "solid", strokeWidth: 3 });
  p.rect(board, 180, 524, 64, 12, { fill: C.cyan, fillStyle: "solid", strokeWidth: 2.5 });
  p.rect(board, 254, 524, 64, 12, { fill: C.coral, fillStyle: "solid", strokeWidth: 2.5 });

  // ---- writing ----
  const ink = svg.append("g").attr("class", "board-ink");
  hand(ink, 392, 166, "the cat sat on the", 36, { anchor: "end" });
  p.line(ink, 404, 172, 520, 170, { strokeWidth: 3 });
  const word = ink
    .append("text")
    .attr("class", "board-word")
    .attr("x", 462)
    .attr("y", 164)
    .attr("font-family", HAND)
    .attr("font-size", 36)
    .attr("font-weight", 700)
    .attr("text-anchor", "middle")
    .attr("fill", "#e57f00")
    .text("mat");

  hand(ink, 106, 250, "P( next ) = softmax( z / T )", 30);
  hand(ink, 118, 300, "⋮", 30);
  hand(ink, 106, 352, "Attention(Q, K, V) =", 31);

  // The highlighter swipe sits behind the formula it marks; it and the
  // hand-drawn radical are placed from the real glyph positions once Kalam
  // has loaded (Kalam has no √ glyph, so the radical is drawn).
  const swipe = ink
    .append("path")
    .attr("class", "board-swipe")
    .attr("fill", "none")
    .attr("stroke", C.orange)
    .attr("stroke-width", 30)
    .attr("stroke-linecap", "round")
    .attr("opacity", 0.45);

  const FX = 146;
  const FY = 418;
  const f = hand(ink, FX, FY, "", 36);
  f.append("tspan").text("softmax( QK");
  f.append("tspan").attr("dy", -14).attr("font-size", 22).text("T");
  f.append("tspan").attr("dy", 14).text(" / ");
  f.append("tspan").text("  d");
  f.append("tspan").attr("dy", 9).attr("font-size", 22).text("k");
  f.append("tspan").attr("dy", -9).text(" ) V");
  const radical = ink.append("g");

  const layoutFormula = () => {
    const n = f.node();
    const text = n.textContent;
    const xd = n.getStartPositionOfChar(text.indexOf(" ") + 1).x;
    const x1 = n.getEndPositionOfChar(text.lastIndexOf("k")).x + 3;
    radical.selectAll("*").remove();
    p.path(radical, `M ${xd - 25} ${FY - 12} L ${xd - 19} ${FY - 17} L ${xd - 11} ${FY + 4} L ${xd - 2} ${FY - 34} L ${x1} ${FY - 34}`, {
      strokeWidth: 2.6,
      roughness: 0.5,
      seed: 99,
    });
    const end = FX + n.getComputedTextLength();
    swipe.attr("d", `M ${FX - 8} ${FY - 10} C ${FX + 90} ${FY - 16}, ${end - 120} ${FY - 6}, ${end + 6} ${FY - 13}`);
    const len = swipe.node().getTotalLength();
    swipe.attr("stroke-dasharray", len).style("--len", len);
  };
  layoutFormula();
  Promise.all([document.fonts.load(`36px Kalam`), document.fonts.load(`700 36px Kalam`)])
    .then(layoutFormula)
    .catch(() => {});

  // Bar chart of the next-token distribution.
  const chart = svg.append("g");
  const x0 = 560;
  const base = 340;
  p.line(chart, x0, base, 828, base, { strokeWidth: 3 });
  p.line(chart, x0, base, x0, 122, { strokeWidth: 3 });
  p.path(chart, `M ${x0 - 8} 134 L ${x0} 120 L ${x0 + 8} 134`, { strokeWidth: 3 });
  hand(chart, x0 + 14, 132, "p(next token)", 22, { fill: "#5d6876" });
  const bars = NEXT.map(([label, prob], i) => {
    const bx = x0 + 20 + i * 64;
    const h = (prob / 0.42) * 150;
    const g = chart.append("g").attr("class", "board-bar");
    p.rect(g, bx, base - h, 46, h, { fill: C.banana, fillStyle: "solid", strokeWidth: 2.5 }, "bar-base");
    p.rect(g, bx, base - h, 46, h, { fill: C.orange, fillStyle: "solid", strokeWidth: 3 }, "bar-hot");
    hand(g, bx + 23, base - h - 10, `${Math.round(prob * 100)}%`, 20, { anchor: "middle" });
    hand(g, bx + 23, base + 30, label, 24, { anchor: "middle" });
    return g;
  });

  // ---- Dot ----
  drawDot(svg, p, { x: 740, y: 700, k: 1, reach: 150 });

  // ---- motion: sample a word, light its bar, write it in the blank ----
  const pick = rng(7);
  let current = 0;
  const show = (i) => {
    current = i;
    bars.forEach((g, j) => g.classed("is-hot", j === i));
    word.text(NEXT[i][0]);
  };
  show(0);
  if (reducedMotion) return;
  svg.classed("is-animated", true);
  visibleInterval(
    svg.node(),
    () => {
      const total = d3.sum(NEXT, (d) => d[1]);
      let r = pick() * total;
      let i = 0;
      while (r > NEXT[i][1] && i < NEXT.length - 1) r -= NEXT[i++][1];
      if (i === current) i = (i + 1 + Math.floor(pick() * 3)) % NEXT.length;
      word.classed("is-writing", false);
      void word.node().getBBox();
      show(i);
      word.classed("is-writing", true);
    },
    2600
  );
}
