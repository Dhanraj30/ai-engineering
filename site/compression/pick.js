// Which technique when: a goal picker over a technique × goal matrix.
// Scores are editorial judgement (0–3), not measurements. Picking a goal
// highlights its column and re-sorts the techniques: strongest lever first,
// ties broken by lower engineering effort, then lower quality risk.
import { d3, svgIn, C, buttons } from "../shared/js/viz.js";

const GOALS = [
  { key: "memory", label: ["less", "memory"], button: "Less memory" },
  { key: "faster", label: ["faster", "responses"], button: "Faster responses" },
  { key: "cheaper", label: ["cheaper", "per request"], button: "Cheaper per request" },
  { key: "device", label: ["runs", "on-device"], button: "Runs on-device" },
];

const TECH = [
  { name: "Quantisation (PTQ)", sub: "INT8 / INT4 weights", g: [3, 2, 2, 3], risk: 2, effort: 1, watch: "speed needs native low-bit kernels" },
  { name: "Quantisation-aware training", sub: "QAT", g: [3, 2, 2, 3], risk: 1, effort: 3, watch: "a training run, data and a pipeline" },
  { name: "Unstructured pruning", sub: "scattered zeros", g: [1, 1, 1, 1], risk: 1, effort: 2, watch: "no speed-up without sparse kernels" },
  { name: "Structured / 2:4 pruning", sub: "rows, heads, channels", g: [2, 2, 2, 2], risk: 2, effort: 2, watch: "quality falls sooner; 2:4 needs GPUs" },
  { name: "Low-rank factorisation", sub: "W ≈ UV", g: [2, 1, 1, 2], risk: 2, effort: 2, watch: "trained weights are rarely low-rank" },
  { name: "Weight sharing", sub: "tied or shared layers", g: [2, 0, 0, 2], risk: 2, effort: 2, watch: "cuts storage, not compute" },
  { name: "Knowledge distillation", sub: "train a smaller student", g: [3, 3, 3, 3], risk: 2, effort: 3, watch: "student may lose some capabilities" },
  { name: "Small model + router", sub: "or a cascade", g: [0, 2, 3, 2], risk: 1, effort: 2, watch: "misroutes; escalations add latency" },
];

const ADVICE = {
  memory:
    "<b>Less memory</b>: quantise first. INT8 is close to free and INT4 is the usual target when memory is tight (a 7B model's weights drop from about 14 GB to 3.5 GB). If it still doesn't fit, distil into a smaller student. A router saves no memory: you still host the big model.",
  faster:
    '<b>Faster responses</b>: a distilled student is faster on any hardware. Quantisation speeds up memory-bound decode only when your kernels run the low-bit format natively, so measure it. Structured pruning shrinks the matmuls themselves. Serving-side levers (batching, the KV cache, speculative decoding) live in <a href="../inference/">Inference Optimization</a>.',
  cheaper:
    "<b>Cheaper per request</b>: route first, because most traffic is easy. Then distil or finetune a small model for the high-volume tasks, and quantise anything you self-host so it needs fewer or smaller GPUs.",
  device:
    "<b>Runs on-device</b>: distil into a small model and quantise it to 4 bits; prune structurally if the on-device runtime can use it. Hard requests can still escalate to a cloud model, cascade-style.",
};

export function mountPick() {
  const W = 1100;
  const H = 470;
  const svg = svgIn("#cmp-pick", W, H, { label: "Compression techniques scored against four goals, with quality risk and engineering effort" });
  const nameX = 46;
  const gx = (j) => 316 + j * 100;
  const riskX = 730;
  const effX = 814;
  const watchX = 872;
  const top = 92;
  const rh = 46;
  const rowY = (i) => top + i * rh;

  // column band (highlight)
  const band = svg.append("rect").attr("y", 18).attr("width", 98).attr("height", top + TECH.length * rh - 18 - 4).attr("fill", C.orange).attr("fill-opacity", 0.18).attr("stroke", C.orange).attr("stroke-width", 2.5);

  // headers
  const hdr = (x, l, anchor = "middle") => {
    const t = svg.append("text").attr("class", "viz-label").attr("x", x).attr("y", 46).attr("text-anchor", anchor).style("font-size", "11px");
    l.forEach((s, i) => t.append("tspan").attr("x", x).attr("dy", i ? 14 : 0).text(s));
    return t;
  };
  svg.append("text").attr("class", "viz-label").attr("x", nameX).attr("y", 46).style("font-size", "11px").text("technique");
  svg.append("text").attr("class", "viz-label").attr("x", gx(0) - 46).attr("y", 14).style("font-size", "10px").attr("opacity", 0.7).text("helps with");
  const goalHdr = GOALS.map((g, j) => hdr(gx(j), g.label));
  hdr(riskX, ["quality", "risk"]);
  hdr(effX, ["effort"]);
  hdr(watchX, ["watch out for"], "start");
  svg.append("line").attr("x1", 16).attr("x2", 1086).attr("y1", top - 18).attr("y2", top - 18).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("line").attr("x1", riskX - 48).attr("x2", riskX - 48).attr("y1", 30).attr("y2", top + TECH.length * rh - 22).attr("stroke", C.stone).attr("stroke-width", 2);

  const rows = svg
    .append("g")
    .selectAll("g.row")
    .data(TECH)
    .join("g")
    .attr("class", "row")
    .attr("transform", (d, i) => `translate(0,${rowY(i)})`);
  rows.append("line").attr("x1", 16).attr("x2", 1086).attr("y1", rh - 22).attr("y2", rh - 22).attr("stroke", C.stone).attr("stroke-width", 1);
  const rank = rows.append("text").attr("x", 18).attr("y", 5).style("font", "900 16px var(--font-heavy)").style("fill", C.coral);
  rows.append("text").attr("class", "viz-text").attr("x", nameX).attr("y", 0).style("font-size", "13.5px").style("font-weight", 700).text((d) => d.name);
  rows.append("text").attr("class", "viz-text").attr("x", nameX).attr("y", 16).style("font-size", "11.5px").attr("opacity", 0.75).text((d) => d.sub);

  const pips = (g, x, n, color) => {
    d3.range(3).forEach((k) =>
      g
        .append("circle")
        .attr("class", "pip")
        .attr("cx", x - 16 + k * 16)
        .attr("cy", 2)
        .attr("r", 5.5)
        .attr("fill", k < n ? color : C.white)
        .attr("stroke", k < n ? C.ink : C.stone)
        .attr("stroke-width", 1.5)
    );
  };
  rows.each(function (d) {
    const g = d3.select(this);
    d.g.forEach((n, j) => {
      const cell = g.append("g").attr("class", `goal goal-${j}`);
      if (n === 0) cell.append("text").attr("class", "viz-text").attr("x", gx(j)).attr("y", 6).attr("text-anchor", "middle").style("font-size", "14px").attr("opacity", 0.5).text("–");
      else pips(cell, gx(j), n, C.ink);
    });
    pips(g, riskX, d.risk, C.rose);
    pips(g, effX, d.effort, C.violet);
    g.append("text").attr("class", "viz-text").attr("x", watchX).attr("y", 6).style("font-size", "12px").text(d.watch);
  });

  const readout = document.querySelector("#cmp-pick-readout");
  let goal = 0;

  function draw(dur = 650) {
    band.transition().duration(300).attr("x", gx(goal) - 49);
    goalHdr.forEach((t, j) => t.style("fill", j === goal ? C.ink : null).style("opacity", j === goal ? 1 : 0.6));
    const order = TECH.map((d, i) => i).sort((a, b) => TECH[b].g[goal] - TECH[a].g[goal] || TECH[a].effort - TECH[b].effort || TECH[a].risk - TECH[b].risk);
    const pos = new Array(TECH.length);
    order.forEach((idx, k) => (pos[idx] = k));
    rows
      .transition("sort")
      .duration(dur)
      .ease(d3.easeCubicInOut)
      .attr("transform", (d, i) => `translate(0,${rowY(pos[i])})`);
    rank.text((d, i) => pos[i] + 1);
    rows.each(function (d) {
      const g = d3.select(this);
      GOALS.forEach((_, j) =>
        g
          .select(`.goal-${j}`)
          .selectAll("circle")
          .attr("fill", (c, k) => (k < d.g[j] ? (j === goal ? C.orange : C.ink) : C.white))
      );
      g.transition("dim").duration(300).style("opacity", d.g[goal] === 0 ? 0.45 : 1);
    });
    readout.innerHTML = `${ADVICE[GOALS[goal].key]} <em>Then measure: compression only counts if the deployed system actually gets faster or cheaper.</em>`;
  }

  const ctr = document.querySelector("#cmp-pick-controls");
  buttons(ctr, {
    label: "Your goal",
    options: GOALS.map((g, j) => ({ value: j, label: g.button })),
    value: goal,
    small: true,
    onChange: (v) => {
      goal = v;
      draw();
    },
  });
  draw(0);
}
