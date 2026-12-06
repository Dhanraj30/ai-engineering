// Lost in the middle + context rot. The needle (the one document holding the
// answer) can sit anywhere in the context. How often the model uses it follows
// a U over position (Liu et al., 2023) and sinks as the window fills. The curve
// is an illustrative shape, not anyone's measured data, so the y-axis is
// qualitative on purpose.
import { d3, svgIn, C, slider, button, rng, reducedMotion } from "../shared/js/viz.js";
import { arrowMarker } from "./parts.js";

/** Illustrative: chance the needle is used, by depth d (0 = start) and window fill f. */
export function score(d, f) {
  const top = 0.93 - 0.12 * f;
  const dip = 0.1 + 0.38 * f;
  return top - dip * (1 - (2 * d - 1) ** 2) - 0.05 * (1 - d);
}
const verdict = (s) => (s >= 0.75 ? "usually found" : s >= 0.55 ? "sometimes missed" : "often missed");
const FILL0 = 0.1;

export function mountNeedle() {
  const frame = document.querySelector("#needle-viz");
  const W = 960;
  const H = 470;
  const svg = svgIn(frame, W, H, { label: "How often a model uses a fact, by where the fact sits in a long context" });
  const arrow = arrowMarker(svg, "needle-arrow", C.ink);

  const zx0 = 190; // document zone
  const zx1 = 810;
  const x = d3.scaleLinear().domain([0, 1]).range([zx0, zx1]);
  const y = d3.scaleLinear().domain([0.2, 1]).range([262, 52]);

  // ---- chart frame (qualitative y) ----
  svg.append("line").attr("x1", zx0 - 20).attr("x2", zx1 + 20).attr("y1", y(0.2)).attr("y2", y(0.2)).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("path").attr("d", `M${zx0 - 20},${y(0.2)} V${y(1) - 6}`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow);
  svg.append("text").attr("class", "viz-label").attr("x", zx0 - 30).attr("y", y(1) + 4).attr("text-anchor", "end").style("font-size", "12px").text("found");
  svg.append("text").attr("class", "viz-label").attr("x", zx0 - 30).attr("y", y(0.2)).attr("text-anchor", "end").style("font-size", "12px").text("missed");
  svg.append("text").attr("class", "viz-label").attr("x", zx0 - 20).attr("y", 26).style("font-size", "12px").text("how often the model uses the needle (illustrative)");
  [
    [0, "start"],
    [0.5, "middle"],
    [1, "end"],
  ].forEach(([d, t]) => svg.append("text").attr("class", "viz-text").attr("x", x(d)).attr("y", y(0.2) + 20).attr("text-anchor", "middle").style("font-size", "13px").text(t));

  const ghost = svg.append("path").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "6 5").attr("opacity", 0.45);
  const ghostLabel = svg.append("text").attr("class", "viz-text halo").attr("x", zx1 + 26).attr("y", y(score(1, FILL0)) + 4).style("font-size", "12px").text("short context");
  const curve = svg.append("path").attr("fill", "none").attr("stroke", C.sky).attr("stroke-width", 4);
  const curveLabel = svg.append("text").attr("class", "viz-text halo").attr("x", zx1 + 26).style("font-size", "12px").style("font-weight", 700).style("fill", C.sky).text("this context");
  const lostLabel = svg.append("text").attr("class", "viz-label halo").attr("text-anchor", "middle").style("font-size", "13px").style("fill", C.rose).text("lost in the middle");
  const rot = svg.append("g").style("opacity", 0);
  const rotArrow = rot.append("path").attr("stroke", C.rose).attr("stroke-width", 2.5).attr("marker-end", arrowMarker(svg, "needle-rot", C.rose));
  const rotText = rot.append("text").attr("class", "viz-label halo").style("font-size", "12px").style("fill", C.rose).text("context rot");
  const probeG = svg.append("g");
  const guide = svg.append("line").attr("stroke", C.orange).attr("stroke-width", 2).attr("stroke-dasharray", "4 4");
  const dot = svg.append("circle").attr("r", 9).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5);

  // ---- the context strip ----
  const sy = 330;
  const sh = 52;
  svg.append("rect").attr("x", zx0 - 110).attr("y", sy - 8).attr("width", zx1 - zx0 + 220).attr("height", sh + 16).attr("fill", "rgba(255,255,255,0.85)").attr("stroke", C.ink).attr("stroke-width", 2.5);
  svg.append("text").attr("class", "viz-label").attr("x", zx0 - 110).attr("y", sy - 16).style("font-size", "12px").text("the context window");
  svg.append("rect").attr("x", zx0 - 100).attr("y", sy).attr("width", 82).attr("height", sh).attr("fill", C.violet).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("text").attr("class", "viz-text").attr("x", zx0 - 59).attr("y", sy + sh / 2 + 5).attr("text-anchor", "middle").style("font-size", "13px").style("fill", C.white).style("font-weight", 600).text("instructions");
  svg.append("rect").attr("x", zx1 + 18).attr("y", sy).attr("width", 82).attr("height", sh).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("text").attr("class", "viz-text").attr("x", zx1 + 59).attr("y", sy + sh / 2 + 5).attr("text-anchor", "middle").style("font-size", "13px").style("font-weight", 600).text("question");
  const docsG = svg.append("g");
  const docsLabel = svg.append("text").attr("class", "viz-text").attr("x", (zx0 + zx1) / 2).attr("y", sy + sh + 30).attr("text-anchor", "middle").style("font-size", "13px");
  const readout = svg.append("text").attr("class", "viz-text").attr("x", (zx0 + zx1) / 2).attr("y", H - 14).attr("text-anchor", "middle").style("font-size", "15px");

  // the draggable needle
  const needle = svg.append("g").style("cursor", "ew-resize").style("touch-action", "none");
  needle.append("rect").attr("class", "n-doc").attr("y", sy).attr("height", sh).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5);
  needle.append("path").attr("d", "M-9,-22 H9 L0,-8 Z").attr("transform", `translate(0,${sy})`).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2);
  needle.append("text").attr("class", "viz-label halo").attr("y", sy - 28).attr("text-anchor", "middle").style("font-size", "12px").text("needle");

  // ---- state ----
  let depth = 0.5;
  let fill = 0.3;
  let probeTimer = null;
  const nDocs = () => Math.round(6 + fill * 34);

  const line = d3.line().x((d) => x(d[0])).y((d) => y(d[1])).curve(d3.curveMonotoneX);
  const pts = (f) => d3.range(0, 1.0001, 0.02).map((d) => [d, score(d, f)]);
  ghost.attr("d", line(pts(FILL0)));

  // Document i sits at depth i / (n - 1), so the chart's x-scale lines up with the strip.
  function snap() {
    const n = nDocs();
    const k = Math.round(depth * (n - 1));
    return { n, k, d: k / (n - 1), w: Math.min(28, (zx1 - zx0) / (n - 1) - 3) };
  }

  function draw(dur = 250) {
    const { n, k, d, w } = snap();
    docsG
      .selectAll("rect")
      .data(d3.range(n))
      .join("rect")
      .attr("x", (i) => x(i / (n - 1)) - w / 2)
      .attr("y", sy)
      .attr("width", w)
      .attr("height", sh)
      .attr("fill", C.stone)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.5)
      .attr("opacity", (i) => (i === k ? 0 : 1));
    docsLabel.text(`${n} retrieved documents · window ${Math.round(fill * 100)}% full`);
    needle.select(".n-doc").attr("x", -w / 2).attr("width", w);
    const cx = x(d);
    const s = score(d, fill);
    needle.attr("transform", `translate(${cx},0)`);
    curve.transition("curve").duration(dur).attr("d", line(pts(fill)));
    curveLabel.transition("curve").duration(dur).attr("y", y(score(1, fill)) + 18);
    lostLabel.transition("curve").duration(dur).attr("x", x(0.5)).attr("y", y(score(0.5, fill)) + 24);
    rot.transition("curve").duration(dur).style("opacity", fill > 0.45 ? 1 : 0);
    const rx = x(0.86);
    rotArrow.attr("d", `M${rx},${y(score(0.86, FILL0)) + 6} V${y(score(0.86, fill)) - 8}`);
    rotText.attr("x", rx - 8).attr("y", (y(score(0.86, FILL0)) + y(score(0.86, fill))) / 2 + 4).attr("text-anchor", "end");
    guide.attr("x1", cx).attr("x2", cx).attr("y1", sy - 30).transition("dot").duration(dur).attr("y2", y(s));
    dot.attr("cx", cx).transition("dot").duration(dur).attr("cy", y(s));
    readout.html(
      `Needle in document <tspan style="font-weight:700">${k + 1} of ${n}</tspan> · <tspan style="font-weight:700;fill:${s < 0.55 ? C.rose : s < 0.75 ? C.ink : C.good}">${verdict(s)}</tspan>`
    );
  }

  function setDepth(v, fromSlider = false) {
    depth = Math.max(0, Math.min(1, v));
    if (!fromSlider) depthS.set(Math.round(depth * 100));
    draw(120);
  }

  needle.call(
    d3.drag().on("drag", (e) => {
      stopProbe();
      setDepth((e.x - zx0) / (zx1 - zx0));
    })
  );
  docsG.style("cursor", "pointer").on("click", (e) => {
    stopProbe();
    setDepth((d3.pointer(e, svg.node())[0] - zx0) / (zx1 - zx0));
  });

  // ---- probe sweep: plant the needle at 11 depths ----
  function stopProbe() {
    clearTimeout(probeTimer);
    probeTimer = null;
  }
  function clearProbe() {
    stopProbe();
    probeG.selectAll("*").remove();
  }
  function runProbe() {
    clearProbe();
    const r = rng(7 + Math.round(fill * 100));
    const depths = d3.range(0, 1.0001, 0.1);
    const plant = (i) => {
      depth = depths[i];
      if (!reducedMotion) setDepth(depth);
      const { d } = snap();
      const v = score(d, fill) + (r() - 0.5) * 0.08;
      const g = probeG.append("g").attr("transform", `translate(${x(d)},${y(v)})`);
      g.append("rect").attr("x", -6).attr("y", -6).attr("width", 12).attr("height", 12).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
      if (!reducedMotion) g.attr("opacity", 0).transition().duration(250).attr("opacity", 1);
    };
    if (reducedMotion) {
      const keep = depth;
      depths.forEach((_, i) => plant(i));
      depth = keep;
      return;
    }
    let i = 0;
    const next = () => {
      plant(i++);
      if (i < depths.length) probeTimer = setTimeout(next, 420);
      else probeTimer = null;
    };
    next();
  }

  const ctr = document.querySelector("#needle-controls");
  const depthS = slider(ctr, {
    label: "Needle position",
    min: 0,
    max: 100,
    value: depth * 100,
    format: (v) => (v < 15 ? `${v}% · near start` : v > 85 ? `${v}% · near end` : `${v}% deep`),
    onInput: (v) => (stopProbe(), setDepth(v / 100, true)),
  });
  slider(ctr, {
    label: "Fill the window",
    min: 10,
    max: 100,
    step: 5,
    value: fill * 100,
    format: (v) => `${v}%`,
    onInput: (v) => {
      fill = v / 100;
      clearProbe();
      draw(200);
    },
  });
  const acts = document.createElement("div");
  acts.className = "btn-group";
  ctr.append(acts);
  button(acts, "Run a needle probe", runProbe);
  button(acts, "Clear", clearProbe);

  draw(0);
}
