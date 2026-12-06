// A simulated server: the same 600 requests served at different batch sizes.
// Left: the end-to-end latency histogram with mean / p50 / p95 / p99 and the
// SLO line. Right: throughput vs goodput (requests/s that meet the SLO) as the
// batch grows. Every number here comes from a small illustrative model.
import { d3, svgIn, C, slider, rng } from "../shared/js/viz.js";
import { hatchPattern } from "./util.js";

const BATCHES = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256];
const N = 600;

// Illustrative server model: a decode step slows as the batch grows, and new
// requests' prefill waits longer behind a bigger batch.
const tpot = (b) => 0.015 + 0.00025 * b; // seconds per output token
const ttftScale = (b) => 1 + b / 64;

export function mountMetrics() {
  const W = 1100;
  const H = 492;
  const svg = svgIn("#metrics-viz", W, H, { label: "Latency histogram, throughput and goodput of a simulated server" });
  const missHatch = hatchPattern(svg, "mx-hatch", { bg: "#ffe6ee", line: C.salmon, width: 2 });

  /* ---- simulated requests (fixed seed: the same requests at every batch size) ---- */
  const r = rng(11);
  const gauss = () => {
    const u = 1 - r();
    const v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const reqs = d3.range(N).map(() => ({
    n: Math.round(Math.min(500, Math.max(8, 120 * Math.exp(0.5 * gauss())))), // output tokens
    q: -0.1 * Math.log(1 - r()), // queueing jitter, seconds
  }));
  const meanN = d3.mean(reqs, (d) => d.n);
  const latencies = (b) => reqs.map((d) => (0.15 + d.q) * ttftScale(b) + tpot(b) * (d.n - 1));
  const tokPerS = (b) => b / tpot(b);
  const reqPerS = (b) => b / (tpot(b) * meanN);
  const fine = d3.range(0, 8.0001, 0.05).map((e) => 2 ** e);
  const fineLat = fine.map(latencies);
  const goodCurve = (slo) => fine.map((b, i) => [b, (reqPerS(b) * fineLat[i].filter((v) => v <= slo).length) / N]);

  /* ================= left: latency histogram ================= */
  const L = { l: 70, r: 600, t: 100, b: 372 };
  const x = d3.scaleLinear().domain([0, 31]).range([L.l, L.r]);
  const y = d3.scaleLinear().range([L.b, L.t]);
  svg.append("text").attr("class", "viz-label").attr("x", L.l - 50).attr("y", 26).text("latency of 600 simulated requests");
  const lg = svg.append("g").attr("transform", `translate(${L.l + 250},16)`);
  [
    [C.cyan, "met the SLO"],
    [missHatch, "missed it"],
  ].forEach(([f, t], i) => {
    lg.append("rect").attr("x", i * 120).attr("y", 0).attr("width", 13).attr("height", 13).attr("fill", f).attr("stroke", C.ink);
    lg.append("text").attr("class", "viz-text").attr("x", i * 120 + 19).attr("y", 11).style("font-size", "12px").text(t);
  });

  const yAxis = svg.append("g").attr("class", "axis").attr("transform", `translate(${L.l},0)`);
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${L.b})`)
    .call(
      d3
        .axisBottom(x)
        .tickValues([0, 5, 10, 15, 20, 25, 30])
        .tickFormat((v) => (v === 30 ? "30+" : v))
    );
  svg.append("text").attr("class", "viz-label").attr("x", (L.l + L.r) / 2).attr("y", L.b + 38).attr("text-anchor", "middle").text("end-to-end latency per request (s)");
  svg.append("text").attr("class", "viz-label").attr("transform", `translate(${L.l - 46},${(L.t + L.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").text("requests");

  const missZone = svg.append("rect").attr("y", L.t).attr("height", L.b - L.t).attr("fill", C.rose).attr("opacity", 0.06);
  const binW = x(1) - x(0);
  const bars = svg
    .append("g")
    .selectAll("rect")
    .data(d3.range(31))
    .join("rect")
    .attr("x", (i) => x(i) + 1)
    .attr("width", binW - 2)
    .attr("y", L.b)
    .attr("height", 0)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.2);

  const sloLine = svg.append("line").attr("y1", L.t - 6).attr("y2", L.b).attr("stroke", C.rose).attr("stroke-width", 3);
  const markG = svg.append("g");
  const sloT = svg.append("text").attr("class", "viz-label halo").attr("y", L.t + 14).style("fill", C.rose);
  const statT = svg.append("text").attr("class", "viz-mono").attr("x", L.l - 50).attr("y", 448).style("font-size", "13px");

  /* ================= right: throughput vs goodput ================= */
  const R = { l: 712, r: 975, t: 100, b: 372 };
  const bx = d3.scaleLog().base(2).domain([1, 256]).range([R.l, R.r]);
  const ymax = Math.ceil(reqPerS(256) / 5) * 5;
  const byS = d3.scaleLinear().domain([0, ymax]).range([R.b, R.t]);
  svg.append("text").attr("class", "viz-label").attr("x", R.l - 44).attr("y", 26).text("requests per second, by batch size");
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${R.b})`).call(d3.axisBottom(bx).tickValues([1, 4, 16, 64, 256]).tickFormat(d3.format("d")));
  svg.append("g").attr("class", "axis").attr("transform", `translate(${R.l},0)`).call(d3.axisLeft(byS).ticks(5));
  svg
    .append("g")
    .attr("class", "gridline")
    .selectAll("line")
    .data(byS.ticks(5).slice(1))
    .join("line")
    .attr("x1", R.l)
    .attr("x2", R.r)
    .attr("y1", (d) => byS(d))
    .attr("y2", (d) => byS(d));
  svg.append("text").attr("class", "viz-label").attr("x", (R.l + R.r) / 2).attr("y", R.b + 38).attr("text-anchor", "middle").text("batch size");

  const thrPts = fine.map((b) => [b, reqPerS(b)]);
  const line = d3
    .line()
    .x((d) => bx(d[0]))
    .y((d) => byS(d[1]));
  const area = d3
    .area()
    .x((d) => bx(d[0]))
    .y0((d, i) => byS(thrPts[i][1]))
    .y1((d) => byS(d[1]));
  const gap = svg.append("path").attr("fill", missHatch).attr("opacity", 0.9);
  svg.append("path").attr("d", line(thrPts)).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 3);
  const goodP = svg.append("path").attr("fill", "none").attr("stroke", C.good).attr("stroke-width", 4);
  svg
    .append("text")
    .attr("class", "viz-label")
    .attr("x", R.r + 12)
    .attr("y", byS(reqPerS(256)) + 4)
    .text("throughput");
  const goodLab = svg.append("text").attr("class", "viz-label").attr("x", R.r + 12).style("fill", C.good).text("goodput");
  const gapLab = svg.append("text").attr("class", "viz-text halo").attr("text-anchor", "middle").style("font-size", "12px").style("fill", C.rose).text("missed the SLO");

  const peakG = svg.append("g");
  peakG.append("path").attr("d", d3.symbol(d3.symbolDiamond, 110)()).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2);
  peakG.append("text").attr("class", "viz-label halo").attr("text-anchor", "middle").attr("y", -12).style("font-size", "10.5px").text("peak");
  const peakT = svg.append("text").attr("class", "viz-mono").attr("x", R.l - 44).attr("y", 470).style("font-size", "12px");

  const cur = svg.append("line").attr("y1", R.t).attr("y2", R.b).attr("stroke", C.orange).attr("stroke-width", 2).attr("stroke-dasharray", "5 4");
  const dotT = svg.append("circle").attr("r", 6).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const dotG = svg.append("circle").attr("r", 6).attr("fill", C.mint).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const readT = svg.append("text").attr("class", "viz-mono").attr("x", R.l - 44).attr("y", 448).style("font-size", "12px");

  let bi = 6;
  let slo = 6;
  let curve = goodCurve(slo);

  function draw(dur = 400) {
    const b = BATCHES[bi];
    const lat = latencies(b);
    const sorted = [...lat].sort(d3.ascending);
    const counts = new Array(31).fill(0);
    lat.forEach((v) => counts[Math.min(30, Math.floor(v))]++);
    y.domain([0, Math.max(40, d3.max(counts))]).nice();
    yAxis.transition().duration(dur).call(d3.axisLeft(y).ticks(5));

    bars
      .transition()
      .duration(dur)
      .attr("y", (i) => y(counts[i]))
      .attr("height", (i) => L.b - y(counts[i]))
      .attr("fill", (i) => (i + 1 <= slo ? C.cyan : missHatch));

    sloLine.transition().duration(dur).attr("x1", x(slo)).attr("x2", x(slo));
    sloT
      .attr("text-anchor", slo > 24 ? "end" : "start")
      .transition()
      .duration(dur)
      .attr("x", x(slo) + (slo > 24 ? -6 : 6))
      .text(`SLO ${slo} s`);
    missZone.transition().duration(dur).attr("x", x(slo)).attr("width", L.r - x(slo));

    // percentile markers, labels stacked into rows so they never overlap
    const q = (p) => d3.quantileSorted(sorted, p);
    const marks = [
      { k: "p50", v: q(0.5) },
      { k: "mean", v: d3.mean(lat) },
      { k: "p95", v: q(0.95) },
      { k: "p99", v: q(0.99) },
    ].sort((a, c) => a.v - c.v);
    const rowsRight = [-1e9, -1e9, -1e9, -1e9];
    marks.forEach((m) => {
      const px = x(Math.min(m.v, 30.5));
      const w = m.k.length * 9 + 8;
      let row = rowsRight.findIndex((rr) => rr + 4 < px - w / 2);
      if (row < 0) row = 3;
      rowsRight[row] = px + w / 2;
      m.px = px;
      m.row = row;
    });
    const mk = markG
      .selectAll("g")
      .data(marks, (d) => d.k)
      .join((enter) => {
        const g = enter.append("g");
        g.append("line").attr("stroke", C.ink).attr("stroke-width", 2);
        g.append("text").attr("class", "viz-label halo").attr("text-anchor", "middle").style("font-size", "11px");
        return g;
      });
    mk.select("line")
      .attr("stroke-dasharray", (d) => (d.k === "mean" ? "2 3" : "6 4"))
      .transition()
      .duration(dur)
      .attr("x1", (d) => d.px)
      .attr("x2", (d) => d.px)
      .attr("y1", (d) => 44 + d.row * 14)
      .attr("y2", L.b);
    mk.select("text")
      .text((d) => d.k)
      .transition()
      .duration(dur)
      .attr("x", (d) => d.px)
      .attr("y", (d) => 40 + d.row * 14);

    const met = lat.filter((v) => v <= slo).length / N;
    const f = (v) => `${v.toFixed(1)} s`;
    const get = (k) => marks.find((m) => m.k === k).v;
    statT.text(`p50 ${f(get("p50"))} · mean ${f(get("mean"))} · p95 ${f(get("p95"))} · p99 ${f(get("p99"))} · ${Math.round(met * 100)}% within SLO`);

    /* right panel */
    goodP.transition().duration(dur).attr("d", line(curve));
    gap.transition().duration(dur).attr("d", area(curve));
    const last = curve[curve.length - 1][1];
    goodLab.transition().duration(dur).attr("y", Math.max(byS(last) + 4, byS(reqPerS(256)) + 22));
    // label the hatched gap at its right end, between the two direct line labels
    const thrEnd = byS(reqPerS(256));
    const goodEnd = Math.max(byS(last) + 4, thrEnd + 22);
    gapLab
      .attr("text-anchor", "start")
      .transition()
      .duration(dur)
      .attr("x", R.r + 12)
      .attr("y", (thrEnd + goodEnd) / 2 + 4)
      .style("opacity", goodEnd - thrEnd > 44 ? 1 : 0);
    const peak = curve.reduce((a, c) => (c[1] > a[1] ? c : a));
    peakG.transition().duration(dur).attr("transform", `translate(${bx(peak[0])},${byS(peak[1])})`);
    peakT.text(`◆ goodput peaks near batch ${Math.round(peak[0])} for a ${slo} s SLO`);

    const g = reqPerS(b) * met;
    cur.transition().duration(dur).attr("x1", bx(b)).attr("x2", bx(b));
    dotT.transition().duration(dur).attr("cx", bx(b)).attr("cy", byS(reqPerS(b)));
    dotG.transition().duration(dur).attr("cx", bx(b)).attr("cy", byS(g));
    readT.text(`batch ${b} · ${d3.format(",")(Math.round(tokPerS(b)))} tok/s · ${reqPerS(b).toFixed(1)} req/s · goodput ${g.toFixed(1)} req/s`);
  }

  const ctr = document.querySelector("#metrics-controls");
  slider(ctr, {
    label: "Batch size",
    min: 0,
    max: BATCHES.length - 1,
    step: 1,
    value: bi,
    format: (i) => BATCHES[i],
    onInput: (v) => ((bi = v), draw()),
  });
  slider(ctr, {
    label: "Latency SLO",
    min: 2,
    max: 20,
    step: 1,
    value: slo,
    format: (v) => `${v} s`,
    onInput: (v) => {
      slo = v;
      curve = goodCurve(slo);
      draw();
    },
  });
  draw(0);
}
