// Hero: a small decoder network generates a sentence one token at a time.
// Context tokens (peach) feed the network; the output layer produces a
// next-token distribution; the sampled token (yellow) is appended.
import { d3, svgIn, C, whileVisible, reducedMotion } from "../shared/js/viz.js";

const PROMPT = ["The", " model", " reads"];
const STEPS = [
  { pick: 0, cands: [[" tokens", 0.46], [" the", 0.21], [" text", 0.14], [" your", 0.11], [" data", 0.08]] },
  { pick: 0, cands: [[" and", 0.38], [",", 0.24], [" one", 0.16], [" as", 0.12], [" from", 0.1]] },
  { pick: 0, cands: [[" predicts", 0.41], [" learns", 0.22], [" outputs", 0.17], [" guesses", 0.11], [" writes", 0.09]] },
  { pick: 0, cands: [[" the", 0.72], [" a", 0.13], [" what", 0.07], [" one", 0.05], [" each", 0.03]] },
  { pick: 0, cands: [[" next", 0.81], [" most", 0.09], [" following", 0.05], [" best", 0.03], [" last", 0.02]] },
  // Not the top choice: sampling, not greedy decoding.
  { pick: 1, cands: [[" one", 0.44], [" token", 0.39], [" word", 0.11], [" step", 0.04], [" piece", 0.02]] },
  { pick: 0, cands: [[".", 0.63], [",", 0.14], [" in", 0.09], [" given", 0.08], [" —", 0.06]] },
];

export function mountHero(sel) {
  const W = 1000;
  const H = 400;
  const svg = svgIn(sel, W, H);

  // ---- network ----
  const cols = [
    { x: 340, n: 5, fill: C.peach },
    { x: 450, n: 6, fill: C.magenta },
    { x: 560, n: 6, fill: C.magenta },
    { x: 670, n: 4, fill: C.banana },
  ];
  const top = 40;
  const bottom = 250;
  const mid = (top + bottom) / 2;
  const spacing = 42;
  cols.forEach((c) => {
    c.nodes = d3.range(c.n).map((i) => ({ x: c.x, y: mid + (i - (c.n - 1) / 2) * spacing, fill: c.fill }));
  });

  const edges = [];
  for (let l = 0; l < cols.length - 1; l++)
    for (const a of cols[l].nodes) for (const b of cols[l + 1].nodes) edges.push({ a, b, l });

  const edgeG = svg.append("g");
  edgeG
    .selectAll("line.base")
    .data(edges)
    .join("line")
    .attr("class", "base")
    .attr("x1", (d) => d.a.x)
    .attr("y1", (d) => d.a.y)
    .attr("x2", (d) => d.b.x)
    .attr("y2", (d) => d.b.y)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1)
    .attr("opacity", 0.18);

  const flow = edgeG
    .selectAll("line.flow")
    .data(edges)
    .join("line")
    .attr("class", "flow")
    .attr("x1", (d) => d.a.x)
    .attr("y1", (d) => d.a.y)
    .attr("x2", (d) => d.b.x)
    .attr("y2", (d) => d.b.y)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.6)
    .attr("stroke-dasharray", "4 10")
    .attr("opacity", 0);

  const nodeG = svg.append("g");
  const allNodes = cols.flatMap((c) => c.nodes);
  const nodes = nodeG
    .selectAll("circle")
    .data(allNodes)
    .join("circle")
    .attr("cx", (d) => d.x)
    .attr("cy", (d) => d.y)
    .attr("r", 13)
    .attr("fill", (d) => d.fill)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2.5);

  // ---- labels ----
  svg.append("text").attr("class", "viz-label").attr("x", 340).attr("y", 18).attr("text-anchor", "middle").text("embed");
  svg.append("text").attr("class", "viz-label").attr("x", 505).attr("y", 18).attr("text-anchor", "middle").text("transformer blocks");
  svg.append("text").attr("class", "viz-label").attr("x", 670).attr("y", 18).attr("text-anchor", "middle").text("logits");

  // ---- probability bars ----
  const bx = 790;
  const bw = 170;
  const barY = d3.scaleBand().domain(d3.range(5)).range([58, 238]).padding(0.28);
  svg.append("text").attr("class", "viz-label").attr("x", bx).attr("y", 40).text("next-token probability");
  const bars = svg.append("g");
  const barRows = bars
    .selectAll("g")
    .data(d3.range(5))
    .join("g")
    .attr("transform", (i) => `translate(${bx},${barY(i)})`);
  barRows.append("rect").attr("class", "track").attr("width", bw).attr("height", barY.bandwidth()).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
  barRows.append("rect").attr("class", "fill").attr("height", barY.bandwidth()).attr("width", 0).attr("fill", C.banana);
  barRows
    .append("text")
    .attr("class", "tok viz-mono")
    .attr("x", -8)
    .attr("y", barY.bandwidth() / 2 + 4)
    .attr("text-anchor", "end")
    .style("font-size", "13px");
  barRows
    .append("text")
    .attr("class", "pct viz-mono")
    .attr("x", 6)
    .attr("y", barY.bandwidth() / 2 + 4)
    .style("font-size", "11px");

  // Connectors: output layer -> bars
  svg
    .append("path")
    .attr("d", `M688 ${mid} H702`)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("marker-end", "url(#hero-arrow)");
  svg
    .append("defs")
    .append("marker")
    .attr("id", "hero-arrow")
    .attr("viewBox", "0 0 10 10")
    .attr("refX", 8)
    .attr("refY", 5)
    .attr("markerWidth", 7)
    .attr("markerHeight", 7)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,0 L10,5 L0,10 z")
    .attr("fill", C.ink);

  // ---- context window (token row) ----
  const rowY = 330;
  const windowG = svg.append("g");
  const winRect = windowG
    .append("rect")
    .attr("x", 20)
    .attr("y", rowY - 34)
    .attr("height", 68)
    .attr("width", 960)
    .attr("fill", "rgba(255,255,255,0.65)")
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("stroke-dasharray", "6 5");
  windowG.append("text").attr("class", "viz-label").attr("x", 30).attr("y", rowY - 42).text("context window");
  void winRect;

  // Arrow from context up into the network
  svg
    .append("path")
    .attr("d", `M340 ${rowY - 38} C 340 290, 340 280, 340 ${bottom + 22}`)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("marker-end", "url(#hero-arrow)");

  const tokG = svg.append("g");
  const chipW = (t) => Math.max(26, t.length * 9.4 + 16);

  let tokens = [];
  let step = 0;
  let timer = null;
  let running = false;

  function layoutTokens() {
    let x = 34;
    tokens.forEach((t) => {
      t.w = chipW(t.text);
      t.x = x;
      x += t.w + 6;
    });
  }

  function drawTokens(dur = 500) {
    layoutTokens();
    const sel = tokG.selectAll("g.tok").data(tokens, (d) => d.key);
    const enter = sel.enter().append("g").attr("class", "tok");
    enter.append("rect").attr("y", -17).attr("height", 34).attr("rx", 3).attr("stroke", C.ink).attr("stroke-width", 2);
    enter.append("text").attr("class", "viz-mono").attr("y", 5).attr("text-anchor", "middle").style("font-size", "15px");
    enter
      .attr("transform", (d) => (d.from ? `translate(${d.from[0]},${d.from[1]})` : `translate(${d.x},${rowY})`))
      .style("opacity", (d) => (d.from ? 1 : 0));
    sel.exit().transition().duration(300).style("opacity", 0).remove();
    const all = enter.merge(sel);
    all.select("rect").attr("width", (d) => d.w).attr("fill", (d) => (d.generated ? C.banana : C.peach));
    all.select("text").attr("x", (d) => d.w / 2).text((d) => d.text.replace(/^ /, "·"));
    all
      .transition()
      .duration(dur)
      .ease(d3.easeCubicInOut)
      .attr("transform", (d) => `translate(${d.x},${rowY})`)
      .style("opacity", 1);
  }

  function setBars(cands, pick, dur = 450) {
    barRows.each(function (i) {
      const g = d3.select(this);
      const c = cands?.[i];
      g.select(".tok").text(c ? c[0].replace(/^ /, "·") : "");
      g.select(".pct").text(c ? `${Math.round(c[1] * 100)}%` : "");
      g.select(".fill")
        .transition()
        .duration(dur)
        .attr("width", c ? bw * c[1] : 0)
        .attr("fill", i === pick ? C.orange : C.banana);
      g.select(".track").attr("stroke-width", i === pick ? 3 : 1.5);
    });
  }

  function pulse(on) {
    flow
      .interrupt()
      .transition()
      .duration(250)
      .attr("opacity", on ? 0.75 : 0);
    nodes
      .filter((d) => d.fill === C.magenta)
      .transition()
      .duration(200)
      .attr("r", () => (on ? 13 + Math.random() * 4 : 13));
  }

  function reset() {
    tokens = PROMPT.map((t, i) => ({ key: `p${i}`, text: t }));
    step = 0;
    drawTokens(0);
    setBars(null, -1, 0);
  }

  function tick() {
    if (!running) return;
    if (step >= STEPS.length) {
      timer = setTimeout(() => {
        tokG.selectAll("g.tok").transition().duration(400).style("opacity", 0);
        timer = setTimeout(() => {
          reset();
          timer = setTimeout(tick, 600);
        }, 450);
      }, 1800);
      return;
    }
    const s = STEPS[step];
    pulse(true);
    timer = setTimeout(() => {
      pulse(false);
      setBars(s.cands, s.pick);
      timer = setTimeout(() => {
        const [text] = s.cands[s.pick];
        tokens.push({ key: `g${step}`, text, generated: true, from: [bx - 8 - chipW(text), barY(s.pick) + barY.bandwidth() / 2] });
        drawTokens(650);
        step++;
        timer = setTimeout(tick, 900);
      }, 900);
    }, 650);
  }

  // Dash animation for the flow lines.
  let dashT = null;
  function animateDash() {
    let off = 0;
    dashT = d3.interval(() => {
      off -= 1.2;
      flow.attr("stroke-dashoffset", off);
    }, 30);
  }

  reset();
  if (reducedMotion) {
    // Static frame: show the full sentence and the last distribution.
    STEPS.forEach((s, i) => tokens.push({ key: `g${i}`, text: s.cands[s.pick][0], generated: true }));
    drawTokens(0);
    setBars(STEPS[STEPS.length - 1].cands, 0, 0);
    return;
  }
  whileVisible(
    svg.node(),
    () => {
      running = true;
      animateDash();
      timer = setTimeout(tick, 500);
    },
    () => {
      running = false;
      clearTimeout(timer);
      dashT?.stop();
    }
  );
}
