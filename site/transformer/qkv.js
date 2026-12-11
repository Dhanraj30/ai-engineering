// Q, K, V up close. A four-token sentence with hand-built 4-d vectors whose
// dimensions have names (real models learn unnamed ones). Step through
// projection → scores → scaling → softmax → weighted sum of values for any
// query token.
import { d3, svgIn, C, buttons } from "../shared/js/viz.js";
import { QKV, num, softmaxRow, setLines } from "./util.js";

const TOK = ["the", "dog", "chased", "cats"];
const XD = ["det", "noun", "verb", "sing"];
const X = [
  [1, 0, 0, 0],
  [0, 1, 0, 1],
  [0, 0, 1, 0],
  [0, 1, 0, 0],
];
const WQ = [
  [1, 0, 0],
  [0, 1, 1],
  [2, 0, 0],
  [0, 1, 0],
];
const WK = [
  [0, 0, 2],
  [1, 0, 0],
  [0, 2, 0],
  [1, 0, 0],
];
const WV = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [0, 0.5, 0],
];
const mm = (A, B) => A.map((r) => B[0].map((_, j) => d3.sum(r, (v, k) => v * B[k][j])));
const Q = mm(X, WQ);
const K = mm(X, WK);
const V = mm(X, WV);
const DK = 3;

const STAGES = ["Project", "Score", "Scale", "Softmax", "Mix values"];

export function mountQkv() {
  const W = 1120;
  const H = 520;
  const svg = svgIn("#qkv-viz", W, H, { label: "Step-by-step scaled dot-product attention on a four-token sentence" });
  const controls = document.querySelector("#qkv-controls");

  const cw = 40;
  const ch = 24;

  function matrix(g, M, { x, y, fill = () => C.white, fmt = (v) => num(v, 1), w = cw }) {
    const rows = g
      .append("g")
      .attr("transform", `translate(${x},${y})`)
      .selectAll("g")
      .data(M)
      .join("g")
      .attr("transform", (r, i) => `translate(0,${i * ch})`);
    rows
      .selectAll("rect")
      .data((r) => r)
      .join("rect")
      .attr("x", (v, j) => j * w)
      .attr("width", w)
      .attr("height", ch)
      .attr("fill", fill)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1);
    rows
      .selectAll("text")
      .data((r) => r)
      .join("text")
      .attr("class", "viz-mono")
      .attr("x", (v, j) => j * w + w / 2)
      .attr("y", ch / 2 + 4)
      .attr("text-anchor", "middle")
      .style("font-size", "12px")
      .text(fmt);
    const outline = g
      .append("rect")
      .attr("x", x)
      .attr("y", y)
      .attr("width", M[0].length * w)
      .attr("height", ch)
      .attr("fill", "none")
      .attr("stroke-width", 3)
      .style("opacity", 0);
    return { rows, outline, x, y, w: M[0].length * w };
  }
  const colLabels = (x, y, labels, w = cw) =>
    labels.forEach((l, j) =>
      svg
        .append("text")
        .attr("class", "viz-mono")
        .attr("x", x + j * w + w / 2)
        .attr("y", y)
        .attr("text-anchor", "middle")
        .style("font-size", "10px")
        .text(l)
    );
  // Label with a subscript part: parts = [[text], [text, true], ...]
  function subLabel(x, y, parts) {
    const t = svg.append("text").attr("class", "viz-label").attr("x", x).attr("y", y).style("text-transform", "none");
    let wasSub = false;
    parts.forEach(([str, sub]) => {
      t.append("tspan")
        .attr("dy", sub ? 4 : wasSub ? -4 : 0)
        .style("font-size", sub ? "10px" : null)
        .text(str);
      wasSub = !!sub;
    });
  }
  const tint = (role, max) => (v) => d3.interpolateRgb(C.white, QKV[role].fill)(Math.min(1, 0.25 + Math.abs(v) / max));

  /* ---- left: X and the three projections ---- */
  const left = svg.append("g");
  const xX = 80;
  const yX = 232;
  svg.append("text").attr("class", "viz-label").attr("x", xX).attr("y", yX - 26).text("X · token vectors");
  colLabels(xX, yX - 6, XD);
  const xM = matrix(left, X, { x: xX, y: yX, fill: (v) => (v ? d3.interpolateRgb(C.white, C.coral)(0.35 * v) : C.white), fmt: (v) => num(v, 0) });
  const tokLab = svg
    .append("g")
    .selectAll("text")
    .data(TOK)
    .join("text")
    .attr("class", "viz-mono")
    .attr("x", xX - 8)
    .attr("y", (d, i) => yX + i * ch + ch / 2 + 4)
    .attr("text-anchor", "end")
    .style("font-size", "13px")
    .style("cursor", "pointer")
    .text((d) => d);

  const bands = [
    { role: "q", W: WQ, M: Q, y: 70, s: "Q", cols: ["noun?", "verb?", "det?"] },
    { role: "k", W: WK, M: K, y: 230, s: "K", cols: ["noun", "verb", "det"] },
    { role: "v", W: WV, M: V, y: 390, s: "V", cols: ["v1", "v2", "v3"] },
  ];
  const xW = 290;
  const xR = 460;
  bands.forEach((b) => {
    subLabel(xW, b.y - 22, [["W"], [b.s, true]]);
    subLabel(xR, b.y - 22, [[`${b.s} = X·W`], [b.s, true]]);
    colLabels(xR, b.y - 6, b.cols);
    b.wM = matrix(left, b.W, { x: xW, y: b.y, fmt: (v) => num(v, v % 1 ? 1 : 0) });
    b.rM = matrix(left, b.M, { x: xR, y: b.y, fill: tint(b.role, 2), fmt: (v) => num(v, v % 1 ? 1 : 0) });
    b.rM.outline.attr("stroke", QKV[b.role].stroke).attr("height", 4 * ch);
    svg
      .append("path")
      .attr("d", `M${xX + 4 * cw + 6},${yX + 2 * ch} C${xW - 30},${yX + 2 * ch} ${xW - 40},${b.y + 2 * ch} ${xW - 8},${b.y + 2 * ch}`)
      .attr("fill", "none")
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.5)
      .attr("stroke-opacity", 0.45);
    svg.append("text").attr("class", "viz-label").attr("x", (xW + 3 * cw + xR) / 2).attr("y", b.y + 2 * ch + 6).attr("text-anchor", "middle").style("font-size", "16px").text("=");
  });
  const qRow = left.append("rect").attr("x", xR).attr("width", 3 * cw).attr("height", ch).attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 3.5);

  /* ---- right: the attention row for the chosen query ---- */
  const kx = [752, 842, 932, 1022];
  const kw = 72;
  const right = svg.append("g");
  const qChip = right.append("g").attr("transform", "translate(640,30)");
  qChip.append("rect").attr("y", -16).attr("width", 150).attr("height", 30).attr("fill", QKV.q.fill).attr("stroke", QKV.q.stroke).attr("stroke-width", 2.5);
  const qChipT = qChip.append("text").attr("class", "viz-mono").attr("x", 75).attr("y", 5).attr("text-anchor", "middle").style("font-size", "13px");
  right.append("text").attr("class", "viz-label").attr("x", 640).attr("y", 76).text("keys");
  TOK.forEach((t, j) => {
    const g = right.append("g").attr("transform", `translate(${kx[j]},70)`);
    g.append("rect").attr("x", -kw / 2).attr("y", -14).attr("width", kw).attr("height", 26).attr("fill", QKV.k.fill).attr("stroke", QKV.k.stroke).attr("stroke-width", 2);
    g.append("text").attr("class", "viz-mono").attr("y", 4).attr("text-anchor", "middle").style("font-size", "12px").text(t);
  });

  function rowOfCells(y, label, sub) {
    const g = right.append("g").style("opacity", 0.18);
    g.append("text").attr("class", "viz-label").attr("x", 640).attr("y", y + 12).text(label);
    if (sub) g.append("text").attr("class", "viz-mono").attr("x", 640).attr("y", y + 27).style("font-size", "10px").text(sub);
    const rects = g
      .selectAll("rect")
      .data(kx)
      .join("rect")
      .attr("x", (x) => x - kw / 2)
      .attr("y", y)
      .attr("width", kw)
      .attr("height", 30)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.5);
    const texts = g
      .selectAll("text.v")
      .data(kx)
      .join("text")
      .attr("class", "v viz-mono")
      .attr("x", (x) => x)
      .attr("y", y + 20)
      .attr("text-anchor", "middle")
      .style("font-size", "13px");
    return { g, rects, texts };
  }
  const r1 = rowOfCells(104, "score", "q · k");
  const r2 = rowOfCells(154, "scale", "÷ √d_k = √3");
  const r3 = rowOfCells(204, "softmax", "sums to 1");

  // values, weighted
  const r4 = right.append("g").style("opacity", 0.18);
  r4.append("text").attr("class", "viz-label").attr("x", 640).attr("y", 282).text("× value");
  const vw = 24;
  const r4cols = r4
    .selectAll("g")
    .data(kx)
    .join("g")
    .attr("transform", (x) => `translate(${x - (3 * vw) / 2},268)`);
  const r4w = r4cols.append("text").attr("class", "w viz-mono").attr("x", (3 * vw) / 2).attr("y", -6).attr("text-anchor", "middle").style("font-size", "11px");
  const r4cells = r4cols
    .selectAll("rect")
    .data((x, j) => V[j].map((v) => ({ v, j })))
    .join("rect")
    .attr("x", (d, k) => k * vw)
    .attr("width", vw)
    .attr("height", 24)
    .attr("fill", QKV.v.fill)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1);
  r4cols
    .selectAll("text.n")
    .data((x, j) => V[j])
    .join("text")
    .attr("class", "n viz-mono")
    .attr("x", (v, k) => k * vw + vw / 2)
    .attr("y", 16)
    .attr("text-anchor", "middle")
    .style("font-size", "10px")
    .text((v) => num(v, 1));

  // sum → output
  const r5 = right.append("g").style("opacity", 0.18);
  const ox = (kx[0] + kx[3]) / 2 - 60;
  const oy = 360;
  const links = r5
    .selectAll("path")
    .data(kx)
    .join("path")
    .attr("d", (x) => `M${x},296 C${x},330 ${ox + 60},326 ${ox + 60},${oy - 4}`)
    .attr("fill", "none")
    .attr("stroke", C.ink);
  r5.append("text").attr("class", "viz-label").attr("x", 640).attr("y", oy + 18).text("output");
  const outCells = r5
    .selectAll("rect")
    .data([0, 1, 2])
    .join("rect")
    .attr("x", (k) => ox + k * 40)
    .attr("y", oy)
    .attr("width", 40)
    .attr("height", 28)
    .attr("fill", C.banana)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2.5);
  const outT = r5
    .selectAll("text.o")
    .data([0, 1, 2])
    .join("text")
    .attr("class", "o viz-mono")
    .attr("x", (k) => ox + k * 40 + 20)
    .attr("y", oy + 19)
    .attr("text-anchor", "middle")
    .style("font-size", "12px");

  const explain = right.append("text").attr("class", "viz-text").attr("x", 640).attr("y", 432).style("font-size", "14px");

  let qi = 2;
  let stage = 0;
  const heat = d3.interpolateRgb(C.white, C.rose);

  function render() {
    const raw = K.map((k) => d3.sum(k, (v, j) => v * Q[qi][j]));
    const scaled = raw.map((s) => s / Math.sqrt(DK));
    const w = softmaxRow(scaled);
    const out = [0, 1, 2].map((k) => d3.sum(V, (v, j) => w[j] * v[k]));

    qChipT.text(`query: “${TOK[qi]}”`);
    tokLab.style("fill", (d, i) => (i === qi ? C.coral : C.ink)).style("font-weight", (d, i) => (i === qi ? 700 : 400));
    qRow.attr("y", bands[0].y + qi * ch).style("opacity", stage >= 1 ? 1 : 0);
    bands.forEach((b) => {
      const on = stage === 0 || (stage >= 1 && b.role === "k") || (stage === 4 && b.role === "v");
      b.rM.outline.transition("qkv").duration(300).style("opacity", on ? 1 : 0);
    });

    // Rows not reached yet stay as faint, empty frames: the pipeline ahead.
    const on = [1, 2, 3, 4, 4].map((s) => stage >= s);
    r1.rects.attr("fill", C.white);
    r1.texts.text((x, j) => num(raw[j], 0));
    r2.rects.attr("fill", C.white);
    r2.texts.text((x, j) => num(scaled[j], 2));
    r3.rects.attr("fill", (x, j) => (on[2] ? heat(w[j]) : C.white));
    r3.texts.text((x, j) => `${Math.round(w[j] * 100)}%`);
    r4w.text((x, j) => `× ${num(w[j], 2)}`);
    r4cells.attr("fill-opacity", (d) => (on[3] ? 0.15 + 0.85 * (w[d.j] / d3.max(w)) : 0.4));
    links.attr("stroke-width", (x, j) => (on[4] ? 1 + w[j] * 9 : 1.5)).attr("stroke-opacity", 0.55);
    outT.text((k) => num(out[k], 2));

    [r1.g, r2.g, r3.g, r4, r5].forEach((g, i) => g.transition("qkv").duration(350).style("opacity", on[i] ? 1 : 0.18));
    [r1.texts, r2.texts, r3.texts, r4w, outT].forEach((t, i) => t.style("opacity", on[i] ? 1 : 0));

    const top = d3.maxIndex(w);
    const texts = [
      "Three learned matrices project every token vector into a query (what it looks for), a key (what it offers) and a value (what it passes on). Pick a query token above.",
      `The query of “${TOK[qi]}” is dotted with every key. Its “noun?” slot meets the keys' “noun” slot, and so on: a big score means a good match.`,
      "Divide by √d_k (here √3 ≈ 1.73) so scores don't grow with the vector size and push the softmax into a spike.",
      "Softmax turns the scaled scores into weights: all positive, summing to 1 across the row.",
      `The output is the weighted sum of the value vectors, mostly from “${TOK[top]}” (${Math.round(w[top] * 100)}%). This new vector is what “${TOK[qi]}” carries forward.`,
    ];
    setLines(explain, texts[stage], 58, 19);
  }

  const qBtns = buttons(controls, {
    label: "Query token",
    options: TOK.map((t, i) => ({ label: t, value: i })),
    value: qi,
    small: true,
    onChange: (v) => {
      qi = v;
      render();
    },
  });
  buttons(controls, {
    label: "Step",
    options: STAGES.map((s, i) => ({ label: `${i + 1} · ${s}`, value: i })),
    value: stage,
    small: true,
    onChange: (v) => {
      stage = v;
      render();
    },
  });
  tokLab.on("click", (e, d) => {
    qi = TOK.indexOf(d);
    qBtns.set(qi);
    render();
  });
  void xM;
  render();
}
