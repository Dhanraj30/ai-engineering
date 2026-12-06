// Scrollytelling scene: a few HR documents through the indexing pipeline
// (offline) and one question through the query pipeline (online).
// All names, documents and numbers are illustrative.
import { d3, svgIn, C } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";

const W = 700;
const H = 640;

const CH_FILL = [C.peach, C.mist, C.banana, C.pink, C.cyan, C.salmon, C.stone, "#c9f7d9"];
const CHUNKS = [
  { id: "c1", text: "Payments team is led by John Smith.", src: "org chart · wiki", date: "2025-02", perms: "all staff", xy: [0.22, 0.32] },
  { id: "c2", text: "J. Smith · Band 7 · 2025 salary $142,000", src: "payroll · DB rows", date: "2025-04", perms: "HR", xy: [0.72, 0.24] },
  { id: "c3", text: "Band 7 salary range: $120k–$150k", src: "handbook.pdf", date: "2025-01", perms: "all staff", xy: [0.84, 0.42] },
  { id: "c4", text: "Ticket: payroll date moves to the 28th", src: "ticket #8812", date: "2025-05", perms: "payroll", xy: [0.56, 0.78] },
  { id: "c5", text: "J. Smith · Band 6 · 2023 salary $131,000", src: "payroll · DB rows", date: "2023-04", perms: "HR", xy: [0.64, 0.4] },
  { id: "c6", text: "Meals are expensed up to $50 a day", src: "handbook.pdf", date: "2025-01", perms: "all staff", xy: [0.3, 0.82] },
  { id: "c7", text: "Sales team is led by Jane Smith.", src: "org chart · wiki", date: "2025-02", perms: "all staff", xy: [0.14, 0.5] },
  { id: "c8", text: "Pension contributions matched to 5%", src: "careers.html", date: "2024-11", perms: "public", xy: [0.8, 0.82] },
];
CHUNKS.forEach((c, i) => {
  c.fill = CH_FILL[i];
  c.vec = d3.range(8).map((j) => Math.sin(i * 1.9 + j * 0.8) * Math.cos(j * 0.5 + i * 0.7));
});
const byId = Object.fromEntries(CHUNKS.map((c) => [c.id, c]));

const OFFLINE = ["load", "parse", "clean", "chunk", "embed", "store"];
const ONLINE = ["rewrite", "retrieve", "rerank", "prompt", "generate"];
// pill index (0..10) active at each step
const ACTIVE = [[0, 1], [2], [3], [4], [5], [6], [7], [8], [9], [10]];

export function mountPipeline() {
  const svg = svgIn("#pipeline-viz", W, H, { label: "Indexing and query pipelines of a RAG system" });
  const defs = svg.append("defs");
  defs
    .append("marker")
    .attr("id", "rag-pl-arrow")
    .attr("viewBox", "0 0 10 10")
    .attr("refX", 8)
    .attr("refY", 5)
    .attr("markerWidth", 6)
    .attr("markerHeight", 6)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,0L10,5L0,10z")
    .attr("fill", C.ink);
  const arrow = (g, d, extra = {}) =>
    g
      .append("path")
      .attr("d", d)
      .attr("fill", "none")
      .attr("stroke", extra.stroke ?? C.ink)
      .attr("stroke-width", extra.width ?? 2)
      .attr("stroke-dasharray", extra.dash ?? null)
      .attr("marker-end", "url(#rag-pl-arrow)");
  const text = (g, x, y, s, { cls = "viz-text", size = 13, anchor = "start", weight = null, fill = null } = {}) => {
    const t = g.append("text").attr("class", cls).attr("x", x).attr("y", y).attr("text-anchor", anchor).style("font-size", `${size}px`).text(s);
    if (weight) t.style("font-weight", weight);
    if (fill) t.style("fill", fill);
    return t;
  };
  const chip = (g, x, y, c, w = 34, h = 24) => {
    g.append("rect").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", c.fill).attr("stroke", C.ink).attr("stroke-width", 1.8);
    text(g, x + w / 2, y + h / 2 + 4.5, c.id, { cls: "viz-mono", size: 12, anchor: "middle", weight: 600 });
  };

  /* ---------------- pipeline pills ---------------- */
  const pills = [];
  const pillRow = (names, y, label, offset) => {
    text(svg, 20, y - 8, label, { cls: "viz-label", size: 11 });
    const gap = 14;
    const pw = (660 - gap * (names.length - 1)) / names.length;
    names.forEach((n, i) => {
      const x = 20 + i * (pw + gap);
      const g = svg.append("g");
      g.append("rect").attr("x", x).attr("y", y).attr("width", pw).attr("height", 26).attr("stroke", C.ink).attr("stroke-width", 2);
      text(g, x + pw / 2, y + 17.5, n, { cls: "viz-label", size: 10.5, anchor: "middle" });
      if (i < names.length - 1) g.append("path").attr("d", `M${x + pw + 3},${y + 8} l7,5 l-7,5`).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.8);
      pills[offset + i] = g;
    });
  };
  pillRow(OFFLINE, 30, "offline · indexing pipeline", 0);
  pillRow(ONLINE, 90, "online · query pipeline (every request)", OFFLINE.length);
  svg.append("line").attr("x1", 20).attr("x2", 680).attr("y1", 136).attr("y2", 136).attr("stroke", C.ink).attr("stroke-opacity", 0.25).attr("stroke-dasharray", "4 4");

  const stages = d3.range(10).map(() => svg.append("g").style("opacity", 0).style("pointer-events", "none"));

  /* ---------------- 0. load + parse ---------------- */
  {
    const g = stages[0];
    const SRC = [
      ["PDF", "handbook.pdf", C.salmon],
      ["HTML", "careers.html", C.mist],
      ["WIKI", "org chart (Confluence)", C.cyan],
      ["TKT", "ticket #8812", C.banana],
      ["DB", "payroll (DB rows)", C.pink],
    ];
    SRC.forEach(([kind, name, fill], i) => {
      const y = 166 + i * 88;
      g.append("path").attr("d", `M30,${y} h32 l12,12 v46 h-44 z`).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
      g.append("path").attr("d", `M62,${y} v12 h12`).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2);
      g.append("rect").attr("x", 34).attr("y", y + 26).attr("width", 36).attr("height", 18).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 1.4);
      text(g, 52, y + 39, kind, { cls: "viz-label", size: 9.5, anchor: "middle" });
      text(g, 84, y + 34, name, { size: 12.5, weight: 600 });
      arrow(g, `M${84 + name.length * 6.6 + 6},${y + 30} C 250 ${y + 30}, 250 ${380}, 282 ${380}`, { width: 1.5 });
    });
    g.append("rect").attr("x", 288).attr("y", 330).attr("width", 104).attr("height", 100).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2.5);
    text(g, 340, 372, "parse", { cls: "viz-label", size: 14, anchor: "middle" });
    text(g, 340, 392, "text · tables", { size: 11.5, anchor: "middle" });
    text(g, 340, 408, "headings · OCR", { size: 11.5, anchor: "middle" });
    arrow(g, "M392,380 H430");
    // parsed page
    g.append("rect").attr("x", 440).attr("y", 176).attr("width", 236).attr("height", 410).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    const tag = (y, s) => text(g, 668, y, s, { cls: "viz-mono", size: 10, anchor: "end", fill: C.rose });
    g.append("rect").attr("x", 456).attr("y", 196).attr("width", 130).attr("height", 14).attr("fill", C.ink);
    tag(207, "h1");
    d3.range(4).forEach((k) => g.append("rect").attr("x", 456).attr("y", 226 + k * 14).attr("width", k === 3 ? 120 : 170).attr("height", 6).attr("fill", C.stone));
    tag(244, "text");
    // table
    const tx = 456;
    const ty = 298;
    d3.range(4).forEach((r) =>
      d3.range(3).forEach((c) =>
        g
          .append("rect")
          .attr("x", tx + c * 66)
          .attr("y", ty + r * 22)
          .attr("width", 66)
          .attr("height", 22)
          .attr("fill", r === 0 ? C.peach : C.white)
          .attr("stroke", C.ink)
          .attr("stroke-width", 1.2)
      )
    );
    ["band", "min", "max"].forEach((s, c) => text(g, tx + c * 66 + 8, ty + 15, s, { cls: "viz-mono", size: 10 }));
    [["6", "$100k", "$125k"], ["7", "$120k", "$150k"], ["8", "$145k", "$180k"]].forEach((row, r) =>
      row.forEach((s, c) => text(g, tx + c * 66 + 8, ty + 37 + r * 22, s, { cls: "viz-mono", size: 10 }))
    );
    tag(296, "table");
    g.append("rect").attr("x", 456).attr("y", 410).attr("width", 100).attr("height", 12).attr("fill", C.ink);
    tag(420, "h2");
    d3.range(5).forEach((k) => g.append("rect").attr("x", 456).attr("y", 438 + k * 14).attr("width", k === 4 ? 90 : 170).attr("height", 6).attr("fill", C.stone));
    text(g, 558, 560, "structure kept for chunking", { size: 11, anchor: "middle" }).style("font-style", "italic");
  }

  /* ---------------- 1. clean ---------------- */
  const strikes = [];
  {
    const g = stages[1];
    g.append("rect").attr("x", 60).attr("y", 166).attr("width", 580).attr("height", 420).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    text(g, 80, 194, "handbook.pdf · after parsing", { cls: "viz-label", size: 11 });
    const LINES = [
      ["Home · Benefits · Careers · Log in", "boilerplate", "cut"],
      ["Compensation", null, "head"],
      ["Band 7 salary range: $120k–$150k.", null],
      ["Employeeâ€™s pay is reviewed every April.", "encoding fixed", "fix"],
      ["Band 7 salary range: $120k–$150k.", "duplicate", "cut"],
      ["Meals are expensed up to $50 a day.", null],
      ["© Acme · Privacy · Cookies · Contact", "boilerplate", "cut"],
    ];
    LINES.forEach(([s, tagS, kind], i) => {
      const y = 236 + i * 50;
      const t = text(g, 84, y, s, { size: kind === "head" ? 16 : 14, weight: kind === "head" ? 700 : null });
      if (kind === "fix") {
        t.text("");
        t.append("tspan").text("Employee");
        t.append("tspan").attr("class", "moji").style("fill", C.rose).style("font-weight", 700).text("â€™");
        t.append("tspan").text("s pay is reviewed every April.");
        const fixed = text(g, 84, y + 20, "→ Employee’s pay is reviewed every April.", { size: 12, fill: C.good, weight: 600 });
        fixed.attr("class", "viz-text fixed");
      }
      if (kind === "cut") {
        const len = s.length * 7.1;
        strikes.push(g.append("line").attr("x1", 80).attr("x2", 80 + len + 8).attr("y1", y - 5).attr("y2", y - 5).attr("stroke", C.red).attr("stroke-width", 3).datum(len + 8));
      }
      if (tagS) {
        const col = kind === "fix" ? C.good : C.rose;
        g.append("rect").attr("x", 494).attr("y", y - 15).attr("width", 128).attr("height", 22).attr("fill", kind === "fix" ? "#c9f7d9" : C.peach).attr("stroke", col).attr("stroke-width", 1.5);
        text(g, 558, y, tagS, { cls: "viz-label", size: 9.5, anchor: "middle", fill: col });
      }
    });
  }

  /* ---------------- 2. chunk ---------------- */
  {
    const g = stages[2];
    g.append("rect").attr("x", 30).attr("y", 166).attr("width", 200).attr("height", 420).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    text(g, 40, 160, "cleaned documents", { cls: "viz-label", size: 10.5 });
    const bandH = 404 / CHUNKS.length;
    CHUNKS.forEach((c, i) => {
      const y = 174 + i * bandH;
      g.append("rect").attr("x", 38).attr("y", y).attr("width", 184).attr("height", bandH - 4).attr("fill", c.fill).attr("stroke", C.ink).attr("stroke-width", 1);
      d3.range(3).forEach((k) => g.append("rect").attr("x", 46).attr("y", y + 10 + k * 11).attr("width", k === 2 ? 90 : 160).attr("height", 4).attr("fill", C.ink).attr("opacity", 0.25));
      const cy = 174 + i * 52 + 21;
      g.append("path")
        .attr("d", `M222,${y + bandH / 2 - 2} C 262 ${y + bandH / 2}, 262 ${cy}, 296 ${cy}`)
        .attr("fill", "none")
        .attr("stroke", C.ink)
        .attr("stroke-width", 1.3)
        .attr("opacity", 0.6);
      g.append("rect").attr("x", 300).attr("y", 174 + i * 52).attr("width", 380).attr("height", 42).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
      chip(g, 308, 174 + i * 52 + 9, c);
      text(g, 352, 174 + i * 52 + 26, c.text, { size: 13 });
    });
    text(g, 300, 160, "chunks · one retrievable piece each", { cls: "viz-label", size: 10.5 });
  }

  /* ---------------- 3. embed ---------------- */
  {
    const g = stages[3];
    const color = d3.scaleDiverging(d3.interpolateRgbBasis([C.sky, C.white, C.coral])).domain([-1, 0, 1]);
    const rowY = (i) => 176 + i * 50;
    text(g, 30, 162, "chunk", { cls: "viz-label", size: 10.5 });
    text(g, 226, 162, "vector", { cls: "viz-label", size: 10.5 });
    g.append("rect").attr("x", 96).attr("y", 172).attr("width", 92).attr("height", 386).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2.5);
    text(g, 0, 0, "embedding model", { cls: "viz-label", size: 12, anchor: "middle" }).attr("transform", "translate(146,365) rotate(-90)");
    CHUNKS.forEach((c, i) => {
      chip(g, 30, rowY(i) + 3, c, 40, 26);
      arrow(g, `M72,${rowY(i) + 16} H92`, { width: 1.5 });
      arrow(g, `M190,${rowY(i) + 16} H220`, { width: 1.5 });
      c.vec.forEach((v, j) =>
        g
          .append("rect")
          .attr("x", 226 + j * 12)
          .attr("y", rowY(i) + 9)
          .attr("width", 12)
          .attr("height", 14)
          .attr("fill", color(v))
          .attr("stroke", C.ink)
          .attr("stroke-width", 0.8)
      );
    });
    // mini embedding space
    const sx = 360;
    const sy = 176;
    const sw = 316;
    const sh = 236;
    g.append("rect").attr("x", sx).attr("y", sy).attr("width", sw).attr("height", sh).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    text(g, sx, 162, "nearby = similar meaning", { cls: "viz-label", size: 10.5 });
    [
      ["salary", 0.74, 0.12],
      ["team leads", 0.18, 0.14],
      ["policies", 0.52, 0.97],
    ].forEach(([s, u, v]) => text(g, sx + u * sw, sy + v * sh, s, { cls: "viz-label", size: 9.5, anchor: "middle" }).attr("opacity", 0.5));
    CHUNKS.forEach((c) => {
      const x = sx + c.xy[0] * sw;
      const y = sy + c.xy[1] * sh;
      g.append("circle").attr("cx", x).attr("cy", y).attr("r", 8).attr("fill", c.fill).attr("stroke", C.ink).attr("stroke-width", 1.8);
      text(g, x + 12, y + 4, c.id, { cls: "viz-mono", size: 11 });
    });
    // keyword index
    const ky = 440;
    g.append("rect").attr("x", sx).attr("y", ky).attr("width", sw).attr("height", 146).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "6 4");
    text(g, sx + 12, ky + 22, "and / or a keyword index", { cls: "viz-label", size: 10.5 });
    [
      ["salary", "c2 c3 c5"],
      ["smith", "c1 c2 c5 c7"],
      ["band", "c2 c3 c5"],
      ["payroll", "c4"],
    ].forEach(([term, ids], k) => {
      text(g, sx + 14, ky + 50 + k * 24, term, { cls: "viz-mono", size: 12.5, weight: 600 });
      text(g, sx + 96, ky + 50 + k * 24, `→ ${ids}`, { cls: "viz-mono", size: 12.5 });
    });
  }

  /* ---------------- 4. store ---------------- */
  {
    const g = stages[4];
    // cylinder
    g.append("path").attr("d", "M30,170 v40 a32,9 0 0 0 64,0 v-40").attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("ellipse").attr("cx", 62).attr("cy", 170).attr("rx", 32).attr("ry", 9).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("path").attr("d", "M30,190 a32,9 0 0 0 64,0").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.5);
    text(g, 110, 186, "vector database / search index", { cls: "viz-label", size: 13 });
    text(g, 110, 206, "vectors + text + metadata, one row per chunk", { size: 12.5 });
    const cols = [
      ["id", 28],
      ["vector", 70],
      ["text", 140],
      ["source", 408],
      ["date", 530],
      ["access", 598],
    ];
    const hy = 250;
    cols.forEach(([s, x]) => text(g, x, hy, s, { cls: "viz-label", size: 10 }));
    g.append("line").attr("x1", 24).attr("x2", 680).attr("y1", hy + 8).attr("y2", hy + 8).attr("stroke", C.ink).attr("stroke-width", 2);
    const color = d3.scaleDiverging(d3.interpolateRgbBasis([C.sky, C.white, C.coral])).domain([-1, 0, 1]);
    CHUNKS.forEach((c, i) => {
      const y = hy + 16 + i * 38;
      if (i % 2 === 0) g.append("rect").attr("x", 24).attr("y", y).attr("width", 656).attr("height", 38).attr("fill", C.paper).attr("opacity", 0.8);
      chip(g, 28, y + 8, c, 34, 22);
      c.vec.slice(0, 6).forEach((v, j) => g.append("rect").attr("x", 70 + j * 10).attr("y", y + 12).attr("width", 10).attr("height", 14).attr("fill", color(v)).attr("stroke", C.ink).attr("stroke-width", 0.6));
      text(g, 140, y + 24, c.text, { size: 11.5 });
      text(g, 408, y + 24, c.src, { size: 11.5 });
      text(g, 530, y + 24, c.date, { cls: "viz-mono", size: 11 });
      text(g, 598, y + 24, c.perms, { size: 11.5, weight: 600 });
    });
    text(g, 352, 590, "metadata also records author and section · it is what filters run on", { size: 12, anchor: "middle" }).style("font-style", "italic");
  }

  /* ---------------- 5. rewrite ---------------- */
  {
    const g = stages[5];
    const bubble = (x, y, s, { fill = C.white, stroke = C.ink, sw = 2, size = 14, mono = false, who = "" } = {}) => {
      const w = s.length * (mono ? size * 0.6 : size * 0.52) + 28;
      const x0 = x === "right" ? 670 - w : x === "center" ? 350 - w / 2 : 30;
      g.append("rect").attr("x", x0).attr("y", y).attr("width", w).attr("height", 40).attr("fill", fill).attr("stroke", stroke).attr("stroke-width", sw);
      text(g, x0 + 14, y + 25.5, s, { cls: mono ? "viz-mono" : "viz-text", size, weight: mono ? 600 : null });
      if (who) text(g, x === "right" ? x0 + w : x0, y - 6, who, { cls: "viz-label", size: 9.5, anchor: x === "right" ? "end" : "start" });
      return { x0, w };
    };
    text(g, 30, 168, "conversation so far", { cls: "viz-label", size: 10.5 }).attr("opacity", 0.6);
    bubble("right", 194, "Who leads the payments team?", { who: "user" });
    bubble("left", 262, "John Smith [c1].", { fill: C.paper, who: "assistant" });
    const last = bubble("right", 330, "what about his salary?", { stroke: C.orange, sw: 3, who: "user · new message" });
    text(g, last.x0 - 10, 355, "unsearchable on its own", { size: 12, anchor: "end", fill: C.rose, weight: 600 });
    arrow(g, `M${last.x0 + last.w / 2},372 C ${last.x0 + last.w / 2} 400, 350 392, 350 416`);
    g.append("rect").attr("x", 230).attr("y", 420).attr("width", 240).attr("height", 44).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2.5);
    text(g, 350, 440, "rewrite (LLM + history)", { cls: "viz-label", size: 11.5, anchor: "middle" });
    text(g, 350, 456, "resolve “his”, expand acronyms", { size: 11.5, anchor: "middle" });
    arrow(g, "M350,466 V494");
    bubble("center", 500, "What is John Smith's salary?", { fill: C.banana, mono: true, size: 15, sw: 2.5 });
    text(g, 350, 576, "standalone query → sent to retrieval", { size: 12.5, anchor: "middle" }).style("font-style", "italic");
  }

  /* ---------------- 6. retrieve ---------------- */
  const RET = [
    ["c3", 0.78],
    ["c7", 0.66],
    ["c2", 0.64],
    ["c1", 0.61],
    ["c6", 0.22],
    ["c8", 0.18],
    ["c5", 0.81, "✕ date < 2024"],
    ["c4", 0.31, "✕ access: payroll"],
  ];
  let retRows;
  {
    const g = stages[6];
    g.append("rect").attr("x", 24).attr("y", 152).attr("width", 300).attr("height", 34).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2);
    text(g, 36, 174, "What is John Smith's salary?", { cls: "viz-mono", size: 13.5, weight: 600 });
    text(g, 340, 166, "user: Priya", { size: 12.5, weight: 700 });
    text(g, 340, 183, "groups: HR, all staff", { size: 12.5 });
    const FILTERS = ["tenant = acme", "access ∈ {HR, all staff, public}", "date ≥ 2024"];
    let fx = 24;
    text(g, 24, 214, "metadata filters", { cls: "viz-label", size: 10 });
    FILTERS.forEach((f) => {
      const w = f.length * 6.9 + 18;
      g.append("rect").attr("x", fx).attr("y", 222).attr("width", w).attr("height", 24).attr("fill", C.white).attr("stroke", C.sky).attr("stroke-width", 2);
      text(g, fx + 9, 238.5, f, { cls: "viz-mono", size: 11.5, fill: C.navy });
      fx += w + 8;
    });
    text(g, 24, 276, "rank", { cls: "viz-label", size: 9.5 });
    text(g, 112, 276, "chunk", { cls: "viz-label", size: 9.5 });
    text(g, 440, 276, "cosine similarity", { cls: "viz-label", size: 9.5 });
    retRows = g
      .selectAll("g.ret")
      .data(RET)
      .join("g")
      .attr("class", "ret")
      .attr("transform", (d, i) => `translate(0,${286 + i * 38})`);
    retRows.append("rect").attr("class", "bg").attr("x", 20).attr("width", 640).attr("height", 34).attr("fill", (d, i) => (i < 4 ? "#e4fbfe" : C.white)).attr("stroke", (d, i) => (i < 4 ? C.sky : C.stone)).attr("stroke-width", (d, i) => (i < 4 ? 2 : 1));
    retRows.append("text").attr("class", "viz-label").attr("x", 34).attr("y", 22).style("font-size", "12px").text((d, i) => (d[2] ? "–" : `#${i + 1}`));
    retRows.each(function (d) {
      chip(d3.select(this), 70, 5, byId[d[0]], 34, 24);
    });
    retRows.append("text").attr("class", "viz-text").attr("x", 112).attr("y", 22).style("font-size", "12px").text((d) => byId[d[0]].text);
    retRows.append("rect").attr("class", "simbar").attr("x", 440).attr("y", 10).attr("height", 14).attr("width", 0).attr("fill", (d) => (d[2] ? C.stone : C.cyan)).attr("stroke", C.ink).attr("stroke-width", 1);
    retRows.append("text").attr("class", "viz-mono simv").attr("x", (d) => 446 + d[1] * 150).attr("y", 22).style("font-size", "11px").text((d) => d[1].toFixed(2));
    retRows
      .filter((d) => d[2])
      .call((s) => {
        s.style("opacity", 0.75);
        s.append("line").attr("x1", 66).attr("x2", 400).attr("y1", 17).attr("y2", 17).attr("stroke", C.red).attr("stroke-width", 2.5);
        s.append("text").attr("class", "viz-label").attr("x", 650).attr("y", 22).attr("text-anchor", "end").style("font-size", "10px").style("fill", C.rose).text((d) => d[2]);
      });
    retRows.filter((d) => d[2]).select(".simbar").attr("opacity", 0);
    retRows.filter((d) => d[2]).select(".simv").attr("opacity", 0);
    g.append("path").attr("d", "M664,286 h7 v148 h-7").attr("fill", "none").attr("stroke", C.sky).attr("stroke-width", 2.5);
    text(g, 0, 0, "top-k = 4", { cls: "viz-label", size: 10, anchor: "middle", fill: C.sky }).attr("transform", "translate(684,360) rotate(90)");
  }

  /* ---------------- 7. rerank ---------------- */
  const BEFORE = [
    ["c3", 0.78],
    ["c7", 0.66],
    ["c2", 0.64],
    ["c1", 0.61],
  ];
  const AFTER = { c2: 0.97, c3: 0.62, c1: 0.4, c7: 0.08 };
  const afterOrder = Object.entries(AFTER).sort((a, b) => b[1] - a[1]).map((d) => d[0]);
  let rrCards;
  let rrLinks;
  const rrY = (i) => 214 + i * 78;
  {
    const g = stages[7];
    text(g, 24, 172, "retrieved · bi-encoder order", { cls: "viz-label", size: 10.5 });
    text(g, 344, 172, "reranked · cross-encoder", { cls: "viz-label", size: 10.5 });
    text(g, 24, 190, "query and chunk embedded separately", { size: 11.5 });
    text(g, 344, 190, "reads query + chunk together", { size: 11.5 });
    BEFORE.forEach(([id, s], i) => {
      const c = byId[id];
      g.append("rect").attr("x", 24).attr("y", rrY(i)).attr("width", 262).attr("height", 58).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
      chip(g, 32, rrY(i) + 8, c);
      text(g, 74, rrY(i) + 25, c.text.length > 32 ? `${c.text.slice(0, 31)}…` : c.text, { size: 12 });
      text(g, 74, rrY(i) + 46, `cos ${s.toFixed(2)} · rank ${i + 1}`, { cls: "viz-mono", size: 11 });
    });
    rrLinks = g
      .selectAll("path.lnk")
      .data(BEFORE)
      .join("path")
      .attr("class", "lnk")
      .attr("fill", "none")
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.6)
      .attr("stroke-dasharray", "4 4");
    rrCards = g
      .selectAll("g.rr")
      .data(BEFORE.map((d) => d[0]))
      .join("g")
      .attr("class", "rr");
    rrCards.append("rect").attr("class", "bg").attr("x", 344).attr("width", 310).attr("height", 58).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    rrCards.each(function (id) {
      chip(d3.select(this), 352, 8, byId[id]);
    });
    rrCards.append("text").attr("class", "viz-text").attr("x", 394).attr("y", 25).style("font-size", "11.5px").text((id) => byId[id].text);
    rrCards.append("rect").attr("x", 394).attr("y", 36).attr("height", 12).attr("width", (id) => AFTER[id] * 150).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 1);
    rrCards.append("text").attr("class", "viz-mono").attr("x", (id) => 400 + AFTER[id] * 150).attr("y", 46.5).style("font-size", "11px").text((id) => AFTER[id].toFixed(2));
    rrCards.append("text").attr("class", "viz-label keep").attr("x", 646).attr("y", 47).attr("text-anchor", "end").style("font-size", "9.5px");
    g.append("path").attr("d", `M658,${rrY(0)} h8 v${78 + 58} h-8`).attr("fill", "none").attr("stroke", C.good).attr("stroke-width", 2.5);
    text(g, 0, 0, "keep top 2", { cls: "viz-label", size: 10, anchor: "middle", fill: C.good }).attr("transform", `translate(679,${rrY(0) + 68}) rotate(90)`);
  }
  const placeRerank = (sorted, dur) => {
    const pos = (id) => (sorted ? afterOrder.indexOf(id) : BEFORE.findIndex((d) => d[0] === id));
    rrCards
      .transition("rr")
      .duration(dur)
      .ease(d3.easeCubicInOut)
      .attr("transform", (id) => `translate(0,${rrY(pos(id))})`)
      .style("opacity", (id) => (sorted && pos(id) >= 2 ? 0.45 : 1));
    rrCards.select(".bg").transition("rr").duration(dur).attr("stroke", (id) => (sorted && pos(id) < 2 ? C.good : C.ink)).attr("stroke-width", (id) => (sorted && pos(id) < 2 ? 3 : 2));
    rrCards.select(".keep").text((id) => (sorted ? (pos(id) < 2 ? "kept" : "dropped") : "")).style("fill", (id) => (pos(id) < 2 ? C.good : C.rose));
    rrLinks
      .transition("rr")
      .duration(dur)
      .attr("d", (d, i) => `M286,${rrY(i) + 29} C 315 ${rrY(i) + 29}, 315 ${rrY(pos(d[0])) + 29}, 344 ${rrY(pos(d[0])) + 29}`);
  };
  placeRerank(false, 0);

  /* ---------------- 8. construct prompt ---------------- */
  {
    const g = stages[8];
    g.append("rect").attr("x", 30).attr("y", 160).attr("width", 640).attr("height", 420).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
    text(g, 46, 186, "the prompt sent to the model", { cls: "viz-label", size: 11 });
    const BLOCKS = [
      { label: "instructions", fill: C.stone, lines: ["Answer using only the sources below.", "Cite source IDs like [c2]. If the sources", "don't contain the answer, say you don't know."] },
      {
        label: "retrieved chunks, with IDs",
        fill: C.cyan,
        lines: ['<source id="c2" date="2025-04">', "J. Smith · Band 7 · 2025 salary $142,000", "</source>", '<source id="c3" date="2025-01">', "Band 7 salary range: $120k–$150k", "</source>"],
      },
      { label: "question", fill: C.peach, lines: ["Question: What is John Smith's salary?"] },
    ];
    let y = 214;
    BLOCKS.forEach((b) => {
      const h = b.lines.length * 22 + 18;
      g.append("rect").attr("x", 46).attr("y", y).attr("width", 10).attr("height", h).attr("fill", b.fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
      g.append("rect").attr("x", 56).attr("y", y).attr("width", 598).attr("height", h).attr("fill", b.fill).attr("opacity", 0.22);
      text(g, 646, y + 18, b.label, { cls: "viz-label", size: 9.5, anchor: "end" });
      b.lines.forEach((l, k) => text(g, 70, y + 26 + k * 22, l, { cls: "viz-mono", size: 12.5 }));
      y += h + 14;
    });
  }

  /* ---------------- 9. generate ---------------- */
  let citeLinks;
  {
    const g = stages[9];
    text(g, 30, 170, "answer", { cls: "viz-label", size: 10.5 });
    g.append("rect").attr("x", 30).attr("y", 180).attr("width", 640).attr("height", 82).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2.5);
    const L1 = "John Smith's 2025 base salary is $142,000. [c2]";
    const L2 = "That is within the Band 7 range, $120k–$150k. [c3]";
    const cw = 14 * 0.6;
    text(g, 46, 214, L1, { cls: "viz-mono", size: 14 });
    text(g, 46, 242, L2, { cls: "viz-mono", size: 14 });
    // the cited cards sit c3 above c2 so the two L-shaped connectors never cross
    const cites = [
      { id: "c2", x0: 46 + L1.indexOf("[c2]") * cw, y: 209, lane: 690, cardY: 372 },
      { id: "c3", x0: 46 + L2.indexOf("[c3]") * cw, y: 237, lane: 680, cardY: 300 },
    ];
    cites.forEach((c) => g.append("rect").attr("x", c.x0 - 3).attr("y", c.y - 15).attr("width", 4 * cw + 6).attr("height", 22).attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 2));
    citeLinks = g
      .selectAll("path.cite")
      .data(cites)
      .join("path")
      .attr("class", "cite")
      .attr("pathLength", 100)
      .attr("d", (c) => `M${c.x0 + 4 * cw + 3},${c.y - 4} H${c.lane} V${c.cardY + 27} H${626}`)
      .attr("fill", "none")
      .attr("stroke", C.orange)
      .attr("stroke-width", 2.5)
      .attr("marker-end", "url(#rag-pl-arrow)");
    cites.forEach((c) => {
      const ch = byId[c.id];
      g.append("rect").attr("x", 170).attr("y", c.cardY).attr("width", 450).attr("height", 54).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
      chip(g, 180, c.cardY + 15, ch);
      text(g, 226, c.cardY + 23, ch.src, { size: 11.5, weight: 600 });
      text(g, 226, c.cardY + 42, ch.text, { size: 12.5 });
    });
    text(g, 350, 452, "✓ every claim points at a chunk the reader can check", { size: 13, anchor: "middle", weight: 700, fill: C.good });
    g.append("rect").attr("x", 30).attr("y", 476).attr("width", 640).attr("height", 114).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "6 4");
    text(g, 46, 502, "if retrieval had found nothing useful", { cls: "viz-label", size: 10.5 });
    text(g, 46, 532, "I couldn't find John Smith's salary in the", { cls: "viz-mono", size: 14 });
    text(g, 46, 556, "documents you have access to.", { cls: "viz-mono", size: 14 });
    text(g, 654, 576, "say so · don't guess", { size: 12, anchor: "end", weight: 700, fill: C.rose });
  }

  /* ---------------- step logic ---------------- */
  let rrTimer = null;
  function go(step, dir) {
    clearTimeout(rrTimer);
    pills.forEach((p, i) => {
      const active = ACTIVE[step].includes(i);
      const done = i < ACTIVE[step][0];
      p.select("rect")
        .transition("pill")
        .duration(300)
        .attr("fill", active ? C.banana : done ? C.peach : C.white)
        .attr("stroke-width", active ? 3 : 2);
      p.transition("pill").duration(300).style("opacity", active || done ? 1 : 0.45);
    });
    stages.forEach((g, i) =>
      g
        .interrupt("stage")
        .transition("stage")
        .duration(450)
        .style("opacity", i === step ? 1 : 0)
    );

    if (step === 1) {
      strikes.forEach((l, k) =>
        l
          .attr("stroke-dasharray", (d) => `${d} ${d}`)
          .attr("stroke-dashoffset", (d) => d)
          .transition("strike")
          .delay(350 + k * 220)
          .duration(450)
          .attr("stroke-dashoffset", 0)
      );
    }
    retRows
      .select(".simbar")
      .transition("bar")
      .delay((d, i) => (step === 6 ? 300 + i * 70 : 0))
      .duration(step === 6 ? 500 : 0)
      .attr("width", (d) => (step === 6 ? d[1] * 150 : 0));
    if (step === 7) {
      placeRerank(false, 0);
      rrTimer = setTimeout(() => placeRerank(true, 900), dir === "down" ? 650 : 0);
    } else placeRerank(step > 7, 0);
    if (step === 9) {
      citeLinks
        .attr("stroke-dasharray", "100 100")
        .attr("stroke-dashoffset", 100)
        .transition("cite")
        .delay(350)
        .duration(700)
        .attr("stroke-dashoffset", 0);
    }
  }

  scrolly(document.querySelector("#pipeline-scrolly"), { onStep: go });
}
