// Dark scrollytelling: the decomposition round, worked on "a logistics
// company's customer service team is drowning in emails".
import { d3, svgIn, C, rng, reducedMotion } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";
import { arrowMarker, textBlock } from "./util.js";

const FRAME = ["Clarify", "Constraints", "Break down", "Prioritise", "Solve a slice", "De-risk"];
const STRIP = [-1, 0, 1, 2, 3, 3, 4, 5]; // scrolly step → framework step
const W = 700;
const H = 640;
const PAPER = C.paper;

function envelope(g, w = 30, h = 20, fill = PAPER) {
  g.append("rect").attr("x", -w / 2).attr("y", -h / 2).attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
  g.append("path").attr("d", `M${-w / 2},${-h / 2} L0,${h * 0.12} L${w / 2},${-h / 2}`).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.5);
}

/** Paper-coloured box with ink text (dark scene). */
function card(g, { x, y, w, h, fill = PAPER, stroke = C.ink, title, body, titleFill = C.ink, max = 30, size = 12.5 }) {
  const c = g.append("g").attr("transform", `translate(${x},${y})`);
  c.append("rect").attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", stroke).attr("stroke-width", 2.5);
  if (title) c.append("text").attr("class", "viz-label").attr("x", 12).attr("y", 22).style("fill", titleFill).text(title);
  if (body) textBlock(c, body, { x: 12, y: title ? 44 : 24, max, lh: size + 4, size, fill: C.ink });
  return c;
}

export function mountDecomposition() {
  const svg = svgIn("#dec-viz", W, H, { label: "Decomposing a vague customer-service problem" });
  const arrow = arrowMarker(svg, "dec-arrow", PAPER, 6);
  const L = {};
  const layer = (name) => (L[name] = svg.append("g").style("opacity", 0));

  /* ---------- framework strip ---------- */
  const sw = (W - 40 - 5 * 6) / 6;
  const strip = svg
    .append("g")
    .selectAll("g")
    .data(FRAME)
    .join("g")
    .attr("transform", (d, i) => `translate(${20 + i * (sw + 6)},18)`);
  strip.append("rect").attr("width", sw).attr("height", 30).attr("fill", "none").attr("stroke", "rgba(241,243,243,0.5)").attr("stroke-width", 2);
  strip
    .append("text")
    .attr("class", "viz-label")
    .attr("x", sw / 2)
    .attr("y", 19)
    .attr("text-anchor", "middle")
    .style("font-size", "9.5px")
    .style("letter-spacing", "0.05em")
    .text((d, i) => `${i + 1} ${d}`);

  /* ---------- 0. the inbox ---------- */
  layer("inbox");
  L.inbox.append("text").attr("class", "viz-label").attr("x", W / 2).attr("y", 118).attr("text-anchor", "middle").style("font-size", "30px").style("letter-spacing", "0.02em").text("“drowning in emails”");
  L.inbox.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 150).attr("text-anchor", "middle").style("font-size", "15px").text("How many? About what? Fixed means what?");
  const r = rng(7);
  const rows = [14, 13, 12, 10, 9, 7, 5];
  const pile = [];
  rows.forEach((cap, j) => {
    for (let i = 0; i < cap; i++) pile.push({ x: W / 2 + (i - (cap - 1) / 2) * 33 + (r() - 0.5) * 10, y: 552 - j * 21 + (r() - 0.5) * 6, a: (r() - 0.5) * 26 });
  });
  L.inbox.append("path").attr("d", "M100,470 V600 H600 V470").attr("fill", "rgba(241,243,243,0.06)").attr("stroke", PAPER).attr("stroke-width", 3);
  L.inbox.append("text").attr("class", "viz-label").attr("x", W / 2).attr("y", 625).attr("text-anchor", "middle").text("customer service inbox");
  const env = L.inbox
    .append("g")
    .selectAll("g")
    .data(pile)
    .join("g")
    .attr("transform", (d) => `translate(${d.x},${d.y}) rotate(${d.a})`);
  env.each(function () {
    envelope(d3.select(this));
  });

  /* ---------- 1. clarify ---------- */
  layer("clarify");
  L.clarify.append("text").attr("class", "viz-label").attr("x", 40).attr("y", 92).style("fill", C.cyan).text("ask");
  ["How many emails a day?", "What are they about?", "Current response time? Target?", "How big is the team?"].forEach((q, i) =>
    L.clarify
      .append("text")
      .attr("class", "viz-text")
      .attr("x", 40)
      .attr("y", 122 + i * 27)
      .style("font-size", "16px")
      .text(`?  ${q}`)
  );
  L.clarify.append("text").attr("class", "viz-label").attr("x", 40).attr("y", 258).style("fill", C.banana).text("then assume, out loud");
  const big = L.clarify.append("text").attr("class", "viz-label").attr("x", 40).attr("y", 322).style("font-size", "56px").style("letter-spacing", "0").text("20,000");
  L.clarify.append("text").attr("class", "viz-text").attr("x", 272).attr("y", 318).style("font-size", "17px").text("emails a day");
  const hx = d3.scaleLinear().domain([0, 48]).range([40, 660]);
  const bars = [
    { k: "backlog today", v: 48, col: C.salmon, y: 370 },
    { k: "target reply time", v: 4, col: C.mint, y: 450 },
  ];
  const bar = L.clarify
    .append("g")
    .selectAll("g")
    .data(bars)
    .join("g")
    .attr("transform", (d) => `translate(0,${d.y})`);
  bar.append("text").attr("class", "viz-label").attr("x", 40).attr("y", -8).text((d) => `${d.k}: ${d.v} hours`);
  bar.append("rect").attr("class", "b").attr("x", 40).attr("height", 34).attr("width", 0).attr("fill", (d) => d.col).attr("stroke", C.ink).attr("stroke-width", 2);
  const ax = L.clarify.append("g").attr("transform", "translate(0,512)");
  [0, 12, 24, 36, 48].forEach((t) => {
    ax.append("line").attr("x1", hx(t)).attr("x2", hx(t)).attr("y1", 0).attr("y2", 6).attr("stroke", PAPER);
    ax.append("text").attr("class", "viz-text").attr("x", hx(t)).attr("y", 22).attr("text-anchor", "middle").style("font-size", "12px").text(`${t} h`);
  });
  ax.append("line").attr("x1", 40).attr("x2", 660).attr("stroke", PAPER).attr("stroke-width", 1.5);
  L.clarify.append("text").attr("class", "viz-text").attr("x", 40).attr("y", 580).style("font-size", "14px").text("Bars to scale: 48 hours of backlog against a 4-hour goal.");

  /* ---------- 2. constraints ---------- */
  layer("cons");
  const hub = [W / 2, 345];
  const consCards = [
    { x: 30, y: 90, title: "PII", body: "Emails contain addresses and phone numbers.", col: C.salmon },
    { x: 380, y: 90, title: "Order data", body: "Lives in an internal system with an API.", col: C.cyan },
    { x: 30, y: 470, title: "Ticketing tool", body: "Agents already work in a ticketing tool.", col: C.banana },
    { x: 380, y: 470, title: "Legal", body: "Requires human sign-off for compensation offers.", col: C.pink },
  ];
  consCards.forEach((c) =>
    L.cons
      .append("line")
      .attr("x1", hub[0])
      .attr("y1", hub[1])
      .attr("x2", c.x + 145)
      .attr("y2", c.y + 50)
      .attr("stroke", PAPER)
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "5 5")
  );
  const cc = consCards.map((c) => card(L.cons, { ...c, w: 290, h: 100, fill: c.col, max: 34, size: 14 }));
  L.cons.append("rect").attr("x", hub[0] - 110).attr("y", hub[1] - 34).attr("width", 220).attr("height", 68).attr("fill", C.ink).attr("stroke", PAPER).attr("stroke-width", 3);
  L.cons.append("text").attr("class", "viz-label").attr("x", hub[0]).attr("y", hub[1] - 4).attr("text-anchor", "middle").style("font-size", "14px").text("customer service");
  L.cons.append("text").attr("class", "viz-text").attr("x", hub[0]).attr("y", hub[1] + 18).attr("text-anchor", "middle").style("font-size", "12.5px").text("logistics company");

  /* ---------- 3. decompose ---------- */
  layer("parts");
  L.parts.append("rect").attr("x", W / 2 - 130).attr("y", 76).attr("width", 260).attr("height", 44).attr("fill", C.ink).attr("stroke", PAPER).attr("stroke-width", 3);
  L.parts.append("text").attr("class", "viz-label").attr("x", W / 2).attr("y", 104).attr("text-anchor", "middle").style("font-size", "14px").text("drowning in emails");
  const PARTS = [
    ["a", "Understand what the emails are about"],
    ["b", "Find the order context"],
    ["c", "Draft replies"],
    ["d", "Take actions (reschedule, refund)"],
    ["e", "Measure and improve"],
    ["f", "Agent adoption"],
  ];
  const pw = 200;
  const ph = 150;
  const ppos = (i) => [30 + (i % 3) * (pw + 15), 190 + Math.floor(i / 3) * (ph + 40)];
  L.parts.append("path").attr("d", `M${W / 2},120 V150 M130,150 H570 M130,150 V185 M350,150 V185 M570,150 V185`).attr("fill", "none").attr("stroke", PAPER).attr("stroke-width", 2);
  const part = L.parts
    .append("g")
    .selectAll("g")
    .data(PARTS)
    .join("g")
    .attr("transform", (d, i) => `translate(${ppos(i)})`);
  part.append("rect").attr("width", pw).attr("height", ph).attr("fill", PAPER).attr("stroke", C.ink).attr("stroke-width", 2.5);
  part.append("rect").attr("width", 40).attr("height", 40).attr("fill", (d, i) => [C.cyan, C.cyan, C.magenta, C.orange, C.banana, C.peach][i]).attr("stroke", C.ink).attr("stroke-width", 2.5);
  part.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 27).attr("text-anchor", "middle").style("font-size", "18px").style("fill", C.ink).text((d) => d[0]);
  part.each(function (d) {
    textBlock(d3.select(this), d[1], { x: 14, y: 72, max: 18, lh: 22, size: 17, weight: 600, fill: C.ink });
  });
  L.parts.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 600).style("font-size", "14px").text("Workflow, data, decisions, integrations, and the people side: nothing is solved yet.");

  /* ---------- 4. sample 500 ---------- */
  layer("sample");
  L.sample.append("text").attr("class", "viz-label").attr("x", 100).attr("y", 92).text("sample 500 emails and read them");
  const cells = d3.range(500).map((k) => ({ k, col: Math.floor(k / 20), row: k % 20, wismo: k < 200 }));
  const cell = L.sample
    .append("g")
    .selectAll("rect")
    .data(cells)
    .join("rect")
    .attr("x", (d) => 100 + d.col * 20)
    .attr("y", (d) => 110 + d.row * 20)
    .attr("width", 16)
    .attr("height", 16)
    .attr("fill", "rgba(241,243,243,0.28)");
  const share = L.sample.append("g").attr("transform", "translate(100,548)").style("opacity", 0);
  share.append("text").attr("class", "viz-label").attr("y", 26).style("font-size", "34px").style("fill", C.orange).text("40%");
  share.append("text").attr("class", "viz-text").attr("x", 96).attr("y", 14).style("font-size", "16px").style("font-weight", 600).text("“where is my parcel?”");
  share.append("text").attr("class", "viz-text").attr("x", 96).attr("y", 36).style("font-size", "13.5px").text("high volume · simple · data via the tracking API · low risk");
  L.sample.append("line").attr("x1", 300).attr("x2", 300).attr("y1", 104).attr("y2", 512).attr("stroke", C.orange).attr("stroke-width", 2).attr("stroke-dasharray", "4 4");

  /* ---------- 5. value × feasibility ---------- */
  layer("matrix");
  const mx = d3.scaleLinear().domain([0, 1]).range([110, 650]);
  const my = d3.scaleLinear().domain([0, 1]).range([540, 96]);
  L.matrix.append("rect").attr("x", mx(0.5)).attr("y", my(1)).attr("width", mx(1) - mx(0.5)).attr("height", my(0.5) - my(1)).attr("fill", "rgba(255,223,80,0.16)");
  L.matrix.append("text").attr("class", "viz-label").attr("x", mx(0.98)).attr("y", my(0.97)).attr("text-anchor", "end").style("fill", C.banana).text("thin first slice");
  L.matrix.append("line").attr("x1", mx(0.5)).attr("x2", mx(0.5)).attr("y1", my(0)).attr("y2", my(1)).attr("stroke", "rgba(241,243,243,0.35)").attr("stroke-dasharray", "5 5");
  L.matrix.append("line").attr("x1", mx(0)).attr("x2", mx(1)).attr("y1", my(0.5)).attr("y2", my(0.5)).attr("stroke", "rgba(241,243,243,0.35)").attr("stroke-dasharray", "5 5");
  L.matrix.append("path").attr("d", `M${mx(0)},${my(1) - 8} V${my(0)} H${mx(1) + 8}`).attr("fill", "none").attr("stroke", PAPER).attr("stroke-width", 2.5);
  L.matrix.append("text").attr("class", "viz-label").attr("x", mx(1)).attr("y", my(0) + 28).attr("text-anchor", "end").text("feasibility → (data available, low risk)");
  L.matrix.append("text").attr("class", "viz-label").attr("transform", `translate(${mx(0) - 16},${my(1)}) rotate(-90)`).attr("text-anchor", "end").text("value → (volume, time saved)");
  L.matrix.append("text").attr("class", "viz-text").attr("x", mx(0)).attr("y", 610).style("font-size", "13px").style("opacity", 0.8).text("Placements are illustrative judgments, the kind you would sketch on the whiteboard.");
  const CANDS = [
    { t: "“Where is my parcel?” drafts", s: "start here", f: 0.88, v: 0.86, star: true, lx: -20, anchor: "end" },
    { t: "Auto-send replies", s: "phase 2: high-confidence only", f: 0.6, v: 0.66, lx: 16 },
    { t: "Rescheduling", s: "phase 3: tool + approval", f: 0.4, v: 0.42, lx: 16 },
    { t: "Compensation offers", s: "legal sign-off: stays human", f: 0.12, v: 0.3, lx: 16 },
    { t: "Everything at once", s: "the classic mistake", f: 0.1, v: 0.9, lx: 16 },
  ];
  const cand = L.matrix
    .append("g")
    .selectAll("g")
    .data(CANDS)
    .join("g")
    .attr("transform", (d) => `translate(${mx(d.f)},${my(d.v)})`);
  cand
    .append("circle")
    .attr("r", (d) => (d.star ? 14 : 9))
    .attr("fill", (d) => (d.star ? C.orange : PAPER))
    .attr("stroke", C.ink)
    .attr("stroke-width", 2.5);
  cand
    .append("text")
    .attr("class", "viz-label")
    .attr("x", (d) => d.lx)
    .attr("y", -2)
    .attr("text-anchor", (d) => d.anchor ?? "start")
    .style("font-size", "12px")
    .text((d) => d.t);
  cand
    .append("text")
    .attr("class", "viz-text")
    .attr("x", (d) => d.lx)
    .attr("y", 15)
    .attr("text-anchor", (d) => d.anchor ?? "start")
    .style("font-size", "12px")
    .style("fill", (d) => (d.star ? C.orange : PAPER))
    .text((d) => d.s);

  /* ---------- 6. the slice-1 solution ---------- */
  layer("solve");
  const N = [
    { id: "email", x: 30, y: 96, w: 120, h: 70, t: ["email"], fill: PAPER },
    { id: "cls", x: 190, y: 96, w: 200, h: 70, t: ["classifier"], s: "intent + tracking number", fill: C.magenta },
    { id: "api", x: 430, y: 96, w: 240, h: 70, t: ["tracking API"], s: "tool call", fill: C.cyan },
    { id: "draft", x: 430, y: 236, w: 240, h: 70, t: ["model drafts reply"], s: "template + tracking status", fill: C.magenta },
    { id: "ok", x: 190, y: 236, w: 200, h: 70, t: ["agent approves"], s: "one click", fill: C.banana },
    { id: "sent", x: 30, y: 236, w: 120, h: 70, t: ["reply sent"], fill: PAPER },
  ];
  L.solve
    .append("rect")
    .attr("x", 176)
    .attr("y", 222)
    .attr("width", 228)
    .attr("height", 98)
    .attr("fill", "none")
    .attr("stroke", C.banana)
    .attr("stroke-width", 2)
    .attr("stroke-dasharray", "6 5");
  L.solve.append("text").attr("class", "viz-text").attr("x", 290).attr("y", 340).attr("text-anchor", "middle").style("font-size", "12.5px").style("fill", C.banana).text("inside the existing ticketing tool");
  const nb = L.solve
    .append("g")
    .selectAll("g")
    .data(N)
    .join("g")
    .attr("transform", (d) => `translate(${d.x},${d.y})`);
  nb.append("rect").attr("width", (d) => d.w).attr("height", (d) => d.h).attr("fill", (d) => d.fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
  nb.append("text")
    .attr("class", "viz-label")
    .attr("x", (d) => d.w / 2)
    .attr("y", (d) => (d.s ? 31 : 40))
    .attr("text-anchor", "middle")
    .style("font-size", "13px")
    .style("fill", C.ink)
    .text((d) => d.t[0]);
  nb.append("text")
    .attr("class", "viz-text")
    .attr("x", (d) => d.w / 2)
    .attr("y", 50)
    .attr("text-anchor", "middle")
    .style("font-size", "12px")
    .style("fill", C.ink)
    .text((d) => d.s ?? "");
  // separate segments so each gets an arrowhead
  ["M150,131 H184", "M390,131 H424", "M550,166 V230", "M430,271 H396", "M190,271 H156"].forEach((d) =>
    L.solve.append("path").attr("d", d).attr("fill", "none").attr("stroke", PAPER).attr("stroke-width", 2.5).attr("marker-end", arrow)
  );
  // the packet rides along the top edges of the boxes, clear of their labels
  const route = "M90,96 H680 V236 H90";
  const routePath = L.solve.append("path").attr("d", route).attr("fill", "none").attr("stroke", "none");
  const packet = L.solve.append("g").style("opacity", 0);
  envelope(packet, 26, 18, C.orange);

  // success metric panel
  L.solve.append("line").attr("x1", 30).attr("x2", 670).attr("y1", 378).attr("y2", 378).attr("stroke", PAPER).attr("stroke-width", 1.5);
  L.solve.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 408).style("fill", C.cyan).text("success metric");
  L.solve.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 434).style("font-size", "16px").text("median handling time for this intent");
  L.solve.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 478).style("fill", C.banana).text("target");
  L.solve.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 540).style("font-size", "52px").style("letter-spacing", "0").style("fill", C.banana).text("70%");
  L.solve.append("text").attr("class", "viz-text").attr("x", 160).attr("y", 516).style("font-size", "15px").text("of drafts sent");
  L.solve.append("text").attr("class", "viz-text").attr("x", 160).attr("y", 536).style("font-size", "15px").text("with no edits");
  const tgt = L.solve
    .append("g")
    .selectAll("g")
    .data(d3.range(10))
    .join("g")
    .attr("transform", (i) => `translate(${310 + i * 36},494)`);
  tgt.each(function (i) {
    envelope(d3.select(this), 28, 20, i < 7 ? C.mint : "rgba(241,243,243,0.15)");
  });
  L.solve.append("text").attr("class", "viz-text").attr("x", 300).attr("y", 536).style("font-size", "12.5px").text("target: 7 in 10 drafts go out untouched");
  L.solve.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 600).style("font-size", "13.5px").text("AI drafts; a human sends. Automation waits until the numbers earn it.");

  /* ---------- 7. de-risk and next ---------- */
  layer("next");
  L.next.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 92).style("fill", C.cyan).text("eval set");
  const ev = L.next
    .append("g")
    .selectAll("rect")
    .data(d3.range(300))
    .join("rect")
    .attr("x", (i) => 30 + (i % 20) * 13)
    .attr("y", (i) => 106 + Math.floor(i / 20) * 13)
    .attr("width", 10)
    .attr("height", 10)
    .attr("fill", C.cyan)
    .attr("opacity", 0.85);
  L.next.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 322).style("font-size", "15px").style("font-weight", 600).text("300 labelled emails");
  ["classification accuracy", "draft acceptance"].forEach((t, i) => {
    const g = L.next.append("g").attr("transform", `translate(30,${342 + i * 40})`);
    g.append("rect").attr("width", 250).attr("height", 30).attr("fill", "none").attr("stroke", PAPER).attr("stroke-width", 2);
    g.append("text").attr("class", "viz-text").attr("x", 12).attr("y", 20).style("font-size", "13.5px").text(`measure: ${t}`);
  });
  const pii = L.next.append("g").attr("transform", "translate(30,440)");
  pii.append("rect").attr("width", 250).attr("height", 64).attr("fill", C.salmon).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("transform", "rotate(-2)");
  pii.append("text").attr("class", "viz-label").attr("x", 14).attr("y", 26).style("fill", C.ink).attr("transform", "rotate(-2)").text("PII handling");
  pii.append("text").attr("class", "viz-text").attr("x", 14).attr("y", 47).style("fill", C.ink).style("font-size", "13.5px").attr("transform", "rotate(-2)").text("reviewed with security");

  const PH = [
    { t: "Phase 1", s: "drafts + one-click approval", col: C.orange },
    { t: "Phase 2", s: "auto-send high-confidence tracking replies", col: PAPER },
    { t: "Phase 3", s: "rescheduling with a tool + approval", col: PAPER },
  ];
  L.next.append("text").attr("class", "viz-label").attr("x", 330).attr("y", 92).style("fill", C.banana).text("then grow it");
  L.next.append("line").attr("x1", 350).attr("x2", 350).attr("y1", 120).attr("y2", 400).attr("stroke", PAPER).attr("stroke-width", 2.5);
  const phase = L.next
    .append("g")
    .selectAll("g")
    .data(PH)
    .join("g")
    .attr("transform", (d, i) => `translate(350,${130 + i * 120})`);
  phase.append("circle").attr("r", 12).attr("fill", (d) => d.col).attr("stroke", C.ink).attr("stroke-width", 2.5);
  phase.append("text").attr("class", "viz-label").attr("x", 26).attr("y", 5).style("font-size", "14px").text((d) => d.t);
  phase.each(function (d) {
    textBlock(d3.select(this), d.s, { x: 26, y: 28, max: 30, lh: 19, size: 15 });
  });
  const lock = L.next.append("g").attr("transform", "translate(330,470)");
  lock.append("rect").attr("width", 340).attr("height", 80).attr("fill", C.pink).attr("stroke", C.ink).attr("stroke-width", 2.5);
  lock.append("text").attr("class", "viz-label").attr("x", 16).attr("y", 30).style("fill", C.ink).style("font-size", "14px").text("compensation stays human");
  lock.append("text").attr("class", "viz-text").attr("x", 16).attr("y", 56).style("fill", C.ink).style("font-size", "13.5px").text("legal requires human sign-off");

  /* ---------- step logic ---------- */
  const SHOW = ["inbox", "clarify", "cons", "parts", "sample", "matrix", "solve", "next"];
  let packetTimer = null;

  function runPacket() {
    clearInterval(packetTimer);
    if (reducedMotion) return;
    const el = routePath.node();
    const len = el.getTotalLength();
    const once = () =>
      packet
        .interrupt("route")
        .style("opacity", 1)
        .transition("route")
        .duration(3400)
        .ease(d3.easeLinear)
        .tween("pos", () => (t) => {
          const p = el.getPointAtLength(t * len);
          packet.attr("transform", `translate(${p.x},${p.y})`);
        })
        .transition()
        .duration(250)
        .style("opacity", 0);
    once();
    packetTimer = setInterval(once, 4000);
  }

  function go(step) {
    SHOW.forEach((name, i) =>
      L[name]
        .interrupt("vis")
        .transition("vis")
        .duration(450)
        .style("opacity", i === step ? 1 : 0)
    );
    const fs = STRIP[step];
    strip
      .select("rect")
      .transition("strip")
      .duration(400)
      .attr("fill", (d, i) => (i === fs ? C.banana : i < fs ? "rgba(251,216,191,0.18)" : "none"))
      .attr("stroke", (d, i) => (i === fs ? C.banana : i < fs ? C.peach : "rgba(241,243,243,0.5)"));
    strip.select("text").style("fill", (d, i) => (i === fs ? C.inkDark : PAPER));

    // per-step entrances
    if (step === 0 && !reducedMotion) {
      env
        .interrupt("drop")
        .attr("transform", (d) => `translate(${d.x},${d.y - 260}) rotate(${d.a})`)
        .style("opacity", 0)
        .transition("drop")
        .delay((d, i) => i * 14)
        .duration(500)
        .ease(d3.easeBounceOut)
        .attr("transform", (d) => `translate(${d.x},${d.y}) rotate(${d.a})`)
        .style("opacity", 1);
    }
    bar
      .select(".b")
      .transition("grow")
      .delay((d, i) => (step === 1 ? 300 + i * 500 : 0))
      .duration(step === 1 ? 900 : 200)
      .attr("width", (d) => (step === 1 ? hx(d.v) - 40 : 0));
    if (step === 1 && !reducedMotion) {
      big
        .interrupt("count")
        .transition("count")
        .duration(1100)
        .tween("text", () => {
          const i = d3.interpolateRound(0, 20000);
          return (t) => big.text(d3.format(",")(i(t)));
        });
    }
    cc.forEach((c, i) =>
      c
        .interrupt("pop")
        .style("opacity", step === 2 ? 0 : 1)
        .transition("pop")
        .delay(step === 2 ? 250 + i * 220 : 0)
        .duration(400)
        .style("opacity", 1)
    );
    part
      .interrupt("pop")
      .style("opacity", step === 3 ? 0 : 1)
      .transition("pop")
      .delay((d, i) => (step === 3 ? 200 + i * 130 : 0))
      .duration(400)
      .style("opacity", 1);
    cell
      .interrupt("paint")
      .transition("paint")
      .delay((d) => (step === 4 && d.wismo ? 500 + d.k * 5 : 0))
      .duration(step === 4 ? 300 : 0)
      .attr("fill", (d) => (step >= 4 && d.wismo ? C.orange : "rgba(241,243,243,0.28)"));
    share
      .interrupt("show")
      .transition("show")
      .delay(step === 4 ? 1500 : 0)
      .duration(400)
      .style("opacity", step === 4 ? 1 : 0);
    cand
      .interrupt("pop")
      .style("opacity", step === 5 ? 0 : 1)
      .transition("pop")
      .delay((d, i) => (step === 5 ? 200 + i * 180 : 0))
      .duration(400)
      .style("opacity", 1);
    tgt
      .interrupt("pop")
      .style("opacity", step === 6 ? 0 : 1)
      .transition("pop")
      .delay((i) => (step === 6 ? 600 + i * 70 : 0))
      .duration(300)
      .style("opacity", 1);
    ev.interrupt("pop")
      .attr("opacity", step === 7 ? 0 : 0.85)
      .transition("pop")
      .delay((i) => (step === 7 ? 200 + i * 3 : 0))
      .duration(200)
      .attr("opacity", 0.85);

    if (step === 6) runPacket();
    else {
      clearInterval(packetTimer);
      packet.interrupt("route").style("opacity", 0);
    }
  }

  scrolly(document.querySelector("#dec-scrolly"), { onStep: go });
}
