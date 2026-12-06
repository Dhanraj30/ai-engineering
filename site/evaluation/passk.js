// pass@k: the unbiased estimator 1 − C(n−c, k) / C(n, k), with a sampler that
// draws k of the n generated solutions so you can watch the frequency converge.
import { d3, svgIn, C, slider, button, rng } from "../shared/js/viz.js";

/** Numerically stable pass@k (Chen et al., 2021). */
export function passAtK(n, c, k) {
  if (n - c < k) return 1;
  let prod = 1;
  for (let i = n - c + 1; i <= n; i++) prod *= 1 - k / i;
  return 1 - prod;
}

export function mountPassK() {
  const W = 1100;
  const H = 400;
  const svg = svgIn("#passk-viz", W, H, { label: "pass@k for n generated samples of which c pass" });

  // ---- left: the n samples ----
  const gx = 40;
  const gy = 84;
  const S = 32;
  const G = 7;
  svg.append("text").attr("class", "viz-label").attr("x", gx).attr("y", 34).text("generated solutions for one problem");
  const sumT = svg.append("text").attr("class", "viz-text").attr("x", gx).attr("y", 56).style("font-size", "13px");
  const cellsG = svg.append("g");
  const drawT = svg.append("text").attr("class", "viz-text").attr("x", gx).attr("y", 318).style("font-size", "14px").style("font-weight", 700);
  const simT = svg.append("text").attr("class", "viz-text").attr("x", gx).attr("y", 342).style("font-size", "13px");
  const lg = svg.append("g").attr("transform", `translate(${gx},372)`);
  [[C.mint, "passes tests"], [C.white, "fails"], [null, "in this draw of k"]].forEach(([fill, t], i) => {
    const x0 = [0, 120, 200][i];
    lg.append("rect").attr("x", x0).attr("y", -11).attr("width", 13).attr("height", 13).attr("fill", fill ?? C.white).attr("stroke", fill ? C.ink : C.orange).attr("stroke-width", fill ? 1.5 : 3);
    lg.append("text").attr("class", "viz-text").attr("x", x0 + 19).attr("y", 0).style("font-size", "12px").text(t);
  });

  // ---- right: pass@k curve ----
  const m = { l: 590, r: 30, t: 50, b: 70 };
  const x = d3.scaleLinear().range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
  svg.append("text").attr("class", "viz-label").attr("x", m.l).attr("y", 34).text("pass@k for every k");
  const xAxis = svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`);
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")));
  svg.append("g").attr("class", "gridline").selectAll("line").data([0.25, 0.5, 0.75, 1]).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("text").attr("class", "viz-text").attr("x", W - m.r).attr("y", H - m.b + 38).attr("text-anchor", "end").style("font-size", "12px").text("k (samples you get to try) →");
  const area = svg.append("path").attr("fill", C.mint).attr("fill-opacity", 0.25);
  const line = svg.append("path").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 3);
  const dots = svg.append("g");
  const kLine = svg.append("line").attr("stroke", C.ink).attr("stroke-dasharray", "4 4");
  const kDot = svg.append("circle").attr("r", 9).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const kLab = svg.append("text").attr("class", "viz-label halo").style("font-size", "13px");
  const p1Lab = svg.append("text").attr("class", "viz-text halo").style("font-size", "12px");

  let n = 20;
  let c = 3;
  let k = 5;
  let draw = [];
  let draws = 0;
  let hits = 0;
  // which samples pass: a fixed (seeded) scatter for each n, so changing c adds/removes squares stably
  const order = (nn) => {
    const r = rng(nn * 7 + 3);
    const a = d3.range(nn);
    for (let i = nn - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const passIdx = () => new Set(order(n).slice(0, c));

  function newDraw() {
    draw = d3.shuffle(d3.range(n)).slice(0, k);
  }

  function render(dur = 250) {
    const passing = passIdx();
    const cols = 10;
    cellsG
      .selectAll("rect")
      .data(d3.range(n), (d) => d)
      .join((e) => e.append("rect").attr("width", S).attr("height", S).attr("opacity", 0))
      .attr("x", (i) => gx + (i % cols) * (S + G))
      .attr("y", (i) => gy + Math.floor(i / cols) * (S + G))
      .attr("fill", (i) => (passing.has(i) ? C.mint : C.white))
      .attr("stroke", (i) => (draw.includes(i) ? C.orange : C.ink))
      .attr("stroke-width", (i) => (draw.includes(i) ? 4 : 1.5))
      .transition("cell")
      .duration(dur)
      .attr("opacity", 1);
    sumT.text(`n = ${n} samples · c = ${c} pass the unit tests · pass@1 = c/n = ${Math.round((100 * c) / n)}%`);
    const got = draw.some((i) => passing.has(i));
    drawT.text(`This draw of k = ${k}: ${got ? "✓ at least one passes" : "✗ all fail"}`).style("fill", got ? C.good : C.rose);
    const pk = passAtK(n, c, k);
    simT.text(draws ? `Simulated: ${hits} of ${draws} draws contained a pass (${Math.round((100 * hits) / draws)}%). Formula: ${(100 * pk).toFixed(1)}%.` : `Formula: pass@${k} = ${(100 * pk).toFixed(1)}%. Draw a few times to check it.`);

    // curve
    x.domain([1, Math.max(n, 2)]);
    xAxis.call(d3.axisBottom(x).ticks(Math.min(n, 10)).tickFormat(d3.format("d")));
    const pts = d3.range(1, n + 1).map((kk) => [kk, passAtK(n, c, kk)]);
    area.transition("c").duration(dur).attr("d", d3.area().x((d) => x(d[0])).y0(y(0)).y1((d) => y(d[1]))(pts));
    line.transition("c").duration(dur).attr("d", d3.line().x((d) => x(d[0])).y((d) => y(d[1]))(pts));
    dots
      .selectAll("circle")
      .data(n <= 30 ? pts : [])
      .join("circle")
      .attr("r", 3.5)
      .attr("fill", C.ink)
      .transition("c")
      .duration(dur)
      .attr("cx", (d) => x(d[0]))
      .attr("cy", (d) => y(d[1]));
    kLine.transition("c").duration(dur).attr("x1", x(k)).attr("x2", x(k)).attr("y1", y(0)).attr("y2", y(pk));
    kDot.transition("c").duration(dur).attr("cx", x(k)).attr("cy", y(pk));
    const right = x(k) > W - 200;
    kLab
      .transition("c")
      .duration(dur)
      .attr("x", right ? x(k) - 14 : x(k) + 14)
      .attr("y", y(pk) + (pk > 0.85 ? 26 : -12))
      .attr("text-anchor", right ? "end" : "start");
    kLab.text(`pass@${k} = ${(100 * pk).toFixed(0)}%`);
    p1Lab.attr("x", x(1) + 10).attr("y", y(c / n) + 18).text(k === 1 ? "" : `pass@1 = ${Math.round((100 * c) / n)}%`);
  }

  function resetSim() {
    draws = 0;
    hits = 0;
    newDraw();
  }

  const ctr = document.querySelector("#passk-controls");
  const nS = slider(ctr, {
    label: "Samples generated n",
    min: 1,
    max: 50,
    value: n,
    onInput: (v) => {
      n = v;
      c = Math.min(c, n);
      k = Math.min(k, n);
      cS.input.max = n;
      kS.input.max = n;
      cS.set(c);
      kS.set(k);
      resetSim();
      render();
    },
  });
  const cS = slider(ctr, {
    label: "Passing c",
    min: 0,
    max: n,
    value: c,
    onInput: (v) => {
      c = v;
      resetSim();
      render();
    },
  });
  const kS = slider(ctr, {
    label: "k",
    min: 1,
    max: n,
    value: k,
    onInput: (v) => {
      k = v;
      resetSim();
      render();
    },
  });
  void nS;
  const once = () => {
    newDraw();
    draws++;
    const passing = passIdx();
    if (draw.some((i) => passing.has(i))) hits++;
  };
  button(ctr, "Draw k", () => {
    once();
    render(150);
  });
  button(ctr, "Draw 100×", () => {
    for (let t = 0; t < 100; t++) once();
    render(150);
  });

  newDraw();
  render(0);
}
