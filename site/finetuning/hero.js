// Hero: LoRA adapters train on a frozen base matrix W, then park on a shelf.
// Training examples fly into the thin matrices B and A; their product BA
// tints W (the low-rank update); then the adapter detaches and the next task
// starts from B = 0 on the same, untouched base.
import { d3, svgIn, C, whileVisible, reducedMotion, rng, sleep } from "../shared/js/viz.js";
import { padlock } from "./util.js";

const TASKS = [
  {
    name: "strict JSON",
    color: C.magenta,
    cards: [
      ["refund pls", '{"intent":"refund"}'],
      ["where's order 41?", '{"intent":"status"}'],
      ["cancel my plan", '{"intent":"cancel"}'],
    ],
  },
  {
    name: "house tone",
    color: C.sky,
    cards: [
      ["where's my parcel?", "Happy to help! It…"],
      ["app crashed again", "Sorry about that! Let's…"],
      ["can I upgrade?", "Absolutely! Here's how…"],
    ],
  },
  {
    name: "legal clauses",
    color: C.violet,
    cards: [
      ["Either party may end…", "termination"],
      ["Fees are due within…", "payment"],
      ["Neither party shall…", "liability"],
    ],
  },
];

const N = 10; // W is N × N cells
const R = 2; // adapter rank in the picture
const CS = 22; // cell size
const TICKS = 8;

export function mountHero(sel) {
  const W = 1000;
  const H = 400;
  const svg = svgIn(sel, W, H);
  const ox = 70;
  const wx = ox + 270; // W grid x
  const wy = 58;
  const bx = wx + N * CS + 46; // B column x
  const ax = bx + R * CS + 34; // A row x
  const ay = wy + (N * CS) / 2 - (R * CS) / 2; // A row y (centred on W)
  const rand = rng(11);

  /* ---- data cards ---- */
  svg.append("text").attr("class", "viz-label").attr("x", ox).attr("y", 40).text("your data");
  const cardG = svg.append("g");
  const cards = cardG
    .selectAll("g")
    .data(d3.range(3))
    .join("g")
    .attr("transform", (i) => `translate(${ox},${62 + i * 66})`);
  cards.append("rect").attr("width", 210).attr("height", 54).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  cards.append("rect").attr("class", "strip").attr("width", 8).attr("height", 54).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2);
  cards.append("text").attr("class", "q viz-text").attr("x", 18).attr("y", 22).style("font-size", "12.5px");
  cards.append("text").attr("class", "a viz-mono").attr("x", 18).attr("y", 42).style("font-size", "11.5px");

  /* ---- W grid (frozen) ---- */
  svg.append("text").attr("class", "viz-label").attr("x", wx + 20).attr("y", 44).text("W · frozen base weights");
  padlock(svg, wx + 7, 39, C.ink, 0.85);
  const base = d3.range(N * N).map(() => rand());
  const cellsW = svg.append("g");
  cellsW
    .selectAll("rect")
    .data(base)
    .join("rect")
    .attr("x", (d, i) => wx + (i % N) * CS)
    .attr("y", (d, i) => wy + Math.floor(i / N) * CS)
    .attr("width", CS)
    .attr("height", CS)
    .attr("fill", (d) => d3.interpolateRgb(C.white, C.stone)(0.25 + d * 0.75))
    .attr("stroke", C.white)
    .attr("stroke-width", 1);
  const overlay = svg
    .append("g")
    .selectAll("rect")
    .data(d3.range(N * N))
    .join("rect")
    .attr("x", (i) => wx + (i % N) * CS + 1)
    .attr("y", (i) => wy + Math.floor(i / N) * CS + 1)
    .attr("width", CS - 2)
    .attr("height", CS - 2)
    .attr("fill", C.magenta)
    .attr("opacity", 0);
  svg.append("rect").attr("x", wx).attr("y", wy).attr("width", N * CS).attr("height", N * CS).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 3);

  /* ---- + B · A ---- */
  svg.append("text").attr("x", wx + N * CS + 23).attr("y", wy + (N * CS) / 2 + 10).attr("text-anchor", "middle").style("font", "900 30px var(--font-heavy)").style("fill", C.ink).text("+");
  svg.append("text").attr("class", "viz-label").attr("x", bx + (R * CS) / 2).attr("y", 44).attr("text-anchor", "middle").text("B");
  const cellsB = svg
    .append("g")
    .selectAll("rect")
    .data(d3.range(N * R))
    .join("rect")
    .attr("x", (i) => bx + (i % R) * CS)
    .attr("y", (i) => wy + Math.floor(i / R) * CS)
    .attr("width", CS)
    .attr("height", CS)
    .attr("fill", C.white)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1);
  const zeros = svg
    .append("g")
    .selectAll("text")
    .data(d3.range(N * R))
    .join("text")
    .attr("class", "viz-mono")
    .attr("x", (i) => bx + (i % R) * CS + CS / 2)
    .attr("y", (i) => wy + Math.floor(i / R) * CS + CS / 2 + 4)
    .attr("text-anchor", "middle")
    .style("font-size", "10px")
    .attr("opacity", 0.55)
    .text("0");
  svg.append("rect").attr("x", bx).attr("y", wy).attr("width", R * CS).attr("height", N * CS).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
  svg.append("circle").attr("cx", (bx + R * CS + ax) / 2).attr("cy", wy + (N * CS) / 2).attr("r", 3.5).attr("fill", C.ink);

  svg.append("text").attr("class", "viz-label").attr("x", ax + (N * CS) / 2).attr("y", ay - 10).attr("text-anchor", "middle").text("A");
  const cellsA = svg
    .append("g")
    .selectAll("rect")
    .data(d3.range(R * N))
    .join("rect")
    .attr("x", (i) => ax + (i % N) * CS)
    .attr("y", (i) => ay + Math.floor(i / N) * CS)
    .attr("width", CS)
    .attr("height", CS)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1);
  svg.append("rect").attr("x", ax).attr("y", ay).attr("width", N * CS).attr("height", R * CS).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
  const status = svg.append("text").attr("class", "viz-text").attr("x", ax + (N * CS) / 2).attr("y", ay + R * CS + 34).attr("text-anchor", "middle").style("font-size", "13px");
  const status2 = svg.append("text").attr("class", "viz-mono").attr("x", ax + (N * CS) / 2).attr("y", ay + R * CS + 54).attr("text-anchor", "middle").style("font-size", "12px").attr("opacity", 0.75);

  /* ---- formula + shelf ---- */
  const fx = (wx + ax + N * CS) / 2;
  const formula = svg.append("text").attr("class", "viz-mono").attr("x", fx).attr("y", 312).attr("text-anchor", "middle").style("font-size", "17px").style("font-weight", 600).text("W′ = W + B·A");
  svg.append("text").attr("class", "viz-label").attr("x", wx).attr("y", 340).text("adapters · one frozen base, many tasks");
  const shelf = svg.append("g");
  const slotX = (i) => wx + i * 192;

  /* ---- loss sparkline ---- */
  svg.append("text").attr("class", "viz-label").attr("x", ox).attr("y", 300).text("training loss");
  const stepT = svg.append("text").attr("class", "viz-mono").attr("x", ox + 210).attr("y", 300).attr("text-anchor", "end").style("font-size", "11px");
  const lx = d3.scaleLinear().domain([0, TICKS]).range([ox, ox + 210]);
  const ly = d3.scaleLinear().domain([0, 1]).range([384, 314]);
  svg.append("line").attr("x1", ox).attr("x2", ox + 210).attr("y1", 384).attr("y2", 384).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("line").attr("x1", ox).attr("x2", ox).attr("y1", 312).attr("y2", 384).attr("stroke", C.ink).attr("stroke-width", 2);
  const lossPath = svg.append("path").attr("fill", "none").attr("stroke", C.coral).attr("stroke-width", 3).attr("stroke-linejoin", "round");

  const flyG = svg.append("g");

  /* ---------- state ---------- */
  let task = 0;
  let Bv = [];
  let A0 = [];
  let At = [];
  let dW = [];
  let loss = [];

  function prepare(t) {
    task = t;
    const r = rng(100 + t * 17);
    Bv = d3.range(N * R).map(() => r() * 2 - 1);
    A0 = d3.range(R * N).map(() => r());
    At = d3.range(R * N).map(() => r() * 2 - 1);
    dW = d3.range(N * N).map((i) => {
      const row = Math.floor(i / N);
      const col = i % N;
      let s = 0;
      for (let c = 0; c < R; c++) s += Bv[row * R + c] * At[c * N + col];
      return s;
    });
    const mx = d3.max(dW, Math.abs) || 1;
    dW = dW.map((v) => Math.abs(v) / mx);
    loss = d3.range(TICKS + 1).map((i) => 0.18 + 0.72 * Math.exp(-i / 2.4) + (i ? (r() - 0.5) * 0.06 : 0));
    const T = TASKS[t];
    cards.select(".strip").attr("fill", T.color);
    cards.select(".q").text((i) => `› ${T.cards[i][0]}`);
    cards.select(".a").text((i) => `← ${T.cards[i][1]}`);
    overlay.attr("fill", T.color);
  }

  function paint(p, dur = 380) {
    const T = TASKS[task];
    cellsB
      .transition("train")
      .duration(dur)
      .attr("fill", (i) => d3.interpolateRgb(C.white, T.color)(Math.abs(Bv[i]) * p));
    zeros.transition("train").duration(dur).attr("opacity", p === 0 ? 0.55 : 0);
    cellsA
      .transition("train")
      .duration(dur)
      .attr("fill", (i) => {
        const grey = d3.interpolateRgb(C.white, C.ink)(0.12 + A0[i] * 0.35);
        const tgt = d3.interpolateRgb(C.white, T.color)(0.25 + Math.abs(At[i]) * 0.75);
        return d3.interpolateRgb(grey, tgt)(p);
      });
    overlay
      .transition("train")
      .duration(dur)
      .attr("opacity", (i) => dW[i] * p * 0.8);
    const pts = loss.slice(0, Math.round(p * TICKS) + 1).map((v, i) => [lx(i), ly(v)]);
    lossPath.attr("stroke", T.color === C.sky ? C.sky : C.coral).attr("d", pts.length > 1 ? d3.line()(pts) : null);
    stepT.text(p > 0 ? `step ${Math.round(p * TICKS) * 50}` : "step 0");
  }

  function flyCard(i) {
    const T = TASKS[task];
    const g = flyG.append("g").attr("transform", `translate(${ox},${62 + i * 66})`);
    g.append("rect").attr("width", 210).attr("height", 54).attr("fill", C.white).attr("stroke", T.color).attr("stroke-width", 3);
    g.transition()
      .duration(620)
      .ease(d3.easeCubicIn)
      .attr("transform", `translate(${bx + 4},${wy + (N * CS) / 2 - 6}) scale(0.18)`)
      .style("opacity", 0.2)
      .remove();
  }

  function park(t) {
    const T = TASKS[t];
    const x0 = bx - 4;
    const w0 = ax + N * CS - bx + 8;
    const slot = shelf.append("g").attr("class", "slot");
    slot
      .append("rect")
      .attr("x", x0)
      .attr("y", wy - 4)
      .attr("width", w0)
      .attr("height", N * CS + 8)
      .attr("fill", T.color)
      .attr("fill-opacity", 0.18)
      .attr("stroke", T.color)
      .attr("stroke-width", 3)
      .transition()
      .duration(850)
      .ease(d3.easeCubicInOut)
      .attr("x", slotX(t))
      .attr("y", 350)
      .attr("width", 176)
      .attr("height", 36)
      .attr("fill", C.white)
      .attr("fill-opacity", 1)
      .attr("stroke", C.ink)
      .attr("stroke-width", 2);
    slot.append("rect").attr("x", slotX(t)).attr("y", 350).attr("width", 12).attr("height", 36).attr("fill", T.color).attr("stroke", C.ink).attr("stroke-width", 2).style("opacity", 0).transition().delay(800).duration(250).style("opacity", 1);
    slot
      .append("text")
      .attr("class", "viz-mono")
      .attr("x", slotX(t) + 22)
      .attr("y", 373)
      .style("font-size", "12.5px")
      .text(`adapter · ${T.name}`)
      .style("opacity", 0)
      .transition()
      .delay(800)
      .duration(250)
      .style("opacity", 1);
    paint(0, 600);
    status.text("adapter detached: W itself never changed");
    status2.text("next task starts from B = 0");
  }

  function clearAll(dur = 0) {
    shelf.selectAll("g.slot").transition().duration(dur).style("opacity", 0).remove();
    flyG.selectAll("*").interrupt().remove();
  }

  /* ---------- loop ---------- */
  let running = false;
  let gen = 0;

  async function trainTask(t, alive) {
    prepare(t);
    paint(0, 300);
    formula.text("W′ = W + B·A");
    status.text(`task: ${TASKS[t].name}`);
    status2.text("B = 0, so B·A = 0: starts as the base model");
    await sleep(1300);
    for (let i = 1; i <= TICKS; i++) {
      if (!alive()) return;
      flyCard((i - 1) % 3);
      await sleep(260);
      paint(i / TICKS);
      status2.text("gradients flow into B and A only");
      await sleep(240);
    }
    status.text(`trained: ${TASKS[t].name}`);
    status2.text("B·A adds a low-rank update to W");
  }

  async function loop(my) {
    const alive = () => running && my === gen;
    clearAll();
    while (alive()) {
      for (let t = 0; t < TASKS.length; t++) {
        await trainTask(t, alive);
        if (!alive()) return;
        await sleep(1500);
        if (!alive()) return;
        park(t);
        await sleep(1700);
        if (!alive()) return;
      }
      status.text("3 tasks · 1 frozen base · 3 small adapters");
      status2.text("swap adapters per request, or merge one into W");
      await sleep(3000);
      if (!alive()) return;
      clearAll(500);
      await sleep(600);
    }
  }

  prepare(0);
  paint(0, 0);
  status.text(`task: ${TASKS[0].name}`);
  status2.text("B = 0, so B·A = 0: starts as the base model");

  if (reducedMotion) {
    TASKS.forEach((T, t) => {
      const slot = shelf.append("g").attr("class", "slot");
      slot.append("rect").attr("x", slotX(t)).attr("y", 350).attr("width", 176).attr("height", 36).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
      slot.append("rect").attr("x", slotX(t)).attr("y", 350).attr("width", 12).attr("height", 36).attr("fill", T.color).attr("stroke", C.ink).attr("stroke-width", 2);
      slot.append("text").attr("class", "viz-mono").attr("x", slotX(t) + 22).attr("y", 373).style("font-size", "12.5px").text(`adapter · ${T.name}`);
    });
    paint(1, 0);
    status.text(`trained: ${TASKS[0].name}`);
    status2.text("B·A adds a low-rank update to W");
    return;
  }

  whileVisible(
    svg.node(),
    () => {
      running = true;
      gen++;
      loop(gen);
    },
    () => {
      running = false;
    }
  );
}
