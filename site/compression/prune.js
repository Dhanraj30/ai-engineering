// Pruning: a weight-matrix heat map with a sparsity slider.
// Unstructured zeroes the smallest individual weights (scattered holes, same
// shape); structured removes the lowest-norm rows (the matrix shrinks);
// 2:4 keeps the two largest of every four consecutive weights (fixed 50%).
// Right: illustrative quality-vs-sparsity curves with the current setting marked.
import { d3, svgIn, C, slider, buttons, rng } from "../shared/js/viz.js";
import { normalFrom } from "./util.js";

const R = 16;
const K = 32;
const CS = 14;

// Illustrative shapes: unstructured holds up longer than structured.
const logistic = (c, k) => (s) => 1 - 0.92 / (1 + Math.exp(-(s - c) * k));
const norm = (f) => (s) => f(s) / f(0);
const Q = {
  unstructured: norm(logistic(0.74, 13)),
  structured: norm(logistic(0.42, 9)),
};
const Q24 = 0.88; // illustrative point for 2:4 at 50%

const MODE = {
  unstructured: { color: C.magenta, label: "unstructured" },
  structured: { color: C.sky, label: "structured (rows)" },
  semi: { color: C.orange, label: "2:4 semi-structured" },
};

export function mountPrune() {
  const W = 1100;
  const H = 440;
  const svg = svgIn("#cmp-prune", W, H, { label: "Pruning a weight matrix: unstructured, structured and 2:4 sparsity" });
  const rand = rng(31);
  const normal = normalFrom(rand);
  const rowScale = d3.range(R).map(() => 0.3 + rand() * 1.1);
  const cells = d3.range(R * K).map((i) => {
    const r = Math.floor(i / K);
    const c = i % K;
    return { i, r, c, v: normal() * rowScale[r] };
  });
  // shade by magnitude percentile so the whole range is visible
  const ranked = [...cells].sort((a, b) => Math.abs(a.v) - Math.abs(b.v));
  ranked.forEach((d, k) => (d.t = k / (ranked.length - 1)));
  const fill = (d) => (d.t < 0.5 ? d3.interpolateRgb("#fde4f1", C.pink)(d.t * 2) : d3.interpolateRgb(C.pink, C.magenta)((d.t - 0.5) * 2));
  const rowNorm = d3.range(R).map((r) => Math.hypot(...cells.filter((d) => d.r === r).map((d) => d.v)));
  const rowOrder = d3.range(R).sort((a, b) => rowNorm[a] - rowNorm[b]); // weakest first
  const magOrder = [...cells].sort((a, b) => Math.abs(a.v) - Math.abs(b.v)).map((d) => d.i);
  const magRank = new Array(R * K);
  magOrder.forEach((idx, rank) => (magRank[idx] = rank));
  // 2:4: within each group of 4 in a row, rank by magnitude
  const keep24 = new Set();
  for (let r = 0; r < R; r++)
    for (let g = 0; g < K / 4; g++) {
      const grp = d3.range(4).map((j) => cells[r * K + g * 4 + j]);
      grp
        .sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
        .slice(0, 2)
        .forEach((d) => keep24.add(d.i));
    }

  /* ---- matrix ---- */
  const mx = 40;
  const my = 62;
  const title = svg.append("text").attr("class", "viz-label").attr("x", mx).attr("y", 30);
  const sub = svg.append("text").attr("class", "viz-text").attr("x", mx).attr("y", 48).style("font-size", "12px");
  const grid = svg.append("g");
  const rects = grid
    .selectAll("rect")
    .data(cells)
    .join("rect")
    .attr("x", (d) => mx + d.c * CS)
    .attr("y", (d) => my + d.r * CS)
    .attr("width", CS)
    .attr("height", CS)
    .attr("fill", fill)
    .attr("stroke", C.white)
    .attr("stroke-width", 1);
  // 2:4 group separators
  const seps = svg
    .append("g")
    .selectAll("line")
    .data(d3.range(1, K / 4))
    .join("line")
    .attr("x1", (g) => mx + g * 4 * CS)
    .attr("x2", (g) => mx + g * 4 * CS)
    .attr("y1", my)
    .attr("stroke", C.orange)
    .attr("stroke-width", 2)
    .style("opacity", 0);
  const frame = svg.append("rect").attr("x", mx).attr("y", my).attr("width", K * CS).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 3);
  const shapeT = svg.append("text").attr("class", "viz-mono").attr("x", mx + K * CS + 10).style("font-size", "12px").style("font-weight", 600);

  /* ---- readouts ---- */
  const ry = 330;
  const stat = (x, label) => {
    svg.append("text").attr("class", "viz-label").attr("x", x).attr("y", ry).style("font-size", "11px").text(label);
    return svg.append("text").attr("x", x).attr("y", ry + 30).style("font", "900 26px var(--font-heavy)").style("fill", C.ink);
  };
  const vZeros = stat(mx, "weights removed");
  const vWork = stat(mx + 190, "dense matmul work");
  const verdict1 = svg.append("text").attr("class", "viz-text").attr("x", mx).attr("y", ry + 62).style("font-size", "12.5px").style("font-weight", 700);
  const verdict2 = svg.append("text").attr("class", "viz-text").attr("x", mx).attr("y", ry + 80).style("font-size", "12.5px");

  /* ---- quality curve ---- */
  const cx0 = 610;
  const cx1 = 1060;
  const cy0 = 300;
  const cy1 = 70;
  const x = d3.scaleLinear().domain([0, 0.9]).range([cx0, cx1]);
  const y = d3.scaleLinear().domain([0, 1]).range([cy0, cy1]);
  svg.append("text").attr("class", "viz-label").attr("x", cx0).attr("y", 30).text("quality retained · illustrative");
  svg.append("text").attr("class", "viz-text").attr("x", cx0).attr("y", 48).style("font-size", "12px").text("without recovery finetuning; shapes, not measurements");
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${cy0})`)
    .call(d3.axisBottom(x).tickValues([0, 0.2, 0.4, 0.6, 0.8]).tickFormat((v) => `${Math.round(v * 100)}%`));
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(${cx0},0)`)
    .call(d3.axisLeft(y).ticks(5).tickFormat((v) => `${Math.round(v * 100)}%`));
  svg.append("text").attr("class", "viz-label").attr("x", (cx0 + cx1) / 2).attr("y", cy0 + 36).attr("text-anchor", "middle").style("font-size", "11px").text("sparsity (share of weights removed)");
  const curves = {};
  ["unstructured", "structured"].forEach((k) => {
    const pts = d3.range(0, 0.9001, 0.01).map((s) => [x(s), y(Q[k](s))]);
    curves[k] = svg.append("path").attr("d", d3.line()(pts)).attr("fill", "none").attr("stroke", MODE[k].color).attr("stroke-width", 3);
  });
  const p24 = svg
    .append("rect")
    .attr("x", x(0.5) - 7)
    .attr("y", y(Q24) - 7)
    .attr("width", 14)
    .attr("height", 14)
    .attr("transform", `rotate(45 ${x(0.5)} ${y(Q24)})`)
    .attr("fill", MODE.semi.color)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2);
  // legend
  const lg = svg.append("g").attr("transform", `translate(${cx0 + 14},${cy0 + 62})`);
  Object.entries(MODE).forEach(([k, m], i) => {
    const gx = [0, 140, 290][i];
    if (k === "semi") lg.append("rect").attr("x", gx).attr("y", -9).attr("width", 10).attr("height", 10).attr("transform", `rotate(45 ${gx + 5} -4)`).attr("fill", m.color).attr("stroke", C.ink).attr("stroke-width", 1.5);
    else lg.append("line").attr("x1", gx - 4).attr("x2", gx + 16).attr("y1", -4).attr("y2", -4).attr("stroke", m.color).attr("stroke-width", 3);
    lg.append("text").attr("class", "viz-text").attr("x", gx + 22).attr("y", 0).style("font-size", "12px").text(m.label);
  });
  const marker = svg.append("circle").attr("r", 8).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 3);
  const vline = svg.append("line").attr("y1", cy1).attr("y2", cy0).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-dasharray", "4 4");
  const mLabel = svg.append("text").attr("class", "viz-mono halo").style("font-size", "12px").style("font-weight", 600);

  let mode = "unstructured";
  let sparsity = 0.5;

  function draw(dur = 500) {
    // structured removes whole rows, so the real share moves in steps of 1/16
    const s = mode === "semi" ? 0.5 : mode === "structured" ? Math.round(sparsity * R) / R : sparsity;
    let pruned;
    let kept = R;
    let rowPos = d3.range(R);
    if (mode === "unstructured") {
      const n = Math.round(s * R * K);
      pruned = (d) => magRank[d.i] < n;
    } else if (mode === "structured") {
      const n = Math.round(s * R);
      const gone = new Set(rowOrder.slice(0, n));
      pruned = (d) => gone.has(d.r);
      kept = R - n;
      let k = 0;
      rowPos = d3.range(R).map((r) => (gone.has(r) ? -1 : k++));
    } else {
      pruned = (d) => !keep24.has(d.i);
    }
    const struct = mode === "structured";

    rects
      .transition("prune")
      .duration(dur)
      .attr("fill", (d) => (pruned(d) ? (struct ? C.salmon : C.white) : fill(d)))
      .attr("stroke", (d) => (pruned(d) && !struct ? C.stone : C.white))
      .style("opacity", (d) => (struct && pruned(d) ? 0 : 1))
      .attr("y", (d) => my + (struct && rowPos[d.r] >= 0 ? rowPos[d.r] : d.r) * CS);
    frame.transition("prune").duration(dur).attr("height", kept * CS);
    seps.attr("y2", my + R * CS).transition("prune").duration(dur).style("opacity", mode === "semi" ? 0.9 : 0);
    shapeT.transition("prune").duration(dur).attr("y", my + (kept * CS) / 2 + 4);
    shapeT.text(struct ? `${kept} × ${K}` : `${R} × ${K}`);

    title.text(`weight matrix · ${R} × ${K} = ${R * K} weights`);
    sub.text(
      mode === "unstructured"
        ? "the smallest-magnitude weights anywhere become zero"
        : mode === "structured"
          ? "whole rows with the smallest norms are removed; the rest pack together"
          : "in every group of four (orange lines), the two smallest become zero"
    );

    vZeros.text(`${Math.round(s * 100)}%`);
    const work = struct ? kept / R : 1;
    vWork.text(`${Math.round(work * 100)}%`).style("fill", work < 1 ? C.good : C.ink);
    if (mode === "unstructured") {
      verdict1.text("Same 16 × 32 shape: a dense kernel still multiplies every zero.").style("fill", C.rose);
      verdict2.text("Faster only with sparse formats and kernels, usually at high sparsity.");
    } else if (mode === "structured") {
      verdict1.text(`${R - kept} rows gone: a genuinely smaller ${kept} × ${K} dense matrix that any hardware runs faster.`).style("fill", C.good);
      verdict2.text("The cost: whole units go, so quality falls sooner.");
    } else {
      verdict1.text("Stored as 16 × 16 values plus 2-bit position indices.").style("fill", C.ink);
      verdict2.text("Sparse tensor cores (NVIDIA Ampere and later) can skip the zeros; elsewhere, no gain.");
    }

    curves.unstructured.transition().duration(250).style("opacity", mode === "unstructured" ? 1 : 0.3);
    curves.structured.transition().duration(250).style("opacity", mode === "structured" ? 1 : 0.3);
    p24.transition().duration(250).style("opacity", mode === "semi" ? 1 : 0.35);
    const q = mode === "semi" ? Q24 : Q[mode](s);
    marker
      .transition("m")
      .duration(dur)
      .attr("cx", x(s))
      .attr("cy", y(q))
      .attr("r", mode === "semi" ? 14 : 8)
      .attr("fill", mode === "semi" ? "none" : C.white)
      .attr("stroke", mode === "semi" ? C.ink : MODE[mode].color);
    vline.transition("m").duration(dur).attr("x1", x(s)).attr("x2", x(s));
    const right = x(s) > cx1 - 150;
    mLabel
      .text(`${Math.round(q * 100)}% quality`)
      .attr("text-anchor", right ? "end" : "start")
      .transition("m")
      .duration(dur)
      .attr("x", x(s) + (right ? -14 : 14))
      .attr("y", y(q) - 12);
  }

  const ctr = document.querySelector("#cmp-prune-controls");
  let saved = sparsity;
  const sl = slider(ctr, {
    label: "Sparsity",
    min: 0,
    max: 90,
    step: 5,
    value: 50,
    format: (v) => `${v}% removed`,
    onInput: (v) => {
      sparsity = v / 100;
      draw(300);
    },
  });
  buttons(ctr, {
    label: "What to remove",
    options: [
      { value: "unstructured", label: "Unstructured" },
      { value: "structured", label: "Structured (rows)" },
      { value: "semi", label: "2:4" },
    ],
    value: mode,
    small: true,
    onChange: (v) => {
      if (v === "semi" && mode !== "semi") {
        saved = sparsity;
        sl.set(50);
      } else if (v !== "semi" && mode === "semi") {
        sparsity = saved;
        sl.set(Math.round(saved * 100));
      }
      mode = v;
      sl.input.disabled = v === "semi";
      sl.el.style.opacity = v === "semi" ? 0.5 : 1;
      draw();
    },
  });
  draw(0);
}
