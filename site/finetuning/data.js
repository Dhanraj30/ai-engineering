// Dataset-engineering figures:
//  mountCurve    — score vs dataset size (illustrative learning curves, clean vs noisy data)
//  mountFlywheel — users → data → better model → more users (animated)
//  mountSynth    — synthetic data through verification gates + a model-collapse simulation
//  mountDedupe   — exact hash / MinHash + LSH / semantic deduplication on ten examples
import { d3, svgIn, C, slider, buttons, rng, whileVisible, visibleInterval, reducedMotion } from "../shared/js/viz.js";
import { arrowMarker, padlock, lines } from "./util.js";

/* ===================== score vs data size ===================== */
const BASELINE = 55;
const clean = (n) => 88 - 38 * Math.exp(-0.32 * Math.log2(n / 10));
const noisy = (n) => 72 - 27 * Math.exp(-0.3 * Math.log2(n / 10));

export function mountCurve() {
  const W = 900;
  const H = 420;
  const svg = svgIn("#ft-curve", W, H, { label: "Task score versus number of finetuning examples" });
  const m = { l: 70, r: 40, t: 30, b: 50 };
  const x = d3.scaleLog().base(2).domain([10, 20000]).range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([35, 95]).range([H - m.b, m.t]);
  const ticks = [10, 50, 100, 500, 1000, 5000, 10000];
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(ticks).tickFormat(d3.format(",")));
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6));
  svg.append("g").attr("class", "gridline").selectAll("line").data(y.ticks(6)).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("text").attr("class", "viz-label").attr("x", (m.l + W - m.r) / 2).attr("y", H - 10).attr("text-anchor", "middle").text("training examples (log scale)");
  svg.append("text").attr("class", "viz-label").attr("transform", `translate(20,${(m.t + H - m.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").text("task score (illustrative)");

  // start-small band
  svg.append("rect").attr("x", x(50)).attr("y", m.t).attr("width", x(100) - x(50)).attr("height", H - m.b - m.t).attr("fill", C.cyan).attr("opacity", 0.35);
  lines(svg.append("text").attr("class", "viz-label").attr("x", x(75)).attr("y", m.t + 16).attr("text-anchor", "middle").style("font-size", "10.5px"), ["start", "here"], 13);
  // PEFT range bracket
  const by = H - m.b - 16;
  svg.append("path").attr("d", `M${x(200)},${by - 6} V${by} H${x(3000)} V${by - 6}`).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("text").attr("class", "viz-text halo").attr("x", x(775)).attr("y", by - 10).attr("text-anchor", "middle").style("font-size", "12px").text("PEFT, well-defined task: hundreds → a few thousand");

  // baseline
  svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(BASELINE)).attr("y2", y(BASELINE)).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "7 5");
  svg.append("text").attr("class", "viz-text halo").attr("x", W - m.r - 4).attr("y", y(BASELINE) - 7).attr("text-anchor", "end").style("font-size", "12px").text("prompted base model (baseline)");

  const ns = d3.range(Math.log2(10), Math.log2(20000) + 0.01, 0.05).map((l) => 2 ** l);
  const line = (f) => d3.line().x((n) => x(n)).y((n) => y(f(n)))(ns);
  svg.append("path").attr("d", line(clean)).attr("fill", "none").attr("stroke", C.good).attr("stroke-width", 4);
  svg.append("path").attr("d", line(noisy)).attr("fill", "none").attr("stroke", C.coral).attr("stroke-width", 4);
  svg.append("text").attr("class", "viz-label halo").attr("x", x(9000)).attr("y", y(clean(9000)) - 12).attr("text-anchor", "end").style("fill", C.good).text("small, high-quality set");
  svg.append("text").attr("class", "viz-label halo").attr("x", x(9000)).attr("y", y(noisy(9000)) - 12).attr("text-anchor", "end").style("fill", C.coral).text("large, noisy set");

  // experiment points at each doubling (simulated noise)
  const r = rng(3);
  const pilots = d3.range(0, 9).map((k) => {
    const n = 50 * 2 ** k;
    return { n, c: clean(n) + (r() - 0.5) * 3, z: noisy(n) + (r() - 0.5) * 3 };
  });
  const pilotG = svg.append("g");

  const vline = svg.append("line").attr("y1", m.t).attr("y2", H - m.b).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const mc = svg.append("circle").attr("r", 8).attr("fill", C.good).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const mn = svg.append("circle").attr("r", 8).attr("fill", C.coral).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const readout = document.querySelector("#ft-curve-readout");

  function draw(n) {
    vline.attr("x1", x(n)).attr("x2", x(n));
    mc.attr("cx", x(n)).attr("cy", y(clean(n)));
    mn.attr("cx", x(n)).attr("cy", y(noisy(n)));
    const shown = pilots.filter((p) => p.n <= n * 1.001);
    const pg = pilotG.selectAll("g").data(shown, (d) => d.n).join((e) => {
      const g = e.append("g");
      g.append("circle").attr("class", "pc").attr("r", 5).attr("fill", C.white).attr("stroke", C.good).attr("stroke-width", 2.5);
      g.append("circle").attr("class", "pz").attr("r", 5).attr("fill", C.white).attr("stroke", C.coral).attr("stroke-width", 2.5);
      return g;
    });
    pg.select(".pc").attr("cx", (d) => x(d.n)).attr("cy", (d) => y(d.c));
    pg.select(".pz").attr("cx", (d) => x(d.n)).attr("cy", (d) => y(d.z));
    const nn = Math.round(n);
    const beats = clean(n) > BASELINE;
    readout.innerHTML = `<b>${nn.toLocaleString()} examples</b>: high-quality <b>${clean(n).toFixed(0)}</b> · noisy <b>${noisy(n).toFixed(0)}</b> · baseline <b>${BASELINE}</b>. The next doubling (to ${(nn * 2).toLocaleString()}) buys <b>+${(clean(2 * n) - clean(n)).toFixed(1)}</b> points on the high-quality set. <span style="color:${beats ? C.good : C.rose};font-weight:700">${beats ? "Finetuning beats the prompted baseline." : "Not yet beating the prompted baseline."}</span>`;
  }

  slider(document.querySelector("#ft-curve-controls"), {
    label: "Examples collected",
    min: Math.log2(10),
    max: Math.log2(20000),
    step: 0.05,
    value: Math.log2(100),
    format: (l) => Math.round(2 ** l).toLocaleString(),
    onInput: (l) => draw(2 ** l),
  });
  draw(100);
}

/* ===================== data flywheel ===================== */
export function mountFlywheel() {
  const W = 760;
  const H = 400;
  const svg = svgIn("#ft-flywheel", W, H, { label: "The data flywheel" });
  const arrow = arrowMarker(svg, "ft-fly-arrow", C.ink, 7);
  const cx = W / 2;
  const cy = 205;
  const R = 140;
  const NODES = [
    { a: -90, name: ["users"], sub: "more users, more usage", fill: C.peach, lx: 62, ly: 5 },
    { a: 30, name: ["data"], sub: "logs, feedback, corrections", fill: C.magenta, lx: 70, ly: 56 },
    { a: 150, name: ["better", "model"], sub: "finetune + evaluate", fill: C.banana, lx: -70, ly: 56 },
  ];
  const pos = (deg, r = R) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
  // ring arcs with arrows
  NODES.forEach((n, i) => {
    const b = NODES[(i + 1) % 3];
    const a0 = n.a + 24;
    const a1 = (b.a < n.a ? b.a + 360 : b.a) - 26;
    const pts = d3.range(a0, a1 + 0.1, 2).map((d) => pos(d));
    svg.append("path").attr("d", d3.line()(pts)).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 3).attr("marker-end", arrow);
  });
  const dots = svg
    .append("g")
    .selectAll("circle")
    .data([0, 120, 240])
    .join("circle")
    .attr("r", 7)
    .attr("fill", C.orange)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2);
  const nodes = svg
    .append("g")
    .selectAll("g")
    .data(NODES)
    .join("g")
    .attr("transform", (d) => `translate(${pos(d.a)})`);
  nodes.append("circle").attr("class", "n").attr("r", 46).attr("fill", (d) => d.fill).attr("stroke", C.ink).attr("stroke-width", 3);
  nodes.each(function (d) {
    lines(d3.select(this).append("text").attr("class", "viz-label").attr("x", 0).attr("y", d.name.length > 1 ? -3 : 5).attr("text-anchor", "middle").style("font-size", "13px"), d.name, 16);
  });
  nodes
    .append("text")
    .attr("class", "viz-text halo")
    .attr("x", (d) => d.lx)
    .attr("y", (d) => d.ly)
    .attr("text-anchor", (d) => (d.lx > 0 ? "start" : d.lx < 0 ? "end" : "middle"))
    .style("font-size", "13px")
    .text((d) => d.sub);
  svg.append("text").attr("x", cx).attr("y", cy - 4).attr("text-anchor", "middle").style("font", "900 20px var(--font-heavy)").style("fill", C.ink).style("text-transform", "uppercase").text("data flywheel");
  padlock(svg, cx - 66, cy + 20, C.ink, 0.75);
  svg.append("text").attr("class", "viz-text").attr("x", cx - 54).attr("y", cy + 25).style("font-size", "12.5px").text("consent & privacy");

  const place = (t) => {
    const ang = (t * 0.045) % 360;
    dots.attr("cx", (o) => pos(ang + o - 90)[0]).attr("cy", (o) => pos(ang + o - 90)[1]);
    nodes.select(".n").attr("r", (d) => {
      const near = d3.min([0, 120, 240], (o) => {
        const diff = Math.abs(((ang + o - 90 - d.a) % 360 + 540) % 360 - 180);
        return diff;
      });
      return 46 + Math.max(0, 6 - near) * 1.2;
    });
  };
  place(0);
  if (reducedMotion) return;
  let timer = null;
  whileVisible(
    svg.node(),
    () => {
      const t0 = performance.now() - (place.last ?? 0);
      timer = d3.timer(() => {
        place.last = performance.now() - t0;
        place(place.last);
      });
    },
    () => timer?.stop()
  );
}

/* ===================== synthesis + verification + collapse ===================== */
const GATES = [
  { name: "runs?", sub: ["functional", "check"], pass: 0.85 },
  { name: "AI judge", sub: ["against", "a rubric"], pass: 0.85 },
  { name: "heuristics", sub: ["length, language,", "duplicates"], pass: 0.9 },
  { name: "human", sub: ["spot", "check"], pass: 0.95 },
];

export function mountSynth() {
  const W = 1100;
  const H = 420;
  const svg = svgIn("#ft-synth", W, H, { label: "Synthetic data verification and model collapse" });
  const arrow = arrowMarker(svg, "ft-syn-arrow");

  /* ---- left: verification gauntlet ---- */
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 28).text("verify every synthetic example");
  svg.append("rect").attr("x", 20).attr("y", 130).attr("width", 128).attr("height", 130).attr("fill", C.pink).attr("stroke", C.ink).attr("stroke-width", 2.5);
  lines(svg.append("text").attr("class", "viz-label").attr("x", 32).attr("y", 158).style("font-size", "11.5px"), ["model", "generates"], 15);
  lines(svg.append("text").attr("class", "viz-text").attr("x", 32).attr("y", 206).style("font-size", "11px"), ["self-instruct,", "back-translation,", "templates…"], 14);
  const gx = (i) => 220 + i * 100;
  GATES.forEach((g, i) => {
    svg.append("rect").attr("x", gx(i) - 5).attr("y", 120).attr("width", 10).attr("height", 150).attr("fill", C.ink);
    svg.append("text").attr("class", "viz-label").attr("x", gx(i)).attr("y", 66).attr("text-anchor", "middle").style("font-size", "11.5px").text(g.name);
    lines(svg.append("text").attr("class", "viz-text").attr("x", gx(i)).attr("y", 84).attr("text-anchor", "middle").style("font-size", "11px"), g.sub, 13);
  });
  svg.append("path").attr("d", "M150,195 H176").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", arrow);
  svg.append("rect").attr("x", 572).attr("y", 130).attr("width", 88).attr("height", 130).attr("fill", C.mint).attr("stroke", C.ink).attr("stroke-width", 2.5);
  lines(svg.append("text").attr("class", "viz-label").attr("x", 616).attr("y", 152).attr("text-anchor", "middle").style("font-size", "10.5px"), ["training", "set"], 13);
  const keptT = svg.append("text").attr("x", 616).attr("y", 222).attr("text-anchor", "middle").style("font", "900 26px var(--font-heavy)").style("fill", C.ink);
  svg.append("rect").attr("x", 200).attr("y", 330).attr("width", 340).attr("height", 44).attr("fill", C.white).attr("stroke", C.rose).attr("stroke-width", 2.5).attr("stroke-dasharray", "6 4");
  svg.append("text").attr("class", "viz-label").attr("x", 212).attr("y", 357).style("fill", C.rose).text("rejected");
  const rejT = svg.append("text").attr("x", 528).attr("y", 362).attr("text-anchor", "end").style("font", "900 22px var(--font-heavy)").style("fill", C.rose);
  const rateT = svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 404).style("font-size", "12.5px");

  const cardG = svg.append("g");
  const rand = rng(17);
  let kept = 0;
  let rej = 0;
  const counts = () => {
    keptT.text(kept);
    rejT.text(rej);
    const tot = kept + rej;
    rateT.text(tot ? `${tot} generated · ${Math.round((kept / tot) * 100)}% survive the checks (pass rates illustrative)` : "pass rates illustrative");
  };
  counts();

  function spawn() {
    let fail = -1;
    for (let i = 0; i < GATES.length; i++)
      if (rand() > GATES[i].pass) {
        fail = i;
        break;
      }
    const y0 = 150 + rand() * 90;
    const c = cardG.append("rect").attr("width", 16).attr("height", 16).attr("x", 122).attr("y", y0 - 8).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 1.8);
    let t = c.transition().duration(500).ease(d3.easeLinear).attr("x", gx(0) - 26);
    const last = fail === -1 ? GATES.length - 1 : fail;
    for (let i = 1; i <= last; i++) t = t.transition().duration(380).ease(d3.easeLinear).attr("x", gx(i) - 26);
    if (fail >= 0) {
      t.transition()
        .duration(150)
        .attr("fill", C.red)
        .transition()
        .duration(500)
        .ease(d3.easeCubicIn)
        .attr("y", 343)
        .attr("x", 290 + rand() * 150)
        .on("end", () => {
          rej++;
          counts();
        })
        .transition()
        .duration(400)
        .style("opacity", 0)
        .remove();
    } else {
      t.transition()
        .duration(400)
        .attr("x", 607)
        .attr("y", 170 + rand() * 20)
        .attr("fill", C.mint)
        .on("end", () => {
          kept++;
          counts();
        })
        .transition()
        .duration(300)
        .style("opacity", 0)
        .remove();
    }
  }
  if (!reducedMotion) visibleInterval(svg.node(), spawn, 480);
  else {
    kept = 62;
    rej = 38;
    counts();
  }

  /* ---- right: model collapse ---- */
  const RX = 700;
  svg.append("line").attr("x1", RX - 24).attr("x2", RX - 24).attr("y1", 20).attr("y2", 400).attr("stroke", C.stone).attr("stroke-width", 2);
  svg.append("text").attr("class", "viz-label").attr("x", RX).attr("y", 28).text("model collapse (illustrative)");
  const bins = d3.range(-4, 4.001, 1 / 3).slice(0, -1); // 24 bins of width 1/3
  const dens = (v) => 0.8 * Math.exp(-(v ** 2) / 2) + 0.1 * Math.exp(-((v - 2.6) ** 2) / (2 * 0.25)) * 2 + 0.1 * Math.exp(-((v + 2.6) ** 2) / (2 * 0.25)) * 2;
  const gen0 = (() => {
    const h = bins.map((b) => dens(b + 1 / 6));
    const s = d3.sum(h);
    return h.map((v) => v / s);
  })();
  const genK = (k) => {
    let h = gen0;
    for (let i = 0; i < k; i++) {
      const p = h.map((v) => v ** 1.35);
      const s = d3.sum(p);
      h = p.map((v) => v / s);
    }
    return h;
  };
  const x = d3.scaleBand().domain(d3.range(bins.length)).range([RX + 10, W - 20]).padding(0.08);
  const yMax = d3.max(d3.range(9), (k) => d3.max(genK(k)));
  const y = d3.scaleLinear().domain([0, yMax]).range([330, 80]);
  svg.append("line").attr("x1", RX + 10).attr("x2", W - 20).attr("y1", 330).attr("y2", 330).attr("stroke", C.ink).attr("stroke-width", 2);
  const tail = (i) => Math.abs(bins[i] + 1 / 6) > 2;
  svg.append("text").attr("class", "viz-text").attr("x", x(2)).attr("y", 350).attr("text-anchor", "middle").style("font-size", "12px").text("rare cases");
  svg.append("text").attr("class", "viz-text").attr("x", x(21) + x.bandwidth()).attr("y", 350).attr("text-anchor", "middle").style("font-size", "12px").text("rare cases");
  svg.append("text").attr("class", "viz-text").attr("x", (RX + W) / 2).attr("y", 350).attr("text-anchor", "middle").style("font-size", "12px").text("typical outputs");
  const bars = svg
    .append("g")
    .selectAll("rect")
    .data(bins)
    .join("rect")
    .attr("x", (b, i) => x(i))
    .attr("width", x.bandwidth())
    .attr("fill", (b, i) => (tail(i) ? C.violet : C.sky))
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.2);
  const ref = svg
    .append("path")
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("stroke-dasharray", "5 4")
    .attr("d", d3.line().curve(d3.curveStepAfter)(gen0.flatMap((v, i) => [[x(i), y(v)], [x(i) + x.step(), y(v)]])));
  void ref;
  svg.append("text").attr("class", "viz-text").attr("x", W - 20).attr("y", 62).attr("text-anchor", "end").style("font-size", "11.5px").text("dashed: generation 0 (real data)");
  const tailT = svg.append("text").attr("class", "viz-text").attr("x", RX).attr("y", 384).style("font-size", "14px").style("font-weight", 700);

  function drawGen(k, dur = 400) {
    const h = genK(k);
    bars
      .transition()
      .duration(dur)
      .attr("y", (b, i) => y(h[i]))
      .attr("height", (b, i) => 330 - y(h[i]));
    const share = (arr) => d3.sum(arr.filter((v, i) => tail(i)));
    tailT.text(`rare-case share: ${(share(gen0) * 100).toFixed(0)}% → ${(share(h) * 100).toFixed(k > 3 ? 1 : 0)}% after ${k} generation${k === 1 ? "" : "s"}`);
  }
  slider(document.querySelector("#ft-synth-controls"), {
    label: "Generations trained on own outputs",
    min: 0,
    max: 8,
    value: 0,
    onInput: (k) => drawGen(k),
  });
  drawGen(0, 0);
}

/* ===================== deduplication ===================== */
const ROWS = [
  { t: "How do I reset my password?", e: [0.9, 0.1, 0.0, 0.1, 0.2, 0.0] },
  { t: "How do I reset my password?", e: [0.9, 0.1, 0.0, 0.1, 0.2, 0.0] },
  { t: "how do i reset my password??", e: [0.88, 0.12, 0.02, 0.1, 0.22, 0.0] },
  { t: "What's the best way to change my password?", e: [0.75, 0.15, 0.05, 0.05, 0.5, 0.15] },
  { t: "Where can I download my invoice?", e: [0.1, 0.9, 0.2, 0.0, 0.0, 0.1] },
  { t: "Where can I download my invoices?", e: [0.1, 0.88, 0.22, 0.0, 0.02, 0.1] },
  { t: "I need a copy of last month's bill.", e: [0.05, 0.75, 0.15, 0.1, 0.1, 0.45] },
  { t: "Cancel my subscription, please.", e: [0.0, 0.1, 0.9, 0.2, 0.1, 0.0] },
  { t: "cancel my subscription please", e: [0.0, 0.1, 0.88, 0.22, 0.1, 0.02] },
  { t: "Does the app work offline?", e: [0.1, 0.0, 0.1, 0.9, 0.0, 0.3] },
];
const K = 16; // MinHash functions
const BANDS = 8; // LSH bands of 2 rows

function fnv(str, seed = 0x811c9dc5) {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
function fmix(h) {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
function shingles(s, n = 4) {
  const t = norm(s);
  const out = new Set();
  for (let i = 0; i + n <= t.length; i++) out.add(t.slice(i, i + n));
  return [...out];
}
function minhash(s) {
  const sh = shingles(s);
  return d3.range(K).map((k) => d3.min(sh, (x) => fmix(fnv(x) ^ Math.imul(k + 1, 0x9e3779b1))));
}
const cosine = (a, b) => d3.sum(a, (v, i) => v * b[i]) / (Math.hypot(...a) * Math.hypot(...b));

const PAL = [C.peach, C.pink, C.cyan, C.banana, C.mint, C.salmon, C.mist, C.stone];
const GROUP = [C.magenta, C.sky, C.orange, C.violet];

export function mountDedupe() {
  const W = 1100;
  const H = 520;
  const svg = svgIn("#ft-dedupe", W, H, { label: "Exact, near-duplicate and semantic deduplication of ten examples" });
  const arrow = arrowMarker(svg, "ft-dd-arrow");

  // pipeline strip
  ["inspect", "dedupe", "clean / filter", "format"].forEach((s, i) => {
    const x0 = 250 + i * 160;
    svg.append("rect").attr("x", x0).attr("y", 14).attr("width", 130).attr("height", 30).attr("fill", i === 1 ? C.banana : C.white).attr("stroke", C.ink).attr("stroke-width", i === 1 ? 3 : 2);
    svg.append("text").attr("class", "viz-label").attr("x", x0 + 65).attr("y", 34).attr("text-anchor", "middle").style("font-size", "11px").text(s);
    if (i < 3) svg.append("path").attr("d", `M${x0 + 132},29 H${x0 + 156}`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow);
  });

  const COL = { idx: 40, text: 66, fp: 500, verdict: 800 };
  svg.append("text").attr("class", "viz-label").attr("x", COL.idx).attr("y", 80).attr("text-anchor", "middle").text("#");
  svg.append("text").attr("class", "viz-label").attr("x", COL.text).attr("y", 80).text("training example");
  const fpHead = svg.append("text").attr("class", "viz-label").attr("x", COL.fp).attr("y", 80);
  svg.append("text").attr("class", "viz-label").attr("x", COL.verdict).attr("y", 80).text("verdict");

  const RH = 38;
  const rowY = (i) => 96 + i * RH;
  const sigs = ROWS.map((r) => minhash(r.t));
  const hashes = ROWS.map((r) => fnv(r.t).toString(16).padStart(8, "0"));

  const rows = svg
    .append("g")
    .selectAll("g.row")
    .data(ROWS)
    .join("g")
    .attr("class", "row")
    .attr("transform", (d, i) => `translate(0,${rowY(i)})`);
  rows.append("rect").attr("x", 14).attr("width", W - 28).attr("height", RH - 6).attr("fill", (d, i) => (i % 2 ? "rgba(241,243,243,0.7)" : "rgba(255,255,255,0.7)"));
  rows.append("rect").attr("class", "strip").attr("x", 14).attr("width", 7).attr("height", RH - 6);
  rows.append("text").attr("class", "viz-mono").attr("x", COL.idx).attr("y", 21).attr("text-anchor", "middle").style("font-size", "13px").text((d, i) => i + 1);
  const txt = rows.append("text").attr("class", "viz-text").attr("x", COL.text).attr("y", 21).style("font-size", "14.5px").text((d) => d.t);
  const strike = rows.append("line").attr("x1", COL.text - 4).attr("y1", 16).attr("y2", 16).attr("stroke", C.rose).attr("stroke-width", 2.5);
  const measure = () =>
    rows.each(function (d) {
      const node = d3.select(this).select("text.viz-text").node();
      const w = node.getComputedTextLength?.() || d.t.length * 7.3;
      d3.select(this).select("line").attr("x2", COL.text + w + 4);
    });
  measure();
  document.fonts?.ready.then(measure);
  const fpG = rows.append("g").attr("transform", `translate(${COL.fp},0)`);
  const verdict = rows.append("text").attr("class", "viz-text").attr("x", COL.verdict).attr("y", 21).style("font-size", "13.5px");
  const summary = svg.append("text").attr("x", COL.text).attr("y", 504).style("font", "900 17px var(--font-heavy)").style("fill", C.ink);
  const summary2 = svg.append("text").attr("class", "viz-text").attr("x", 360).attr("y", 504).style("font-size", "13px");

  let method = "exact";
  let thr = 0.8;
  const sim = {
    exact: (i, j) => (ROWS[i].t === ROWS[j].t ? { ok: true, s: 1 } : { ok: false }),
    minhash: (i, j) => {
      let cand = false;
      for (let b = 0; b < BANDS; b++) if (sigs[i][2 * b] === sigs[j][2 * b] && sigs[i][2 * b + 1] === sigs[j][2 * b + 1]) cand = true;
      const J = d3.sum(sigs[i], (v, k) => (v === sigs[j][k] ? 1 : 0)) / K;
      return { ok: cand && J >= thr, s: J, cand };
    },
    semantic: (i, j) => {
      const c = cosine(ROWS[i].e, ROWS[j].e);
      return { ok: c >= thr, s: c };
    },
  };

  function draw() {
    // assign duplicates: compare each row with earlier kept rows
    const dupOf = ROWS.map(() => -1);
    const score = ROWS.map(() => 0);
    for (let j = 0; j < ROWS.length; j++) {
      for (let i = 0; i < j; i++) {
        if (dupOf[i] !== -1) continue;
        const r = sim[method](i, j);
        if (r.ok) {
          dupOf[j] = i;
          score[j] = r.s;
          break;
        }
      }
    }
    const heads = [...new Set(dupOf.filter((d) => d >= 0))];
    const gcol = (i) => {
      const h = dupOf[i] >= 0 ? dupOf[i] : i;
      const k = heads.indexOf(h);
      return k >= 0 ? GROUP[k % GROUP.length] : "none";
    };
    rows.select(".strip").transition().duration(300).attr("fill", (d, i) => gcol(i));
    txt.transition().duration(300).style("opacity", (d, i) => (dupOf[i] >= 0 ? 0.45 : 1));
    strike.transition().duration(300).style("opacity", (d, i) => (dupOf[i] >= 0 ? 1 : 0));
    verdict
      .text((d, i) => {
        if (dupOf[i] < 0) return heads.includes(i) ? "kept · first of its group" : "kept";
        const j = dupOf[i] + 1;
        if (method === "exact") return `dropped · same hash as #${j}`;
        if (method === "minhash") return `dropped · near-dup of #${j} (J ≈ ${score[i].toFixed(2)})`;
        return `dropped · same meaning as #${j} (cos ${score[i].toFixed(2)})`;
      })
      .style("fill", (d, i) => (dupOf[i] >= 0 ? C.rose : C.good))
      .style("font-weight", 700);

    // fingerprints
    fpG.selectAll("*").remove();
    if (method === "exact") {
      fpHead.text("FNV-1a hash of the raw text");
      fpG.append("rect").attr("x", -4).attr("y", 5).attr("width", 104).attr("height", 22).attr("fill", (d, i) => (gcol(i) === "none" ? C.white : gcol(i))).attr("fill-opacity", 0.25).attr("stroke", C.ink).attr("stroke-width", 1);
      fpG.append("text").attr("class", "viz-mono").attr("y", 21).style("font-size", "13px").text((d, i) => `0x${hashes[i]}`);
    } else if (method === "minhash") {
      fpHead.text("MinHash signature (16 values)");
      fpG.each(function (d, i) {
        const g = d3.select(this);
        sigs[i].forEach((v, k) => {
          g.append("rect")
            .attr("x", k * 17 + Math.floor(k / 2) * 2)
            .attr("y", 6)
            .attr("width", 15)
            .attr("height", 20)
            .attr("fill", PAL[v % PAL.length])
            .attr("stroke", C.ink)
            .attr("stroke-width", 1);
        });
      });
    } else {
      fpHead.text("embedding (hand-built)");
      const col = d3.scaleDiverging(d3.interpolateRgbBasis([C.sky, C.white, C.coral])).domain([-1, 0, 1]);
      fpG.each(function (d, i) {
        const g = d3.select(this);
        ROWS[i].e.forEach((v, k) => {
          g.append("rect").attr("x", k * 30).attr("y", 6).attr("width", 28).attr("height", 20).attr("fill", col(v * 1.1)).attr("stroke", C.ink).attr("stroke-width", 1);
        });
      });
    }
    const kept = dupOf.filter((d) => d < 0).length;
    summary.text(`kept ${kept} of ${ROWS.length}`);
    summary2.text(
      {
        exact: "Only byte-identical copies match. Cheap, but misses trivial edits.",
        minhash: "Shingles + MinHash + LSH catch near-copies: case, punctuation, plurals.",
        semantic: "Embeddings catch paraphrases too; set the threshold carefully.",
      }[method]
    );
  }

  const ctr = document.querySelector("#ft-dedupe-controls");
  buttons(ctr, {
    label: "Duplicate means…",
    options: [
      { value: "exact", label: "Exact (hash)" },
      { value: "minhash", label: "Near-dup (MinHash + LSH)" },
      { value: "semantic", label: "Semantic (embeddings)" },
    ],
    value: method,
    onChange: (v) => {
      method = v;
      draw();
    },
  });
  slider(ctr, {
    label: "Similarity threshold",
    min: 0.5,
    max: 0.98,
    step: 0.01,
    value: thr,
    format: (v) => v.toFixed(2),
    onInput: (v) => {
      thr = v;
      draw();
    },
  });
  draw();
}
