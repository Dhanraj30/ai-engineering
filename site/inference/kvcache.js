// KV-cache calculator. The formula with live numbers, the query-head to
// K/V-head sharing for MHA / GQA / MQA, three size tiles, and one GPU's
// memory split into weights, KV cache and what is left.
import { d3, svgIn, C, slider, buttons } from "../shared/js/viz.js";
import { hatchPattern, kvBytes } from "./util.js";

const GiB = 2 ** 30;
const PRESETS = {
  llama2: { label: "Llama 2 7B", params: 7, layers: 32, qHeads: 32, headDim: 128, attn: "mha" },
  llama3: { label: "Llama 3 8B", params: 8, layers: 32, qHeads: 32, headDim: 128, attn: "gqa" },
};
const ATTN = {
  mha: { label: "MHA", kv: 32, note: "multi-head: every query head has its own K/V head" },
  gqa: { label: "GQA", kv: 8, note: "grouped-query: each group of 4 query heads shares one K/V head" },
  mqa: { label: "MQA", kv: 1, note: "multi-query: all 32 query heads share a single K/V head" },
};
const SEQS = [512, 1024, 2048, 4096, 8192, 16384, 32768];
const GPUS = [
  { value: 24, label: "24 GB" },
  { value: 48, label: "48 GB" },
  { value: 80, label: "80 GB" },
];

export function mountKV() {
  const W = 1100;
  const H = 500;
  const svg = svgIn("#kv-viz", W, H, { label: "KV cache size calculator and GPU memory budget" });
  const over = hatchPattern(svg, "kv-over", { bg: "#ffd9dc", line: C.red, width: 2.5 });

  let preset = "llama2";
  let attn = "mha";
  let seqI = 3;
  let batch = 16;
  let gpu = 80;

  /* ---- formula ---- */
  const formula = svg.append("text").attr("class", "viz-mono").attr("x", W / 2).attr("y", 36).attr("text-anchor", "middle").style("font-size", "17px");

  /* ---- head sharing ---- */
  const qx = (i) => 250 + i * 22;
  const qY = 86;
  const kvY = 158;
  const sq = 16;
  svg.append("text").attr("class", "viz-label").attr("x", 40).attr("y", qY + 13).text("query heads");
  const kvLab = svg.append("text").attr("class", "viz-label").attr("x", 40).attr("y", kvY + 15);
  svg.append("text").attr("class", "viz-text").attr("x", 40).attr("y", kvY + 33).style("font-size", "12px").text("each stores K and V");
  const linkG = svg.append("g");
  svg
    .append("g")
    .selectAll("rect")
    .data(d3.range(32))
    .join("rect")
    .attr("x", (i) => qx(i))
    .attr("y", qY)
    .attr("width", sq)
    .attr("height", sq)
    .attr("fill", C.peach)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5);
  const kvG = svg.append("g");
  const attnNote = svg.append("text").attr("class", "viz-text").attr("x", qx(31) + sq).attr("y", kvY + 46).attr("text-anchor", "end").style("font-size", "13px").style("font-style", "italic");

  /* ---- size tiles ---- */
  const tileY = 226;
  const tiles = [0, 1, 2].map((i) => {
    const g = svg.append("g").attr("transform", `translate(${40 + i * 345},${tileY})`);
    g.append("rect").attr("width", 325).attr("height", 70).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    const big = g.append("text").attr("x", 16).attr("y", 38).style("font", "900 26px var(--font-heavy)").style("fill", C.ink);
    const cap = g.append("text").attr("class", "viz-text").attr("x", 16).attr("y", 58).style("font-size", "12.5px");
    return { g, big, cap };
  });
  [0, 1].forEach((i) =>
    svg
      .append("text")
      .attr("class", "viz-label")
      .attr("x", 40 + i * 345 + 335)
      .attr("y", tileY + 41)
      .attr("text-anchor", "middle")
      .style("font-size", "16px")
      .text("×")
  );

  /* ---- GPU memory bar ---- */
  const bx0 = 40;
  const bx1 = 1060;
  const barY = 368;
  const barH = 46;
  svg.append("text").attr("class", "viz-label").attr("x", bx0).attr("y", barY - 34).text("one GPU's memory");
  const capT = svg.append("text").attr("class", "viz-label").attr("x", bx1).attr("y", barY - 34).attr("text-anchor", "end");
  svg.append("rect").attr("x", bx0).attr("y", barY).attr("width", bx1 - bx0).attr("height", barH).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  const wRect = svg.append("rect").attr("y", barY).attr("height", barH).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2);
  const kvRect = svg.append("rect").attr("y", barY).attr("height", barH).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2);
  const overRect = svg.append("rect").attr("y", barY).attr("height", barH).attr("fill", over).attr("stroke", C.red).attr("stroke-width", 2);
  const seqLines = svg.append("g");
  const gpuLine = svg.append("line").attr("y1", barY - 12).attr("y2", barY + barH + 12).attr("stroke", C.ink).attr("stroke-width", 4);
  const wT = svg.append("text").attr("class", "viz-label").attr("y", barY + barH / 2 + 5).attr("text-anchor", "middle");
  // halo in the segment's own colour masks the sequence dividers behind the label
  const kvT = svg.append("text").attr("class", "viz-label halo").attr("y", barY + barH / 2 + 5).attr("text-anchor", "middle").style("stroke", C.orange).style("stroke-width", "8px");
  const freeT = svg.append("text").attr("class", "viz-label").attr("y", barY + barH / 2 + 5).attr("text-anchor", "middle");
  const overT = svg.append("text").attr("class", "viz-label halo").attr("y", barY - 10).attr("text-anchor", "end").style("fill", C.rose);
  const sumT = svg.append("text").attr("class", "viz-text").attr("x", bx0).attr("y", barY + barH + 36).style("font-size", "14px");
  const fitT = svg.append("text").attr("class", "viz-text").attr("x", bx1).attr("y", barY + barH + 36).attr("text-anchor", "end").style("font-size", "14px").style("font-weight", 700);

  function draw(dur = 450) {
    const P = PRESETS[preset];
    const kv = ATTN[attn].kv;
    const seq = SEQS[seqI];
    const perTok = 2 * P.layers * kv * P.headDim * 2;
    const perSeq = perTok * seq;
    const kvAll = perSeq * batch;
    const weights = P.params * 2 * GiB; // FP16: about 2 bytes per parameter
    const cap = gpu * GiB;
    const total = weights + kvAll;

    formula.html(
      `2 × ${P.layers} layers × <tspan style="fill:${C.coral};font-weight:700">${kv} KV heads</tspan> × ${P.headDim} dims × 2 B = <tspan style="font-weight:700">${kvBytes(perTok)}</tspan> per token`
    );

    /* heads */
    const group = 32 / kv;
    const kvx = (j) => (qx(j * group) + qx((j + 1) * group - 1)) / 2 + sq / 2;
    kvLab.text(`K/V heads (${kv})`);
    const heads = kvG
      .selectAll("g")
      .data(d3.range(kv), (d) => d)
      .join(
        (enter) => {
          const g = enter.append("g").attr("transform", (j) => `translate(${kvx(j)},${kvY})`).style("opacity", 0);
          g.append("rect").attr("x", -11).attr("width", 22).attr("height", 22).attr("fill", C.salmon).attr("stroke", C.ink).attr("stroke-width", 1.5);
          g.append("line").attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 22).attr("stroke", C.ink).attr("stroke-width", 1);
          return g;
        },
        (update) => update,
        (exit) => exit.transition().duration(dur).style("opacity", 0).remove()
      );
    heads
      .transition()
      .duration(dur)
      .attr("transform", (j) => `translate(${kvx(j)},${kvY})`)
      .style("opacity", 1);
    linkG
      .selectAll("line")
      .data(d3.range(32))
      .join("line")
      .attr("stroke", C.ink)
      .attr("stroke-opacity", 0.45)
      .attr("stroke-width", 1.2)
      .attr("x1", (i) => qx(i) + sq / 2)
      .attr("y1", qY + sq)
      .attr("y2", kvY)
      .transition()
      .duration(dur)
      .attr("x2", (i) => kvx(Math.floor(i / group)));
    attnNote.text(`${ATTN[attn].note}${kv < 32 ? ` → cache ${32 / kv}× smaller than MHA` : ""}`);

    /* tiles */
    tiles[0].big.text(kvBytes(perTok));
    tiles[0].cap.text("per token, all layers");
    tiles[1].big.text(kvBytes(perSeq));
    tiles[1].cap.text(`one sequence of ${d3.format(",")(seq)} tokens`);
    tiles[2].big.text(kvBytes(kvAll)).style("fill", kvAll > weights ? C.rose : C.ink);
    tiles[2].cap.text(`batch of ${batch} sequence${batch > 1 ? "s" : ""}${kvAll > weights ? ": more than the weights" : ""}`);

    /* bar */
    const x = d3.scaleLinear().domain([0, Math.max(cap, total)]).range([bx0, bx1]);
    const fits = total <= cap;
    const kvEnd = Math.min(total, cap);
    wRect.transition().duration(dur).attr("x", x(0)).attr("width", Math.max(0, x(Math.min(weights, cap)) - x(0)));
    kvRect
      .transition()
      .duration(dur)
      .attr("x", x(Math.min(weights, cap)))
      .attr("width", Math.max(0, x(kvEnd) - x(Math.min(weights, cap))));
    overRect
      .transition()
      .duration(dur)
      .attr("x", x(cap))
      .attr("width", fits ? 0 : x(total) - x(cap))
      .style("opacity", fits ? 0 : 1);
    gpuLine.transition().duration(dur).attr("x1", x(cap)).attr("x2", x(cap));
    capT.text(`${gpu} GB GPU (illustrative)`);

    // thin dividers between sequences in the cache
    const step = x(weights + perSeq) - x(weights);
    seqLines
      .selectAll("line")
      .data(step > 5 ? d3.range(1, batch) : [])
      .join("line")
      .attr("y1", barY + 4)
      .attr("y2", barY + barH - 4)
      .attr("stroke", C.ink)
      .attr("stroke-opacity", 0.5)
      .transition()
      .duration(dur)
      .attr("x1", (i) => x(weights + i * perSeq))
      .attr("x2", (i) => x(weights + i * perSeq));

    const label = (sel, a, b, s, minW) => {
      const wpx = x(b) - x(a);
      sel
        .transition()
        .duration(dur)
        .attr("x", (x(a) + x(b)) / 2)
        .style("opacity", wpx >= minW ? 1 : 0);
      sel.text(s);
    };
    label(wT, 0, Math.min(weights, cap), `weights ${kvBytes(weights)}`, 150);
    label(kvT, Math.min(weights, cap), kvEnd, `KV cache ${kvBytes(kvAll)}`, 160);
    label(freeT, Math.min(total, cap), cap, `free ${kvBytes(Math.max(0, cap - total))}`, 110);
    overT
      .transition()
      .duration(dur)
      .attr("x", bx1)
      .style("opacity", fits ? 0 : 1);
    overT.text(`does not fit: ${kvBytes(total - cap)} over`);

    sumT.text(`weights ${kvBytes(weights)} + KV cache ${kvBytes(kvAll)} = ${kvBytes(total)} of ${gpu} GB`);
    const maxSeqs = Math.max(0, Math.floor((cap - weights) / perSeq));
    fitT.text(`fits at most ${d3.format(",")(maxSeqs)} sequence${maxSeqs === 1 ? "" : "s"} of ${d3.format(",")(seq)} tokens`).style("fill", fits ? C.good : C.rose);
  }

  const ctr = document.querySelector("#kv-controls");
  let attnBtns;
  buttons(ctr, {
    label: "Preset",
    value: preset,
    small: true,
    options: Object.entries(PRESETS).map(([value, p]) => ({ value, label: p.label })),
    onChange: (v) => {
      preset = v;
      attn = PRESETS[v].attn;
      attnBtns.set(attn);
      draw();
    },
  });
  attnBtns = buttons(ctr, {
    label: "Attention",
    value: attn,
    small: true,
    options: Object.entries(ATTN).map(([value, a]) => ({ value, label: a.label })),
    onChange: (v) => ((attn = v), draw()),
  });
  slider(ctr, {
    label: "Sequence length",
    min: 0,
    max: SEQS.length - 1,
    value: seqI,
    format: (i) => d3.format(",")(SEQS[i]),
    onInput: (v) => ((seqI = v), draw()),
  });
  slider(ctr, {
    label: "Batch",
    min: 1,
    max: 64,
    value: batch,
    onInput: (v) => ((batch = v), draw()),
  });
  buttons(ctr, { label: "GPU memory", value: gpu, small: true, options: GPUS, onChange: (v) => ((gpu = v), draw()) });
  draw(0);
}
