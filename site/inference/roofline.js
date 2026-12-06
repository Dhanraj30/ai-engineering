// Two figures about the memory wall:
//  - a roofline showing why decode is memory-bound and prefill compute-bound;
//  - the batch-1 decode ceiling: bandwidth / model bytes.
import { d3, svgIn, C, slider, buttons } from "../shared/js/viz.js";

const BW = 2e12; // bytes/s (illustrative accelerator, matches the notes' ~2 TB/s)
const PEAK = 300e12; // FLOP/s (illustrative)
const PARAMS = 7e9;
const PREC = [
  { value: 2, label: "FP16" },
  { value: 1, label: "INT8" },
  { value: 0.5, label: "INT4" },
];
const human = d3.format(",.0f");

/* ================= Roofline ================= */
export function mountRoofline() {
  const W = 1000;
  const H = 430;
  const svg = svgIn("#roofline-viz", W, H, { label: "Roofline: achievable compute against arithmetic intensity" });
  const m = { l: 78, r: 360, t: 34, b: 58 };
  const x = d3.scaleLog().domain([0.5, 3e4]).range([m.l, W - m.r]);
  const y = d3.scaleLog().domain([0.5, 1000]).range([H - m.b, m.t]);
  const roof = (I) => Math.min(PEAK, BW * I) / 1e12; // TFLOP/s
  const ridge = PEAK / BW;

  // regions
  svg.append("rect").attr("x", m.l).attr("y", m.t).attr("width", x(ridge) - m.l).attr("height", H - m.b - m.t).attr("fill", C.cyan).attr("opacity", 0.16);
  svg.append("rect").attr("x", x(ridge)).attr("y", m.t).attr("width", W - m.r - x(ridge)).attr("height", H - m.b - m.t).attr("fill", C.orange).attr("opacity", 0.1);
  svg.append("text").attr("class", "viz-label").attr("x", m.l + 10).attr("y", m.t + 20).style("fill", C.sea).text("memory-bandwidth-bound");
  svg.append("text").attr("class", "viz-label").attr("x", W - m.r - 10).attr("y", H - m.b - 14).attr("text-anchor", "end").style("fill", C.coral).text("compute-bound");

  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).tickValues([1, 10, 100, 1000, 10000]).tickFormat(d3.format(",")));
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(${m.l},0)`)
    .call(d3.axisLeft(y).tickValues([1, 3, 10, 30, 100, 300, 1000]).tickFormat(d3.format(",")));
  svg.append("text").attr("class", "viz-label").attr("x", (m.l + W - m.r) / 2).attr("y", H - 14).attr("text-anchor", "middle").text("arithmetic intensity (FLOPs per byte)");
  svg.append("text").attr("class", "viz-label").attr("transform", `translate(20,${(m.t + H - m.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").text("achievable TFLOP/s");

  // the roof
  const pts = d3.range(-0.3, 4.48, 0.02).map((e) => [10 ** e, roof(10 ** e)]);
  svg.append("path").attr("d", d3.line().x((d) => x(d[0])).y((d) => y(d[1]))(pts)).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 4);
  svg.append("line").attr("x1", x(ridge)).attr("x2", x(ridge)).attr("y1", y(roof(ridge))).attr("y2", H - m.b).attr("stroke", C.ink).attr("stroke-dasharray", "4 4");
  svg.append("text").attr("class", "viz-text halo").attr("x", x(ridge) + 6).attr("y", y(roof(ridge)) + 18).style("font-size", "12px").text(`ridge ≈ ${ridge} FLOPs/byte`);
  svg.append("text").attr("class", "viz-text halo").attr("x", x(1.1)).attr("y", y(roof(1.1) * 1.7)).attr("transform", `rotate(-33 ${x(1.1)} ${y(roof(1.1) * 1.7)})`).style("font-size", "12px").text("roof = bandwidth × intensity");
  svg.append("text").attr("class", "viz-text halo").attr("x", W - m.r - 6).attr("y", y(PEAK / 1e12) + 20).attr("text-anchor", "end").style("font-size", "12px").text("roof = peak compute");

  const trail = svg.append("g");
  const prefG = svg.append("g");
  prefG.append("circle").attr("r", 10).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const prefT = prefG.append("text").attr("class", "viz-label halo").attr("y", -16).attr("text-anchor", "middle");
  const decG = svg.append("g");
  decG.append("circle").attr("r", 10).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const decT = decG.append("text").attr("class", "viz-label halo").attr("x", 14).attr("y", 24);

  // readout panel
  const rx = W - m.r + 36;
  const panel = svg.append("g").attr("transform", `translate(${rx},${m.t})`);
  const block = (yy, title, fill) => {
    const g = panel.append("g").attr("transform", `translate(0,${yy})`);
    g.append("rect").attr("width", 300).attr("height", 160).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("rect").attr("width", 300).attr("height", 26).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("text").attr("class", "viz-label").attr("x", 10).attr("y", 18).text(title);
    const lines = d3.range(5).map((i) => g.append("text").attr("class", "viz-text").attr("x", 12).attr("y", 50 + i * 24).style("font-size", "13px"));
    return lines;
  };
  const dec = block(0, "decode · one new token each", C.banana);
  const pre = block(182, "prefill · whole prompt at once", C.magenta);

  let batch = 1;
  let bytes = 2;
  let prompt = 2048;

  function draw(dur = 400) {
    const Id = (2 * batch) / bytes; // FLOPs per weight-byte for one decode step
    const Ip = (2 * prompt) / bytes;
    const pd = roof(Id);
    const pp = roof(Ip);
    decG.transition().duration(dur).attr("transform", `translate(${x(Id)},${y(pd)})`);
    prefG.transition().duration(dur).attr("transform", `translate(${x(Ip)},${y(pp)})`);
    decT.text(`decode · batch ${batch}`);
    prefT.text(`prefill · ${d3.format(",")(prompt)} tokens`);

    trail
      .selectAll("circle")
      .data(d3.range(0, 10).map((e) => 2 ** e))
      .join("circle")
      .attr("r", 3.5)
      .attr("fill", C.ink)
      .attr("opacity", 0.25)
      .transition()
      .duration(dur)
      .attr("cx", (b) => x((2 * b) / bytes))
      .attr("cy", (b) => y(roof((2 * b) / bytes)));

    const tokAll = (pd * 1e12) / (2 * PARAMS);
    const memBound = Id < ridge;
    dec[0].text(`intensity ≈ ${d3.format(",.3~f")(Id)} FLOPs/byte`);
    dec[1].text(`${memBound ? "memory-bound" : "compute-bound"}: ${d3.format(",.3~r")(pd)} TFLOP/s (${Math.round((pd / (PEAK / 1e12)) * 100)}% of peak)`).style("fill", memBound ? C.sea : C.coral).style("font-weight", 700);
    dec[2].text(`7B model: ${human(tokAll)} tokens/s in total,`);
    dec[3].text(`≈ ${human(tokAll / batch)} tokens/s for each sequence`);
    dec[4].text(memBound ? "more batch = free throughput" : "past the ridge: users start to wait").style("font-style", "italic");

    const memP = Ip < ridge;
    pre[0].text(`intensity ≈ ${d3.format(",.3~f")(Ip)} FLOPs/byte`);
    pre[1].text(`${memP ? "memory-bound" : "compute-bound"}: ${d3.format(",.3~r")(pp)} TFLOP/s`).style("fill", memP ? C.sea : C.coral).style("font-weight", 700);
    pre[2].text("each weight read once,");
    pre[3].text(`used for all ${d3.format(",")(prompt)} prompt tokens`);
    pre[4].text("long prompts → long prefill → high TTFT").style("font-style", "italic");
  }

  const ctr = document.querySelector("#roofline-controls");
  slider(ctr, {
    label: "Decode batch size",
    min: 0,
    max: 9,
    step: 1,
    value: 0,
    format: (v) => 2 ** v,
    onInput: (v) => ((batch = 2 ** v), draw()),
  });
  buttons(ctr, { label: "Weight precision", options: PREC, value: bytes, onChange: (v) => ((bytes = v), draw()) });
  slider(ctr, {
    label: "Prompt length",
    min: 4,
    max: 13,
    step: 1,
    value: 11,
    format: (v) => d3.format(",")(2 ** v),
    onInput: (v) => ((prompt = 2 ** v), draw()),
  });
  draw(0);
}

/* ================= Batch-1 decode ceiling ================= */
const CEIL_PREC = [
  { value: 4, label: "FP32" },
  { value: 2, label: "FP16" },
  { value: 1, label: "INT8" },
  { value: 0.5, label: "INT4" },
];

export function mountCeiling() {
  const W = 800;
  const H = 360;
  const svg = svgIn("#ceiling-viz", W, H, { label: "Batch-1 decode speed ceiling for each precision" });

  const eq = svg.append("text").attr("class", "viz-mono").attr("x", W / 2).attr("y", 48).attr("text-anchor", "middle").style("font-size", "24px").style("font-weight", 600);
  const sub = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 74).attr("text-anchor", "middle").style("font-size", "13px");

  const bx = 220;
  const bw = 400;
  const by = d3.scaleBand().domain(d3.range(4)).range([100, 260]).padding(0.25);
  const rows = svg
    .append("g")
    .selectAll("g")
    .data(CEIL_PREC)
    .join("g")
    .attr("transform", (d, i) => `translate(0,${by(i)})`);
  rows.append("text").attr("class", "viz-label").attr("x", 30).attr("y", by.bandwidth() / 2 + 5).text((d) => d.label);
  rows.append("text").attr("class", "size viz-mono").attr("x", bx - 12).attr("y", by.bandwidth() / 2 + 5).attr("text-anchor", "end").style("font-size", "13px");
  rows.append("rect").attr("x", bx).attr("width", bw).attr("height", by.bandwidth()).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1);
  rows.append("rect").attr("class", "bar").attr("x", bx).attr("height", by.bandwidth()).attr("width", 0).attr("stroke", C.ink).attr("stroke-width", 1.5);
  rows.append("text").attr("class", "val viz-mono").attr("y", by.bandwidth() / 2 + 5).style("font-size", "13px").style("font-weight", 600);

  // one second of output at the ceiling
  const cy = 290;
  const cx0 = 30;
  const cx1 = W - 30;
  svg.append("text").attr("class", "viz-label").attr("x", cx0).attr("y", cy - 8).text("one second of decode at the ceiling");
  const combT = svg.append("text").attr("class", "viz-mono").attr("x", cx1).attr("y", cy - 8).attr("text-anchor", "end").style("font-size", "12px");
  svg.append("rect").attr("x", cx0).attr("y", cy).attr("width", cx1 - cx0).attr("height", 34).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  const comb = svg.append("g");

  let params = 7;
  let bytes = 2;
  let bwTB = 2;

  function draw(dur = 400) {
    const all = CEIL_PREC.map((p) => {
      const gb = params * p.value; // params in billions × bytes = GB
      return { ...p, gb, tps: (bwTB * 1000) / gb };
    });
    const max = d3.max(all, (d) => d.tps);
    const sx = d3.scaleLinear().domain([0, max]).range([0, bw]);
    const sel = all.find((d) => d.value === bytes);
    rows.data(all);
    rows.select(".size").text((d) => `${d3.format(".3~r")(d.gb)} GB`);
    rows
      .select(".bar")
      .attr("fill", (d) => (d.value === bytes ? C.orange : C.banana))
      .transition()
      .duration(dur)
      .attr("width", (d) => sx(d.tps));
    rows
      .select(".val")
      .transition()
      .duration(dur)
      .attr("x", (d) => bx + sx(d.tps) + 8)
      .text((d) => `${human(d.tps)} tok/s`);
    rows.select(".viz-label").style("text-decoration", (d) => (d.value === bytes ? "underline" : null));

    eq.text(`${d3.format(".1f")(bwTB)} TB/s ÷ ${d3.format(".3~r")(sel.gb)} GB ≈ ${human(sel.tps)} tokens/s`);
    const fp16 = all.find((d) => d.value === 2);
    sub.text(sel.value === 2 ? "batch size 1, every weight read once per token" : `${d3.format(".2~f")(sel.tps / fp16.tps)}× the FP16 ceiling: fewer bytes per token`);

    const n = Math.round(sel.tps);
    const shown = Math.min(n, 1500);
    const step = (cx1 - cx0 - 8) / Math.max(shown, 1);
    combT.text(`${d3.format(",")(n)} tokens`);
    comb
      .selectAll("rect")
      .data(d3.range(shown))
      .join("rect")
      .attr("y", cy + 6)
      .attr("height", 22)
      .attr("fill", C.banana)
      .attr("stroke", step > 4 ? C.ink : "none")
      .attr("stroke-width", 0.8)
      .attr("x", (i) => cx0 + 4 + i * step)
      .attr("width", Math.max(0.6, step * 0.6))
      .attr("opacity", 0)
      .transition("drip")
      .delay((i) => (i / shown) * 900)
      .duration(80)
      .attr("opacity", 1);
  }

  const ctr = document.querySelector("#ceiling-controls");
  slider(ctr, {
    label: "Parameters",
    min: 1,
    max: 70,
    step: 1,
    value: params,
    format: (v) => `${v}B`,
    onInput: (v) => ((params = v), draw()),
  });
  buttons(ctr, { label: "Precision", options: CEIL_PREC, value: bytes, onChange: (v) => ((bytes = v), draw()) });
  slider(ctr, {
    label: "Memory bandwidth",
    min: 0.5,
    max: 5,
    step: 0.1,
    value: bwTB,
    format: (v) => `${v.toFixed(1)} TB/s`,
    onInput: (v) => ((bwTB = v), draw()),
  });
  draw(0);
}
