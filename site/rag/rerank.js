// Reranking funnel: retrieve 50 with a bi-encoder, rescore with a
// cross-encoder, keep 5. Scores are illustrative.
import { d3, svgIn, C, buttons, button, rng, whileVisible, reducedMotion } from "../shared/js/viz.js";

const W = 1000;
const H = 540;
const N = 50;
const COLS = 10;
const CELL = 36;
const GAP = 6;
const GX = 20;
const GY = 268;
const ANSWER = 15; // rank of the chunk that answers the question
const PARTIAL = { 3: 0.78, 9: 0.62, 31: 0.71 };
const NAMES = {
  1: "Refunds go to the original card",
  2: "Billing discounts",
  3: "Annual-plan refunds",
  4: "Payment methods",
  5: "Invoices and receipts",
  9: "Refunds for gift cards",
  15: "Refund window: 30 days from purchase",
  31: "Late refund requests",
};
const cellPos = (slot) => [GX + (slot % COLS) * (CELL + GAP), GY + Math.floor(slot / COLS) * (CELL + GAP)];

export function mountRerank() {
  const svg = svgIn("#rerank-viz", W, H, { label: "Reranking 50 retrieved chunks down to 5 with a cross-encoder" });
  const defs = svg.append("defs");
  defs
    .append("marker")
    .attr("id", "rag-rr-arrow")
    .attr("viewBox", "0 0 10 10")
    .attr("refX", 8)
    .attr("refY", 5)
    .attr("markerWidth", 6)
    .attr("markerHeight", 6)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,0L10,5L0,10z")
    .attr("fill", C.ink);
  const arrow = (d) => svg.append("path").attr("d", d).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", "url(#rag-rr-arrow)");
  const box = (x, y, w, h, fill, label, sub) => {
    svg.append("rect").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2);
    svg.append("text").attr("class", "viz-label").attr("x", x + w / 2).attr("y", y + h / 2 + (sub ? -1 : 4)).attr("text-anchor", "middle").style("font-size", "11px").text(label);
    if (sub) svg.append("text").attr("class", "viz-text").attr("x", x + w / 2).attr("y", y + h / 2 + 14).attr("text-anchor", "middle").style("font-size", "11px").text(sub);
  };
  const vec = (x, y, seed) => {
    const r = rng(seed);
    d3.range(6).forEach((j) =>
      svg
        .append("rect")
        .attr("x", x + j * 11)
        .attr("y", y)
        .attr("width", 11)
        .attr("height", 16)
        .attr("fill", d3.interpolateRgb(C.cyan, C.sky)(r()))
        .attr("stroke", C.ink)
        .attr("stroke-width", 0.8)
    );
  };

  /* ---------- top: architectures ---------- */
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 22).style("font-size", "13px").text("bi-encoder · used for retrieval");
  box(20, 44, 92, 36, C.peach, "query");
  box(20, 112, 92, 36, C.white, "chunk");
  arrow("M112,62 H146");
  arrow("M112,130 H146");
  box(150, 44, 92, 36, C.magenta, "encoder");
  box(150, 112, 92, 36, C.magenta, "encoder");
  arrow("M242,62 H270");
  arrow("M242,130 H270");
  vec(276, 54, 3);
  vec(276, 122, 8);
  svg.append("text").attr("class", "viz-text").attr("x", 276).attr("y", 160).style("font-size", "11px").text("computed once, at indexing");
  arrow("M346,62 C 372 62, 372 88, 388 92");
  arrow("M346,130 C 372 130, 372 104, 388 100");
  svg.append("circle").attr("cx", 412).attr("cy", 96).attr("r", 22).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("text").attr("class", "viz-label").attr("x", 412).attr("y", 100).attr("text-anchor", "middle").style("font-size", "11px").text("cos");
  svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 196).style("font-size", "13px").text("Fast: one dot product per chunk. Query and chunk never meet.");

  svg.append("line").attr("x1", 478).attr("x2", 478).attr("y1", 12).attr("y2", 206).attr("stroke", C.ink).attr("stroke-opacity", 0.2).attr("stroke-dasharray", "4 4");

  svg.append("text").attr("class", "viz-label").attr("x", 510).attr("y", 22).style("font-size", "13px").text("cross-encoder · used for reranking");
  svg.append("rect").attr("x", 510).attr("y", 76).attr("width", 82).attr("height", 40).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("rect").attr("x", 592).attr("y", 76).attr("width", 82).attr("height", 40).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("text").attr("class", "viz-label").attr("x", 551).attr("y", 100).attr("text-anchor", "middle").style("font-size", "11px").text("query");
  svg.append("text").attr("class", "viz-label").attr("x", 633).attr("y", 100).attr("text-anchor", "middle").style("font-size", "11px").text("chunk");
  arrow("M674,96 H706");
  box(710, 52, 128, 88, C.magenta, "encoder", "reads both together");
  arrow("M838,96 H868");
  svg.append("rect").attr("x", 872).attr("y", 84).attr("width", 108).attr("height", 24).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
  svg.append("rect").attr("x", 872).attr("y", 84).attr("width", 92).attr("height", 24).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 1.5);
  svg.append("text").attr("class", "viz-mono").attr("x", 878).attr("y", 101).style("font-size", "12px").text("0.96");
  svg.append("text").attr("class", "viz-label").attr("x", 926).attr("y", 76).attr("text-anchor", "middle").style("font-size", "10px").text("relevance");
  svg.append("text").attr("class", "viz-text").attr("x", 510).attr("y", 196).style("font-size", "13px").text("Accurate, slow: one full model call per (query, chunk) pair.");

  svg.append("line").attr("x1", 20).attr("x2", 980).attr("y1", 220).attr("y2", 220).attr("stroke", C.ink).attr("stroke-width", 2);

  /* ---------- bottom: the funnel ---------- */
  const gridLabel = svg.append("text").attr("class", "viz-label").attr("x", GX).attr("y", 252).style("font-size", "12px");
  const r = rng(11);
  const cells = d3.range(1, N + 1).map((rank) => ({
    rank,
    ce: rank === ANSWER ? 0.96 : PARTIAL[rank] ?? 0.05 + r() * 0.45,
  }));
  const order = [...cells].sort((a, b) => b.ce - a.ce);
  cells.forEach((c) => (c.newSlot = order.indexOf(c)));

  const cellG = svg
    .append("g")
    .selectAll("g")
    .data(cells)
    .join("g")
    .attr("transform", (d) => `translate(${cellPos(d.rank - 1)})`);
  cellG
    .append("rect")
    .attr("class", "bg")
    .attr("width", CELL)
    .attr("height", CELL)
    .attr("fill", (d) => (d.rank === ANSWER ? C.orange : PARTIAL[d.rank] ? C.mist : C.white))
    .attr("stroke", C.ink)
    .attr("stroke-width", (d) => (d.rank === ANSWER ? 3 : 1.5));
  cellG
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", CELL / 2)
    .attr("y", 18)
    .attr("text-anchor", "middle")
    .style("font-size", "11px")
    .style("font-weight", (d) => (d.rank === ANSWER ? 700 : 400))
    .text((d) => d.rank);
  const ceBar = cellG.append("rect").attr("x", 4).attr("y", CELL - 9).attr("height", 5).attr("width", 0).attr("fill", C.magenta);

  // cross-encoder box
  const cx = 446;
  svg.append("rect").attr("x", cx).attr("y", 318).attr("width", 136).attr("height", 64).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2.5);
  svg.append("text").attr("class", "viz-label").attr("x", cx + 68).attr("y", 344).attr("text-anchor", "middle").style("font-size", "11px").text("cross-encoder");
  const calls = svg.append("text").attr("class", "viz-mono").attr("x", cx + 68).attr("y", 364).attr("text-anchor", "middle").style("font-size", "11px");
  arrow(`M${cx + 138},350 H596`);

  // slots
  const SX = 600;
  const SW = 380;
  svg.append("text").attr("class", "viz-label").attr("x", SX).attr("y", 252).style("font-size", "12px").text("top 5 → the prompt");
  const slotY = (i) => 266 + i * 44;
  d3.range(5).forEach((i) => svg.append("rect").attr("x", SX).attr("y", slotY(i)).attr("width", SW).attr("height", 36).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-opacity", 0.35).attr("stroke-dasharray", "5 4"));
  const slotG = svg.append("g");
  const verdict = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", H - 10).attr("text-anchor", "middle").style("font-size", "14px").style("font-weight", 700);

  let mode = "rerank";
  let timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));

  function fillSlots(list, animate) {
    const sel = slotG
      .selectAll("g")
      .data(list, (d) => d.rank)
      .join((e) => {
        const g = e.append("g");
        g.append("rect").attr("class", "bg").attr("width", SW).attr("height", 36).attr("stroke", C.ink).attr("stroke-width", 2);
        g.append("text").attr("class", "viz-mono").attr("x", 10).attr("y", 23).style("font-size", "12px");
        g.append("text").attr("class", "viz-text nm").attr("x", 62).attr("y", 23).style("font-size", "13px");
        return g;
      });
    sel.select(".bg").attr("fill", (d) => (d.rank === ANSWER ? C.orange : PARTIAL[d.rank] ? C.mist : C.white));
    sel.select("text").text((d) => `#${d.rank}`);
    sel.select(".nm").text((d) => NAMES[d.rank] ?? `chunk ranked ${d.rank}`).style("font-weight", (d) => (d.rank === ANSWER ? 700 : 400));
    if (animate) {
      sel
        .attr("transform", (d) => `translate(${cellPos(mode === "rerank" ? d.newSlot : d.rank - 1)})`)
        .style("opacity", 0)
        .transition("slot")
        .delay((d, i) => i * 140)
        .duration(650)
        .ease(d3.easeCubicInOut)
        .style("opacity", 1)
        .attr("transform", (d, i) => `translate(${SX},${slotY(i)})`);
    } else sel.attr("transform", (d, i) => `translate(${SX},${slotY(i)})`).style("opacity", 1);
  }

  function setVerdict() {
    verdict.text(
      mode === "rerank"
        ? "With reranking: the answer moves from #15 to #1 and reaches the model."
        : "Without reranking: the answer is ranked #15 and never reaches the model."
    );
    verdict.style("fill", mode === "rerank" ? C.good : C.rose);
  }

  function reset() {
    timers.forEach(clearTimeout);
    timers = [];
    cellG.interrupt("move").attr("transform", (d) => `translate(${cellPos(d.rank - 1)})`).style("opacity", 1);
    ceBar.interrupt("ce").attr("width", 0);
    cellG.select(".bg").interrupt("scan").attr("stroke", C.ink);
    slotG.selectAll("g").remove();
    verdict.text("");
    calls.text("0 / 50 calls");
    gridLabel.text("retrieve top 50 · bi-encoder order");
  }

  function finalState() {
    reset();
    if (mode === "rerank") {
      ceBar.attr("width", (d) => (CELL - 8) * d.ce);
      cellG.attr("transform", (d) => `translate(${cellPos(d.newSlot)})`).style("opacity", (d) => (d.newSlot < 5 ? 1 : 0.55));
      calls.text("50 / 50 calls");
      gridLabel.text("reordered by cross-encoder score");
      fillSlots(order.slice(0, 5), false);
    } else {
      cellG.style("opacity", (d) => (d.rank <= 5 ? 1 : 0.55));
      calls.text("skipped");
      fillSlots(cells.slice(0, 5), false);
    }
    setVerdict();
  }

  function play() {
    reset();
    if (reducedMotion) return finalState();
    if (mode === "rerank") {
      // 1. scan: one cross-encoder call per candidate
      cellG
        .select(".bg")
        .transition("scan")
        .delay((d) => 200 + (d.rank - 1) * 34)
        .duration(120)
        .attr("stroke", C.magenta)
        .transition()
        .duration(200)
        .attr("stroke", C.ink);
      ceBar
        .transition("ce")
        .delay((d) => 260 + (d.rank - 1) * 34)
        .duration(250)
        .attr("width", (d) => (CELL - 8) * d.ce);
      d3.range(1, N + 1).forEach((n) => later(() => calls.text(`${n} / 50 calls`), 200 + (n - 1) * 34));
      // 2. reorder by the new score
      later(() => {
        gridLabel.text("reordered by cross-encoder score");
        cellG
          .transition("move")
          .duration(900)
          .ease(d3.easeCubicInOut)
          .attr("transform", (d) => `translate(${cellPos(d.newSlot)})`)
          .style("opacity", (d) => (d.newSlot < 5 ? 1 : 0.55));
      }, 2200);
      // 3. keep 5
      later(() => {
        fillSlots(order.slice(0, 5), true);
        later(setVerdict, 1200);
      }, 3300);
    } else {
      calls.text("skipped");
      later(() => {
        cellG.transition("move").duration(400).style("opacity", (d) => (d.rank <= 5 ? 1 : 0.55));
        fillSlots(cells.slice(0, 5), true);
        later(setVerdict, 1200);
      }, 300);
    }
  }

  const ctr = document.querySelector("#rerank-controls");
  buttons(ctr, {
    options: [
      { label: "Bi-encoder only", value: "plain" },
      { label: "+ Cross-encoder rerank", value: "rerank" },
    ],
    value: mode,
    onChange: (v) => {
      mode = v;
      play();
    },
  });
  button(ctr, "Replay", play);

  finalState();
  let played = false;
  whileVisible(
    svg.node(),
    () => {
      if (!played) {
        played = true;
        play();
      }
    },
    null,
    { threshold: 0.5 }
  );
}
