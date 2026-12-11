// Quantisation in practice.
// Left: the notes' 7B weight memory at FP32 / FP16 / INT8 / INT4.
// Right: one decode step at batch size 1. With a native low-bit kernel the GPU
// reads the small weights and unpacks them in registers; without one, it
// dequantises each layer to an FP16 copy first, and the extra memory traffic
// can make the "smaller" model slower than plain FP16. Ceiling = bandwidth ÷
// bytes moved (the notes' back-of-envelope rule, ~2 TB/s).
import { d3, svgIn, C, buttons } from "../shared/js/viz.js";
import { arrowMarker } from "./util.js";

const PARAMS = 7e9;
const BW = 2e12; // bytes/s
const PREC = [
  { key: "FP32", bpp: 4 },
  { key: "FP16", bpp: 2 },
  { key: "INT8", bpp: 1 },
  { key: "INT4", bpp: 0.5 },
];
const GB = (b) => b / 1e9;
const fmtGB = (g) => `${+g.toFixed(1)} GB`;
const tokS = (bytes) => BW / bytes;
const round10 = (v) => Math.round(v / 10) * 10;

export function mountQuant() {
  const W = 1100;
  const H = 410;
  const svg = svgIn("#cmp-quant", W, H, { label: "Weight memory of a 7B model by precision, and bytes moved per token with and without a native low-bit kernel" });
  const arrow = arrowMarker(svg, "cmp-q-arrow", C.ink, 6);
  const arrowRose = arrowMarker(svg, "cmp-q-arrow-rose", C.rose, 6);

  /* ===== left: weight memory ===== */
  const LX = 24;
  const bx0 = 142;
  const xm = d3.scaleLinear().domain([0, 30]).range([bx0, 430]);
  svg.append("text").attr("class", "viz-label").attr("x", LX).attr("y", 30).text("7B parameters · weight memory");
  const rowY = (i) => 52 + i * 62;
  const rows = svg
    .append("g")
    .selectAll("g")
    .data(PREC)
    .join("g")
    .attr("transform", (d, i) => `translate(0,${rowY(i)})`)
    .style("cursor", "pointer");
  rows.append("rect").attr("x", LX - 6).attr("y", -6).attr("width", 480).attr("height", 50).attr("fill", "transparent");
  rows.append("text").attr("class", "viz-label").attr("x", LX).attr("y", 18).style("font-size", "15px").text((d) => d.key);
  rows
    .append("text")
    .attr("class", "viz-text")
    .attr("x", LX)
    .attr("y", 35)
    .style("font-size", "11.5px")
    .text((d) => `${d.bpp} byte${d.bpp === 1 ? "" : "s"} / param`);
  const memBars = rows
    .append("rect")
    .attr("x", bx0)
    .attr("y", 2)
    .attr("height", 34)
    .attr("width", (d) => xm(GB(PARAMS * d.bpp)) - bx0)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2);
  rows
    .append("text")
    .attr("x", (d) => xm(GB(PARAMS * d.bpp)) + 10)
    .attr("y", 25)
    .style("font", "900 17px var(--font-heavy)")
    .style("fill", C.ink)
    .text((d) => fmtGB(GB(PARAMS * d.bpp)));
  svg.append("text").attr("class", "viz-text").attr("x", LX).attr("y", 312).style("font-size", "12px").text("Weights only. The KV cache, runtime overhead and");
  svg.append("text").attr("class", "viz-text").attr("x", LX).attr("y", 328).style("font-size", "12px").text("quantisation metadata (scale factors) come on top.");
  svg.append("line").attr("x1", 515).attr("x2", 515).attr("y1", 20).attr("y2", 390).attr("stroke", C.stone).attr("stroke-width", 2);

  /* ===== right: one decode step ===== */
  const RX = 548;
  svg.append("text").attr("class", "viz-label").attr("x", RX).attr("y", 30).text("one decode step · batch size 1 · ~2 TB/s");

  const box = (x, y, w, h, fill) => {
    const g = svg.append("g");
    const r = g.append("rect").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
    const t1 = g.append("text").attr("class", "viz-label").attr("x", x + w / 2).attr("y", y + h / 2 - 3).attr("text-anchor", "middle").style("font-size", "11.5px");
    const t2 = g.append("text").attr("class", "viz-mono").attr("x", x + w / 2).attr("y", y + h / 2 + 14).attr("text-anchor", "middle").style("font-size", "11.5px");
    return { g, r, t1, t2 };
  };
  // top row: memory → kernel; bottom row: the dequantise detour
  const M = box(RX, 50, 150, 58, C.peach);
  const K = box(910, 50, 160, 58, C.banana);
  const D = box(620, 150, 130, 50, C.white);
  const P = box(800, 150, 140, 50, C.salmon);
  M.t1.text("GPU memory");
  D.t1.text("dequantise");
  P.t1.text("FP16 copy");
  P.t2.text("in memory");

  const link = (d, label, lx, ly, anchor = "middle") => {
    const g = svg.append("g");
    const p = g.append("path").attr("d", d).attr("fill", "none").attr("stroke-width", 2.5);
    const t = g.append("text").attr("class", "viz-mono halo").attr("x", lx).attr("y", ly).attr("text-anchor", anchor).style("font-size", "11.5px").style("font-weight", 600).text(label);
    return { g, p, t };
  };
  const direct = link(`M${RX + 150},79 H${905}`, "", (RX + 150 + 905) / 2, 71);
  const toD = link(`M${RX + 100},108 C${RX + 100},140 ${605},175 ${616},175`, "", RX + 96, 140, "end");
  const toP = link(`M750,175 H${795}`, "", 775, 142);
  const toK = link(`M940,175 C980,175 990,140 990,113`, "", 996, 150, "start");
  const skipped = svg.append("text").attr("class", "viz-text").attr("x", 780).attr("y", 222).attr("text-anchor", "middle").style("font-size", "11.5px").style("font-style", "italic");

  // stacked bar: bytes moved per token
  const xb = d3.scaleLinear().domain([0, 36]).range([RX, 1060]);
  svg.append("text").attr("class", "viz-label").attr("x", RX).attr("y", 240).text("bytes moved per generated token");
  svg.append("g").attr("class", "axis").attr("transform", "translate(0,298)").call(d3.axisBottom(xb).ticks(6).tickFormat((v) => `${v} GB`));
  const SEG = [
    { k: "read", label: "read weights", color: C.peach },
    { k: "write", label: "write FP16 copy", color: C.salmon },
    { k: "reread", label: "read copy back", color: C.rose },
  ];
  const segs = svg
    .append("g")
    .selectAll("g")
    .data(SEG)
    .join("g");
  segs.append("rect").attr("y", 262).attr("height", 30).attr("x", RX).attr("width", 0).attr("fill", (d) => d.color).attr("stroke", C.ink).attr("stroke-width", 2);
  segs.append("text").attr("class", "viz-mono").attr("y", 281).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", 600);
  const ref = svg.append("g");
  ref.append("line").attr("x1", xb(14)).attr("x2", xb(14)).attr("y1", 258).attr("y2", 298).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "5 4");
  ref.append("text").attr("class", "viz-text halo").attr("x", xb(14) + 5).attr("y", 256).style("font-size", "11px").style("font-weight", 700).text("FP16 reads 14 GB");

  // big numbers
  const big = (x, label) => {
    svg.append("text").attr("class", "viz-label").attr("x", x).attr("y", 344).style("font-size", "11px").text(label);
    return svg.append("text").attr("x", x).attr("y", 378).style("font", "900 28px var(--font-heavy)").style("fill", C.ink);
  };
  const vCeil = big(RX, "decode ceiling");
  const vRatio = big(800, "vs FP16 (≈ 140 tokens/s)");

  const readout = document.querySelector("#cmp-quant-readout");
  let prec = "INT4";
  let runtime = "native";

  function draw(dur = 450) {
    const p = PREC.find((d) => d.key === prec);
    const low = p.bpp < 2;
    const deq = low && runtime === "dequant";
    const wBytes = PARAMS * p.bpp;
    const fp16 = PARAMS * 2;
    const moved = deq ? wBytes + 2 * fp16 : wBytes;
    const parts = { read: wBytes, write: deq ? fp16 : 0, reread: deq ? fp16 : 0 };

    memBars.transition().duration(250).attr("fill", (d) => (d.key === prec ? C.orange : C.peach));
    rows.transition("dim").duration(250).style("opacity", (d) => (d.key === prec ? 1 : 0.55));

    M.t2.text(`${prec} · ${fmtGB(GB(wBytes))}`);
    K.t1.text(low ? (deq ? "FP16 matmul" : "fused kernel") : `${prec} matmul`);
    K.t2.text(low ? (deq ? "multiply" : "unpack + multiply") : "multiply");
    D.t2.text(low ? `${prec} → FP16` : "");

    const on = (l, active, color = C.ink, mk = arrow) => {
      l.p.transition().duration(dur).attr("stroke", active ? color : C.stone).attr("stroke-dasharray", active ? null : "5 5");
      l.p.attr("marker-end", active ? mk : null);
      l.t.transition().duration(dur).style("opacity", active ? 1 : 0);
    };
    on(direct, !deq);
    direct.t.text(`read ${fmtGB(GB(wBytes))}`);
    on(toD, deq, C.rose, arrowRose);
    toD.t.text(`read ${fmtGB(GB(wBytes))}`);
    on(toP, deq, C.rose, arrowRose);
    toP.t.text("write 14 GB");
    on(toK, deq, C.rose, arrowRose);
    toK.t.text("read 14 GB");
    [D, P].forEach((b) => b.g.transition().duration(dur).style("opacity", deq ? 1 : 0.25));
    skipped.text(!low ? "nothing to dequantise at FP16 or FP32" : deq ? "" : "skipped: the kernel unpacks in registers");

    let acc = 0;
    const segData = SEG.map((s) => {
      const g = GB(parts[s.k]);
      const o = { ...s, x0: acc, x1: acc + g };
      acc += g;
      return o;
    });
    segs.data(segData);
    segs
      .select("rect")
      .transition()
      .duration(dur)
      .attr("x", (d) => xb(d.x0))
      .attr("width", (d) => xb(d.x1) - xb(d.x0));
    segs
      .select("text")
      .text((d) => (xb(d.x1) - xb(d.x0) > 40 ? fmtGB(d.x1 - d.x0) : ""))
      .style("fill", (d) => (d.k === "reread" ? C.white : C.ink))
      .transition()
      .duration(dur)
      .attr("x", (d) => (xb(d.x0) + xb(d.x1)) / 2);

    const ceil = tokS(moved);
    const ratio = ceil / tokS(fp16);
    vCeil.text(`≈ ${round10(ceil)} tokens/s`);
    vRatio
      .text(prec === "FP16" ? "baseline" : ratio >= 1 ? `${ratio.toFixed(1)}× faster` : `${ratio.toFixed(2)}×: slower`)
      .style("fill", prec === "FP16" ? C.ink : ratio >= 1 ? C.good : C.rose);

    let msg;
    if (!low) {
      msg =
        prec === "FP16"
          ? `<b>FP16</b>: every token reads all 14 GB of weights, so on ~2 TB/s the ceiling is about 140 tokens/s (the notes' back-of-envelope figure). Nothing to dequantise.`
          : `<b>FP32</b>: 28 GB per token, twice FP16's traffic, so half the ceiling. Nobody serves an LLM in FP32; it is the reference point.`;
    } else if (!deq) {
      msg = `<b>Native ${prec} kernel</b>: the GPU reads ${fmtGB(GB(wBytes))} per token and unpacks each weight inside the matmul kernel, in registers. The ceiling rises to ≈ ${round10(ceil)} tokens/s, ${ratio.toFixed(1)}× FP16, before the unpacking arithmetic and the KV cache take their share. At large batch sizes decode turns compute-bound and the gap narrows.`;
    } else {
      msg = `<b>Dequantise first</b>: read ${fmtGB(GB(wBytes))}, write a 14 GB FP16 copy, read it back for the matmul. That is ${fmtGB(GB(moved))} of traffic per token, so the ceiling falls to ≈ ${round10(ceil)} tokens/s: <b>slower than plain FP16</b>. The file shrank; the work grew. You still save memory, which may be the whole point.`;
    }
    readout.innerHTML = msg;
    rtBtns.el.style.opacity = low ? 1 : 0.45;
  }

  const ctr = document.querySelector("#cmp-quant-controls");
  const precBtns = buttons(ctr, {
    label: "Precision",
    options: PREC.map((p) => ({ value: p.key, label: p.key })),
    value: prec,
    small: true,
    onChange: (v) => {
      prec = v;
      draw();
    },
  });
  const rtBtns = buttons(ctr, {
    label: "Runtime",
    options: [
      { value: "native", label: "Kernel supports it" },
      { value: "dequant", label: "Dequantise to FP16 first" },
    ],
    value: runtime,
    small: true,
    onChange: (v) => {
      runtime = v;
      draw();
    },
  });
  rows.on("click", (e, d) => {
    prec = d.key;
    precBtns.set(d.key);
    draw();
  });
  draw(0);
}
