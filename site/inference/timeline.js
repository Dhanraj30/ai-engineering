// One request's timeline: queue -> prefill -> decode ticks, with TTFT, TPOT and
// total latency annotated, plus a zoom strip around the first token.
import { d3, svgIn, C, slider } from "../shared/js/viz.js";
import { hatchPattern, secs } from "./util.js";

// Illustrative serving constants.
const PREFILL_TPS = 8000; // prompt tokens processed per second in prefill
const TPOT = 0.03; // seconds per output token in decode

export function mountTimeline() {
  const W = 1000;
  const H = 360;
  const svg = svgIn("#timeline-viz", W, H, { label: "Timeline of one request: queueing, prefill and decode" });
  const hatch = hatchPattern(svg, "tl-hatch");
  const L = 60;
  const R = 950;
  const barY = 92;
  const barH = 34;

  let promptToks = 2000;
  let outToks = 120;
  let queue = 0.2;

  svg.append("text").attr("class", "viz-label").attr("x", L).attr("y", 26).text("one request, start to finish");
  const x = d3.scaleLinear().range([L, R]);
  const axisG = svg.append("g").attr("class", "axis").attr("transform", `translate(0,${barY + barH + 6})`);

  const queueR = svg.append("rect").attr("y", barY).attr("height", barH).attr("fill", hatch).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const prefR = svg.append("rect").attr("y", barY).attr("height", barH).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const ticksG = svg.append("g");
  const qLab = svg.append("text").attr("class", "viz-label halo").attr("y", barY + barH / 2 + 4).attr("text-anchor", "middle").style("font-size", "11px");
  const pLab = svg.append("text").attr("class", "viz-label").attr("y", barY + barH / 2 + 4).attr("text-anchor", "middle").style("font-size", "11px");

  // brackets above the bar
  const ttftB = svg.append("path").attr("fill", "none").attr("stroke", C.rose).attr("stroke-width", 2.5);
  const ttftT = svg.append("text").attr("class", "viz-label halo").attr("y", barY - 24).style("fill", C.rose);
  const decB = svg.append("path").attr("fill", "none").attr("stroke", C.sea).attr("stroke-width", 2.5);
  const decT = svg.append("text").attr("class", "viz-label halo").attr("y", barY - 24).attr("text-anchor", "middle").style("fill", C.sea);

  // zoom window marker on the main bar + connectors
  const zoomBox = svg.append("rect").attr("y", barY - 6).attr("height", barH + 12).attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 2.5);
  const conn = svg.append("path").attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 1.5).attr("stroke-dasharray", "4 4");

  // zoom strip
  const zY = 236;
  const zH = 40;
  const zL = 200;
  const zR = 800;
  svg.append("text").attr("class", "viz-label").attr("x", zL - 14).attr("y", zY + 16).attr("text-anchor", "end").text("zoom:");
  svg.append("text").attr("class", "viz-label").attr("x", zL - 14).attr("y", zY + 32).attr("text-anchor", "end").text("first token");
  // legend
  const lg = svg.append("g").attr("transform", `translate(${R - 330},26)`);
  [
    ["queue", hatch],
    ["prefill", C.magenta],
    ["decode: one tick per token", C.banana],
  ].forEach(([t, f], i) => {
    const gx = [0, 80, 165][i];
    lg.append("rect").attr("x", gx).attr("y", -10).attr("width", 14).attr("height", 14).attr("fill", f).attr("stroke", C.ink);
    lg.append("text").attr("class", "viz-text").attr("x", gx + 20).attr("y", 1).style("font-size", "12px").text(t);
  });
  svg.append("rect").attr("x", zL).attr("y", zY).attr("width", zR - zL).attr("height", zH).attr("fill", C.white).attr("stroke", C.orange).attr("stroke-width", 2.5);
  const zClip = svg.append("clipPath").attr("id", "tl-zclip").append("rect").attr("x", zL).attr("y", zY).attr("width", zR - zL).attr("height", zH);
  void zClip;
  const zG = svg.append("g").attr("clip-path", "url(#tl-zclip)");
  const zAnn = svg.append("g");

  const readout = svg.append("text").attr("class", "viz-mono").attr("x", W / 2).attr("y", 338).attr("text-anchor", "middle").style("font-size", "14px");

  function draw(dur = 350) {
    const prefill = promptToks / PREFILL_TPS;
    const ttft = queue + prefill;
    const total = ttft + TPOT * (outToks - 1);
    x.domain([0, total * 1.04]);
    axisG
      .transition()
      .duration(dur)
      .call(d3.axisBottom(x).ticks(8).tickFormat((v) => (total < 2 ? `${Math.round(v * 1000)} ms` : `${d3.format(".2~f")(v)} s`)));

    queueR.transition().duration(dur).attr("x", x(0)).attr("width", Math.max(0, x(queue) - x(0)));
    prefR.transition().duration(dur).attr("x", x(queue)).attr("width", Math.max(1, x(ttft) - x(queue)));
    qLab.transition().duration(dur).attr("x", (x(0) + x(queue)) / 2).text(x(queue) - x(0) > 56 ? "queue" : "");
    pLab.transition().duration(dur).attr("x", (x(queue) + x(ttft)) / 2).text(x(ttft) - x(queue) > 64 ? "prefill" : "");

    // one tick per output token: token i appears at ttft + i * TPOT
    const times = d3.range(outToks).map((i) => ttft + i * TPOT);
    const step = x(TPOT) - x(0);
    const tw = Math.max(1.2, Math.min(10, step * 0.55));
    ticksG
      .selectAll("rect")
      .data(times)
      .join("rect")
      .attr("y", barY)
      .attr("height", barH)
      .attr("fill", C.banana)
      .attr("stroke", step > 4 ? C.ink : "none")
      .attr("stroke-width", 1)
      .transition()
      .duration(dur)
      .attr("x", (t) => x(t))
      .attr("width", tw);

    const by = barY - 14;
    ttftB.transition().duration(dur).attr("d", `M${x(0)},${by + 6} V${by} H${x(ttft)} V${by + 6}`);
    ttftT
      .attr("text-anchor", "start")
      .transition()
      .duration(dur)
      .attr("x", x(0))
      .text(`TTFT ${secs(ttft)}`);
    const decMid = (x(ttft) + x(total)) / 2;
    decB.transition().duration(dur).attr("d", `M${x(ttft) + 3},${by + 6} V${by} H${x(total) + tw} V${by + 6}`);
    decT
      .transition()
      .duration(dur)
      .attr("x", Math.max(decMid, x(0) + 230))
      .text(`decode: ${outToks - 1} × TPOT`);

    // zoom: from just before the first token to 5 tokens after it
    const z0 = Math.max(0, ttft - 2.2 * TPOT);
    const z1 = ttft + 6.5 * TPOT;
    const zx = d3.scaleLinear().domain([z0, z1]).range([zL, zR]);
    zoomBox.transition().duration(dur).attr("x", x(z0) - 2).attr("width", Math.max(6, x(z1) - x(z0) + 4));
    conn.transition().duration(dur).attr("d", `M${x(z0) - 2},${barY + barH + 6} L${zL},${zY} M${x(z1) + 2},${barY + barH + 6} L${zR},${zY}`);

    zG.selectAll("*").remove();
    zAnn.selectAll("*").remove();
    zG.append("rect").attr("x", zx(Math.max(z0, queue))).attr("y", zY).attr("width", Math.max(0, zx(ttft) - zx(Math.max(z0, queue)))).attr("height", zH).attr("fill", C.magenta).attr("stroke", C.ink);
    if (queue > z0) zG.append("rect").attr("x", zL).attr("y", zY).attr("width", Math.max(0, zx(queue) - zL)).attr("height", zH).attr("fill", hatch);
    const zw = zx(TPOT) - zx(0);
    times.slice(0, 8).forEach((t, i) => {
      zG.append("rect").attr("x", zx(t)).attr("y", zY).attr("width", zw * 0.55).attr("height", zH).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 1.5);
      if (i < 6) zG.append("text").attr("class", "viz-mono").attr("x", zx(t) + zw * 0.275).attr("y", zY + zH / 2 + 4).attr("text-anchor", "middle").style("font-size", "11px").text(`t${i + 1}`);
    });
    if (outToks >= 3) {
      const a = zx(times[1]);
      const b = zx(times[2]);
      zAnn.append("path").attr("d", `M${a},${zY + zH + 4} V${zY + zH + 12} H${b} V${zY + zH + 4}`).attr("fill", "none").attr("stroke", C.sea).attr("stroke-width", 2.5);
      zAnn.append("text").attr("class", "viz-label").attr("x", (a + b) / 2).attr("y", zY + zH + 28).attr("text-anchor", "middle").style("fill", C.sea).text(`TPOT ${secs(TPOT)}`);
    }
    zAnn.append("text").attr("class", "viz-label").attr("x", zx(ttft)).attr("y", zY - 6).attr("text-anchor", "middle").style("fill", C.rose).style("font-size", "11px").text("first token ▾");

    readout.text(`total = ${secs(ttft)} + ${secs(TPOT)} × ${outToks - 1} = ${secs(total)}`);
  }

  const ctr = document.querySelector("#timeline-controls");
  slider(ctr, {
    label: "Prompt tokens",
    min: 100,
    max: 16000,
    step: 100,
    value: promptToks,
    format: d3.format(","),
    onInput: (v) => ((promptToks = v), draw()),
  });
  slider(ctr, {
    label: "Output tokens",
    min: 3,
    max: 400,
    step: 1,
    value: outToks,
    format: (v) => v,
    onInput: (v) => ((outToks = v), draw()),
  });
  slider(ctr, {
    label: "Queueing (server load)",
    min: 0,
    max: 1.5,
    step: 0.05,
    value: queue,
    format: (v) => secs(v),
    onInput: (v) => ((queue = v), draw()),
  });
  draw(0);
}
