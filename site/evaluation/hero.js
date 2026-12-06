// Hero: model outputs ride a conveyor past three graders (exact checks, an AI
// judge, a sampled human review) and land in a running results grid.
import { d3, svgIn, C, rng, whileVisible, reducedMotion } from "../shared/js/viz.js";

const W = 1000;
const H = 400;
const BELT_Y = 262;
const XS = [40, 260, 480, 700]; // spawn, station 1, 2, 3 (spacing = distance per period)
const MOVE = 1050;
const PAUSE = 550;
const PERIOD = MOVE + PAUSE;
const GRID = { x: 842, y: 84, cols: 6, rows: 8, s: 18, gap: 4 };

const STATIONS = [
  { title: "Exact checks", sub: "unit tests · exact match", icon: "check" },
  { title: "AI judge", sub: "rubric · pairwise", icon: "scale" },
  { title: "Human review", sub: "a sample, to calibrate", icon: "person" },
];

export function mountHero(sel) {
  const svg = svgIn(sel, W, H);
  const rand = rng(11);

  svg.append("text").attr("class", "viz-label").attr("x", XS[0] - 30).attr("y", BELT_Y - 52).text("outputs");
  svg.append("text").attr("class", "viz-label").attr("x", GRID.x).attr("y", GRID.y - 16).text("results");

  // ---- belt ----
  const belt = svg.append("g");
  belt.append("rect").attr("x", 0).attr("y", BELT_Y + 34).attr("width", 800).attr("height", 16).attr("fill", C.stone).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const beltDash = belt
    .append("line")
    .attr("x1", 4)
    .attr("x2", 796)
    .attr("y1", BELT_Y + 42)
    .attr("y2", BELT_Y + 42)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("stroke-dasharray", "10 12");
  [30, 400, 770].forEach((x) => belt.append("circle").attr("cx", x).attr("cy", BELT_Y + 62).attr("r", 9).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5));

  // ---- stations ----
  const beams = [];
  STATIONS.forEach((s, i) => {
    const cx = XS[i + 1];
    const g = svg.append("g").attr("transform", `translate(${cx - 92},56)`);
    g.append("rect").attr("x", 5).attr("y", 5).attr("width", 184).attr("height", 92).attr("fill", C.ink);
    g.append("rect").attr("width", 184).attr("height", 92).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
    const ic = g.append("g").attr("transform", "translate(14,16)");
    if (s.icon === "check") {
      ic.append("rect").attr("width", 30).attr("height", 30).attr("fill", C.mint).attr("stroke", C.ink).attr("stroke-width", 2);
      ic.append("path").attr("d", "M7,15 L13,21 L24,9").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 3);
    } else if (s.icon === "scale") {
      ic.append("rect").attr("width", 30).attr("height", 30).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2);
      ic.append("path").attr("d", "M15,6 V25 M8,25 H22 M5,10 H25 M5,10 L2,18 H8 Z M25,10 L22,18 H28 Z").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.8);
    } else {
      ic.append("rect").attr("width", 30).attr("height", 30).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2);
      ic.append("circle").attr("cx", 15).attr("cy", 11).attr("r", 5).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.8);
      ic.append("path").attr("d", "M6,27 C6,17 24,17 24,27").attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.8);
    }
    g.append("text").attr("class", "viz-label").attr("x", 54).attr("y", 30).style("font-size", "12.5px").text(s.title);
    g.append("text").attr("class", "viz-text").attr("x", 14).attr("y", 72).style("font-size", "12px").text(s.sub);
    beams.push(
      svg
        .append("path")
        .attr("d", `M${cx - 30},150 L${cx - 40},${BELT_Y - 30} M${cx + 30},150 L${cx + 40},${BELT_Y - 30}`)
        .attr("stroke", C.orange)
        .attr("stroke-width", 3)
        .attr("stroke-dasharray", "5 5")
        .attr("opacity", 0.12)
    );
  });

  // ---- results grid + counters ----
  const cells = [];
  const gridG = svg.append("g");
  for (let r = 0; r < GRID.rows; r++)
    for (let c = 0; c < GRID.cols; c++)
      cells.push(
        gridG
          .append("rect")
          .attr("x", GRID.x + c * (GRID.s + GRID.gap))
          .attr("y", GRID.y + r * (GRID.s + GRID.gap))
          .attr("width", GRID.s)
          .attr("height", GRID.s)
          .attr("fill", C.white)
          .attr("stroke", C.stone)
          .attr("stroke-width", 1.5)
      );
  const passT = svg.append("text").attr("class", "viz-label").attr("x", GRID.x).attr("y", 280).style("font-size", "13px");
  const agreeT = svg.append("text").attr("class", "viz-text").attr("x", GRID.x).attr("y", 300).style("font-size", "12px");
  const lg = svg.append("g").attr("transform", `translate(${GRID.x},330)`);
  [[C.mint, "pass"], [C.salmon, "fail"]].forEach(([col, t], i) => {
    lg.append("rect").attr("x", i * 62).attr("y", -10).attr("width", 12).attr("height", 12).attr("fill", col).attr("stroke", C.ink);
    lg.append("text").attr("class", "viz-text").attr("x", i * 62 + 17).attr("y", 0).style("font-size", "11.5px").text(t);
  });

  const cardsG = svg.append("g");
  let done = 0;
  let passes = 0;
  let reviews = 0;
  let agrees = 0;
  let serial = 0;
  function counters() {
    passT.text(done ? `pass rate ${Math.round((100 * passes) / done)}%` : "pass rate —");
    agreeT.text(reviews ? `judge ≈ human: ${agrees}/${reviews} agree` : "judge ≈ human: —");
  }
  counters();

  function makeCard(kind = rand() < 0.45 ? "code" : "text") {
    const card = { kind, id: serial++, pass: null, reviewed: false };
    const g = cardsG.append("g").attr("transform", `translate(${XS[0]},${BELT_Y})`).style("opacity", 0);
    g.append("rect").attr("x", -38).attr("y", -28).attr("width", 76).attr("height", 58).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("text").attr("class", "viz-mono").attr("x", -30).attr("y", -10).style("font-size", "11px").style("font-weight", 700).text(kind === "code" ? "{ }" : "¶");
    [0, 1, 2].forEach((k) => g.append("rect").attr("x", -30).attr("y", 0 + k * 9).attr("width", [52, 40, 46][k]).attr("height", 4).attr("fill", kind === "code" ? C.cyan : C.stone));
    card.g = g;
    card.stamp = g.append("g").attr("transform", "translate(26,-24)");
    return card;
  }

  function stampAt(card, si) {
    if (si === 0 && card.kind === "code") {
      card.pass = rand() < 0.72;
      card.stamp.append("circle").attr("r", 13).attr("fill", card.pass ? C.mint : C.salmon).attr("stroke", C.ink).attr("stroke-width", 2);
      card.stamp.append("text").attr("text-anchor", "middle").attr("y", 5).style("font", "900 14px var(--font-heavy)").attr("fill", C.ink).text(card.pass ? "✓" : "✗");
      return true;
    }
    if (si === 1 && card.kind === "text") {
      const score = [2, 3, 4, 4, 5, 5][Math.floor(rand() * 6)];
      card.pass = score >= 4;
      card.stamp.append("rect").attr("x", -17).attr("y", -12).attr("width", 34).attr("height", 22).attr("fill", card.pass ? C.banana : C.salmon).attr("stroke", C.ink).attr("stroke-width", 2);
      card.stamp.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").attr("y", 4).style("font-size", "11px").style("font-weight", 700).text(`${score}/5`);
      return true;
    }
    if (si === 2 && card.kind === "text" && card.id % 2 === 0) {
      const agree = rand() < 0.85;
      reviews++;
      if (agree) agrees++;
      const hg = card.g.append("g").attr("transform", "translate(-30,22)");
      hg.append("circle").attr("cx", 6).attr("cy", -4).attr("r", 4).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 1.5);
      hg.append("path").attr("d", "M0,6 C0,0 12,0 12,6Z").attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 1.5);
      hg.append("text").attr("class", "viz-mono").attr("x", 16).attr("y", 5).style("font-size", "10px").style("font-weight", 700).attr("fill", agree ? C.good : C.rose).text(agree ? "agrees" : "differs");
      counters();
      return true;
    }
    return false;
  }

  // ---- animation engine ----
  let running = false;
  const timers = new Set();
  const live = new Set();
  const wait = (ms) =>
    new Promise((res, rej) => {
      if (!running) return rej(new Error("stopped"));
      const id = setTimeout(() => {
        timers.delete(id);
        running ? res() : rej(new Error("stopped"));
      }, ms);
      timers.add(id);
    });

  async function journey(card) {
    live.add(card);
    try {
      card.g.transition("fade").duration(300).style("opacity", 1);
      for (let si = 0; si < 3; si++) {
        await card.g.transition("move").duration(MOVE).ease(d3.easeCubicInOut).attr("transform", `translate(${XS[si + 1]},${BELT_Y})`).end();
        if (!running) throw new Error("stopped");
        const hit = stampAt(card, si);
        beams[si].transition("beam").duration(150).attr("opacity", hit ? 1 : 0.35).transition("beam").delay(PAUSE - 250).duration(150).attr("opacity", 0.12);
        await wait(PAUSE);
      }
      // fly into the results grid
      const idx = done % cells.length;
      if (idx === 0 && done > 0) cells.forEach((c) => c.transition("cell").duration(300).attr("fill", C.white).attr("stroke", C.stone));
      const cell = cells[idx];
      const tx = +cell.attr("x") + GRID.s / 2;
      const ty = +cell.attr("y") + GRID.s / 2;
      await card.g.transition("move").duration(700).ease(d3.easeCubicIn).attr("transform", `translate(${tx},${ty}) scale(0.22)`).style("opacity", 0.2).end();
      done++;
      if (card.pass) passes++;
      cell.transition("cell").duration(250).attr("fill", card.pass ? C.mint : C.salmon).attr("stroke", C.ink);
      counters();
    } catch {
      /* stopped */
    } finally {
      card.g.remove();
      live.delete(card);
    }
  }

  async function spawnLoop() {
    try {
      while (running) {
        journey(makeCard());
        await wait(PERIOD);
      }
    } catch {
      /* stopped */
    }
  }

  let beltT = null;
  function start() {
    running = true;
    let off = 0;
    beltT = d3.interval(() => beltDash.attr("stroke-dashoffset", (off -= 2.2)), 40);
    spawnLoop();
  }
  function stop() {
    running = false;
    beltT?.stop();
    timers.forEach(clearTimeout);
    timers.clear();
    live.forEach((c) => c.g.interrupt("move"));
  }

  if (reducedMotion) {
    // Static frame: three cards at the stations, a partly filled grid.
    [0, 1, 2].forEach((si) => {
      const card = makeCard(si === 0 ? "code" : "text");
      card.id = 0;
      card.g.attr("transform", `translate(${XS[si + 1]},${BELT_Y})`).style("opacity", 1);
      for (let k = 0; k <= si; k++) stampAt(card, k);
    });
    cells.slice(0, 20).forEach((c, i) => c.attr("fill", i % 4 === 3 ? C.salmon : C.mint).attr("stroke", C.ink));
    done = 20;
    passes = 15;
    counters();
    return;
  }
  whileVisible(svg.node(), start, stop);
}
