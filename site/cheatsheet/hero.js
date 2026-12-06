// Hero: a formula card that works its own examples. Inputs (peach) flow into
// the card, the worked example types out, the result (yellow) stamps in, and
// the card flips to the next formula. Every number is a worked example from the notes.
import { d3, svgIn, C, whileVisible, reducedMotion, sleep } from "../shared/js/viz.js";

const SCENES = [
  {
    name: "Agent success over n steps",
    formula: "p_step ^ n",
    inputs: ["p_step = 0.95", "n = 10 steps"],
    example: "0.95 ^ 10 = 0.599",
    result: "≈ 0.60",
    unit: "of tasks succeed",
    caption: "Errors compound with every step.",
  },
  {
    name: "KV cache per token · Llama 2 7B",
    formula: "2 × L × h_kv × d_head × bytes",
    inputs: ["L = 32 layers", "h_kv = 32 KV heads", "d_head = 128", "bytes = 2 (FP16)"],
    example: "2 × 32 × 32 × 128 × 2 B",
    result: "≈ 0.5 MB",
    unit: "per token",
    caption: "→ ~2 GB for 4k tokens.",
  },
  {
    name: "LoRA trainable params",
    formula: "r × (d + k)",
    inputs: ["d = 4,096", "k = 4,096", "r = 8"],
    example: "8 × (4,096 + 4,096)",
    result: "65,536",
    unit: "params",
    caption: "vs 16.8M for the full matrix (~0.4%).",
  },
  {
    name: "Batch-1 decode ceiling",
    formula: "bandwidth ÷ model bytes",
    inputs: ["bandwidth ≈ 2 TB/s", "7B FP16 ≈ 14 GB"],
    example: "2,000 GB/s ÷ 14 GB",
    result: "≈ 140",
    unit: "tokens/s, at most",
    caption: "INT4 (~3.5 GB) raises it ~4×.",
  },
  {
    name: "Weights memory",
    formula: "params × bytes per param",
    inputs: ["params = 7B", "bytes = 2 (BF16)"],
    example: "7B × 2 B",
    result: "≈ 14 GB",
    unit: "weights only",
    caption: "~7 GB INT8 · ~3.5 GB INT4.",
  },
  {
    name: "Full finetune · Adam",
    formula: "≈ 16 bytes/param",
    inputs: ["params = 7B", "16 B = 2 + 2 + 4 + 8"],
    example: "7B × 16 B",
    result: "≈ 112 GB",
    unit: "before activations",
    caption: "→ multiple GPUs.",
  },
];

const W = 1000;
const H = 400;
const CARD = { x: 500, y: 185, w: 420, h: 250 };
const IN_X = 120; // centre of input chips
const OUT_X = 880; // centre of result box

export function mountHero(sel) {
  const svg = svgIn(sel, W, H);
  const defs = svg.append("defs");
  defs
    .append("marker")
    .attr("id", "cs-arrow")
    .attr("viewBox", "0 0 10 10")
    .attr("refX", 8)
    .attr("refY", 5)
    .attr("markerWidth", 7)
    .attr("markerHeight", 7)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,0 L10,5 L0,10 z")
    .attr("fill", C.ink);

  // column labels
  svg.append("text").attr("class", "viz-label").attr("x", IN_X).attr("y", 40).attr("text-anchor", "middle").text("inputs");
  svg.append("text").attr("class", "viz-label").attr("x", OUT_X).attr("y", 40).attr("text-anchor", "middle").text("result");

  // the deck behind the card
  [
    [16, 14, -2.5, C.magenta],
    [8, 7, 1.5, C.peach],
  ].forEach(([dx, dy, r, fill]) => {
    svg
      .append("rect")
      .attr("x", CARD.x - CARD.w / 2 + dx)
      .attr("y", CARD.y - CARD.h / 2 + dy)
      .attr("width", CARD.w)
      .attr("height", CARD.h)
      .attr("fill", fill)
      .attr("stroke", C.ink)
      .attr("stroke-width", 2.5)
      .attr("transform", `rotate(${r},${CARD.x},${CARD.y})`);
  });

  const flowG = svg.append("g");
  const inG = svg.append("g");
  const outG = svg.append("g").attr("transform", `translate(${OUT_X},${CARD.y})`);
  const cardG = svg.append("g").attr("transform", `translate(${CARD.x},${CARD.y}) scale(1,1)`);

  // ---- card body ----
  const L = -CARD.w / 2;
  const T = -CARD.h / 2;
  cardG.append("rect").attr("x", L).attr("y", T).attr("width", CARD.w).attr("height", CARD.h).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 3);
  cardG.append("rect").attr("x", L).attr("y", T).attr("width", CARD.w).attr("height", 36).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 3);
  cardG.append("text").attr("class", "viz-label").attr("x", L + 14).attr("y", T + 23).text("H1 · Formulas to know");
  const counter = cardG.append("text").attr("class", "viz-mono").attr("x", -L - 14).attr("y", T + 23).attr("text-anchor", "end").style("font-weight", 600);
  const nameT = cardG.append("text").attr("class", "viz-label").attr("x", 0).attr("y", T + 72).attr("text-anchor", "middle").style("font-size", "14px");
  const formulaT = cardG.append("text").attr("class", "viz-mono").attr("x", 0).attr("y", T + 122).attr("text-anchor", "middle").style("font-weight", 600);
  cardG.append("line").attr("x1", L + 24).attr("x2", -L - 24).attr("y1", T + 150).attr("y2", T + 150).attr("stroke", C.stone).attr("stroke-width", 2).attr("stroke-dasharray", "6 5");
  const exampleT = cardG.append("text").attr("class", "viz-mono").attr("x", 0).attr("y", T + 190).attr("text-anchor", "middle").style("font-size", "17px");
  const cursor = cardG.append("rect").attr("width", 9).attr("height", 18).attr("y", T + 176).attr("fill", C.orange).attr("opacity", 0);
  const captionT = cardG.append("text").attr("class", "viz-text").attr("x", 0).attr("y", T + 228).attr("text-anchor", "middle").style("font-size", "13px");

  // ---- result box ----
  outG.append("rect").attr("x", -95).attr("y", -58).attr("width", 190).attr("height", 116).attr("fill", "rgba(255,255,255,0.6)").attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "6 5");
  const stamp = outG.append("g").attr("opacity", 0);
  stamp.append("rect").attr("x", -86).attr("y", -48).attr("width", 172).attr("height", 96).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 3);
  const resultT = stamp.append("text").attr("x", 0).attr("y", 4).attr("text-anchor", "middle").style("font-family", "var(--font-heavy)").style("font-weight", 900).style("font-size", "32px").attr("fill", C.ink);
  const unitT = stamp.append("text").attr("class", "viz-text").attr("x", 0).attr("y", 30).attr("text-anchor", "middle").style("font-size", "12.5px");

  // arrow from card to result
  flowG
    .append("path")
    .attr("d", `M${CARD.x + CARD.w / 2 + 18} ${CARD.y} H${OUT_X - 104}`)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("fill", "none")
    .attr("marker-end", "url(#cs-arrow)");
  const inFlow = flowG.append("g");

  const fit = (s, maxW, base) => Math.min(base, maxW / (s.length * 0.62));

  function setCard(s, i) {
    counter.text(`${String(i + 1).padStart(2, "0")} / ${String(SCENES.length).padStart(2, "0")}`);
    nameT.text(s.name);
    formulaT.text(s.formula).style("font-size", `${fit(s.formula, CARD.w - 50, 28)}px`);
    exampleT.text("");
    captionT.text("");
  }

  function drawInputs(s, instant = false) {
    const gap = 50;
    const y0 = CARD.y - ((s.inputs.length - 1) * gap) / 2;
    const chips = inG
      .selectAll("g.chip")
      .data(s.inputs, (d) => d)
      .join((enter) => {
        const g = enter.append("g").attr("class", "chip");
        g.append("rect").attr("x", -98).attr("y", -17).attr("width", 196).attr("height", 34).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2);
        g.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").attr("y", 5).style("font-size", "13.5px").text((d) => d);
        return g;
      });
    chips.attr("transform", (d, j) => `translate(${IN_X - (instant ? 0 : 30)},${y0 + j * gap})`).attr("opacity", instant ? 1 : 0);
    inFlow
      .selectAll("path")
      .data(s.inputs, (d) => d)
      .join("path")
      .attr("d", (d, j) => {
        const y = y0 + j * gap;
        const x0 = IN_X + 100;
        const x1 = CARD.x - CARD.w / 2 - 14;
        return `M${x0} ${y} C ${x0 + 50} ${y}, ${x1 - 50} ${CARD.y}, ${x1} ${CARD.y}`;
      })
      .attr("fill", "none")
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.8)
      .attr("marker-end", "url(#cs-arrow)")
      .attr("stroke-dasharray", instant ? null : "400")
      .attr("stroke-dashoffset", instant ? null : 400);
    return chips;
  }

  function showResult(s, instant = false) {
    resultT.text(s.result).style("font-size", `${fit(s.result, 160, 32)}px`);
    unitT.text(s.unit);
    if (instant) return stamp.attr("opacity", 1).attr("transform", null);
    stamp
      .attr("opacity", 1)
      .attr("transform", "scale(1.35)")
      .transition()
      .duration(380)
      .ease(d3.easeBackOut.overshoot(2))
      .attr("transform", "scale(1)");
  }

  let running = false;
  let run = 0;
  let k = 0;

  async function play(id) {
    const alive = () => running && id === run;
    while (alive()) {
      const s = SCENES[k % SCENES.length];
      const idx = k % SCENES.length;
      k++;
      // flip in
      setCard(s, idx);
      stamp.attr("opacity", 0);
      cardG.transition("flip").duration(260).ease(d3.easeCubicOut).attr("transform", `translate(${CARD.x},${CARD.y}) scale(1,1)`);
      await sleep(320);
      if (!alive()) return;
      // inputs arrive
      const chips = drawInputs(s);
      chips.transition().delay((d, j) => j * 160).duration(380).ease(d3.easeCubicOut).attr("opacity", 1).attr("transform", function () {
        return d3.select(this).attr("transform").replace(/translate\(([-\d.]+)/, (m, x) => `translate(${+x + 30}`);
      });
      inFlow.selectAll("path").transition().delay((d, j) => 200 + j * 160).duration(500).attr("stroke-dashoffset", 0);
      await sleep(500 + s.inputs.length * 160);
      if (!alive()) return;
      // example types out
      cursor.attr("opacity", 1);
      const chars = [...s.example];
      for (let c = 1; c <= chars.length; c++) {
        exampleT.text(chars.slice(0, c).join(""));
        cursor.attr("x", 4 + (c * 17 * 0.6) / 2);
        await sleep(38);
        if (!alive()) return;
      }
      cursor.attr("opacity", 0);
      captionT.text(s.caption);
      await sleep(250);
      if (!alive()) return;
      showResult(s);
      await sleep(2600);
      if (!alive()) return;
      // clear and flip out
      inG.selectAll("g.chip").transition().duration(250).attr("opacity", 0).remove();
      inFlow.selectAll("path").transition().duration(250).attr("opacity", 0).remove();
      stamp.transition().duration(250).attr("opacity", 0);
      cardG.transition("flip").duration(240).ease(d3.easeCubicIn).attr("transform", `translate(${CARD.x},${CARD.y}) scale(0.02,1)`);
      await sleep(300);
    }
  }

  if (reducedMotion) {
    const s = SCENES[0];
    setCard(s, 0);
    exampleT.text(s.example);
    captionT.text(s.caption);
    drawInputs(s, true);
    showResult(s, true);
    return;
  }
  setCard(SCENES[0], 0);
  whileVisible(
    svg.node(),
    () => {
      running = true;
      run++;
      play(run);
    },
    () => {
      running = false;
      run++;
      svg.selectAll("*").interrupt();
      svg.selectAll("*").interrupt("flip");
      inG.selectAll("g.chip").remove();
      inFlow.selectAll("path").remove();
      stamp.attr("opacity", 0);
      cardG.attr("transform", `translate(${CARD.x},${CARD.y}) scale(1,1)`);
      k = Math.max(0, k - 1);
    }
  );
}
