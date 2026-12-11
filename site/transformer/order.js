// "dog bites person" vs "person bites dog". Without positional information,
// self-attention sees the same set of vectors in both sentences, so "dog"
// comes out identical. Adding a position vector (learned or sinusoidal)
// breaks the symmetry. Real attention arithmetic on tiny illustrative vectors.
import { d3, svgIn, C, buttons } from "../shared/js/viz.js";
import { chip, vecColor, num, softmaxRow } from "./util.js";

const EMB = {
  dog: [0.8, -0.3, 0.5, 0.1],
  bites: [-0.2, 0.9, -0.4, 0.6],
  person: [0.3, 0.4, 0.9, -0.7],
};
const A = ["dog", "bites", "person"];
const B = ["person", "bites", "dog"];
const D = 4;

const LEARNED = [
  [0.5, 0.1, -0.6, 0.3],
  [-0.4, 0.6, 0.2, -0.5],
  [0.2, -0.7, 0.4, 0.6],
];
// PE(pos, 2i) = sin(pos / 10000^(2i/d)), PE(pos, 2i+1) = cos(same), d = 4.
const SINUS = [0, 1, 2].map((p) => [Math.sin(p), Math.cos(p), Math.sin(p / 100), Math.cos(p / 100)]);

const MODES = {
  none: { pos: [0, 1, 2].map(() => [0, 0, 0, 0]), rowLabel: "added: nothing", note: "No position: both sentences hand attention the same three vectors, so “dog” comes out identical. Who bit whom is lost." },
  learned: { pos: LEARNED, rowLabel: "added: learned", note: "Learned absolute: a trained table holds one vector per position, up to a fixed maximum length, added to each embedding." },
  sinus: { pos: SINUS, rowLabel: "added: sin / cos", note: "Sinusoidal: fixed sine and cosine waves at different frequencies. Nothing to learn, and every position gets its own pattern." },
};

function attendOut(words, pos, target) {
  const xs = words.map((w, i) => EMB[w].map((v, k) => v + pos[i][k]));
  const i = words.indexOf(target);
  const s = xs.map((x) => d3.sum(x, (v, k) => v * xs[i][k]) / Math.sqrt(D));
  const w = softmaxRow(s);
  return d3.range(D).map((k) => d3.sum(xs, (x, j) => w[j] * x[k]));
}

export function mountOrder() {
  const W = 900;
  const H = 380;
  const svg = svgIn("#order-viz", W, H, { label: "Two sentences with the same words in a different order, with and without positional information" });
  const controls = document.querySelector("#order-controls");

  const cx = [210, 340, 470];
  const cs = 18;
  const rowY = { pos: 56, a: 124, b: 224 };

  cx.forEach((x, i) => svg.append("text").attr("class", "viz-label").attr("x", x).attr("y", 30).attr("text-anchor", "middle").text(`position ${i}`));
  const posLabel = svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", rowY.pos + 13).style("font-size", "11px");
  const posCells = cx.map((x) =>
    svg
      .append("g")
      .attr("transform", `translate(${x - (D * cs) / 2},${rowY.pos})`)
      .selectAll("rect")
      .data(d3.range(D))
      .join("rect")
      .attr("x", (k) => k * cs)
      .attr("width", cs)
      .attr("height", cs)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1)
  );
  svg.append("line").attr("x1", 20).attr("x2", 540).attr("y1", 92).attr("y2", 92).attr("stroke", C.ink).attr("stroke-opacity", 0.2).attr("stroke-dasharray", "4 4");

  function sentenceRow(words, y, name) {
    svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", y + 5).text(`sentence ${name}`);
    svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", y + 40).style("font-size", "11px").text("embedding + position");
    return words.map((w, i) => {
      const c = chip(svg, w, { x: cx[i], y, w: 76, h: 28, size: 14 });
      if (w === "dog") c.select("rect").attr("stroke", C.orange).attr("stroke-width", 3);
      return svg
        .append("g")
        .attr("transform", `translate(${cx[i] - (D * cs) / 2},${y + 22})`)
        .selectAll("rect")
        .data(d3.range(D))
        .join("rect")
        .attr("x", (k) => k * cs)
        .attr("width", cs)
        .attr("height", cs)
        .attr("stroke", C.ink)
        .attr("stroke-width", 1);
    });
  }
  const aCells = sentenceRow(A, rowY.a, "A");
  const bCells = sentenceRow(B, rowY.b, "B");

  /* ---- right: the output for "dog" in each sentence ---- */
  const rx = 600;
  const ow = 46;
  svg.append("text").attr("class", "viz-label").attr("x", rx).attr("y", 30).text("“dog” after one attention layer");
  function outRow(y, name) {
    svg.append("text").attr("class", "viz-label").attr("x", rx).attr("y", y + 22).text(`in ${name}`);
    const g = svg.append("g").attr("transform", `translate(${rx + 60},${y})`);
    const rects = g
      .selectAll("rect")
      .data(d3.range(D))
      .join("rect")
      .attr("x", (k) => k * ow)
      .attr("width", ow)
      .attr("height", 34)
      .attr("stroke", C.ink)
      .attr("stroke-width", 2);
    const texts = g
      .selectAll("text")
      .data(d3.range(D))
      .join("text")
      .attr("class", "viz-mono")
      .attr("x", (k) => k * ow + ow / 2)
      .attr("y", 22)
      .attr("text-anchor", "middle")
      .style("font-size", "12px");
    return { rects, texts };
  }
  const outA = outRow(rowY.a - 6, "A");
  const outB = outRow(rowY.b - 6, "B");

  const verdict = svg.append("g").attr("transform", `translate(${rx},292)`);
  const vRect = verdict.append("rect").attr("width", 244).attr("height", 36).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const vText = verdict.append("text").attr("class", "viz-label").attr("x", 122).attr("y", 23).attr("text-anchor", "middle");

  const note = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 362).attr("text-anchor", "middle").style("font-size", "13px");

  function render(mode, dur = 350) {
    const m = MODES[mode];
    posLabel.text(m.rowLabel);
    posCells.forEach((sel, i) => sel.transition("order").duration(dur).attr("fill", (k) => vecColor(m.pos[i][k])));
    const paint = (words, cells) =>
      cells.forEach((sel, i) => sel.transition("order").duration(dur).attr("fill", (k) => vecColor(EMB[words[i]][k] + m.pos[i][k])));
    paint(A, aCells);
    paint(B, bCells);
    const oa = attendOut(A, m.pos, "dog");
    const ob = attendOut(B, m.pos, "dog");
    [
      [outA, oa],
      [outB, ob],
    ].forEach(([o, v]) => {
      o.rects.transition("order").duration(dur).attr("fill", (k) => vecColor(v[k]));
      o.texts.text((k) => num(v[k], 2));
    });
    const same = d3.max(oa, (v, k) => Math.abs(v - ob[k])) < 1e-9;
    vRect.transition("order").duration(dur).attr("fill", same ? C.salmon : C.mint);
    vText.text(same ? "identical: order is invisible" : "different: order now counts");
    note.text(m.note);
  }

  buttons(controls, {
    label: "Positional information",
    options: [
      { label: "None", value: "none" },
      { label: "Learned absolute", value: "learned" },
      { label: "Sinusoidal", value: "sinus" },
    ],
    value: "none",
    onChange: (v) => render(v),
  });
  render("none", 0);
}
