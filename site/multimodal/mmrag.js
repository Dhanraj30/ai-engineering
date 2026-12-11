// Dark scrollytelling: multimodal RAG over PDFs, images and videos. Per-modality
// ingestion → one index whose records keep source references, timestamps and
// permissions → permission filter before ranking → retrieval across modalities →
// an answer whose citations point back to a page and a timestamp. Illustrative.
import { d3, svgIn, C } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";
import { MOD, arrows, drawScene } from "./util.js";

const W = 640;
const H = 690;

const SOURCES = [
  { id: "pdf", label: "PDFs", x: 112, mod: "text", out: ["page text + tables", "page image"] },
  { id: "img", label: "Images", x: 320, mod: "image", out: ["caption", "image embedding"] },
  { id: "vid", label: "Videos", x: 528, mod: "video", out: ["transcript + times", "keyframes"] },
];

const ROWS = [
  { mod: "text", src: "report.pdf · p. 7", kind: "page text", acl: "sales, exec", from: "pdf" },
  { mod: "image", src: "report.pdf · p. 7", kind: "page image", acl: "sales, exec", from: "pdf" },
  { mod: "image", src: "churn-chart.png", kind: "caption + embedding", acl: "all staff", from: "img" },
  { mod: "video", src: "allhands.mp4 · 12:40–13:05", kind: "transcript", acl: "all staff", from: "vid" },
  { mod: "video", src: "allhands.mp4 · 12:52", kind: "keyframe", acl: "all staff", from: "vid" },
  { mod: "text", src: "board-minutes.pdf · p. 3", kind: "page text", acl: "exec only", from: "pdf", denied: true },
];
const HITS = { 0: { rank: 1, score: 0.82 }, 3: { rank: 2, score: 0.77 }, 2: { rank: 3, score: 0.74 } };

const IX = 20;
const IW = W - 40;
const IY = 300;
const RH = 30;

export function mountMmRag() {
  const svg = svgIn("#mmrag-viz", W, H, { label: "Multimodal RAG: ingestion, one index with permissions, retrieval and a cited answer" });
  const url = arrows(svg, "mm-rag", { ink: C.paper, hl: C.orange }, 6);

  /* ---------------- sources ---------------- */
  const src = svg
    .append("g")
    .selectAll("g")
    .data(SOURCES)
    .join("g")
    .attr("transform", (d) => `translate(${d.x},0)`);
  src
    .append("text")
    .attr("class", "viz-label")
    .attr("y", 26)
    .attr("text-anchor", "middle")
    .style("font-size", "13px")
    .text((d) => d.label);
  src.each(function (d) {
    const g = d3.select(this);
    if (d.id === "pdf") {
      [2, 1, 0].forEach((k) => {
        const x = -34 + k * 8;
        const y = 40 + k * 6;
        g.append("path").attr("d", `M${x},${y} h40 l12,12 v52 h-52z`).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
        if (k === 0) [0, 1, 2, 3].forEach((i) => g.append("line").attr("x1", x + 8).attr("x2", x + 42).attr("y1", y + 22 + i * 9).attr("y2", y + 22 + i * 9).attr("stroke", C.stone).attr("stroke-width", 3));
      });
    } else if (d.id === "img") {
      drawScene(g, { x: -60, y: 42, size: 56, stroke: 2, clipId: "mm-rag-img" });
      g.append("rect").attr("x", 6).attr("y", 42).attr("width", 56).attr("height", 56).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
      [30, 22, 14].forEach((h, i) => g.append("rect").attr("x", 14 + i * 15).attr("y", 90 - h * 1.4).attr("width", 10).attr("height", h * 1.4).attr("fill", C.sky));
    } else {
      g.append("rect").attr("x", -66).attr("y", 44).attr("width", 132).attr("height", 52).attr("fill", C.ink).attr("stroke", C.paper).attr("stroke-width", 1.5);
      [0, 1, 2].forEach((i) => drawScene(g, { x: -60 + i * 42, y: 50, size: 38, sunY: 0.25 + i * 0.15, stroke: 1.2, clipId: `mm-rag-v${i}` }));
    }
  });

  /* ---------------- ingestion outputs ---------------- */
  const chipW = 168;
  const chips = [];
  SOURCES.forEach((s) => s.out.forEach((o, i) => chips.push({ s, o, i })));
  const ingestArrows = svg
    .append("g")
    .selectAll("path")
    .data(SOURCES)
    .join("path")
    .attr("d", (d) => `M${d.x},${110} V${136}`)
    .attr("fill", "none")
    .attr("stroke", C.paper)
    .attr("stroke-width", 2.5)
    .attr("opacity", 0.5);
  const chipG = svg
    .append("g")
    .selectAll("g")
    .data(chips)
    .join("g")
    .attr("transform", (c) => `translate(${c.s.x - chipW / 2},${142 + c.i * 30})`);
  chipG
    .append("rect")
    .attr("width", chipW)
    .attr("height", 24)
    .attr("rx", 3)
    .attr("fill", (c) => (c.s.id === "pdf" ? (c.i ? MOD.image.fill : MOD.text.fill) : MOD[c.s.mod].fill))
    .attr("stroke", C.ink)
    .attr("stroke-width", 2);
  chipG
    .append("text")
    .attr("class", "viz-text")
    .attr("x", chipW / 2)
    .attr("y", 16.5)
    .attr("text-anchor", "middle")
    .style("font-size", "12.5px")
    .style("font-weight", 600)
    .style("fill", C.ink)
    .text((c) => c.o);
  const toIndex = svg.append("path").attr("d", `M${W / 2},208 V${IY - 36}`).attr("stroke", C.paper).attr("stroke-width", 2.5).attr("marker-end", url("ink"));

  /* ---------------- the index ---------------- */
  svg.append("text").attr("class", "viz-label").attr("x", IX).attr("y", IY - 40).style("font-size", "13px").text("one index");
  const head = svg.append("g").attr("transform", `translate(0,${IY - 12})`);
  const COLS = [
    { key: "src", x: IX + 30, label: "source · page or time" },
    { key: "kind", x: IX + 262, label: "what is stored" },
    { key: "acl", x: IX + 408, label: "permissions" },
  ];
  head
    .selectAll("text")
    .data(COLS)
    .join("text")
    .attr("class", "viz-label")
    .attr("x", (c) => c.x)
    .style("font-size", "10.5px")
    .attr("opacity", 0.75)
    .text((c) => c.label);
  const colHL = svg
    .append("g")
    .selectAll("rect")
    .data([
      { x: IX + 24, w: 230 },
      { x: IX + 402, w: 104 },
    ])
    .join("rect")
    .attr("x", (d) => d.x)
    .attr("y", IY - 26)
    .attr("width", (d) => d.w)
    .attr("height", ROWS.length * RH + 30)
    .attr("rx", 3)
    .attr("fill", "none")
    .attr("stroke", C.orange)
    .attr("stroke-width", 3);
  const rows = svg
    .append("g")
    .selectAll("g")
    .data(ROWS)
    .join("g")
    .attr("transform", (d, i) => `translate(0,${IY + i * RH})`);
  rows.append("rect").attr("class", "bg").attr("x", IX).attr("width", IW).attr("height", RH - 4).attr("rx", 2).attr("fill", "rgba(241,243,243,0.06)").attr("stroke", C.paper).attr("stroke-opacity", 0.35).attr("stroke-width", 1);
  rows.append("rect").attr("x", IX + 8).attr("y", 6).attr("width", 14).attr("height", 14).attr("fill", (d) => MOD[d.mod].fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
  rows.append("text").attr("class", "viz-mono").attr("x", COLS[0].x).attr("y", 18).style("font-size", "12px").style("fill", C.paper).text((d) => d.src);
  rows.append("text").attr("class", "viz-text").attr("x", COLS[1].x).attr("y", 18).style("font-size", "12.5px").text((d) => d.kind);
  rows.append("text").attr("class", "viz-mono").attr("x", COLS[2].x).attr("y", 18).style("font-size", "12px").style("fill", C.paper).text((d) => d.acl);
  const badge = rows.append("g").attr("transform", `translate(${IX + IW - 46},13)`);
  badge.append("rect").attr("x", -2).attr("y", -10).attr("width", 46).attr("height", 20).attr("rx", 2);
  badge.append("text").attr("class", "viz-mono").attr("x", 21).attr("y", 4.5).attr("text-anchor", "middle").style("font-size", "11.5px").style("font-weight", 600);
  const strike = rows.filter((d) => d.denied).append("line").attr("x1", IX + 4).attr("x2", IX + IW - 4).attr("y1", 13).attr("y2", 13).attr("stroke", C.red).attr("stroke-width", 3);

  /* ---------------- query ---------------- */
  const QY = IY + ROWS.length * RH + 30;
  const q = svg.append("g").attr("transform", `translate(${IX},${QY})`);
  q.append("rect").attr("width", 118).attr("height", 30).attr("rx", 3).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2);
  q.append("text").attr("class", "viz-text").attr("x", 59).attr("y", 20).attr("text-anchor", "middle").style("font-size", "12.5px").style("font-weight", 700).style("fill", C.ink).text("Asha · sales");
  q.append("text").attr("class", "viz-mono").attr("x", 132).attr("y", 20).style("font-size", "13.5px").style("fill", C.paper).text("“What happened to churn in Q3?”");
  const filterT = svg.append("text").attr("class", "viz-label").attr("x", IX + IW).attr("y", IY + ROWS.length * RH + 10).attr("text-anchor", "end").style("font-size", "11px").style("fill", C.red);

  /* ---------------- answer ---------------- */
  const AY = QY + 46;
  const ans = svg.append("g").attr("transform", `translate(${IX},${AY})`);
  ans.append("rect").attr("width", IW).attr("height", H - AY - 10).attr("rx", 3).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const at = ans.append("text").attr("class", "viz-text").attr("x", 14).attr("y", 24).style("font-size", "14px").style("fill", C.ink);
  [
    "North churn fell from 4.1% to 3.6% in Q3 [1], and at the",
    "all-hands the new onboarding flow got the credit [2].",
  ].forEach((l, i) => at.append("tspan").attr("x", 14).attr("dy", i ? 20 : 0).text(l));
  const cites = ans.append("text").attr("class", "viz-mono").attr("x", 14).attr("y", 76).style("font-size", "12px").style("fill", C.ink);
  ["[1] report.pdf, p. 7 (table)", "[2] allhands.mp4, 12:40–13:05"].forEach((l, i) => cites.append("tspan").attr("x", 14).attr("dy", i ? 17 : 0).text(l));
  ans.append("text").attr("class", "viz-label").attr("x", IW - 30).attr("y", H - AY - 24).attr("text-anchor", "end").style("font-size", "11px").style("fill", C.good).text("✓ citations checked");
  const citeLinks = svg
    .append("g")
    .selectAll("path")
    .data([0, 3])
    .join("path")
    .attr("d", (r, i) => {
      const y0 = AY + 72 + i * 17;
      const yr = IY + r * RH + 13;
      const xv = IX + IW + 8 + i * 8;
      return `M${IX + 236 + i * 20},${y0} H${xv} V${yr} H${IX + IW + 4}`;
    })
    .attr("fill", "none")
    .attr("stroke", C.orange)
    .attr("stroke-width", 2.5)
    .attr("marker-end", url("hl"));

  function go(step) {
    const T = (sel) => sel.transition("rag").duration(400);
    T(src).style("opacity", step === 0 ? 1 : 0.55);
    T(chipG).style("opacity", step === 0 ? 1 : 0.55);
    ingestArrows.attr("stroke", step === 0 ? C.orange : C.paper).attr("opacity", step === 0 ? 1 : 0.4).attr("marker-end", url(step === 0 ? "hl" : "ink"));
    toIndex.attr("stroke", step === 0 ? C.orange : C.paper).attr("marker-end", url(step === 0 ? "hl" : "ink"));
    T(colHL).style("opacity", step === 1 ? 1 : 0);
    T(rows).style("opacity", (d, i) => {
      if (step === 0) return 0.35;
      if (step >= 2 && d.denied) return 0.35;
      if (step >= 3) return HITS[i] ? 1 : 0.45;
      return 1;
    });
    strike.style("opacity", step >= 2 ? 1 : 0);
    filterT.text(step >= 2 ? "✗ board-minutes: exec only, removed" : "");
    T(q).style("opacity", step >= 2 ? 1 : 0);
    rows
      .select("rect.bg")
      .attr("stroke", (d, i) => (step >= 3 && HITS[i] ? C.orange : C.paper))
      .attr("stroke-opacity", (d, i) => (step >= 3 && HITS[i] ? 1 : 0.35))
      .attr("stroke-width", (d, i) => (step >= 3 && HITS[i] ? 3 : 1));
    const attach = (i) => step >= 4 && i === 1;
    rows.filter((d, i) => attach(i)).interrupt("rag").style("opacity", 1);
    rows
      .select("rect.bg")
      .filter((d, i) => i === 1)
      .attr("stroke", step >= 4 ? C.orange : C.paper)
      .attr("stroke-opacity", step >= 4 ? 1 : 0.35)
      .attr("stroke-width", step >= 4 ? 2 : 1)
      .attr("stroke-dasharray", step >= 4 ? "5 4" : null);
    badge.style("opacity", (d, i) => ((step >= 3 && HITS[i]) || attach(i) ? 1 : 0));
    badge.select("rect").attr("fill", (d, i) => (HITS[i] ? C.orange : C.cyan));
    badge.select("text").style("fill", C.ink).text((d, i) => (HITS[i] ? `#${HITS[i].rank} ${HITS[i].score.toFixed(2)}` : "+ shown"));
    T(ans).style("opacity", step >= 4 ? 1 : 0);
    T(citeLinks).style("opacity", step >= 4 ? 1 : 0);
  }

  // the badge text is wider than its box for "#1 0.82": widen to fit
  badge.select("rect").attr("x", -22).attr("width", 66);
  badge.select("text").attr("x", 11);

  go(0);
  scrolly(document.querySelector("#mmrag-scrolly"), { onStep: go });
}
