// Memory calculator: inference vs full finetuning (Adam) vs LoRA vs QLoRA,
// as stacked bars in decimal GB with 24 GB and 80 GB GPU markers.
// Reproduces the notes' 7B numbers: 14 GB BF16, 7 GB INT8, 3.5 GB INT4, 112 GB full FT.
import { d3, svgIn, C, slider, buttons } from "../shared/js/viz.js";
import { gb } from "./util.js";

const SIZES = [1, 3, 7, 13, 34, 70]; // billions of parameters
const PREC = { FP32: 4, BF16: 2, INT8: 1, INT4: 0.5 };
// Rank-8 LoRA on Q, K, V, O of a 32-block, d = 4096 model (7B-shaped):
// 32 × 4 × 8 × (4096 + 4096) = 8,388,608 trainable params ≈ 0.12% of 7B.
const ADAPTER_FRAC = (32 * 4 * 8 * (4096 + 4096)) / 7e9;

const SEG = {
  w: { label: "weights", color: C.peach },
  g: { label: "gradients", color: C.magenta },
  m: { label: "FP32 master weights", color: C.violet },
  o: { label: "Adam m + v", color: C.cyan },
  a: { label: "LoRA adapters (+ grads, Adam)", color: C.orange },
};

function rowsFor(N, prec) {
  const ad = N * ADAPTER_FRAC;
  return [
    {
      key: "inf",
      name: "Inference",
      sub: `weights only · ${prec}`,
      segs: [{ k: "w", bpp: PREC[prec], bytes: N * PREC[prec] }],
    },
    {
      key: "full",
      name: "Full finetune",
      sub: "Adam · mixed precision",
      segs: [
        { k: "w", bpp: 2, bytes: 2 * N },
        { k: "g", bpp: 2, bytes: 2 * N },
        { k: "m", bpp: 4, bytes: 4 * N },
        { k: "o", bpp: 8, bytes: 8 * N },
      ],
    },
    {
      key: "lora",
      name: "LoRA",
      sub: "frozen BF16 base",
      segs: [
        { k: "w", bpp: 2, bytes: 2 * N },
        { k: "a", bpp: null, bytes: 16 * ad },
      ],
    },
    {
      key: "qlora",
      name: "QLoRA",
      sub: "frozen 4-bit (NF4) base",
      segs: [
        { k: "w", bpp: 0.5, bytes: 0.5 * N },
        { k: "a", bpp: null, bytes: 16 * ad },
      ],
    },
  ].map((r) => ({ ...r, total: d3.sum(r.segs, (s) => s.bytes) }));
}

export function mountMemory() {
  const W = 1100;
  const H = 400;
  const svg = svgIn("#ft-mem", W, H, { label: "Memory needed to run or finetune a model, by method" });
  const m = { l: 200, r: 170, t: 92, b: 46 };
  const x = d3.scaleLinear().range([m.l, W - m.r]);
  const y = d3.scaleBand().domain(["inf", "full", "lora", "qlora"]).range([m.t, H - m.b]).padding(0.32);

  // hatch for the 4-bit base
  const pat = svg.append("defs").append("pattern").attr("id", "ft-mem-hatch").attr("patternUnits", "userSpaceOnUse").attr("width", 7).attr("height", 7).attr("patternTransform", "rotate(45)");
  pat.append("rect").attr("width", 7).attr("height", 7).attr("fill", C.peach);
  pat.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 7).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("opacity", 0.35);

  // legend
  const lg = svg.append("g").attr("transform", `translate(${m.l},22)`);
  let lx = 0;
  Object.values(SEG).forEach((s) => {
    lg.append("rect").attr("x", lx).attr("y", -10).attr("width", 13).attr("height", 13).attr("fill", s.color).attr("stroke", C.ink).attr("stroke-width", 1.5);
    lg.append("text").attr("class", "viz-text").attr("x", lx + 19).attr("y", 1).style("font-size", "12px").text(s.label);
    lx += 32 + s.label.length * 6.6;
  });

  const axisG = svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`);
  const gridG = svg.append("g").attr("class", "gridline");
  svg.append("text").attr("class", "viz-label").attr("x", (m.l + W - m.r) / 2).attr("y", H - 6).attr("text-anchor", "middle").text("memory (GB)");

  // GPU markers
  const gpus = [24, 80].map((v) => {
    const g = svg.append("g");
    g.append("line").attr("y1", m.t - 26).attr("y2", H - m.b).attr("stroke", C.ink).attr("stroke-opacity", 0.6).attr("stroke-width", 2).attr("stroke-dasharray", "6 4");
    g.append("text").attr("class", "viz-label halo").attr("y", m.t - 32).style("font-size", "11px").text(`${v} GB GPU`);
    return { v, g };
  });

  // rows
  const rowG = svg
    .append("g")
    .selectAll("g.row")
    .data(["inf", "full", "lora", "qlora"])
    .join("g")
    .attr("class", "row")
    .attr("transform", (k) => `translate(0,${y(k)})`);
  rowG.append("text").attr("class", "name viz-label").attr("x", m.l - 14).attr("y", y.bandwidth() / 2 - 2).attr("text-anchor", "end").style("font-size", "14px");
  rowG.append("text").attr("class", "sub viz-text").attr("x", m.l - 14).attr("y", y.bandwidth() / 2 + 15).attr("text-anchor", "end").style("font-size", "11.5px");
  rowG.append("g").attr("class", "segs");
  rowG.append("text").attr("class", "total halo").attr("y", y.bandwidth() / 2 - 1).style("font", "900 17px var(--font-heavy)").style("fill", C.ink);
  rowG.append("text").attr("class", "fit viz-text halo").attr("y", y.bandwidth() / 2 + 15).style("font-size", "11.5px");
  // GPU marker lines sit behind the bars; their labels stay on top
  gpus.forEach(({ g }) => g.lower());
  gridG.lower();

  let N = 7e9;
  let prec = "BF16";
  let mode = "full";
  const readout = document.querySelector("#ft-mem-readout");

  function draw(dur = 450) {
    const rows = rowsFor(N, prec);
    const max = d3.max(rows, (r) => r.total) / 1e9;
    x.domain([0, Math.max(90, max * 1.04)]).nice();
    axisG.transition().duration(dur).call(d3.axisBottom(x).ticks(8).tickFormat((v) => `${v}`));
    gridG
      .selectAll("line")
      .data(x.ticks(8).slice(1))
      .join("line")
      .attr("y1", m.t - 10)
      .attr("y2", H - m.b)
      .transition()
      .duration(dur)
      .attr("x1", (d) => x(d))
      .attr("x2", (d) => x(d));
    gpus.forEach(({ v, g }) => {
      g.select("line").transition().duration(dur).attr("x1", x(v)).attr("x2", x(v));
      g.select("text")
        .attr("text-anchor", v === 24 ? "end" : "start")
        .transition()
        .duration(dur)
        .attr("x", x(v) + (v === 24 ? -4 : 4));
    });

    rowG.each(function (key) {
      const r = rows.find((d) => d.key === key);
      const g = d3.select(this);
      g.transition("focus").duration(300).style("opacity", key === mode ? 1 : 0.42);
      g.select(".name").text(r.name);
      g.select(".sub").text(r.sub);
      let acc = 0;
      const segs = r.segs.map((s) => {
        const o = { ...s, x0: acc / 1e9, x1: (acc + s.bytes) / 1e9 };
        acc += s.bytes;
        return o;
      });
      const sg = g
        .select(".segs")
        .selectAll("g.seg")
        .data(segs, (d) => d.k)
        .join((enter) => {
          const e = enter.append("g").attr("class", "seg");
          e.append("rect").attr("height", y.bandwidth()).attr("x", m.l).attr("width", 0).attr("stroke", C.ink).attr("stroke-width", 2);
          e.append("text").attr("class", "viz-mono").attr("y", y.bandwidth() / 2 + 4).attr("text-anchor", "middle").style("font-size", "11.5px").style("font-weight", 600);
          return e;
        });
      sg.select("rect")
        .attr("fill", (d) => (d.k === "w" && (key === "qlora" || (key === "inf" && prec === "INT4")) ? "url(#ft-mem-hatch)" : SEG[d.k].color))
        .transition()
        .duration(dur)
        .attr("x", (d) => x(d.x0))
        .attr("width", (d) => Math.max(d.k === "a" ? 2.5 : 0, x(d.x1) - x(d.x0)));
      sg.select("text")
        .style("fill", (d) => (d.k === "m" ? C.white : C.ink))
        .text((d) => {
          const w = x(d.x1) - x(d.x0);
          if (d.bpp == null) return "";
          if (w > 92) return `${d.bpp} B/param`;
          if (w > 22) return `${d.bpp}`;
          return "";
        })
        .transition()
        .duration(dur)
        .attr("x", (d) => (x(d.x0) + x(d.x1)) / 2);

      const tx = x(r.total / 1e9) + 10;
      g.select(".total").text(`${r.key === "full" || r.key === "inf" ? "" : "≈ "}${gb(r.total)}`).transition().duration(dur).attr("x", tx);
      const fits = r.total / 1e9 <= 24 ? "fits one 24 GB GPU" : r.total / 1e9 <= 80 ? "fits one 80 GB GPU" : `needs ≥ ${Math.ceil(r.total / 1e9 / 80)} × 80 GB GPUs`;
      g.select(".fit")
        .text(fits)
        .style("fill", r.total / 1e9 <= 24 ? C.good : r.total / 1e9 <= 80 ? C.ink : C.rose)
        .style("font-weight", 700)
        .transition()
        .duration(dur)
        .attr("x", tx);
    });

    const n = `${N / 1e9}B`;
    const r = rows.find((d) => d.key === mode);
    const ad = N * ADAPTER_FRAC;
    const adM = `${(ad / 1e6).toFixed(ad < 1e7 ? 1 : 0)}M`;
    const msg = {
      inf: `<b>Inference</b>: <span class="mono">${n} × ${PREC[prec]} bytes (${prec}) = ${gb(r.total)}</span> of weights, plus the KV cache and runtime overhead (often 10–20%+).`,
      full: `<b>Full finetuning</b>: <span class="mono">${n} × (2 + 2 + 4 + 8) bytes = ${gb(r.total)}</span> before activations. ${r.total / 1e9 > 80 ? "That means multiple GPUs." : ""}`,
      lora: `<b>LoRA</b>: <span class="mono">${n} × 2 bytes</span> frozen (no gradients, no optimizer states) + <span class="mono">~${adM} adapter params × 16 bytes</span> ≈ ${gb(r.total)}.`,
      qlora: `<b>QLoRA</b>: <span class="mono">${n} × 0.5 bytes</span> (4-bit base) + <span class="mono">~${adM} adapter params × 16 bytes</span> ≈ ${gb(r.total)}, leaving room for activations.`,
    }[mode];
    readout.innerHTML = msg;
  }

  const ctr = document.querySelector("#ft-mem-controls");
  slider(ctr, {
    label: "Model size",
    min: 0,
    max: SIZES.length - 1,
    value: SIZES.indexOf(7),
    format: (i) => `${SIZES[i]}B params`,
    onInput: (i) => {
      N = SIZES[i] * 1e9;
      draw();
    },
  });
  buttons(ctr, {
    label: "Inference precision",
    options: Object.keys(PREC).map((p) => ({ value: p, label: p })),
    value: prec,
    small: true,
    onChange: (p) => {
      prec = p;
      mode = "inf";
      modeBtns.set("inf");
      draw();
    },
  });
  const modeBtns = buttons(ctr, {
    label: "Highlight",
    options: [
      { value: "inf", label: "Inference" },
      { value: "full", label: "Full FT" },
      { value: "lora", label: "LoRA" },
      { value: "qlora", label: "QLoRA" },
    ],
    value: mode,
    small: true,
    onChange: (v) => {
      mode = v;
      draw(250);
    },
  });

  // clicking a row highlights it too
  rowG.style("cursor", "pointer").on("click", (e, k) => {
    mode = k;
    modeBtns.set(k);
    draw(250);
  });

  draw(0);
}
