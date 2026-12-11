// Hero: one large model condenses into a family of smaller ones.
// Copies of its weight grid fly to three slots: one is pruned (low-norm rows
// removed, the grid compacts), one is quantised (every weight snaps to a few
// levels), and a small student grid learns from the teacher's soft targets.
// Bars underneath compare each one's size with the original.
import { d3, svgIn, C, whileVisible, reducedMotion, rng, sleep } from "../shared/js/viz.js";
import { normalFrom } from "./util.js";

const N = 10; // the big grid is N × N
const BIG = 20; // big cell size
const SM = 13; // slot cell size
const PRUNE = 4; // rows removed in the pruned copy
const STUDENT = 6; // student grid is STUDENT × STUDENT
const LEVELS = 4; // shades the quantised copy snaps to (drawn, not literal INT4)

export function mountHero(sel) {
  const W = 1000;
  const H = 400;
  const svg = svgIn(sel, W, H);
  const rand = rng(23);
  const normal = normalFrom(rand);

  // Weights with a per-row scale, so some rows are clearly "weak".
  const rowScale = d3.range(N).map(() => 0.35 + rand() * 0.9);
  const wts = d3.range(N * N).map((i) => Math.abs(normal()) * rowScale[Math.floor(i / N)]);
  const wMax = d3.max(wts);
  const shade = (v) => d3.interpolateRgb(C.white, C.magenta)(0.2 + 0.8 * Math.sqrt(Math.min(1, v / wMax)));
  const rowNorm = d3.range(N).map((r) => Math.hypot(...wts.slice(r * N, r * N + N)));
  const weakRows = new Set(d3.range(N).sort((a, b) => rowNorm[a] - rowNorm[b]).slice(0, PRUNE));
  const keptRows = d3.range(N).filter((r) => !weakRows.has(r));
  // a few clearly separated shades: every weight snaps to one of them
  const LEVEL_FILL = ["#fde4f1", C.pink, C.magenta, d3.interpolateRgb(C.magenta, C.ink)(0.4)];
  const quantLevel = (v) => LEVEL_FILL[Math.round(Math.sqrt(Math.min(1, v / wMax)) * (LEVELS - 1))];

  /* ---- the large model ---- */
  const bx = 80;
  const by = 96;
  svg.append("text").attr("class", "viz-label").attr("x", bx).attr("y", by - 14).text("large model");
  const bigG = svg.append("g");
  bigG
    .selectAll("rect")
    .data(wts)
    .join("rect")
    .attr("x", (d, i) => bx + (i % N) * BIG)
    .attr("y", (d, i) => by + Math.floor(i / N) * BIG)
    .attr("width", BIG)
    .attr("height", BIG)
    .attr("fill", shade)
    .attr("stroke", C.white)
    .attr("stroke-width", 1);
  svg.append("rect").attr("x", bx).attr("y", by).attr("width", N * BIG).attr("height", N * BIG).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 3);
  svg.append("text").attr("class", "viz-mono").attr("x", bx).attr("y", by + N * BIG + 20).style("font-size", "13px").text("7B params · FP16 · 14 GB");
  const barY = 330;
  const barW = N * BIG;
  svg.append("rect").attr("x", bx).attr("y", barY).attr("width", barW).attr("height", 12).attr("fill", C.stone).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("text").attr("class", "viz-text").attr("x", bx).attr("y", barY + 28).style("font-size", "12px").text("size: 100%");

  /* ---- slots ---- */
  const SLOTS = [
    { key: "prune", x: 410, title: "pruned", sub: "weakest rows removed", frac: keptRows.length / N, color: C.coral },
    { key: "quant", x: 610, title: "quantised", sub: "fewer bits per weight", frac: 0.25, color: C.orange, note: "14 → 3.5 GB at INT4" },
    { key: "distil", x: 810, title: "distilled", sub: "a smaller student", frac: (STUDENT * STUDENT) / (N * N), color: C.cyan },
  ];
  const sy = 120;
  const slotW = N * SM;
  const slotG = SLOTS.map((s) => {
    const g = svg.append("g").attr("class", `slot-${s.key}`);
    g.append("text").attr("class", "viz-label").attr("x", s.x).attr("y", sy + slotW + 30).text(s.title);
    g.append("text").attr("class", "viz-text").attr("x", s.x).attr("y", sy + slotW + 48).style("font-size", "12.5px").text(s.sub);
    // size bar (relative to the big model's bar)
    g.append("rect").attr("x", s.x).attr("y", barY).attr("width", slotW).attr("height", 12).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1).attr("stroke-dasharray", "3 3").attr("opacity", 0.5);
    const bar = g.append("rect").attr("class", "size").attr("x", s.x).attr("y", barY).attr("width", 0).attr("height", 12).attr("fill", s.color).attr("stroke", C.ink).attr("stroke-width", 2);
    const lab = g.append("text").attr("class", "viz-text").attr("x", s.x).attr("y", barY + 28).style("font-size", "12px").style("opacity", 0).text(s.note ?? `size: ${Math.round(s.frac * 100)}% of the cells`);
    return { ...s, g, bar, lab };
  });

  // Copy grids for pruned + quantised slots: start over the big model, fly to their slot.
  const copies = SLOTS.slice(0, 2).map((s) => {
    const g = svg.append("g").attr("class", `copy-${s.key}`).style("opacity", 0);
    const cells = g
      .selectAll("rect")
      .data(wts.map((v, i) => ({ v, i, r: Math.floor(i / N), c: i % N })))
      .join("rect")
      .attr("x", (d) => d.c * SM)
      .attr("y", (d) => d.r * SM)
      .attr("width", SM)
      .attr("height", SM)
      .attr("fill", (d) => shade(d.v))
      .attr("stroke", C.white)
      .attr("stroke-width", 0.8);
    const frame = g.append("rect").attr("width", slotW).attr("height", slotW).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
    return { s, g, cells, frame };
  });
  const startT = `translate(${bx},${by}) scale(${BIG / SM})`;
  const slotT = (s) => `translate(${s.x},${sy})`;

  // Student grid (slot 3) + the soft-target arc from the teacher.
  const st = SLOTS[2];
  const stOff = ((N - STUDENT) * SM) / 2;
  const studentG = svg.append("g").attr("transform", `translate(${st.x + stOff},${sy + stOff})`).style("opacity", 0);
  const studentVals = d3.range(STUDENT * STUDENT).map(() => 0.2 + rand() * 0.8);
  const sCells = studentG
    .selectAll("rect")
    .data(studentVals)
    .join("rect")
    .attr("x", (d, i) => (i % STUDENT) * SM)
    .attr("y", (d, i) => Math.floor(i / STUDENT) * SM)
    .attr("width", SM)
    .attr("height", SM)
    .attr("fill", C.paper)
    .attr("stroke", C.white)
    .attr("stroke-width", 0.8);
  studentG.append("rect").attr("width", STUDENT * SM).attr("height", STUDENT * SM).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
  const arcD = `M${bx + N * BIG - 30},${by - 4} C${bx + 330},${-12} ${st.x + 10},${-12} ${st.x + slotW / 2},${sy + stOff - 8}`;
  const arc = svg.append("path").attr("d", arcD).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "6 5").style("opacity", 0);
  const arcLabel = svg.append("text").attr("class", "viz-label halo").attr("x", 580).attr("y", 30).attr("text-anchor", "middle").style("font-size", "11px").style("opacity", 0).text("teacher → student: soft targets");
  const packetG = svg.append("g");
  const arcNode = arc.node();

  const status = svg.append("text").attr("class", "viz-text").attr("x", 610).attr("y", 392).attr("text-anchor", "middle").style("font-size", "13.5px").style("font-weight", 600);

  /* ---------- steps ---------- */
  function reset() {
    copies.forEach(({ g, cells, frame }) => {
      g.interrupt().style("opacity", 0).attr("transform", startT);
      cells.interrupt().attr("y", (d) => d.r * SM).attr("fill", (d) => shade(d.v)).attr("opacity", 1);
      frame.interrupt().attr("height", slotW);
    });
    studentG.interrupt().style("opacity", 0);
    sCells.interrupt().attr("fill", C.paper);
    arc.interrupt().style("opacity", 0);
    arcLabel.interrupt().style("opacity", 0);
    packetG.selectAll("*").interrupt().remove();
    slotG.forEach(({ bar, lab }) => {
      bar.interrupt().attr("width", 0);
      lab.interrupt().style("opacity", 0);
    });
  }

  function fly(dur) {
    copies.forEach(({ g, s }, k) =>
      g
        .style("opacity", 1)
        .transition("fly")
        .delay(k * 150)
        .duration(dur)
        .ease(d3.easeCubicInOut)
        .attr("transform", slotT(s))
    );
    studentG.transition("fly").delay(300).duration(dur).style("opacity", 1);
  }

  function prune(dur) {
    const { cells, frame } = copies[0];
    const t = cells.filter((d) => weakRows.has(d.r)).transition("prune").duration(dur).attr("fill", C.white).attr("opacity", 0);
    return t.end().then(() => {
      cells
        .filter((d) => !weakRows.has(d.r))
        .transition("pack")
        .duration(dur)
        .ease(d3.easeCubicInOut)
        .attr("y", (d) => keptRows.indexOf(d.r) * SM);
      frame.transition("pack").duration(dur).ease(d3.easeCubicInOut).attr("height", keptRows.length * SM);
    });
  }

  function quantise(dur) {
    copies[1].cells
      .attr("fill", C.orange)
      .transition("quant")
      .duration(dur)
      .attr("fill", (d) => quantLevel(d.v));
  }

  function packet(i, dur) {
    const g = packetG.append("g");
    // a tiny probability distribution travelling along the arc
    [0.9, 0.55, 0.35, 0.18, 0.08].forEach((h, j) =>
      g.append("rect").attr("x", -12 + j * 5).attr("y", -h * 18).attr("width", 4).attr("height", h * 18).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 0.8)
    );
    const L = arcNode.getTotalLength();
    g.transition("packet")
      .duration(dur)
      .ease(d3.easeCubicInOut)
      .attrTween("transform", () => (t) => {
        const p = arcNode.getPointAtLength(t * L);
        return `translate(${p.x},${p.y})`;
      })
      .remove();
    // the student fills in a little more each time
    sCells
      .transition("learn")
      .delay(dur * 0.85)
      .duration(400)
      .attr("fill", (v, j) => d3.interpolateRgb(C.paper, d3.interpolateRgb(C.white, C.cyan)(0.25 + 0.75 * v))(Math.min(1, (i + 1) / 3 + (j % 3) * 0.04)));
  }

  function bars(dur) {
    slotG.forEach(({ bar, lab, frac }, k) => {
      bar.transition("bar").delay(k * 120).duration(dur).attr("width", slotW * frac);
      lab.transition("bar").delay(k * 120 + dur * 0.6).duration(300).style("opacity", 1);
    });
  }

  function finalFrame() {
    reset();
    copies.forEach(({ g, s }) => g.style("opacity", 1).attr("transform", slotT(s)));
    copies[0].cells.filter((d) => weakRows.has(d.r)).attr("opacity", 0);
    copies[0].cells.filter((d) => !weakRows.has(d.r)).attr("y", (d) => keptRows.indexOf(d.r) * SM);
    copies[0].frame.attr("height", keptRows.length * SM);
    copies[1].cells.attr("fill", (d) => quantLevel(d.v));
    studentG.style("opacity", 1);
    sCells.attr("fill", (v) => d3.interpolateRgb(C.white, C.cyan)(0.25 + 0.75 * v));
    arc.style("opacity", 1);
    arcLabel.style("opacity", 1);
    slotG.forEach(({ bar, lab, frac }) => {
      bar.attr("width", slotW * frac);
      lab.style("opacity", 1);
    });
    status.text("Same job, smaller model: if quality holds and the runtime can use it.");
  }

  /* ---------- loop ---------- */
  let running = false;
  let gen = 0;

  async function loop(my) {
    const alive = () => running && my === gen;
    while (alive()) {
      reset();
      status.text("One large model: every request pays for all of it.");
      await sleep(1400);
      if (!alive()) return;
      status.text("Three ways to get something smaller…");
      fly(900);
      await sleep(1300);
      if (!alive()) return;
      status.text("Prune: remove the rows that matter least.");
      await prune(550).catch(() => {});
      await sleep(900);
      if (!alive()) return;
      status.text("Quantise: store every weight in fewer bits.");
      quantise(700);
      await sleep(1300);
      if (!alive()) return;
      status.text("Distil: train a small student on the teacher's soft targets.");
      arc.transition("arc").duration(400).style("opacity", 1);
      arcLabel.transition("arc").duration(400).style("opacity", 1);
      for (let i = 0; i < 3; i++) {
        if (!alive()) return;
        packet(i, 900);
        await sleep(650);
      }
      await sleep(700);
      if (!alive()) return;
      bars(600);
      status.text("Same job, smaller model: if quality holds and the runtime can use it.");
      await sleep(3600);
      if (!alive()) return;
      copies.forEach(({ g }) => g.transition("out").duration(500).style("opacity", 0));
      studentG.transition("out").duration(500).style("opacity", 0);
      await sleep(700);
    }
  }

  if (reducedMotion) {
    finalFrame();
    return;
  }

  reset();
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
