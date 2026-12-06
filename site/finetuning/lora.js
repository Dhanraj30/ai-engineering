// LoRA figures:
//  1. mountLoraCount — shapes of W, B, A and the trainable-parameter count r(d + k) vs d·k
//  2. mountLifecycle — initialise (B = 0) → train (only A, B get gradients) → merge or serve many adapters
import { d3, svgIn, C, slider, buttons, button, rng, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { arrowMarker, padlock, lines } from "./util.js";

const DIMS = [512, 1024, 2048, 4096, 8192];
const RANKS = [1, 2, 4, 8, 16, 32, 64, 128, 256];

export function mountLoraCount() {
  const W = 1100;
  const H = 450;
  const svg = svgIn("#ft-lora", W, H, { label: "LoRA matrix shapes and trainable parameter count" });
  const sk = d3.scaleSqrt().domain([0, 8192]).range([0, 230]);
  const vis = (v) => Math.max(3, sk(v));
  const y0 = 128;
  const L = 40;

  const g = svg.append("g");
  const mk = (fill, dash) => g.append("rect").attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("stroke-dasharray", dash);
  const rW = mk(C.stone);
  const rD = mk("rgba(255,153,0,0.12)", "7 5");
  const rB = mk(C.orange);
  const rA = mk(C.orange);
  const plus = g.append("text").attr("text-anchor", "middle").style("font", "900 30px var(--font-heavy)").style("fill", C.ink).text("+");
  const lock = padlock(g, 0, 0, C.ink, 1);
  const tW = g.append("text").attr("class", "viz-label").attr("text-anchor", "middle");
  const tW2 = g.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").style("font-size", "12px");
  const tB = g.append("text").attr("class", "viz-label").attr("text-anchor", "middle");
  const tB2 = g.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").style("font-size", "12px");
  const tA = g.append("text").attr("class", "viz-label");
  const tD = g.append("text").attr("class", "viz-label halo").attr("text-anchor", "middle");
  const tD2 = g.append("text").attr("class", "viz-mono halo").attr("text-anchor", "middle").style("font-size", "12px");

  // readout
  const RX = 690;
  const rd = svg.append("g").attr("transform", `translate(${RX},0)`);
  const big = (y, label, color) => {
    rd.append("text").attr("class", "viz-label").attr("y", y).style("font-size", "11px").text(label);
    return rd.append("text").attr("y", y + 32).style("font", "900 28px var(--font-heavy)").style("fill", color);
  };
  const vFull = big(36, "full update ΔW · d × k", C.ink);
  const vLora = big(104, "LoRA · r (d + k)", C.ink);
  const vPct = big(172, "trainable share", C.ink);
  const pctSub = rd.append("text").attr("class", "viz-text").attr("x", 170).attr("y", 204).style("font-size", "12px");

  // waffle: 64 × 64 = 4,096 squares, each 1/4096 of d·k
  const cs = 3.4;
  const wf = rd.append("g").attr("transform", "translate(0,226)");
  const pat = svg.append("defs").append("pattern").attr("id", "ft-waffle").attr("patternUnits", "userSpaceOnUse").attr("width", cs).attr("height", cs).attr("x", RX).attr("y", 226);
  pat.append("rect").attr("width", cs - 0.7).attr("height", cs - 0.7).attr("fill", C.stone);
  wf.append("rect").attr("width", 64 * cs).attr("height", 64 * cs).attr("fill", "url(#ft-waffle)").attr("stroke", C.ink).attr("stroke-width", 1.5);
  const cellsG = wf.append("g");
  const wnote = rd.append("text").attr("class", "viz-text").attr("x", 64 * cs + 16).attr("y", 244).style("font-size", "12px");
  const warn = rd.append("text").attr("class", "viz-label").attr("x", 64 * cs + 16).attr("y", 330).style("fill", C.rose);

  let d = 4096;
  let k = 4096;
  let r = 8;

  function draw(dur = 450) {
    const wW = vis(k);
    const hW = vis(d);
    const wR = vis(r);
    const bx = L + wW + 56;
    const ax = bx + wR + 10;
    const ay = y0 - wR - 10;
    const t = (sel) => sel.transition().duration(dur);
    t(rW).attr("x", L).attr("y", y0).attr("width", wW).attr("height", hW);
    t(rB).attr("x", bx).attr("y", y0).attr("width", wR).attr("height", hW);
    t(rA).attr("x", ax).attr("y", ay).attr("width", wW).attr("height", wR);
    t(rD).attr("x", ax).attr("y", y0).attr("width", wW).attr("height", hW);
    t(plus).attr("x", L + wW + 28).attr("y", y0 + hW / 2 + 10);
    t(lock).attr("transform", `translate(${L + 14},${y0 + 18})`);
    t(tW).attr("x", L + wW / 2).attr("y", y0 + hW + 22);
    tW.text("W · frozen");
    t(tW2).attr("x", L + wW / 2).attr("y", y0 + hW + 40);
    tW2.text(`${d.toLocaleString()} × ${k.toLocaleString()}`);
    t(tB).attr("x", bx + wR / 2).attr("y", y0 + hW + 22);
    tB.text("B");
    t(tB2).attr("x", bx + wR / 2).attr("y", y0 + hW + 40);
    tB2.text(`${d.toLocaleString()} × ${r}`);
    t(tA).attr("x", ax + wW + 10).attr("y", ay + wR / 2 + 5);
    tA.text(`A · ${r} × ${k.toLocaleString()}`);
    t(tD).attr("x", ax + wW / 2).attr("y", y0 + hW / 2 - 2);
    tD.text("B·A = ΔW");
    t(tD2).attr("x", ax + wW / 2).attr("y", y0 + hW / 2 + 16);
    tD2.text(`rank ≤ ${r}`);

    const full = d * k;
    const lora = r * (d + k);
    const share = lora / full;
    vFull.text(full.toLocaleString());
    vLora.text(lora.toLocaleString()).style("fill", share >= 1 ? C.rose : C.ink);
    vPct.text(share >= 0.1 ? `${(share * 100).toFixed(0)}%` : share >= 0.01 ? `${(share * 100).toFixed(1)}%` : `${(share * 100).toFixed(2)}%`);
    pctSub.text(share < 1 ? `${Math.round(full / lora).toLocaleString()}× fewer to train` : "");

    const n = Math.min(4096, Math.round(share * 4096));
    cellsG
      .selectAll("rect")
      .data(d3.range(n))
      .join("rect")
      .attr("x", (i) => (i % 64) * cs)
      .attr("y", (i) => Math.floor(i / 64) * cs)
      .attr("width", cs - 0.7)
      .attr("height", cs - 0.7)
      .attr("fill", C.orange);
    lines(wnote, ["each square = 1/4,096", "of the full update", `<tspan font-weight="700">${n.toLocaleString()} orange</tspan> = LoRA's share`]);
    warn.text(share >= 1 ? "no saving: r is too big" : "");
  }

  const ctr = document.querySelector("#ft-lora-controls");
  const dS = slider(ctr, { label: "d (rows)", min: 0, max: DIMS.length - 1, value: 3, format: (i) => DIMS[i].toLocaleString(), onInput: (i) => ((d = DIMS[i]), draw()) });
  const kS = slider(ctr, { label: "k (columns)", min: 0, max: DIMS.length - 1, value: 3, format: (i) => DIMS[i].toLocaleString(), onInput: (i) => ((k = DIMS[i]), draw()) });
  const rS = slider(ctr, { label: 'rank <span class="var">r</span>', min: 0, max: RANKS.length - 1, value: 3, format: (i) => RANKS[i], onInput: (i) => ((r = RANKS[i]), draw()) });
  button(
    ctr,
    "Notes' example",
    () => {
      d = 4096;
      k = 4096;
      r = 8;
      dS.set(3);
      kS.set(3);
      rS.set(3);
      draw();
    },
    { small: true }
  );
  draw(0);
}

/* ===================== lifecycle ===================== */
const TENANTS = [
  { name: "customer A", color: C.magenta },
  { name: "customer B", color: C.sky },
  { name: "customer C", color: C.violet },
];

const COPY = {
  init: {
    title: "1 · Initialise",
    lines: ["A starts random; B starts at zero.", "So BA = 0, and the output is exactly the", "base model's. Updates are scaled by α / r."],
  },
  train: {
    title: "2 · Train",
    lines: ["Gradients flow only into A and B.", "W is frozen: no gradients, no optimizer", "states. That is where the memory goes away."],
  },
  merge: {
    title: "3a · Merge",
    lines: ["Fold the adapter into the base once:", "W′ = W + (α/r)·BA has W's original shape,", "so there is no extra inference latency."],
  },
  serve: {
    title: "3b · Serve many adapters",
    lines: ["Or keep adapters separate: one shared", "base in memory, a small adapter per", "customer or task (multi-tenant)."],
  },
};

export function mountLifecycle() {
  const W = 1100;
  const H = 410;
  const svg = svgIn("#ft-life", W, H, { label: "The life of a LoRA adapter: initialise, train, merge or serve many" });
  const arrow = arrowMarker(svg, "ft-life-arrow");
  const gradArrow = arrowMarker(svg, "ft-life-grad", C.rose);
  const rand = rng(5);

  /* ---- left: the LoRA block diagram ---- */
  const D = svg.append("g");
  // output h
  D.append("rect").attr("x", 110).attr("y", 26).attr("width", 350).attr("height", 24).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const hText = D.append("text").attr("class", "viz-mono").attr("x", 285).attr("y", 43).attr("text-anchor", "middle").style("font-size", "13px").style("font-weight", 600);
  D.append("text").attr("class", "viz-label").attr("x", 96).attr("y", 43).attr("text-anchor", "end").text("h");
  // input x
  D.append("rect").attr("x", 110).attr("y", 344).attr("width", 350).attr("height", 24).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2.5);
  D.append("text").attr("class", "viz-label").attr("x", 96).attr("y", 361).attr("text-anchor", "end").text("x");

  // wires
  const wire = (d, m = arrow) => D.append("path").attr("d", d).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.2).attr("marker-end", m);
  wire("M240,344 V306");
  const wA = wire("M390,344 V306");
  const wW = wire("M190,140 C190,100 230,92 263,92");
  const wB = wire("M390,150 C390,104 340,92 299,92");
  const wH = wire("M281,76 V54");
  const wDirect = wire("M240,140 V54").style("opacity", 0);
  const sum = D.append("g");
  sum.append("circle").attr("cx", 281).attr("cy", 92).attr("r", 15).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  sum.append("text").attr("x", 281).attr("y", 100).attr("text-anchor", "middle").style("font", "900 22px var(--font-heavy)").style("fill", C.ink).text("+");
  const scaleT = D.append("text").attr("class", "viz-mono halo").attr("x", 398).attr("y", 132).style("font-size", "12px").text("× α/r");

  // W block
  const Wg = D.append("g");
  const wCells = Wg.selectAll("rect")
    .data(d3.range(64))
    .join("rect")
    .attr("x", (i) => 110 + (i % 8) * 20)
    .attr("y", (i) => 140 + Math.floor(i / 8) * 20)
    .attr("width", 20)
    .attr("height", 20)
    .attr("stroke", C.white)
    .attr("stroke-width", 1);
  const wBase = d3.range(64).map(() => rand());
  const wFill = (i) => d3.interpolateRgb(C.white, C.stone)(0.3 + wBase[i] * 0.7);
  wCells.attr("fill", wFill);
  Wg.append("rect").attr("x", 110).attr("y", 140).attr("width", 160).attr("height", 160).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 3);
  const wLabel = D.append("text").attr("class", "viz-label halo").attr("x", 110).attr("y", 327).text("W · frozen");
  const wLock = padlock(D, 254, 156, C.ink, 0.8);

  // adapter: A (bottom trapezoid), r bottleneck, B (top trapezoid)
  const Ad = D.append("g");
  const trapA = Ad.append("path").attr("d", "M325,306 L455,306 L405,256 L375,256 Z").attr("stroke", C.ink).attr("stroke-width", 2.5);
  Ad.append("rect").attr("x", 375).attr("y", 206).attr("width", 30).attr("height", 50).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
  Ad.append("text").attr("class", "viz-mono").attr("x", 390).attr("y", 236).attr("text-anchor", "middle").style("font-size", "13px").text("r");
  const trapB = Ad.append("path").attr("d", "M375,206 L405,206 L455,156 L325,156 Z").attr("stroke", C.ink).attr("stroke-width", 2.5);
  Ad.append("text").attr("class", "viz-label").attr("x", 390).attr("y", 298).attr("text-anchor", "middle").style("font-size", "13px").text("A");
  const bZero = Ad.append("text").attr("class", "viz-label").attr("x", 390).attr("y", 174).attr("text-anchor", "middle").style("font-size", "13px");

  // gradient flow (train)
  const grad = D.append("path")
    .attr("d", "M486,40 C520,60 520,150 470,170 M470,190 C510,220 510,260 470,282")
    .attr("fill", "none")
    .attr("stroke", C.rose)
    .attr("stroke-width", 3)
    .attr("stroke-dasharray", "8 7")
    .attr("marker-end", gradArrow)
    .attr("opacity", 0);
  const gradT = D.append("text").attr("class", "viz-label").attr("x", 516).attr("y", 226).style("fill", C.rose).attr("opacity", 0);
  lines(gradT, ["grads"], 14);
  const noGrad = D.append("g").attr("opacity", 0);
  noGrad.append("rect").attr("x", 124).attr("y", 205).attr("width", 132).attr("height", 30).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  noGrad.append("text").attr("class", "viz-label").attr("x", 190).attr("y", 225).attr("text-anchor", "middle").style("font-size", "11px").text("no gradients");

  /* ---- right: copy + per-state visual ---- */
  const RX = 600;
  const title = svg.append("text").attr("x", RX).attr("y", 46).style("font", "900 22px var(--font-heavy)").style("text-transform", "uppercase").style("fill", C.ink);
  const body = svg.append("text").attr("class", "viz-text").attr("x", RX).attr("y", 78).style("font-size", "15px");
  const V = svg.append("g").attr("transform", `translate(${RX},150)`);

  // init visual: B as zeros, A random
  const vInit = V.append("g");
  vInit.append("text").attr("class", "viz-label").attr("y", 12).text("B (d × r)");
  d3.range(12).forEach((i) => {
    const gx = (i % 2) * 26;
    const gy = 22 + Math.floor(i / 2) * 26;
    vInit.append("rect").attr("x", gx).attr("y", gy).attr("width", 24).attr("height", 24).attr("fill", C.white).attr("stroke", C.ink);
    vInit.append("text").attr("class", "viz-mono").attr("x", gx + 12).attr("y", gy + 16).attr("text-anchor", "middle").style("font-size", "11px").text("0");
  });
  vInit.append("text").attr("class", "viz-label").attr("x", 90).attr("y", 12).text("A (r × k)");
  d3.range(12).forEach((i) => {
    const gx = 90 + (i % 6) * 32;
    const gy = 22 + Math.floor(i / 6) * 26;
    const v = (rand() * 2 - 1).toFixed(1);
    vInit.append("rect").attr("x", gx).attr("y", gy).attr("width", 30).attr("height", 24).attr("fill", d3.interpolateRgb(C.white, C.peach)(0.5 + Math.abs(+v) / 2)).attr("stroke", C.ink);
    vInit.append("text").attr("class", "viz-mono").attr("x", gx + 15).attr("y", gy + 16).attr("text-anchor", "middle").style("font-size", "10px").text(v);
  });
  vInit.append("text").attr("class", "viz-mono").attr("x", 90).attr("y", 104).style("font-size", "15px").style("font-weight", 600).text("BA = 0  ⇒  h = Wx");
  vInit.append("text").attr("class", "viz-text").attr("x", 90).attr("y", 128).style("font-size", "13px").text("training starts from the base model");

  // train visual: who carries training state
  const vTrain = V.append("g");
  [
    ["W", "frozen: weights only", C.stone, 0],
    ["A, B", "weights + gradients + Adam states", C.orange, 1],
  ].forEach(([who, what, col, i]) => {
    const gy = 10 + i * 64;
    vTrain.append("rect").attr("y", gy).attr("width", 60).attr("height", 44).attr("fill", col).attr("stroke", C.ink).attr("stroke-width", 2.5);
    vTrain.append("text").attr("class", "viz-label").attr("x", 30).attr("y", gy + 27).attr("text-anchor", "middle").text(who);
    vTrain.append("text").attr("class", "viz-text").attr("x", 76).attr("y", gy + 27).style("font-size", "14px").text(what);
  });
  vTrain.append("text").attr("class", "viz-text").attr("y", 160).style("font-size", "13px").text("at d = k = 4,096, r = 8: 65,536 trainable vs 16.8M (≈ 0.4%) per matrix");

  // merge visual
  const vMerge = V.append("g");
  vMerge.append("text").attr("class", "viz-mono").attr("y", 30).style("font-size", "20px").style("font-weight", 600).text("W′ = W + (α/r)·BA");
  vMerge.append("text").attr("class", "viz-text").attr("y", 66).style("font-size", "14px").text("✓ same shape, same speed as the base");
  vMerge.append("text").attr("class", "viz-text").attr("y", 92).style("font-size", "14px").text("✗ one full model copy per task");

  // serve visual: shared base + adapters, requests flowing
  const vServe = V.append("g");
  vServe.append("rect").attr("x", 120).attr("y", 10).attr("width", 130).attr("height", 150).attr("fill", C.stone).attr("stroke", C.ink).attr("stroke-width", 2.5);
  vServe.append("text").attr("class", "viz-label").attr("x", 185).attr("y", 80).attr("text-anchor", "middle").text("shared");
  vServe.append("text").attr("class", "viz-label").attr("x", 185).attr("y", 96).attr("text-anchor", "middle").text("base");
  padlock(vServe, 185, 124, C.ink, 0.9);
  const chips = vServe
    .selectAll("g.chip")
    .data(TENANTS)
    .join("g")
    .attr("class", "chip")
    .attr("transform", (t, i) => `translate(270,${14 + i * 52})`);
  chips.append("rect").attr("width", 150).attr("height", 40).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  chips.append("rect").attr("width", 12).attr("height", 40).attr("fill", (t) => t.color).attr("stroke", C.ink).attr("stroke-width", 2);
  chips.append("text").attr("class", "viz-mono").attr("x", 22).attr("y", 25).style("font-size", "12.5px").text((t) => `adapter · ${t.name.slice(-1)}`);
  vServe.append("text").attr("class", "viz-label").attr("y", 12).style("font-size", "11px").text("requests");
  const reqG = vServe.append("g");

  const groups = { init: vInit, train: vTrain, merge: vMerge, serve: vServe };
  let state = "init";
  let dashT = null;
  let reqT = null;
  let visible = false;

  function stopTimers() {
    dashT?.stop();
    reqT?.stop();
    dashT = reqT = null;
  }

  function startTimers() {
    stopTimers();
    if (reducedMotion || !visible) return;
    if (state === "train") {
      let off = 0;
      dashT = d3.interval(() => {
        off -= 1.5;
        grad.attr("stroke-dashoffset", off);
      }, 30);
    }
    if (state === "serve") {
      let n = 0;
      const fire = () => {
        const t = n++ % 3;
        const T = TENANTS[t];
        trapA.transition("tint").duration(300).attr("fill", T.color);
        trapB.transition("tint").duration(300).attr("fill", T.color);
        chips.select("rect").attr("stroke-width", (d, i) => (i === t ? 4 : 2));
        reqG
          .append("circle")
          .attr("r", 8)
          .attr("cx", 10)
          .attr("cy", 40 + t * 40)
          .attr("fill", T.color)
          .attr("stroke", C.ink)
          .attr("stroke-width", 2)
          .transition()
          .duration(700)
          .attr("cx", 185)
          .attr("cy", 70)
          .transition()
          .duration(600)
          .attr("cx", 330)
          .attr("cy", 34 + t * 52)
          .transition()
          .duration(250)
          .attr("r", 0)
          .remove();
      };
      fire();
      reqT = d3.interval(fire, 1300);
    }
  }

  function set(s) {
    state = s;
    const c = COPY[s];
    title.text(c.title);
    lines(body, c.lines, 22);
    Object.entries(groups).forEach(([k, g]) => g.transition("show").duration(350).style("opacity", k === s ? 1 : 0).style("pointer-events", k === s ? null : "none"));

    const trained = s !== "init";
    const merged = s === "merge";
    trapA.transition("tint").duration(500).attr("fill", trained ? C.orange : C.peach);
    trapB.transition("tint").duration(500).attr("fill", trained ? C.orange : C.white);
    bZero.text(trained ? "B" : "B = 0");

    Ad.transition("merge")
      .duration(700)
      .ease(d3.easeCubicInOut)
      .attr("transform", merged ? "translate(-200,0) scale(1)" : "translate(0,0)")
      .style("opacity", merged ? 0 : 1);
    [wA, wB, wW, wH, scaleT, sum].forEach((el) => el.transition("merge").duration(500).style("opacity", merged ? 0 : 1));
    wDirect.transition("merge").duration(500).delay(merged ? 300 : 0).style("opacity", merged ? 1 : 0);
    wCells
      .transition("merge")
      .duration(700)
      .delay(merged ? 300 : 0)
      .attr("fill", (d, i) => (merged ? d3.interpolateRgb(wFill(i), C.orange)(0.25 + (i % 7) * 0.06) : wFill(i)));
    wLabel.text(merged ? "W′ = W + (α/r)·BA" : "W · frozen").style("text-transform", merged ? "none" : null);
    wLock.style("opacity", merged ? 0 : 1);
    hText.text(merged ? "h = W′x" : s === "init" ? "h = Wx + (α/r)·BAx = Wx" : "h = Wx + (α/r)·BAx");

    grad.transition("show").duration(300).attr("opacity", s === "train" ? 1 : 0);
    gradT.transition("show").duration(300).attr("opacity", s === "train" ? 1 : 0);
    noGrad.transition("show").duration(300).attr("opacity", s === "train" ? 1 : 0);
    reqG.selectAll("*").interrupt().remove();
    chips.select("rect").attr("stroke-width", 2);
    startTimers();
  }

  const ctr = document.querySelector("#ft-life-controls");
  const order = ["init", "train", "merge", "serve"];
  const btns = buttons(ctr, {
    options: order.map((v) => ({ value: v, label: COPY[v].title })),
    value: "init",
    onChange: (v) => {
      stopPlay();
      set(v);
    },
  });
  let playT = null;
  const stopPlay = () => {
    clearInterval(playT);
    playT = null;
    playBtn.textContent = "▶ Play";
  };
  const playBtn = button(ctr, "▶ Play", () => {
    if (playT) return stopPlay();
    let i = order.indexOf(state);
    playBtn.textContent = "❚❚ Pause";
    const step = () => {
      i = (i + 1) % order.length;
      btns.set(order[i]);
      set(order[i]);
    };
    playT = setInterval(step, 3200);
  });

  whileVisible(
    svg.node(),
    () => {
      visible = true;
      startTimers();
    },
    () => {
      visible = false;
      stopTimers();
      stopPlay();
    }
  );
  set("init");
}
