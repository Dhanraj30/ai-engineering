// Hero: the three-layer AI engineering stack. A user request drops through the
// application layer (prompt, context, guardrails), into the model and onto the
// infrastructure, then climbs back up through evaluation as an answer.
import { d3, svgIn, C, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { slabGeom } from "./iso.js";

const LAYERS = [
  {
    key: "app",
    name: "Application",
    fill: C.banana,
    cy: 120,
    who: "AI engineers · FDEs",
    items: "Prompts · RAG · Agents · Evals\nUI/UX · Guardrails · Feedback",
    // 4 × 2 grid
    tiles: [
      [0.12, 0.2], [0.31, 0.2], [0.5, 0.2], [0.69, 0.2],
      [0.12, 0.52], [0.31, 0.52], [0.5, 0.52], [0.69, 0.52],
    ],
    du: 0.16,
    dv: 0.26,
  },
  {
    key: "model",
    name: "Model",
    fill: C.magenta,
    cy: 218,
    who: "ML engineers · researchers",
    items: "Training · Finetuning\nDataset eng. · Inference opt.",
    tiles: [[0.18, 0.18], [0.52, 0.18], [0.18, 0.52], [0.52, 0.52]],
    du: 0.28,
    dv: 0.28,
  },
  {
    key: "infra",
    name: "Infrastructure",
    fill: C.peach,
    cy: 316,
    who: "Platform / infra engineers",
    items: "Serving · GPUs\nStorage · Monitoring",
    tiles: [[0.18, 0.18], [0.52, 0.18], [0.18, 0.52], [0.52, 0.52]],
    du: 0.28,
    dv: 0.28,
  },
];

// One request: [layer index, tile index, status text]
const PATH = [
  [0, 0, "build the prompt"],
  [0, 1, "retrieve context (RAG)"],
  [0, 5, "guardrails check input"],
  [1, 3, "foundation model generates"],
  [2, 0, "model serving"],
  [2, 1, "runs on GPUs"],
  [2, 3, "monitoring logs it"],
  [0, 3, "evaluate the output"],
  [0, 6, "collect user feedback"],
];

const QUERY = "“Summarise this contract”";
const ANSWER = "“3 key clauses: term, fees, exit”";

export function mountHero(sel) {
  const W = 1000;
  const H = 400;
  const svg = svgIn(sel, W, H);
  const A = 205;
  const Bh = 52;
  const T = 18;
  const CX = 500;

  LAYERS.forEach((l) => (l.g = slabGeom(CX, l.cy, A, Bh, T)));

  // ---- side labels (left: layer + contents; right: live status) ----
  const left = svg.append("g");
  LAYERS.forEach((l) => {
    const g = left.append("g").attr("transform", `translate(40,${l.cy - 22})`);
    g.append("rect").attr("x", 0).attr("y", -11).attr("width", 12).attr("height", 12).attr("fill", l.fill).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 0).style("font-size", "14px").text(l.name);
    l.items.split("\n").forEach((line, i) =>
      g.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 20 + i * 15).style("font-size", "11.5px").attr("opacity", 0.8).text(line)
    );
    g.append("text").attr("class", "viz-mono").attr("x", 20).attr("y", 56).style("font-size", "10.5px").attr("opacity", 0.6).text(l.who);
  });

  const statusG = svg.append("g");
  LAYERS.forEach((l) => {
    l.conn = statusG.append("line").attr("x1", CX + A + 8).attr("x2", CX + A + 30).attr("y1", l.cy).attr("y2", l.cy).attr("stroke", C.ink).attr("stroke-width", 2).attr("opacity", 0.15);
    l.status = statusG.append("text").attr("class", "viz-label").attr("x", CX + A + 38).attr("y", l.cy + 4).style("font-size", "12px").attr("opacity", 0);
  });

  // ---- slabs (bottom first so upper slabs overlap them) ----
  const slabs = svg.append("g");
  [...LAYERS].reverse().forEach((l) => {
    const g = slabs.append("g").attr("class", `slab-${l.key}`);
    l.slab = g;
    g.append("path").attr("d", l.g.side).attr("fill", C.ink);
    g.append("path").attr("d", l.g.top).attr("fill", l.fill).attr("stroke", C.ink).attr("stroke-width", 3).attr("stroke-linejoin", "round");
    l.tileEls = l.tiles.map(([u, v]) =>
      g.append("path").attr("d", l.g.tile(u, v, l.du, l.dv)).attr("fill", C.white).attr("fill-opacity", 0.55).attr("stroke", C.ink).attr("stroke-width", 1.5)
    );
  });

  const tileCentre = (li, ti) => {
    const l = LAYERS[li];
    const [u, v] = l.tiles[ti];
    return l.g.at(u + l.du / 2, v + l.dv / 2);
  };

  // ---- request / answer chips ----
  const chip = (text, fill) => {
    const g = svg.append("g").attr("transform", `translate(${CX},26)`).style("opacity", 0);
    const w = text.length * 8.2 + 22;
    g.append("rect").attr("x", -w / 2).attr("y", -15).attr("width", w).attr("height", 30).attr("rx", 3).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").attr("y", 5).style("font-size", "13.5px").text(text);
    return g;
  };
  const qChip = chip(QUERY, C.peach);
  const aChip = chip(ANSWER, C.banana);

  // packet: a small diamond that rides through the stack
  const packet = svg.append("g").style("opacity", 0);
  packet.append("path").attr("d", "M0,-9L13,0L0,9L-13,0Z").attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2);

  // ---------- animation ----------
  let running = false;
  let introDone = false;
  let timer = null;
  const wait = (ms) =>
    new Promise((res, rej) => {
      if (!running) return rej(new Error("stopped"));
      timer = setTimeout(() => (running ? res() : rej(new Error("stopped"))), ms);
    });
  const move = (p, dur) =>
    packet.transition("move").duration(dur).ease(d3.easeCubicInOut).attr("transform", `translate(${p[0]},${p[1]})`).end();

  function lightTile(li, ti, on) {
    LAYERS[li].tileEls[ti]
      .transition("tile")
      .duration(250)
      .attr("fill", on ? C.orange : C.white)
      .attr("fill-opacity", on ? 1 : 0.55);
  }
  function setStatus(li, text) {
    LAYERS.forEach((l, i) => {
      const on = i === li;
      l.conn.transition("st").duration(250).attr("opacity", on ? 1 : 0.15);
      if (on) l.status.text(text);
      l.status.transition("st").duration(250).attr("opacity", on ? 1 : 0);
    });
  }
  function resetAll() {
    LAYERS.forEach((l, li) => l.tileEls.forEach((_, ti) => lightTile(li, ti, false)));
    setStatus(-1, "");
  }

  async function intro() {
    for (const [i, l] of LAYERS.entries()) {
      l.slab.attr("transform", "translate(0,-40)").style("opacity", 0);
      l.slab.transition("intro").delay(i * 180).duration(600).ease(d3.easeBackOut.overshoot(1.4)).attr("transform", "translate(0,0)").style("opacity", 1);
    }
    await wait(1000);
    introDone = true;
  }

  async function cycle() {
    resetAll();
    aChip.transition("chip").duration(300).style("opacity", 0);
    qChip.transition("chip").duration(400).style("opacity", 1);
    packet.attr("transform", `translate(${CX},40)`).style("opacity", 0);
    await wait(700);
    packet.style("opacity", 1);
    let prev = null;
    for (const [li, ti, text] of PATH) {
      await move(tileCentre(li, ti), prev && prev[0] !== li ? 650 : 480);
      if (prev) lightTile(prev[0], prev[1], false);
      lightTile(li, ti, true);
      setStatus(li, text);
      prev = [li, ti];
      await wait(520);
    }
    lightTile(prev[0], prev[1], false);
    setStatus(-1, "");
    qChip.transition("chip").duration(250).style("opacity", 0);
    packet.select("path").transition("pk").duration(300).attr("fill", C.banana);
    await move([CX, 26], 600);
    packet.style("opacity", 0);
    packet.select("path").attr("fill", C.orange);
    aChip.transition("chip").duration(300).style("opacity", 1);
    await wait(2200);
  }

  async function run() {
    try {
      if (!introDone) await intro();
      while (running) await cycle();
    } catch {
      /* stopped while off-screen */
    }
  }

  if (reducedMotion) {
    aChip.style("opacity", 1);
    [[0, 0], [0, 1], [1, 3], [2, 1], [0, 3]].forEach(([li, ti]) => lightTile(li, ti, true));
    return;
  }

  whileVisible(
    svg.node(),
    () => {
      running = true;
      run();
    },
    () => {
      running = false;
      clearTimeout(timer);
      packet.interrupt("move");
    }
  );
}
