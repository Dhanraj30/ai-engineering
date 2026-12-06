import { d3, svgIn, C, slider, visibleInterval, rng } from "../shared/js/viz.js";

const H100_BF16 = 989e12; // dense BF16 FLOP/s
const MFU = 0.4;

// Publicly reported (parameters, training tokens).
const MODELS = [
  { name: "GPT-3", N: 175e9, D: 300e9 },
  { name: "Chinchilla", N: 70e9, D: 1.4e12 },
  { name: "Llama 2 70B", N: 70e9, D: 2e12 },
  { name: "Llama 3 8B", N: 8e9, D: 15e12 },
  { name: "Llama 3 70B", N: 70e9, D: 15e12 },
];

const sup = (n) => String(n).replace(/./g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹⁻"["0123456789-".indexOf(c)] ?? c);
const sci = (v) => {
  const e = Math.floor(Math.log10(v));
  return `${(v / 10 ** e).toFixed(1)} × 10${sup(e)}`;
};
const human = (v) => {
  if (v >= 1e12) return `${+(v / 1e12).toFixed(1)}T`;
  if (v >= 1e9) return `${+(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `${+(v / 1e6).toFixed(0)}M`;
  return `${v}`;
};

export function mountScaling() {
  const W = 900;
  const H = 440;
  const svg = svgIn("#scaling-viz", W, H, { label: "Parameters versus training tokens with compute budgets" });
  const m = { l: 70, r: 290, t: 30, b: 50 };
  const x = d3.scaleLog().domain([1e8, 2e12]).range([m.l, W - m.r]);
  const y = d3.scaleLog().domain([1e9, 1e14]).range([H - m.b, m.t]);

  const clipId = "scaling-clip";
  svg.append("clipPath").attr("id", clipId).append("rect").attr("x", m.l).attr("y", m.t).attr("width", W - m.r - m.l).attr("height", H - m.b - m.t);

  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).ticks(5, (v) => human(v)));
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(5, (v) => human(v)));
  svg.append("text").attr("class", "viz-label").attr("x", (m.l + W - m.r) / 2).attr("y", H - 10).attr("text-anchor", "middle").text("parameters N");
  svg.append("text").attr("class", "viz-label").attr("transform", `translate(18,${(m.t + H - m.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").text("training tokens D");

  const plot = svg.append("g").attr("clip-path", `url(#${clipId})`);

  // iso-FLOP curves: D = C / (6N)
  const budgets = [1e20, 1e21, 1e22, 1e23, 1e24, 1e25, 1e26];
  budgets.forEach((c) => {
    const n0 = 1e8;
    const n1 = 2e12;
    plot
      .append("line")
      .attr("x1", x(n0))
      .attr("y1", y(c / (6 * n0)))
      .attr("x2", x(n1))
      .attr("y2", y(c / (6 * n1)))
      .attr("stroke", C.ink)
      .attr("stroke-dasharray", "3 5")
      .attr("opacity", 0.35);
    // label each budget where its line leaves the plot (bottom edge, else right edge)
    const nBottom = c / (6 * 1e9);
    const [lx, ly] = nBottom <= n1 ? [x(nBottom) - 4, H - m.b - 6] : [x(n1) - 4, y(c / (6 * n1)) - 5];
    svg.append("text").attr("class", "viz-mono").attr("x", lx).attr("y", ly).attr("text-anchor", "end").style("font-size", "10px").attr("opacity", 0.6).text(`10${sup(Math.log10(c))} FLOPs`);
  });

  // Chinchilla line
  plot.append("line").attr("x1", x(1e8)).attr("y1", y(20 * 1e8)).attr("x2", x(2e12)).attr("y2", y(20 * 2e12)).attr("stroke", C.orange).attr("stroke-width", 4);
  svg.append("text").attr("class", "viz-label halo").attr("x", x(3e8)).attr("y", y(20 * 3e8) - 10).style("fill", C.ink).text("20 tokens / param");
  svg.append("text").attr("class", "viz-text halo").attr("x", x(1.6e8)).attr("y", y(3e13)).style("font-size", "12px").text("over-trained: cheaper to serve ↑");
  svg.append("text").attr("class", "viz-text halo").attr("x", x(1.5e11)).attr("y", y(4e9)).style("font-size", "12px").text("↓ under-trained");

  // reference models
  const ref = svg
    .append("g")
    .selectAll("g")
    .data(MODELS)
    .join("g")
    .attr("transform", (d) => `translate(${x(d.N)},${y(d.D)})`);
  ref.append("circle").attr("r", 5.5).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  ref
    .append("text")
    .attr("class", "viz-text halo")
    .attr("x", (d) => (d.name === "Llama 3 70B" ? 9 : -9))
    .attr("y", (d) => (d.name === "Chinchilla" ? 16 : d.name === "Llama 2 70B" ? -8 : 4))
    .attr("text-anchor", (d) => (d.name === "Llama 3 70B" ? "start" : "end"))
    .style("font-size", "11px")
    .text((d) => d.name);

  // current selection
  const me = svg.append("g").style("cursor", "grab");
  me.append("circle").attr("r", 11).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 3);
  me.append("text").attr("class", "viz-label").attr("y", -16).attr("text-anchor", "middle").text("you");

  // readout
  const rx = W - m.r + 30;
  const read = svg.append("g").attr("transform", `translate(${rx},${m.t + 6})`);
  const rows = [
    ["compute C = 6ND", "flops"],
    ["tokens per parameter", "ratio"],
    ["verdict", "verdict"],
    ["H100-days (40% MFU)", "gpu"],
    ["weights in BF16", "mem"],
  ];
  const rg = read
    .selectAll("g")
    .data(rows)
    .join("g")
    .attr("transform", (d, i) => `translate(0,${i * 72})`);
  rg.append("text").attr("class", "viz-label").style("font-size", "10px").text((d) => d[0]);
  rg.append("text").attr("class", (d) => `val v-${d[1]}`).attr("y", 30).style("font", "900 22px var(--font-heavy)").style("fill", C.ink);
  rg.append("line").attr("y1", 46).attr("y2", 46).attr("x2", 230).attr("stroke", C.stone);

  let N = 7e9;
  let D = 2e12;
  function draw() {
    me.attr("transform", `translate(${x(N)},${y(D)})`);
    const flops = 6 * N * D;
    const ratio = D / N;
    read.select(".v-flops").text(sci(flops));
    read.select(".v-ratio").text(`${ratio >= 100 ? Math.round(ratio).toLocaleString() : ratio.toFixed(1)} : 1`);
    read
      .select(".v-verdict")
      .text(ratio < 12 ? "under-trained" : ratio <= 35 ? "≈ compute-optimal" : "over-trained")
      .style("fill", ratio < 12 ? C.rose : ratio <= 35 ? C.good : C.violet);
    const days = flops / (H100_BF16 * MFU) / 86400;
    read.select(".v-gpu").text(days < 1 ? "< 1 day" : Math.round(days).toLocaleString());
    read.select(".v-mem").text(`${Math.round((N * 2) / 1e9).toLocaleString()} GB`);
    nS.set(Math.log10(N));
    dS.set(Math.log10(D));
  }

  const ctr = document.querySelector("#scaling-controls");
  const nS = slider(ctr, {
    label: "Parameters N",
    min: 8,
    max: 12.3,
    step: 0.01,
    value: Math.log10(N),
    format: (v) => human(10 ** v),
    onInput: (v) => ((N = 10 ** v), draw()),
  });
  const dS = slider(ctr, {
    label: "Training tokens D",
    min: 9,
    max: 14,
    step: 0.01,
    value: Math.log10(D),
    format: (v) => human(10 ** v),
    onInput: (v) => ((D = 10 ** v), draw()),
  });

  me.call(
    d3
      .drag()
      .on("start", () => me.style("cursor", "grabbing"))
      .on("drag", (e) => {
        const px = Math.max(m.l, Math.min(W - m.r, e.x));
        const py = Math.max(m.t, Math.min(H - m.b, e.y));
        N = x.invert(px);
        D = y.invert(py);
        draw();
      })
      .on("end", () => me.style("cursor", "grab"))
  );
  draw();
}

/* ---------------- Mixture of Experts ---------------- */
export function mountMoE() {
  const W = 760;
  const H = 280;
  const svg = svgIn("#moe-viz", W, H, { label: "Router sending tokens to two of eight experts" });
  const words = ["The", " cat", " sat", " on", " the", " mat", " and", " slept"];
  const rand = rng(3);

  const ex = d3.range(8).map((i) => ({ i, x: 420 + (i % 2) * 120, y: 34 + Math.floor(i / 2) * 58 }));
  const router = { x: 250, y: 140 };

  const linkG = svg.append("g");
  const exG = svg
    .append("g")
    .selectAll("g")
    .data(ex)
    .join("g")
    .attr("transform", (d) => `translate(${d.x},${d.y})`);
  exG.append("rect").attr("width", 100).attr("height", 42).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  exG.append("text").attr("class", "viz-text").attr("x", 50).attr("y", 26).attr("text-anchor", "middle").style("font-size", "13px").text((d) => `expert ${d.i + 1}`);

  svg.append("circle").attr("cx", router.x).attr("cy", router.y).attr("r", 34).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2.5);
  svg.append("text").attr("class", "viz-label").attr("x", router.x).attr("y", router.y + 4).attr("text-anchor", "middle").text("router");
  svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 30).text("tokens");
  const statT = svg.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 262).style("font-size", "13px");
  svg.append("text").attr("class", "viz-label").attr("x", 700).attr("y", 145).attr("text-anchor", "middle").text("output");
  const outC = svg.append("rect").attr("x", 670).attr("y", 155).attr("width", 60).attr("height", 34).attr("rx", 3).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2);
  void outC;

  const tokG = svg.append("g");
  let k = 0;
  const used = new Array(8).fill(0);

  function frame() {
    const w = words[k % words.length];
    const a = Math.floor(rand() * 8);
    let b = Math.floor(rand() * 7);
    if (b >= a) b++;
    used[a]++;
    used[b]++;
    k++;

    const chip = tokG.append("g").attr("transform", `translate(70,70)`).style("opacity", 0);
    chip.append("rect").attr("x", -32).attr("y", -15).attr("width", 64).attr("height", 30).attr("rx", 3).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2);
    chip.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").attr("y", 5).style("font-size", "13px").text(w.replace(/^ /, "·"));
    chip
      .transition()
      .duration(300)
      .style("opacity", 1)
      .transition()
      .duration(500)
      .attr("transform", `translate(${router.x - 70},${router.y})`)
      .transition()
      .duration(300)
      .style("opacity", 0)
      .remove();

    setTimeout(() => {
      const picks = [a, b].map((i) => ex[i]);
      linkG
        .selectAll("path")
        .data(picks)
        .join("path")
        .attr("d", (d) => `M${router.x + 34},${router.y} C${router.x + 100},${router.y} ${d.x - 60},${d.y + 21} ${d.x},${d.y + 21}`)
        .attr("fill", "none")
        .attr("stroke", C.rose)
        .attr("stroke-width", 4)
        .attr("opacity", 0.9);
      linkG
        .selectAll("path.out")
        .data(picks)
        .join("path")
        .attr("class", "out")
        .attr("d", (d) => `M${d.x + 100},${d.y + 21} C${d.x + 140},${d.y + 21} 640,172 670,172`)
        .attr("fill", "none")
        .attr("stroke", C.rose)
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "4 4")
        .attr("opacity", 0.7);
      exG.select("rect")
        .transition()
        .duration(200)
        .attr("fill", (d) => (d.i === a || d.i === b ? C.banana : C.white))
        .attr("stroke-width", (d) => (d.i === a || d.i === b ? 3.5 : 2));
      statT.html(`token “${w.trim()}” → experts ${a + 1} &amp; ${b + 1}. Active per token: <tspan font-weight="700">2 of 8 experts (25% of expert parameters)</tspan>`);
    }, 800);
  }
  visibleInterval(svg.node(), frame, 1700);
}
