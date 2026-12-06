// Hero: one request through a model. Prefill: every prompt token enters at
// once and the cores light up (compute-bound). Decode: each output token needs
// a full sweep over the weights in memory (memory-bound), so tokens drip out.
// A timeline along the bottom marks TTFT and TPOT.
import { d3, svgIn, C, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { arrowMarker } from "./util.js";

const PROMPT = ["Explain", " the", " KV", " cache", " in", " one", " line", ":"];
const OUTPUT = [" Saved", " keys", " and", " values", ",", " reused", " every", " step", "."];

export function mountHero(sel) {
  const W = 1000;
  const H = 400;
  const svg = svgIn(sel, W, H);
  const arrow = arrowMarker(svg, "hero-arrow", C.ink, 7);

  /* ---- prompt column (left) ---- */
  const px = 30;
  const py = d3.scaleBand().domain(d3.range(PROMPT.length)).range([44, 284]).padding(0.18);
  svg.append("text").attr("class", "viz-label").attr("x", px).attr("y", 28).text("prompt");
  const prompt = svg
    .append("g")
    .selectAll("g")
    .data(PROMPT)
    .join("g")
    .attr("transform", (d, i) => `translate(${px},${py(i)})`);
  prompt.append("rect").attr("width", 112).attr("height", py.bandwidth()).attr("rx", 3).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2);
  prompt
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", 10)
    .attr("y", py.bandwidth() / 2 + 5)
    .style("font-size", "14px")
    .text((d) => d.replace(/^ /, "·"));

  /* ---- model: weights grid in memory + compute ---- */
  const mx = 236;
  const my = 44;
  const mw = 380;
  const mh = 240;
  svg.append("rect").attr("x", mx).attr("y", my).attr("width", mw).attr("height", mh).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 3);
  svg.append("text").attr("class", "viz-label").attr("x", mx).attr("y", 28).text("model weights in GPU memory");
  const cols = 14;
  const rows = 7;
  const cw = 22;
  const gx = mx + 22;
  const gy = my + 22;
  const cells = d3.range(cols * rows).map((i) => ({ c: i % cols, r: Math.floor(i / cols) }));
  const cellSel = svg
    .append("g")
    .selectAll("rect")
    .data(cells)
    .join("rect")
    .attr("x", (d) => gx + d.c * (cw + 2))
    .attr("y", (d) => gy + d.r * (cw + 2))
    .attr("width", cw)
    .attr("height", cw)
    .attr("fill", C.magenta)
    .attr("fill-opacity", 0.35)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1);
  // read-head that sweeps the weights during each decode step
  const sweep = svg
    .append("rect")
    .attr("y", gy - 6)
    .attr("height", rows * (cw + 2) + 10)
    .attr("width", 10)
    .attr("fill", C.banana)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5)
    .attr("opacity", 0);
  const phaseT = svg
    .append("text")
    .attr("class", "viz-label")
    .attr("x", mx + mw / 2)
    .attr("y", my + mh - 26)
    .attr("text-anchor", "middle")
    .style("font-size", "13px");
  const boundT = svg
    .append("text")
    .attr("class", "viz-text")
    .attr("x", mx + mw / 2)
    .attr("y", my + mh - 9)
    .attr("text-anchor", "middle")
    .style("font-size", "12px")
    .style("font-weight", 700);

  /* ---- KV cache column ---- */
  const kx = 640;
  svg.append("text").attr("class", "viz-label").attr("x", kx).attr("y", 28).text("KV cache");
  svg.append("rect").attr("x", kx).attr("y", my).attr("width", 64).attr("height", mh).attr("fill", "rgba(255,255,255,0.7)").attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "5 4");
  const kvG = svg.append("g");
  const kvH = (mh - 8) / (PROMPT.length + OUTPUT.length);

  /* ---- output (right) ---- */
  const ox = 730;
  svg.append("text").attr("class", "viz-label").attr("x", ox).attr("y", 28).text("output, one token at a time");
  const outG = svg.append("g");
  const packets = svg.append("g");

  /* ---- timeline ---- */
  const ty = 352;
  const t0 = 40;
  const tx = (ms) => t0 + ms * 0.56; // ms -> px
  const PREFILL_MS = 340;
  const TPOT_MS = 150;
  svg.append("line").attr("x1", t0).attr("x2", 960).attr("y1", ty).attr("y2", ty).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow);
  svg.append("text").attr("class", "viz-label").attr("x", 960).attr("y", ty + 22).attr("text-anchor", "end").text("time");
  const tlG = svg.append("g");
  const annG = svg.append("g");

  let timers = [];
  let running = false;
  const later = (fn, ms) => timers.push(setTimeout(() => running && fn(), ms));

  function reset() {
    timers.forEach(clearTimeout);
    timers = [];
    cellSel.interrupt().attr("fill", C.magenta).attr("fill-opacity", 0.35);
    sweep.interrupt().attr("opacity", 0);
    prompt.select("rect").attr("fill", C.peach);
    kvG.selectAll("*").remove();
    outG.selectAll("*").remove();
    tlG.selectAll("*").remove();
    annG.selectAll("*").remove();
    packets.selectAll("*").remove();
    phaseT.text("");
    boundT.text("");
  }

  function kvBlock(i, fill, dur = 300) {
    kvG
      .append("rect")
      .attr("x", kx + 6)
      .attr("y", my + 4 + i * kvH)
      .attr("width", 52)
      .attr("height", kvH - 2)
      .attr("fill", fill)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1)
      .attr("opacity", 0)
      .transition()
      .duration(dur)
      .attr("opacity", 1);
  }

  // output chips wrap in a 2-column flow
  function outPos(i) {
    return [ox + (i % 2) * 124, my + Math.floor(i / 2) * 44];
  }

  function emit(i) {
    const [x, y] = outPos(i);
    const g = outG.append("g").attr("transform", `translate(${mx + mw - 40},${my + mh / 2})`).style("opacity", 0);
    g.append("rect").attr("width", 112).attr("height", 32).attr("rx", 3).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("text").attr("class", "viz-mono").attr("x", 10).attr("y", 21).style("font-size", "14px").text(OUTPUT[i].replace(/^ /, "·"));
    g.transition().duration(420).ease(d3.easeCubicOut).attr("transform", `translate(${x},${y})`).style("opacity", 1);
  }

  function prefill() {
    phaseT.text("prefill · all tokens at once").style("fill", C.rose);
    boundT.text("every core busy: compute-bound").style("fill", C.rose);
    // every prompt token sends a packet at the same moment
    prompt.select("rect").transition().duration(250).attr("fill", C.salmon);
    PROMPT.forEach((_, i) => {
      packets
        .append("circle")
        .attr("r", 6)
        .attr("fill", C.peach)
        .attr("stroke", C.ink)
        .attr("stroke-width", 1.5)
        .attr("cx", px + 112)
        .attr("cy", py(i) + py.bandwidth() / 2)
        .transition()
        .duration(380)
        .ease(d3.easeCubicIn)
        .attr("cx", mx + 10)
        .attr("cy", my + 40 + i * 22)
        .remove();
    });
    // every core busy: the whole grid flashes hot
    cellSel
      .transition("heat")
      .delay(360)
      .duration(220)
      .attr("fill", C.orange)
      .attr("fill-opacity", 0.9)
      .transition("heat")
      .delay((d) => 200 + d.c * 12)
      .duration(400)
      .attr("fill", C.magenta)
      .attr("fill-opacity", 0.35);
    PROMPT.forEach((_, i) => later(() => kvBlock(i, C.peach, 250), 420));
    tlG
      .append("rect")
      .attr("x", tx(0))
      .attr("y", ty - 26)
      .attr("height", 20)
      .attr("width", 0)
      .attr("fill", C.magenta)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.5)
      .transition()
      .duration(PREFILL_MS * 2.2)
      .ease(d3.easeLinear)
      .attr("width", tx(PREFILL_MS) - tx(0));
    tlG.append("text").attr("class", "viz-label").attr("x", tx(PREFILL_MS / 2)).attr("y", ty - 32).attr("text-anchor", "middle").style("font-size", "11px").text("prefill");
  }

  function decodeStep(i, last) {
    phaseT.text("decode · one token per pass").style("fill", C.sea);
    boundT.text("read every weight for one token: memory-bound").style("fill", C.sea);
    sweep
      .interrupt()
      .attr("x", gx - 6)
      .attr("opacity", 0.85)
      .transition()
      .duration(420)
      .ease(d3.easeLinear)
      .attr("x", gx + cols * (cw + 2) - 4)
      .transition()
      .duration(80)
      .attr("opacity", 0);
    later(() => {
      emit(i);
      kvBlock(PROMPT.length + i, C.banana);
      const at = PREFILL_MS + i * TPOT_MS;
      tlG
        .append("rect")
        .attr("x", tx(at))
        .attr("y", ty - 26)
        .attr("width", 8)
        .attr("height", 20)
        .attr("fill", C.banana)
        .attr("stroke", C.ink)
        .attr("stroke-width", 1.5)
        .attr("opacity", 0)
        .transition()
        .duration(200)
        .attr("opacity", 1);
      if (i === 0) {
        drawBracket(t0, tx(at) + 8, ty + 8, "TTFT", C.rose);
      }
      if (i === 2) {
        drawBracket(tx(PREFILL_MS + TPOT_MS) + 8, tx(PREFILL_MS + 2 * TPOT_MS) + 8, ty + 8, "TPOT", C.sea);
      }
      if (last) {
        phaseT.text("done").style("fill", C.ink);
        boundT.text("latency = TTFT + TPOT × (n − 1)").style("fill", C.ink);
      }
    }, 440);
  }

  function drawBracket(x1, x2, y, label, color) {
    const g = annG.append("g").style("opacity", 0);
    g.append("path").attr("d", `M${x1},${y} V${y + 8} H${x2} V${y}`).attr("fill", "none").attr("stroke", color).attr("stroke-width", 2.5);
    g.append("text").attr("class", "viz-label").attr("x", (x1 + x2) / 2).attr("y", y + 26).attr("text-anchor", "middle").style("fill", color).text(label);
    g.transition().duration(300).style("opacity", 1);
  }

  function cycle() {
    reset();
    later(prefill, 400);
    const start = 400 + 1100;
    OUTPUT.forEach((_, i) => later(() => decodeStep(i, i === OUTPUT.length - 1), start + i * 640));
    const end = start + OUTPUT.length * 640 + 2400;
    later(() => {
      outG.transition().duration(400).style("opacity", 0);
      kvG.transition().duration(400).style("opacity", 0);
      tlG.transition().duration(400).style("opacity", 0);
      annG.transition().duration(400).style("opacity", 0);
    }, end - 500);
    later(() => {
      [outG, kvG, tlG, annG].forEach((g) => g.style("opacity", 1));
      cycle();
    }, end);
  }

  if (reducedMotion) {
    // Static frame: the finished request.
    running = true;
    PROMPT.forEach((_, i) => kvBlock(i, C.peach, 0));
    OUTPUT.forEach((_, i) => {
      const [x, y] = outPos(i);
      const g = outG.append("g").attr("transform", `translate(${x},${y})`);
      g.append("rect").attr("width", 112).attr("height", 32).attr("rx", 3).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2);
      g.append("text").attr("class", "viz-mono").attr("x", 10).attr("y", 21).style("font-size", "14px").text(OUTPUT[i].replace(/^ /, "·"));
      kvBlock(PROMPT.length + i, C.banana, 0);
      tlG.append("rect").attr("x", tx(PREFILL_MS + i * TPOT_MS)).attr("y", ty - 26).attr("width", 8).attr("height", 20).attr("fill", C.banana).attr("stroke", C.ink);
    });
    tlG.append("rect").attr("x", tx(0)).attr("y", ty - 26).attr("height", 20).attr("width", tx(PREFILL_MS) - tx(0)).attr("fill", C.magenta).attr("stroke", C.ink);
    drawBracket(t0, tx(PREFILL_MS) + 8, ty + 8, "TTFT", C.rose);
    drawBracket(tx(PREFILL_MS + TPOT_MS) + 8, tx(PREFILL_MS + 2 * TPOT_MS) + 8, ty + 8, "TPOT", C.sea);
    return;
  }

  whileVisible(
    svg.node(),
    () => {
      running = true;
      cycle();
    },
    () => {
      running = false;
      reset();
    }
  );
}
