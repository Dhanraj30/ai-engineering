// Contrastive alignment (the CLIP idea) as a 2-D toy. Image and caption
// embeddings are unit vectors (angles). Training moves each image towards its own
// caption and away from the others; the similarity matrix is the real cosine of
// the angle between them, and the loss is the symmetric cross-entropy CLIP uses
// (temperature 0.1 here; CLIP learns it). Text search embeds a query with the
// same text encoder and returns the nearest image. All values illustrative.
import { d3, svgIn, C, slider, buttons, button, rng, reducedMotion } from "../shared/js/viz.js";
import { MOD } from "./util.js";

const W = 1000;
const H = 500;
const CX = 250;
const CY = 262;
const R = 150;
const TAU = 0.1;

const PAIRS = [
  { id: "sunset", caption: "a sunset over hills", word: "sunset" },
  { id: "bike", caption: "a red bicycle", word: "bicycle" },
  { id: "coffee", caption: "a cup of coffee", word: "coffee" },
  { id: "cat", caption: "a sleeping cat", word: "cat" },
  { id: "boat", caption: "a boat at sea", word: "boat" },
];
const QUERIES = [
  { label: "“an evening sky”", target: 0, off: 14 },
  { label: "“something to ride”", target: 1, off: -16 },
  { label: "“a drowsy kitten”", target: 3, off: 12 },
];

const rad = (a) => (a * Math.PI) / 180;
const toward = (from, to, t) => from + ((((to - from) % 360) + 540) % 360 - 180) * t;

/** Tiny pictograms, drawn in an s×s box. */
function icon(g, kind, s) {
  g.append("rect").attr("width", s).attr("height", s).attr("rx", 3).attr("fill", "#d9f8fc").attr("stroke", C.ink).attr("stroke-width", 2);
  const P = (x, y) => `${x * s},${y * s}`;
  const sw = Math.max(1.2, s / 22);
  if (kind === "sunset") {
    g.append("path").attr("d", `M${P(0.24, 0.64)} A${0.26 * s},${0.26 * s} 0 0 1 ${P(0.76, 0.64)}Z`).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", sw);
    g.append("path").attr("d", `M${P(0.04, 0.64)} Q${P(0.5, 0.52)} ${P(0.96, 0.66)} L${P(0.96, 0.96)} L${P(0.04, 0.96)}Z`).attr("fill", C.good).attr("stroke", C.ink).attr("stroke-width", sw);
  } else if (kind === "bike") {
    [0.27, 0.73].forEach((x) => g.append("circle").attr("cx", x * s).attr("cy", 0.64 * s).attr("r", 0.17 * s).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", sw));
    g.append("path").attr("d", `M${P(0.27, 0.64)} L${P(0.44, 0.38)} L${P(0.64, 0.38)} L${P(0.73, 0.64)} M${P(0.44, 0.38)} L${P(0.52, 0.64)} L${P(0.64, 0.38)} M${P(0.4, 0.3)} L${P(0.5, 0.3)}`).attr("fill", "none").attr("stroke", C.rose).attr("stroke-width", sw * 1.6).attr("stroke-linecap", "round");
  } else if (kind === "coffee") {
    g.append("path").attr("d", `M${P(0.24, 0.42)} L${P(0.7, 0.42)} L${P(0.64, 0.84)} L${P(0.3, 0.84)}Z`).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", sw);
    g.append("path").attr("d", `M${P(0.69, 0.5)} C${P(0.88, 0.48)} ${P(0.86, 0.7)} ${P(0.66, 0.7)}`).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", sw);
    g.append("rect").attr("x", 0.26 * s).attr("y", 0.44 * s).attr("width", 0.42 * s).attr("height", 0.1 * s).attr("fill", C.coral);
    [0.38, 0.54].forEach((x) => g.append("path").attr("d", `M${P(x, 0.34)} q${0.06 * s},${-0.06 * s} 0,${-0.12 * s} q${-0.06 * s},${-0.06 * s} 0,${-0.12 * s}`).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", sw * 0.8));
  } else if (kind === "cat") {
    g.append("path").attr("d", `M${P(0.24, 0.42)} L${P(0.3, 0.18)} L${P(0.44, 0.34)} L${P(0.56, 0.34)} L${P(0.7, 0.18)} L${P(0.76, 0.42)} A${0.27 * s},${0.27 * s} 0 1 1 ${P(0.24, 0.42)}Z`).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", sw);
    [0.4, 0.6].forEach((x) => g.append("path").attr("d", `M${P(x - 0.06, 0.56)} q${0.06 * s},${0.06 * s} ${0.12 * s},0`).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", sw));
    g.append("text").attr("x", 0.78 * s).attr("y", 0.2 * s).attr("class", "viz-label").style("font-size", `${0.2 * s}px`).text("z");
  } else if (kind === "boat") {
    g.append("path").attr("d", `M${P(0.5, 0.14)} L${P(0.5, 0.62)} L${P(0.8, 0.62)}Z`).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", sw);
    g.append("path").attr("d", `M${P(0.14, 0.66)} L${P(0.86, 0.66)} L${P(0.72, 0.8)} L${P(0.28, 0.8)}Z`).attr("fill", C.rose).attr("stroke", C.ink).attr("stroke-width", sw);
    g.append("path").attr("d", `M${P(0.04, 0.9)} q${0.12 * s},${-0.08 * s} ${0.23 * s},0 t${0.23 * s},0 t${0.23 * s},0 t${0.23 * s},0`).attr("fill", "none").attr("stroke", C.aqua).attr("stroke-width", sw);
  }
}

export function mountClip() {
  const controls = document.querySelector("#clip-controls");
  const actions = document.querySelector("#clip-actions");
  const svg = svgIn("#clip-viz", W, H, { label: "Contrastive training pulls matching images and captions together in a shared embedding space" });

  // final angles: five pairs 72° apart; image and caption 18° apart at the end
  const r = rng(3);
  const pts = [];
  PAIRS.forEach((p, i) => {
    const base = 90 + i * 72;
    pts.push({ kind: "image", i, p, a0: r() * 360, a1: base - 9 });
    pts.push({ kind: "text", i, p, a0: r() * 360, a1: base + 9 });
  });
  QUERIES.forEach((q) => (q.a0 = r() * 360));
  let t = 0;
  let query = null;

  /* ---- embedding space ---- */
  svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 34).style("font-size", "13px").text("shared embedding space");
  svg.append("circle").attr("cx", CX).attr("cy", CY).attr("r", R).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-dasharray", "4 5").attr("opacity", 0.45);
  svg.append("circle").attr("cx", CX).attr("cy", CY).attr("r", 4).attr("fill", C.ink);
  const rays = svg.append("g");
  const qRay = svg.append("line").attr("x1", CX).attr("y1", CY).attr("stroke", C.orange).attr("stroke-width", 4).attr("opacity", 0);
  const qLabel = svg.append("text").attr("class", "viz-label halo").style("font-size", "12px").style("fill", C.orange).attr("opacity", 0);
  const marks = svg.append("g");
  const legend = svg.append("g").attr("transform", `translate(30,${H - 22})`);
  [
    ["image", "image embeddings (image encoder)"],
    ["text", "caption embeddings (text encoder)"],
  ].forEach(([k, l], i) => {
    const g = legend.append("g").attr("transform", `translate(${i * 230},0)`);
    g.append("rect").attr("y", -11).attr("width", 13).attr("height", 13).attr("fill", MOD[k].fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
    g.append("text").attr("class", "viz-text").attr("x", 19).style("font-size", "12.5px").text(l);
  });

  const IS = 34;
  const imgR = R - 34;
  const txtR = R + 12;
  const markG = marks
    .selectAll("g")
    .data(pts)
    .join("g");
  markG.each(function (d) {
    const g = d3.select(this);
    if (d.kind === "image") {
      const ig = g.append("g").attr("class", "ico").attr("transform", `translate(${-IS / 2},${-IS / 2})`);
      icon(ig, d.p.id, IS);
      g.append("rect").attr("class", "ring").attr("x", -IS / 2 - 4).attr("y", -IS / 2 - 4).attr("width", IS + 8).attr("height", IS + 8).attr("rx", 4).attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 4).attr("opacity", 0);
    } else {
      g.append("circle").attr("r", 7).attr("fill", MOD.text.fill).attr("stroke", C.ink).attr("stroke-width", 2);
      g.append("text").attr("class", "viz-text halo").style("font-size", "13px").style("font-weight", 600).text(d.p.word);
    }
  });

  /* ---- similarity matrix ---- */
  const MX = 600;
  const MY = 118;
  const CS = 58;
  svg.append("text").attr("class", "viz-label").attr("x", MX - 60).attr("y", 34).style("font-size", "13px").text("cosine similarity: image × caption");
  const color = d3.scaleLinear().domain([-1, 0, 1]).range([C.salmon, C.white, C.mint]).clamp(true);
  PAIRS.forEach((p, i) => {
    const g = svg.append("g").attr("transform", `translate(${MX - 46},${MY + i * CS + (CS - 34) / 2})`);
    icon(g, p.id, 34);
    svg
      .append("text")
      .attr("class", "viz-text")
      .attr("transform", `translate(${MX + i * CS + CS / 2 - 4},${MY - 10}) rotate(-35)`)
      .style("font-size", "12.5px")
      .style("font-weight", 600)
      .text(p.caption);
  });
  const cells = [];
  PAIRS.forEach((_, i) => PAIRS.forEach((__, j) => cells.push({ i, j })));
  const cellG = svg
    .append("g")
    .selectAll("g")
    .data(cells)
    .join("g")
    .attr("transform", (d) => `translate(${MX + d.j * CS},${MY + d.i * CS})`);
  cellG.append("rect").attr("width", CS).attr("height", CS).attr("stroke", C.ink).attr("stroke-width", 1);
  cellG
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", CS / 2)
    .attr("y", CS / 2 + 5)
    .attr("text-anchor", "middle")
    .style("font-size", "13px")
    .style("font-weight", 600);
  svg
    .append("g")
    .selectAll("rect")
    .data(PAIRS)
    .join("rect")
    .attr("x", (d, i) => MX + i * CS + 1.5)
    .attr("y", (d, i) => MY + i * CS + 1.5)
    .attr("width", CS - 3)
    .attr("height", CS - 3)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 3);
  svg.append("text").attr("class", "viz-text").attr("x", MX).attr("y", MY + 5 * CS + 22).style("font-size", "12.5px").attr("opacity", 0.8).text("diagonal: true pairs (pull up) · the rest: wrong pairs (push down)");
  const lossT = svg.append("text").attr("class", "viz-mono").attr("x", MX).attr("y", MY + 5 * CS + 52).style("font-size", "14px").style("font-weight", 600);
  const avgT = svg.append("text").attr("class", "viz-mono").attr("x", MX).attr("y", MY + 5 * CS + 74).style("font-size", "13px");
  const searchT = svg.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 62).style("font-size", "14px").style("font-weight", 600).style("fill", C.ink);

  const angle = (d) => toward(d.a0, d.a1, t);
  const posAt = (a, rr) => [CX + rr * Math.cos(rad(a)), CY - rr * Math.sin(rad(a))];

  function draw() {
    const A = pts.map(angle);
    // marks
    markG.attr("transform", (d, k) => `translate(${posAt(A[k], d.kind === "image" ? imgR : txtR)})`);
    markG
      .select("text")
      .attr("x", (d, k) => (Math.cos(rad(A[k])) >= 0 ? 12 : -12))
      .attr("y", (d, k) => 5 - Math.sin(rad(A[k])) * 10)
      .attr("text-anchor", (d, k) => (Math.cos(rad(A[k])) >= 0 ? "start" : "end"));
    rays
      .selectAll("line")
      .data(pts)
      .join("line")
      .attr("x1", CX)
      .attr("y1", CY)
      .attr("x2", (d, k) => posAt(A[k], d.kind === "image" ? imgR - IS / 2 - 2 : txtR - 7)[0])
      .attr("y2", (d, k) => posAt(A[k], d.kind === "image" ? imgR - IS / 2 - 2 : txtR - 7)[1])
      .attr("stroke", (d) => (d.kind === "image" ? C.aqua : C.coral))
      .attr("stroke-width", 1.5)
      .attr("opacity", 0.55);

    // similarity matrix: cosine of the angle between image i and caption j
    const imgA = PAIRS.map((_, i) => A[2 * i]);
    const txtA = PAIRS.map((_, i) => A[2 * i + 1]);
    const sim = (i, j) => Math.cos(rad(imgA[i] - txtA[j]));
    cellG.select("rect").attr("fill", (d) => color(sim(d.i, d.j)));
    cellG.select("text").text((d) => (Math.abs(sim(d.i, d.j)) < 0.005 ? 0 : sim(d.i, d.j)).toFixed(2));

    // symmetric contrastive loss
    const n = PAIRS.length;
    let loss = 0;
    for (let i = 0; i < n; i++) {
      const row = d3.range(n).map((j) => sim(i, j) / TAU);
      const col = d3.range(n).map((j) => sim(j, i) / TAU);
      const lse = (v) => Math.max(...v) + Math.log(d3.sum(v, (x) => Math.exp(x - Math.max(...v))));
      loss += lse(row) - row[i] + (lse(col) - col[i]);
    }
    loss /= 2 * n;
    const diag = d3.mean(d3.range(n), (i) => sim(i, i));
    const off = d3.mean(cells.filter((c) => c.i !== c.j), (c) => sim(c.i, c.j));
    lossT.text(`contrastive loss  ${loss.toFixed(2)}`);
    avgT.text(`mean diagonal ${diag.toFixed(2)} · mean off-diagonal ${off.toFixed(2)}`);

    // text search
    markG.select(".ring").attr("opacity", 0);
    if (query) {
      const qa = toward(query.a0, 90 + query.target * 72 + query.off, t);
      const [qx, qy] = posAt(qa, R + 2);
      qRay.attr("opacity", 1).attr("x2", qx).attr("y2", qy);
      const right = Math.cos(rad(qa)) >= 0;
      qLabel
        .attr("opacity", 1)
        .attr("x", qx + (right ? 8 : -8))
        .attr("y", qy - 8)
        .attr("text-anchor", right ? "start" : "end")
        .text("query");
      const scores = PAIRS.map((p, i) => ({ p, i, s: Math.cos(rad(qa - imgA[i])) }));
      const best = d3.greatest(scores, (d) => d.s);
      markG.filter((d) => d.kind === "image" && d.i === best.i).select(".ring").attr("opacity", 1);
      searchT.text(`${query.label} → nearest image: ${best.p.word} (cos ${best.s.toFixed(2)})${best.i === query.target ? "" : " ✗ wrong"}`);
    } else {
      qRay.attr("opacity", 0);
      qLabel.attr("opacity", 0);
      searchT.text("");
    }
  }

  const prog = slider(controls, {
    label: "Training",
    min: 0,
    max: 100,
    value: 0,
    format: (v) => `${v}%`,
    onInput: (v) => {
      svg.interrupt("train");
      t = v / 100;
      draw();
    },
  });
  button(controls, "Train", () => {
    if (reducedMotion) {
      t = 1;
      prog.set(100);
      draw();
      return;
    }
    const from = t;
    svg
      .transition("train")
      .duration(2600 * (1 - from) + 200)
      .ease(d3.easeCubicInOut)
      .tween("train", () => (k) => {
        t = from + (1 - from) * k;
        prog.set(Math.round(t * 100));
        draw();
      });
  });
  button(controls, "Reset", () => {
    svg.interrupt("train");
    t = 0;
    prog.set(0);
    draw();
  });
  const qb = buttons(actions, {
    label: "Search with text",
    small: true,
    options: [{ label: "off", value: -1 }, ...QUERIES.map((q, i) => ({ label: q.label, value: i }))],
    value: -1,
    onChange: (v) => {
      query = v < 0 ? null : QUERIES[v];
      draw();
    },
  });
  qb.el.classList.add("mm-search");
  draw();
}
