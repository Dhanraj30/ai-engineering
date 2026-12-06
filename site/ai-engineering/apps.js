// What people build: the eight application categories, and the enterprise
// pattern of shipping internal-facing use cases before external-facing ones.
import { d3, svgIn, C, slider, button, whileVisible, reducedMotion } from "../shared/js/viz.js";

const CATS = [
  { t: "Coding", ex: ["Completion, code review,", "agents that edit repositories."], icon: "code", fill: C.cyan },
  { t: "Image & video", ex: ["Marketing creatives,", "design iteration."], icon: "image", fill: C.pink },
  { t: "Writing", ex: ["Drafting, editing,", "summarizing, SEO content."], icon: "write", fill: C.banana },
  { t: "Education", ex: ["Tutoring, quiz generation,", "explanation at different levels."], icon: "edu", fill: C.peach },
  { t: "Conversational bots", ex: ["Customer support, internal", "help desks, voice agents."], icon: "bot", fill: C.mint },
  { t: "Information aggregation", ex: ["Summarizing meetings, research,", "news; enterprise search."], icon: "agg", fill: C.salmon },
  { t: "Data organization", ex: ["Extracting structured data from", "invoices, contracts, PDFs."], icon: "table", fill: C.mist },
  { t: "Workflow automation", ex: ["Agents that take actions: book,", "file, update CRM, triage tickets."], icon: "flow", fill: C.orange },
];

function drawIcon(g, kind, fill) {
  const s = (sel) => sel.attr("stroke", C.ink).attr("stroke-width", 2);
  s(g.append("rect").attr("width", 44).attr("height", 44).attr("fill", fill));
  if (kind === "code") g.append("text").attr("class", "viz-mono").attr("x", 22).attr("y", 28).attr("text-anchor", "middle").style("font-size", "15px").style("font-weight", 700).text("</>");
  if (kind === "image") {
    s(g.append("rect").attr("x", 7).attr("y", 9).attr("width", 30).attr("height", 26).attr("fill", C.white));
    g.append("path").attr("d", "M8,34 L18,20 L25,28 L29,23 L36,34Z").attr("fill", C.ink);
    g.append("circle").attr("cx", 29).attr("cy", 15).attr("r", 3).attr("fill", C.orange);
  }
  if (kind === "write") {
    s(g.append("rect").attr("x", 9).attr("y", 6).attr("width", 24).attr("height", 32).attr("fill", C.white));
    [13, 19, 25].forEach((y) => g.append("line").attr("x1", 13).attr("x2", 28).attr("y1", y).attr("y2", y).attr("stroke", C.ink).attr("stroke-width", 1.5));
    g.append("path").attr("d", "M26,36 L38,18 L41,20 L29,38 Z").attr("fill", C.ink);
  }
  if (kind === "edu") {
    g.append("path").attr("d", "M6,19 L22,11 L38,19 L22,27 Z").attr("fill", C.ink);
    s(g.append("path").attr("d", "M13,23 V31 C 18,36 26,36 31,31 V23").attr("fill", C.white));
  }
  if (kind === "bot") {
    s(g.append("path").attr("d", "M7,9 H37 V29 H20 L13,36 V29 H7 Z").attr("fill", C.white));
    [15, 22, 29].forEach((x) => g.append("circle").attr("cx", x).attr("cy", 19).attr("r", 2.4).attr("fill", C.ink));
  }
  if (kind === "agg") {
    [0, 5, 10].forEach((d) => s(g.append("rect").attr("x", 6 + d).attr("y", 6 + d).attr("width", 18).attr("height", 22).attr("fill", C.white).attr("stroke-width", 1.5)));
    g.append("path").attr("d", "M30,30 L38,38").attr("stroke", C.ink).attr("stroke-width", 3);
  }
  if (kind === "table") {
    s(g.append("rect").attr("x", 7).attr("y", 9).attr("width", 30).attr("height", 26).attr("fill", C.white));
    g.append("rect").attr("x", 7).attr("y", 9).attr("width", 30).attr("height", 7).attr("fill", C.ink);
    [17, 27].forEach((x) => g.append("line").attr("x1", x).attr("x2", x).attr("y1", 9).attr("y2", 35).attr("stroke", C.ink).attr("stroke-width", 1.2));
    [22, 28].forEach((y) => g.append("line").attr("x1", 7).attr("x2", 37).attr("y1", y).attr("y2", y).attr("stroke", C.ink).attr("stroke-width", 1.2));
  }
  if (kind === "flow") {
    [[6, 8], [26, 8], [16, 26]].forEach(([x, y]) => s(g.append("rect").attr("x", x).attr("y", y).attr("width", 12).attr("height", 10).attr("fill", C.white).attr("stroke-width", 1.5)));
    g.append("path").attr("d", "M18,13 H26 M32,18 L24,26 M16,31 L12,18").attr("stroke", C.ink).attr("stroke-width", 1.5).attr("fill", "none");
  }
}

export function mountApps() {
  const W = 1100;
  const H = 400;
  const svg = svgIn("#apps-viz", W, H, { label: "Eight common application categories for foundation models" });
  const tw = 250;
  const th = 166;
  const gx = 22;
  const gy = 24;
  const x0 = (W - (4 * tw + 3 * gx)) / 2;
  const y0 = (H - (2 * th + gy)) / 2;

  const tiles = svg
    .selectAll("g.tile")
    .data(CATS)
    .join("g")
    .attr("class", "tile")
    .attr("transform", (d, i) => `translate(${x0 + (i % 4) * (tw + gx)},${y0 + Math.floor(i / 4) * (th + gy)})`);
  const inner = tiles.append("g").attr("class", "inner");
  const shadow = inner.append("rect").attr("x", 0).attr("y", 0).attr("width", tw).attr("height", th).attr("fill", C.ink).attr("opacity", 0);
  const face = inner.append("g").attr("class", "face");
  face.append("rect").attr("width", tw).attr("height", th).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  face.each(function (d) {
    drawIcon(d3.select(this).append("g").attr("transform", "translate(16,16)"), d.icon, d.fill);
  });
  face.append("text").attr("class", "viz-mono").attr("x", tw - 16).attr("y", 32).attr("text-anchor", "end").style("font-size", "12px").attr("opacity", 0.5).text((d, i) => `0${i + 1}`);
  face.append("text").attr("class", "viz-label").attr("x", 16).attr("y", 92).style("font-size", "12.5px").text((d) => d.t);
  face.each(function (d) {
    d.ex.forEach((line, k) =>
      d3.select(this).append("text").attr("class", "viz-text").attr("x", 16).attr("y", 118 + k * 18).style("font-size", "13px").text(line)
    );
  });

  tiles
    .on("mouseenter", function () {
      const t = d3.select(this);
      t.raise();
      t.select(".face").transition("hover").duration(160).attr("transform", "translate(-5,-5)");
      t.select("rect").transition("hover").duration(160).attr("opacity", 1);
    })
    .on("mouseleave", function () {
      const t = d3.select(this);
      t.select(".face").transition("hover").duration(160).attr("transform", "translate(0,0)");
      t.select("rect").transition("hover").duration(160).attr("opacity", 0);
    });
  void shadow;

  if (reducedMotion) return;
  inner.style("opacity", 0).attr("transform", "translate(0,14)");
  const off = whileVisible(svg.node(), () => {
    inner
      .transition("in")
      .delay((d, i) => i * 70)
      .duration(500)
      .ease(d3.easeCubicOut)
      .style("opacity", 1)
      .attr("transform", "translate(0,0)");
    off();
  });
}

/* ---------------- internal first, then external ---------------- */
const INTERNAL = ["Internal help desk", "Meeting summaries", "Enterprise search", "Code review"];
const EXTERNAL = [
  ["Customer support bot", 35],
  ["Tutoring", 55],
  ["Voice agent", 70],
  ["Marketing creatives", 85],
];

export function mountRollout() {
  const W = 760;
  const H = 330;
  const svg = svgIn("#rollout-viz", W, H, { label: "Internal-facing use cases ship before external-facing ones" });
  const cx = (i) => 34 + i * 178;
  const chipW = 166;

  const lane = (y, title, sub, fill) => {
    svg.append("rect").attr("x", 16).attr("y", y).attr("width", W - 32).attr("height", 104).attr("fill", fill).attr("fill-opacity", 0.25).attr("stroke", C.ink).attr("stroke-width", 2);
    svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", y + 24).text(title);
    svg.append("text").attr("class", "viz-text").attr("x", W - 30).attr("y", y + 24).attr("text-anchor", "end").style("font-size", "12px").text(sub);
  };
  lane(20, "internal-facing · ships first", "lower risk · humans in the loop", C.cyan);
  lane(196, "external-facing · ships later", "customer-facing: mistakes reach users", C.banana);

  // gate between lanes
  const gateY = 160;
  svg.append("line").attr("x1", 16).attr("x2", W - 16).attr("y1", gateY).attr("y2", gateY).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "8 6");
  const gateFill = svg.append("rect").attr("x", 16).attr("y", gateY - 7).attr("height", 14).attr("width", 0).attr("fill", C.mint).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const gateT = svg.append("text").attr("class", "viz-label halo").attr("x", W / 2).attr("y", gateY - 13).attr("text-anchor", "middle").style("font-size", "11px");

  const person = (g, x, y) => {
    g.append("circle").attr("cx", x).attr("cy", y - 5).attr("r", 4).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 1.5);
    g.append("path").attr("d", `M${x - 7},${y + 7} C ${x - 7},${y - 1} ${x + 7},${y - 1} ${x + 7},${y + 7} Z`).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 1.5);
  };

  const intG = svg
    .selectAll("g.int")
    .data(INTERNAL)
    .join("g")
    .attr("class", "int")
    .attr("transform", (d, i) => `translate(${cx(i)},${56})`);
  intG.append("rect").attr("width", chipW).attr("height", 52).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  intG.append("text").attr("class", "viz-text").attr("x", 12).attr("y", 22).style("font-size", "13px").style("font-weight", 600).text((d) => d);
  intG.each(function () {
    person(d3.select(this), 18, 38);
  });
  const intState = intG.append("text").attr("class", "viz-mono").attr("x", 32).attr("y", 43).style("font-size", "10.5px");

  const extG = svg
    .selectAll("g.ext")
    .data(EXTERNAL)
    .join("g")
    .attr("class", "ext")
    .attr("transform", (d, i) => `translate(${cx(i)},${232})`);
  const extRect = extG.append("rect").attr("width", chipW).attr("height", 52).attr("stroke", C.ink).attr("stroke-width", 2);
  extG.append("text").attr("class", "viz-text").attr("x", 12).attr("y", 22).style("font-size", "13px").style("font-weight", 600).text((d) => d[0]);
  const extState = extG.append("text").attr("class", "viz-mono").attr("x", 12).attr("y", 42).style("font-size", "10.5px");

  const status = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 318).attr("text-anchor", "middle").style("font-size", "13px").style("font-weight", 600);

  let m = 20;
  function draw(dur = 300) {
    gateFill.transition("g").duration(dur).attr("width", ((W - 32) * m) / 100);
    gateT.text(`evaluation & guardrails maturity: ${m}%`);
    intState.text(m < 50 ? "live · reviews all" : "live · spot-checks");
    extRect.transition("g").duration(dur).attr("fill", (d) => (m >= d[1] ? C.white : C.paper)).attr("stroke-dasharray", (d) => (m >= d[1] ? null : "5 4"));
    extG.transition("g").duration(dur).style("opacity", (d) => (m >= d[1] ? 1 : 0.55));
    extState.text((d) => (m >= d[1] ? "live ✓" : `locked · needs ${d[1]}%`));
    const n = EXTERNAL.filter((d) => m >= d[1]).length;
    status.text(n === 0 ? "Only internal tools are live: a person checks what the model produces." : `${n} of ${EXTERNAL.length} external use cases are ready to face customers.`);
  }

  const ctr = document.querySelector("#rollout-controls");
  const s = slider(ctr, {
    label: "Eval & guardrail maturity",
    min: 0,
    max: 100,
    step: 1,
    value: m,
    format: (v) => `${v}%`,
    onInput: (v) => {
      stopPlay();
      m = v;
      draw(150);
    },
  });
  let playT = null;
  const stopPlay = () => {
    playT?.stop();
    playT = null;
  };
  button(ctr, "Play", () => {
    stopPlay();
    if (reducedMotion) {
      m = 100;
      s.set(m);
      return draw(0);
    }
    m = 0;
    playT = d3.interval(() => {
      m = Math.min(100, m + 1);
      s.set(m);
      draw(80);
      if (m >= 100) stopPlay();
    }, 45);
  });
  draw(0);
}
