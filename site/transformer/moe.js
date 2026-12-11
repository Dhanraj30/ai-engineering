// Mixture of experts. A router scores eight experts for each token; the top-k
// run. Counters show total vs active parameters; the load bars show how a
// skewed router overloads a few experts (and the GPU that holds them) while
// the rest idle. Sizes, capacity and router behaviour are illustrative.
import { d3, svgIn, C, buttons, button, visibleInterval, reducedMotion, rng, softmax } from "../shared/js/viz.js";
import { chip, setLines } from "./util.js";

const E = 8;
const BATCH = 48;
const SHARED_B = 2; // billions, illustrative
const EXPERT_B = 1;
const CAP_FACTOR = 1.25;
const BIAS = [1.5, 1.2, 0.2, 0, 0, 0, 0, 0];
const WORDS =
  "The kettle began to sing while rain tapped on the window and the cat watched the street below as buses hissed past wet shops full of light , warm bread and old books that nobody had opened for years".split(
    " "
  );

export function mountMoe() {
  const W = 1100;
  const H = 520;
  const svg = svgIn("#moe-viz", W, H, { label: "Mixture of experts: a router sends each token to its top experts" });
  const controls = document.querySelector("#moe-controls");

  const rowY = (i) => 92 + i * 46;

  /* ---- left: token and counters ---- */
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 50).text("token");
  const tokG = svg.append("g");
  const counter = (y, label) => {
    svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", y).style("font-size", "11px").text(label);
    return svg.append("text").attr("x", 20).attr("y", y + 30).style("font-family", "var(--font-heavy)").style("font-weight", 900).style("font-size", "28px").style("fill", C.ink);
  };
  const totalT = counter(160, "total parameters");
  const activeT = counter(232, "active per token");
  const overT = counter(304, "over capacity");
  const doneT = counter(376, "tokens routed");
  const sizeNote = svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 440).style("font-size", "11px");
  setLines(sizeNote, `Illustrative: shared layers ${SHARED_B}B, each expert ${EXPERT_B}B.`, 24, 14);

  /* ---- router bars ---- */
  const rx = 200;
  const rw = 120;
  svg.append("text").attr("class", "viz-label").attr("x", rx).attr("y", 50).text("router scores");
  const rRows = svg
    .append("g")
    .selectAll("g")
    .data(d3.range(E))
    .join("g")
    .attr("transform", (i) => `translate(${rx},${rowY(i) - 11})`);
  rRows.append("rect").attr("width", rw).attr("height", 22).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.2);
  const rFill = rRows.append("rect").attr("height", 22).attr("width", 0).attr("stroke", C.ink).attr("stroke-width", 1.2);
  const rPct = rRows.append("text").attr("class", "viz-mono").attr("x", rw + 6).attr("y", 15).style("font-size", "11px");

  const links = svg.append("g");

  /* ---- GPU frames, experts, load bars ---- */
  const gpuG = svg.append("g");
  const gpuLabels = d3.range(4).map((g) => {
    const y0 = rowY(2 * g) - 21;
    const y1 = rowY(2 * g + 1) + 21;
    gpuG.append("rect").attr("x", 458).attr("y", y0).attr("width", 546).attr("height", y1 - y0).attr("fill", "none").attr("stroke", C.ink).attr("stroke-opacity", 0.45).attr("stroke-dasharray", "5 4");
    const t = gpuG.append("text").attr("class", "viz-label").attr("x", 1012).attr("y", (y0 + y1) / 2 - 2).style("font-size", "11px").text(`GPU ${g + 1}`);
    const p = gpuG.append("text").attr("class", "viz-mono").attr("x", 1012).attr("y", (y0 + y1) / 2 + 15).style("font-size", "11px");
    return { t, p };
  });
  const exG = svg
    .append("g")
    .selectAll("g")
    .data(d3.range(E))
    .join("g")
    .attr("transform", (i) => `translate(470,${rowY(i) - 17})`);
  const exR = exG.append("rect").attr("width", 120).attr("height", 34).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  exG.append("text").attr("class", "viz-label").attr("x", 60).attr("y", 22).attr("text-anchor", "middle").style("font-size", "11px").text((i) => `expert ${i + 1}`);

  const lx = 620;
  const lw = 340;
  svg.append("text").attr("class", "viz-label").attr("x", lx).attr("y", 40).text("tokens each expert received");
  const lRows = svg
    .append("g")
    .selectAll("g")
    .data(d3.range(E))
    .join("g")
    .attr("transform", (i) => `translate(${lx},${rowY(i) - 10})`);
  const lOk = lRows.append("rect").attr("height", 20).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 1.2);
  const lOver = lRows.append("rect").attr("height", 20).attr("fill", C.red).attr("stroke", C.ink).attr("stroke-width", 1.2);
  const lNum = lRows.append("text").attr("class", "viz-mono").attr("y", 15).style("font-size", "11px");
  const capLine = svg.append("line").attr("y1", 64).attr("y2", 440).attr("stroke", C.red).attr("stroke-width", 2).attr("stroke-dasharray", "6 4");
  const capT = svg.append("text").attr("class", "viz-label").attr("y", 60).attr("text-anchor", "middle").style("font-size", "10px").style("fill", C.rose);

  const status = svg.append("text").attr("class", "viz-text").attr("x", 200).attr("y", 476).style("font-size", "13.5px");

  /* ---- simulation ---- */
  let k = 2;
  let skew = false;
  let seed = 1;
  let r;
  let counts;
  let over;
  let done;
  let hold;
  let last = null;
  const cap = () => Math.ceil((CAP_FACTOR * BATCH * k) / E);

  function restart() {
    r = rng(seed++ * 101);
    counts = new Array(E).fill(0);
    over = 0;
    done = 0;
    hold = 0;
    last = null;
  }
  function route() {
    const logits = d3.range(E).map((e) => (r() * 2 - 1) * 1.6 + (skew ? BIAS[e] : 0));
    const probs = softmax(logits);
    const picks = d3
      .range(E)
      .sort((a, b) => probs[b] - probs[a])
      .slice(0, k);
    const z = d3.sum(picks, (e) => probs[e]);
    const gates = new Map(picks.map((e) => [e, probs[e] / z]));
    picks.forEach((e) => {
      if (counts[e] >= cap()) over++;
      counts[e]++;
    });
    last = { word: WORDS[done % WORDS.length], probs, picks, gates };
    done++;
  }

  function render(dur = 300) {
    const c = cap();
    const xMax = Math.max(c * 1.7, d3.max(counts) + 2);
    const x = d3.scaleLinear().domain([0, xMax]).range([0, lw]);

    tokG.selectAll("*").remove();
    if (last) chip(tokG, last.word, { x: 85, y: 92, w: 120, h: 34, size: 15 });

    const probs = last ? last.probs : new Array(E).fill(0);
    const picked = (i) => last && last.gates.has(i);
    rFill
      .transition("moe")
      .duration(dur)
      .attr("width", (i) => rw * probs[i])
      .attr("fill", (i) => (picked(i) ? C.orange : C.stone));
    rPct.text((i) => (last ? `${Math.round(probs[i] * 100)}%` : ""));
    exR.transition("moe").duration(dur).attr("fill", (i) => (picked(i) ? C.magenta : C.white));

    links
      .selectAll("path")
      .data(last ? last.picks : [], (e) => e)
      .join("path")
      .attr("d", (e) => `M${rx + rw + 38},${rowY(e)} H${466}`)
      .attr("stroke", C.orange)
      .attr("stroke-width", (e) => 2 + last.gates.get(e) * 8)
      .attr("stroke-linecap", "round");

    lOk.transition("moe").duration(dur).attr("width", (i) => x(Math.min(counts[i], c)));
    lOver
      .transition("moe")
      .duration(dur)
      .attr("x", (i) => x(Math.min(counts[i], c)))
      .attr("width", (i) => x(Math.max(0, counts[i] - c)));
    lNum.attr("x", (i) => x(counts[i]) + 6).text((i) => counts[i] || "");
    capLine.transition("moe").duration(dur).attr("x1", lx + x(c)).attr("x2", lx + x(c));
    capT.transition("moe").duration(dur).attr("x", lx + x(c));
    capT.text(`capacity ${c}`);

    const total = d3.sum(counts) || 1;
    gpuLabels.forEach((g, i) => {
      const share = (counts[2 * i] + counts[2 * i + 1]) / total;
      g.p.text(done ? `${Math.round(share * 100)}% of work` : "");
      g.t.style("fill", done >= 16 && share > 0.4 ? C.red : null);
    });

    totalT.text(`${SHARED_B + E * EXPERT_B}B`);
    activeT.text(`${SHARED_B + k * EXPERT_B}B`);
    overT.text(over).style("fill", over ? C.red : C.ink);
    doneT.text(`${done} / ${BATCH}`);

    const msg = skew
      ? `Skewed router: experts 1 and 2 take most of the tokens. Past capacity, tokens are dropped or rerouted, and GPU 1 becomes the bottleneck while the others wait.`
      : `Balanced router: work spreads across all eight experts and every GPU stays busy. Each token pays for ${k} expert${k > 1 ? "s" : ""}, but all ${E} must sit in memory.`;
    setLines(status, msg, 118, 19);
  }

  function runAll() {
    restart();
    while (done < BATCH) route();
    render(0);
  }
  function tick() {
    if (done < BATCH) {
      route();
      render();
    } else if (++hold > 4) {
      restart();
      render();
    }
  }
  function reconfigure() {
    if (reducedMotion) runAll();
    else {
      restart();
      render(0);
    }
  }

  buttons(controls, {
    label: "Experts per token (top-k)",
    options: [1, 2, 4].map((v) => ({ label: `${v} of ${E}`, value: v })),
    value: k,
    onChange: (v) => {
      k = v;
      reconfigure();
    },
  });
  buttons(controls, {
    label: "Router",
    options: [
      { label: "Balanced", value: false },
      { label: "Skewed", value: true },
    ],
    value: skew,
    onChange: (v) => {
      skew = v;
      reconfigure();
    },
  });
  button(controls, reducedMotion ? "Route a new batch" : "Restart batch", reconfigure);

  if (reducedMotion) runAll();
  else {
    restart();
    // Start mid-batch so the first frame is already meaningful.
    for (let i = 0; i < 20; i++) route();
    render(0);
    visibleInterval(svg.node(), tick, 900);
  }
}
