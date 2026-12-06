// Two figures about numbers in fewer bits:
//  1. mountBits  — live bit layouts of one number in FP32/FP16/BF16/FP8/INT8/INT4
//  2. mountQuant — a weight distribution snapped to 2^bits levels (uniform vs normal-float)
import { d3, svgIn, C, slider, buttons, button, rng } from "../shared/js/viz.js";
import { invNorm } from "./util.js";

/* ===================== encoding ===================== */
const toBits = (v, n) => d3.range(n).map((i) => (v >> (n - 1 - i)) & 1);

/** Round x to a float with E exponent bits and M mantissa bits. `fn`: no infinities (FP8 E4M3). */
export function encodeFloat(x, E, M, fn = false) {
  const bias = 2 ** (E - 1) - 1;
  const s = x < 0 ? 1 : 0;
  const a = Math.abs(x);
  const maxField = fn ? 2 ** E - 1 : 2 ** E - 2;
  const maxMant = fn ? 2 ** M - 2 : 2 ** M - 1;
  const maxVal = (1 + maxMant / 2 ** M) * 2 ** (maxField - bias);
  const pack = (e, m) => [s, ...toBits(e, E), ...toBits(m, M)];
  if (a === 0) return { bits: pack(0, 0), value: 0, status: "exact" };
  const minExp = 1 - bias;
  let e = Math.floor(Math.log2(a));
  if (a / 2 ** e >= 2) e += 1;
  if (a / 2 ** e < 1) e -= 1;
  let eF;
  let mF;
  let v;
  if (e < minExp) {
    const q = Math.round((a / 2 ** minExp) * 2 ** M);
    if (q === 0) return { bits: pack(0, 0), value: 0, status: "underflow" };
    if (q >= 2 ** M) {
      eF = 1;
      mF = 0;
      v = 2 ** minExp;
    } else {
      eF = 0;
      mF = q;
      v = (q / 2 ** M) * 2 ** minExp;
    }
  } else {
    let q = Math.round((a / 2 ** e - 1) * 2 ** M);
    if (q === 2 ** M) {
      q = 0;
      e += 1;
    }
    eF = e + bias;
    mF = q;
    v = (1 + q / 2 ** M) * 2 ** e;
  }
  if (eF > maxField || v > maxVal) {
    if (fn) return { bits: [s, ...toBits(2 ** E - 1, E), ...toBits(2 ** M - 1, M)], value: NaN, status: "overflow" };
    return { bits: pack(2 ** E - 1, 0), value: s ? -Infinity : Infinity, status: "overflow" };
  }
  return { bits: pack(eF, mF), value: s ? -v : v, status: v === a ? "exact" : "rounded" };
}

function encodeInt(x, n) {
  const lo = -(2 ** (n - 1));
  const hi = 2 ** (n - 1) - 1;
  const r = Math.round(x);
  const q = Math.min(hi, Math.max(lo, r));
  const bits = toBits(q & (2 ** n - 1), n);
  return { bits, value: q, status: r !== q ? "overflow" : q === x ? "exact" : q === 0 ? "underflow" : "rounded" };
}

const FORMATS = [
  { name: "FP32", E: 8, M: 23, max: "3.4 × 10³⁸", note: "full precision; training master weights" },
  { name: "FP16", E: 5, M: 10, max: "65,504", note: "half precision; small range → can overflow" },
  { name: "BF16", E: 8, M: 7, max: "3.4 × 10³⁸", note: "FP32's range, less precision → training default" },
  { name: "FP8", sub: "E4M3", E: 4, M: 3, fn: true, max: "448", note: "one common FP8 variant; recent GPUs" },
  { name: "INT8", int: 8, max: "−128 … 127", note: "integer quantisation for inference" },
  { name: "INT4", int: 4, max: "−8 … 7", note: "4-bit integers; NF4 is the 4-bit format QLoRA uses" },
];

const fmtNum = (v) => {
  if (Number.isNaN(v)) return "NaN";
  if (!Number.isFinite(v)) return v > 0 ? "∞" : "−∞";
  if (v === 0) return "0";
  const a = Math.abs(v);
  if (a >= 1e7 || a < 1e-5) return v.toExponential(6).replace(/\.?0+e/, "e");
  return String(parseFloat(v.toPrecision(10)));
};

export function mountBits() {
  const W = 1100;
  const H = 424;
  const svg = svgIn("#ft-bits", W, H, { label: "Bit layouts of one number in six numeric formats" });
  const cw = 17;
  const bx = 130;
  const rx = 780;
  const rowY = (i) => 58 + i * 60;
  const roleColor = { s: C.salmon, e: C.cyan, m: C.banana, i: C.mint };

  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 28).text("format");
  svg.append("text").attr("class", "viz-label").attr("x", bx).attr("y", 28).text("bits");
  const hdr = svg.append("text").attr("class", "viz-label").attr("x", rx).attr("y", 28);
  // legend
  const lg = svg.append("g").attr("transform", `translate(${bx + 70},28)`);
  [
    ["sign", C.salmon],
    ["exponent: range", C.cyan],
    ["mantissa: precision", C.banana],
    ["integer", C.mint],
  ].forEach(([t, c], i) => {
    const gx = [0, 70, 210, 370][i];
    lg.append("rect").attr("x", gx).attr("y", -10).attr("width", 12).attr("height", 12).attr("fill", c).attr("stroke", C.ink).attr("stroke-width", 1.5);
    lg.append("text").attr("class", "viz-text").attr("x", gx + 17).attr("y", 0).style("font-size", "12px").text(t);
  });

  const rows = svg
    .append("g")
    .selectAll("g")
    .data(FORMATS)
    .join("g")
    .attr("transform", (d, i) => `translate(0,${rowY(i)})`);
  rows.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 18).style("font-size", "16px").text((d) => d.name);
  rows
    .filter((d) => d.sub)
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", 20)
    .attr("y", 36)
    .style("font-size", "11px")
    .text((d) => d.sub);
  rows
    .append("text")
    .attr("class", "viz-text")
    .attr("x", bx)
    .attr("y", 44)
    .style("font-size", "11.5px")
    .text((d) => {
      const parts = d.int ? `${d.int}-bit two's-complement integer` : `1 sign · ${d.E} exponent · ${d.M} mantissa`;
      return `${parts} · ${d.int ? "range" : "max ±"}${d.int ? " " : ""}${d.max} · ${d.note}`;
    });

  // bit cells
  rows.each(function (d) {
    const n = d.int ?? 1 + d.E + d.M;
    const roles = d.int ? d3.range(n).map(() => "i") : ["s", ...d3.range(d.E).map(() => "e"), ...d3.range(d.M).map(() => "m")];
    const cells = d3
      .select(this)
      .selectAll("g.bit")
      .data(roles)
      .join("g")
      .attr("class", "bit")
      .attr("transform", (r, j) => `translate(${bx + j * cw},0)`);
    cells.append("rect").attr("width", cw).attr("height", 24).attr("fill", (r) => roleColor[r]).attr("stroke", C.ink).attr("stroke-width", 1);
    cells.append("text").attr("class", "viz-mono").attr("x", cw / 2).attr("y", 16.5).attr("text-anchor", "middle").style("font-size", "11px");
    d3.select(this).append("rect").attr("x", bx).attr("width", n * cw).attr("height", 24).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
  });

  const val = rows.append("text").attr("class", "viz-mono").attr("x", rx).attr("y", 18).style("font-size", "15px").style("font-weight", 600);
  const err = rows.append("text").attr("class", "viz-text").attr("x", rx).attr("y", 38).style("font-size", "12px").style("font-weight", 700);

  let prev = new Map();
  function set(x) {
    hdr.text(`stores ${fmtNum(x)} as`);
    rows.each(function (d) {
      const r = d.int ? encodeInt(x, d.int) : d.name === "FP32" ? encodeFloat(Math.fround(x), 8, 23) : encodeFloat(x, d.E, d.M, d.fn);
      if (d.name === "FP32") r.value = Math.fround(x);
      const g = d3.select(this);
      const old = prev.get(d.name) ?? [];
      g.selectAll("g.bit")
        .select("text")
        .text((_, j) => r.bits[j]);
      g.selectAll("g.bit")
        .select("rect")
        .filter((_, j) => old.length && old[j] !== r.bits[j])
        .interrupt("flip")
        .attr("fill", C.orange)
        .transition("flip")
        .duration(650)
        .attr("fill", (role) => roleColor[role]);
      prev.set(d.name, r.bits);

      val.filter((dd) => dd === d).text(fmtNum(r.value));
      const rel = Number.isFinite(r.value) && x !== 0 ? Math.abs(r.value - x) / Math.abs(x) : Infinity;
      let msg;
      let col = C.good;
      if (r.status === "overflow") {
        msg = d.int ? `overflow → clamped to ${r.value}` : d.fn ? "overflow → NaN (max 448)" : "overflow → infinity";
        col = C.rose;
      } else if (r.status === "underflow" || (r.value === 0 && x !== 0)) {
        msg = "rounds to 0 · 100% error";
        col = C.rose;
      } else if (rel === 0) msg = "exact";
      else {
        const pct = rel * 100;
        msg = `error ${pct < 1e-3 ? pct.toExponential(1) : pct < 0.1 ? pct.toFixed(4) : pct.toPrecision(2)}%`;
        col = pct > 1 ? C.coral : C.good;
      }
      err.filter((dd) => dd === d).text(msg).style("fill", col);
    });
  }

  const ctr = document.querySelector("#ft-bits-controls");
  const presets = [
    ["π", Math.PI],
    ["0.1", 0.1],
    ["1/3", 1 / 3],
    ["500", 500],
    ["70,000", 70000],
    ["0.0001", 1e-4],
  ];
  const sl = slider(ctr, {
    label: "Your number",
    min: -5,
    max: 5,
    step: 0.01,
    value: Math.log10(Math.PI),
    format: (v) => fmtNum(+(10 ** v).toPrecision(4)),
    onInput: (v) => set(+(10 ** v).toPrecision(4)),
  });
  const grp = document.createElement("div");
  grp.className = "control";
  grp.innerHTML = `<span class="control-label"><span>Presets</span></span>`;
  const bg = document.createElement("div");
  bg.className = "btn-group";
  grp.append(bg);
  ctr.append(grp);
  presets.forEach(([label, v]) =>
    button(
      bg,
      label,
      () => {
        sl.set(Math.log10(v));
        sl.el.querySelector(".control-value").textContent = label;
        set(v);
      },
      { small: true }
    )
  );
  set(Math.PI);
  sl.el.querySelector(".control-value").textContent = "π";
}

/* ===================== quantisation ===================== */
export function mountQuant() {
  const W = 1100;
  const H = 430;
  const svg = svgIn("#ft-quant", W, H, { label: "Weights snapped to fewer quantisation levels as bits drop" });
  const r = rng(7);
  const normal = d3.randomNormal.source(r)(0, 1);
  const weights = d3.range(400).map(() => normal());
  const absmax = d3.max(weights, Math.abs);
  const sd = d3.deviation(weights);
  const jit = weights.map(() => r());

  const x = d3.scaleLinear().domain([-absmax * 1.05, absmax * 1.05]).range([60, W - 40]);
  const bins = d3.bin().domain(x.domain()).thresholds(46)(weights);
  const yh = d3.scaleLinear().domain([0, d3.max(bins, (b) => b.length)]).range([172, 46]);

  svg.append("text").attr("class", "viz-label").attr("x", 60).attr("y", 26).text("one layer's weights (histogram)");
  svg
    .append("g")
    .selectAll("rect")
    .data(bins)
    .join("rect")
    .attr("x", (b) => x(b.x0) + 0.5)
    .attr("width", (b) => Math.max(0, x(b.x1) - x(b.x0) - 1))
    .attr("y", (b) => yh(b.length))
    .attr("height", (b) => yh(0) - yh(b.length))
    .attr("fill", C.peach)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.2);
  svg.append("line").attr("x1", 60).attr("x2", W - 40).attr("y1", 172).attr("y2", 172).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("g").attr("class", "axis").attr("transform", "translate(0,300)").call(d3.axisBottom(x).ticks(9).tickFormat((v) => `${v}σ`));

  const levelsG = svg.append("g");
  svg.append("text").attr("class", "viz-label halo").attr("x", 60).attr("y", 196).text("each weight snapped to its nearest level");
  const errG = svg.append("g");
  const dots = svg
    .append("g")
    .selectAll("circle")
    .data(weights)
    .join("circle")
    .attr("cx", (w) => x(w))
    .attr("cy", (w, i) => 210 + jit[i] * 76)
    .attr("r", 3.2)
    .attr("fill", C.magenta)
    .attr("stroke", C.ink)
    .attr("stroke-width", 0.7);

  // stats
  const stats = svg.append("g").attr("transform", "translate(60,350)");
  const blocks = ["levels", "bits per weight", "memory vs FP16", "RMS error (std devs)"].map((label, i) => {
    const g = stats.append("g").attr("transform", `translate(${i * 250},0)`);
    g.append("text").attr("class", "viz-label").style("font-size", "11px").text(label);
    const v = g.append("text").attr("y", 32).style("font", "900 26px var(--font-heavy)").style("fill", C.ink);
    return { g, v };
  });
  const errBars = blocks[3].g.append("g").attr("transform", "translate(0,46)");
  const eb = ["uniform", "normal-float"].map((name, i) => {
    const row = errBars.append("g").attr("transform", `translate(0,${i * 16})`);
    row.append("text").attr("class", "viz-text").attr("y", 9).style("font-size", "11px").text(name);
    const bar = row.append("rect").attr("x", 82).attr("y", 0).attr("height", 11).attr("stroke", C.ink).attr("stroke-width", 1.2);
    const t = row.append("text").attr("class", "viz-mono").attr("y", 9.5).style("font-size", "11px");
    return { bar, t };
  });
  // a third stat row hint under memory
  const memSub = blocks[2].g.append("text").attr("class", "viz-text").attr("y", 52).style("font-size", "11.5px");

  function levels(bits, scheme) {
    const n = 2 ** bits;
    if (scheme === "uniform") return d3.range(n).map((i) => -absmax + (2 * absmax * i) / (n - 1));
    const zmax = invNorm(1 - 0.5 / n);
    return d3.range(n).map((i) => (invNorm((i + 0.5) / n) / zmax) * absmax);
  }
  const quantise = (lv) => {
    const bis = d3.bisector((d) => d).center;
    return weights.map((w) => lv[bis(lv, w)]);
  };
  const rms = (q) => Math.sqrt(d3.mean(q, (v, i) => (v - weights[i]) ** 2)) / sd;

  let bits = 4;
  let scheme = "uniform";
  function draw(dur = 600) {
    const lv = levels(bits, scheme);
    const q = quantise(lv);
    const dense = lv.length > 40;
    levelsG
      .selectAll("line")
      .data(lv)
      .join("line")
      .attr("y1", 36)
      .attr("y2", 292)
      .attr("stroke", C.orange)
      .attr("stroke-width", dense ? 0.8 : 2)
      .attr("opacity", dense ? 0.45 : 0.95)
      .transition("lv")
      .duration(dur)
      .attr("x1", (d) => x(d))
      .attr("x2", (d) => x(d));
    dots
      .transition("snap")
      .duration(dur)
      .ease(d3.easeCubicInOut)
      .attr("cx", (w, i) => x(q[i]));
    errG
      .selectAll("line")
      .data(weights)
      .join("line")
      .attr("y1", (w, i) => 210 + jit[i] * 76)
      .attr("y2", (w, i) => 210 + jit[i] * 76)
      .attr("stroke", C.rose)
      .attr("stroke-width", 1.6)
      .attr("x1", (w) => x(w))
      .transition("snap")
      .duration(dur)
      .attr("x2", (w, i) => x(q[i]));

    blocks[0].v.text(lv.length.toLocaleString());
    blocks[1].v.text(bits);
    blocks[2].v.text(`${Math.round((bits / 16) * 100)}%`);
    memSub.text(`a 7B model's weights: ≈ ${+(7 * bits / 8).toFixed(2)} GB`);
    const eu = rms(quantise(levels(bits, "uniform")));
    const en = rms(quantise(levels(bits, "nf")));
    const cur = scheme === "uniform" ? eu : en;
    blocks[3].v.text(cur.toFixed(3));
    const ex = d3.scaleLinear().domain([0, 0.5]).range([0, 110]).clamp(true);
    [eu, en].forEach((e, i) => {
      const active = (i === 0) === (scheme === "uniform");
      eb[i].bar.transition().duration(300).attr("width", Math.max(1.5, ex(e))).attr("fill", active ? C.rose : C.stone);
      eb[i].t.transition().duration(300).attr("x", 88 + Math.max(1.5, ex(e))).text(e.toFixed(3));
    });
  }

  const ctr = document.querySelector("#ft-quant-controls");
  slider(ctr, {
    label: "Bits per weight",
    min: 2,
    max: 8,
    value: bits,
    format: (v) => `${v} bits · ${2 ** v} levels`,
    onInput: (v) => {
      bits = v;
      draw();
    },
  });
  buttons(ctr, {
    label: "Level placement",
    options: [
      { value: "uniform", label: "Uniform (INT)" },
      { value: "nf", label: "Normal-float (NF)" },
    ],
    value: scheme,
    onChange: (v) => {
      scheme = v;
      draw();
    },
  });
  draw(0);
}
