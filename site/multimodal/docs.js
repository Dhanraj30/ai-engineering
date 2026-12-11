// Documents: one report page, three ways in. Plain OCR, layout-aware parsing,
// or the page as an image. Each route shows what the model receives and what it
// loses. The page is illustrative; the page-image token count is the patch
// arithmetic (896 × 1,152 px with 16-px patches); the text counts assume a
// full page of text ≈ 1,000 tokens (the notes' rule of thumb).
import { d3, svgIn, C, buttons, fmt } from "../shared/js/viz.js";

const W = 1000;
const H = 510;
const PX = 30;
const PY = 34;
const PW = 300;
const PH = 456;
const RX = 372;

const REG = {
  para: { x: 44, y: 76, w: 272, h: 42 },
  table: { x: 44, y: 126, w: 272, h: 112 },
  chart: { x: 44, y: 246, w: 272, h: 140 },
  hand: { x: 120, y: 398, w: 192, h: 44 },
};

const TAG = {
  lost: { fill: C.salmon, stroke: C.rose },
  kept: { fill: C.mint, stroke: C.good },
  warn: { fill: C.banana, stroke: C.orange },
};

const MODES = {
  ocr: {
    title: "plain OCR → text",
    regions: { para: "kept", table: "lost", chart: "lost", hand: "lost" },
    blocks: [
      { lines: ["Q3 operations report", "Churn fell in the North after the new", "onboarding flow. South rose slightly."], tag: ["kept", "text and words: searchable, quotable"] },
      { lines: ["Churn (%) Region Q2 Q3 North 4.1", "3.6 South 2.8 3.0 West 3.5 3.1"], tag: ["lost", "table flattened: which number", "belongs to which cell?"] },
      { lines: ["Support tickets by month", "500 250 0 Jul Aug Sep"], tag: ["lost", "chart: only the labels survive,", "the bars are gone"] },
      { lines: ["Aproved - JK 7"], tag: ["lost", "handwriting misread"] },
    ],
    tokens: 1000,
  },
  layout: {
    title: "layout-aware parsing → structured text",
    regions: { para: "kept", table: "kept", chart: "warn", hand: "warn" },
    blocks: [
      { lines: ["# Q3 operations report", "Churn fell in the North after the new", "onboarding flow. South rose slightly."], tag: ["kept", "headings and reading order kept"] },
      { lines: ["| Region | Q2  | Q3  |", "| North  | 4.1 | 3.6 |", "| South  | 2.8 | 3.0 |", "| West   | 3.5 | 3.1 |"], tag: ["kept", "table kept as rows and columns"] },
      { lines: ["[Figure: bar chart of support", " tickets by month, falling", " from Jul to Sep]"], tag: ["warn", "chart described by a vision", "model: approximate, check it"] },
      { lines: ['[Handwritten: "Approved J.K."?]'], tag: ["warn", "low confidence: flag for review"] },
    ],
    tokens: 1150,
  },
  image: {
    title: "the page as an image → visual tokens",
    regions: { para: "kept", table: "kept", chart: "kept", hand: "kept" },
    blocks: [
      { lines: ["896 × 1,152 px, 16-px patches", "= 56 × 72 patches", "= 4,032 visual tokens"], tag: ["kept", "layout, table, chart and", "handwriting all visible"] },
      { lines: ["(no text comes out of this step)"], tag: ["lost", "nothing to search or quote", "unless you also extract text"] },
      { lines: [], tag: ["lost", "about 4× the tokens of the", "same page as text"] },
      { lines: [], tag: ["warn", "small print can be misread", "at a lower resolution"] },
    ],
    tokens: 4032,
  },
};

export function mountDocs() {
  const controls = document.querySelector("#doc-controls");
  const svg = svgIn("#doc-viz", W, H, { label: "A document page read by OCR, by a layout-aware parser, or as an image" });
  let mode = "ocr";

  /* ---------------- the page ---------------- */
  svg.append("rect").attr("x", PX + 6).attr("y", PY + 6).attr("width", PW).attr("height", PH).attr("fill", C.ink);
  svg.append("rect").attr("x", PX).attr("y", PY).attr("width", PW).attr("height", PH).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const page = svg.append("g");
  const T = (x, y, txt, size = 11, extra = {}) => {
    const t = page.append("text").attr("class", "viz-text").attr("x", x).attr("y", y).style("font-size", `${size}px`).text(txt);
    Object.entries(extra).forEach(([k, v]) => t.style(k, v));
    return t;
  };
  T(50, 64, "Q3 operations report", 15, { "font-weight": 700 });
  T(50, 92, "Churn fell in the North after the new");
  T(50, 107, "onboarding flow. South rose slightly.");
  T(50, 140, "Churn (%)", 11, { "font-weight": 700 });
  const rows = [
    ["Region", "Q2", "Q3"],
    ["North", "4.1", "3.6"],
    ["South", "2.8", "3.0"],
    ["West", "3.5", "3.1"],
  ];
  const colX = [50, 170, 240];
  rows.forEach((r, i) => {
    const y = 148 + i * 21;
    page.append("rect").attr("x", 50).attr("y", y).attr("width", 250).attr("height", 21).attr("fill", i === 0 ? C.paper : C.white).attr("stroke", C.ink).attr("stroke-width", 1);
    r.forEach((c, j) => T(colX[j] + 6, y + 15, c, 11, { "font-weight": i === 0 ? 700 : 400 }));
  });
  [170, 240].forEach((x) => page.append("line").attr("x1", x).attr("x2", x).attr("y1", 148).attr("y2", 148 + 84).attr("stroke", C.ink).attr("stroke-width", 1));
  T(50, 262, "Support tickets by month", 11, { "font-weight": 700 });
  const cy0 = 362;
  const ch = 86;
  page.append("path").attr("d", `M82,${cy0 - ch - 6} V${cy0} H296`).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.5);
  [0, 250, 500].forEach((v) => T(76, cy0 - (v / 500) * ch + 4, String(v), 9.5).attr("text-anchor", "end"));
  [
    ["Jul", 420],
    ["Aug", 380],
    ["Sep", 290],
  ].forEach(([m, v], i) => {
    const x = 102 + i * 64;
    page.append("rect").attr("x", x).attr("y", cy0 - (v / 500) * ch).attr("width", 40).attr("height", (v / 500) * ch).attr("fill", C.sky).attr("stroke", C.ink).attr("stroke-width", 1.2);
    T(x + 20, cy0 + 14, m, 10).attr("text-anchor", "middle");
  });
  page
    .append("text")
    .attr("x", 140)
    .attr("y", 428)
    .attr("transform", "rotate(-5 140 428)")
    .style("font-family", "Kalam, 'Bradley Hand', 'Segoe Print', cursive")
    .style("font-size", "21px")
    .style("fill", C.navy)
    .text("Approved – J.K.");
  T(PX + PW / 2, PY + PH - 14, "7", 10).attr("text-anchor", "middle");

  // patch grid (page-as-image mode) and region outlines
  const PATCH = 12;
  let gd = "";
  for (let x = PX + PATCH; x < PX + PW; x += PATCH) gd += `M${x},${PY}V${PY + PH}`;
  for (let y = PY + PATCH; y < PY + PH; y += PATCH) gd += `M${PX},${y}H${PX + PW}`;
  const gridP = svg.append("path").attr("d", gd).attr("stroke", C.aqua).attr("stroke-width", 0.8).attr("fill", "none");
  const outlines = svg
    .append("g")
    .selectAll("rect")
    .data(Object.entries(REG))
    .join("rect")
    .attr("x", ([, r]) => r.x - 2)
    .attr("y", ([, r]) => r.y - 2)
    .attr("width", ([, r]) => r.w + 4)
    .attr("height", ([, r]) => r.h + 4)
    .attr("rx", 3)
    .attr("fill", "none")
    .attr("stroke-width", 3);

  /* ---------------- what the model receives ---------------- */
  svg.append("text").attr("class", "viz-label").attr("x", RX).attr("y", 30).style("font-size", "13px").text("what the model receives");
  const modeT = svg.append("text").attr("class", "viz-text").attr("x", RX).attr("y", 52).style("font-size", "14px").style("font-weight", 600);
  svg.append("rect").attr("x", RX).attr("y", 64).attr("width", 330).attr("height", 312).attr("fill", C.paper).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const body = svg.append("g");

  /* ---------------- tokens per page ---------------- */
  const BY = 410;
  const bx = d3.scaleLinear().domain([0, 4300]).range([RX + 150, W - 50]);
  svg.append("text").attr("class", "viz-label").attr("x", RX).attr("y", BY - 12).style("font-size", "12px").text("tokens for a full page (illustrative)");
  const bars = svg
    .append("g")
    .selectAll("g")
    .data(Object.entries(MODES))
    .join("g")
    .attr("transform", (d, i) => `translate(0,${BY + i * 30})`);
  bars
    .append("text")
    .attr("class", "viz-text")
    .attr("x", RX)
    .attr("y", 16)
    .style("font-size", "13px")
    .text(([k]) => ({ ocr: "plain OCR", layout: "layout parsing", image: "page as image" })[k]);
  bars
    .append("rect")
    .attr("x", RX + 150)
    .attr("y", 2)
    .attr("height", 20)
    .attr("width", ([, m]) => bx(m.tokens) - (RX + 150))
    .attr("fill", ([k]) => (k === "image" ? C.cyan : C.peach))
    .attr("stroke-width", 2);
  bars
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", ([, m]) => bx(m.tokens) + 6)
    .attr("y", 17)
    .style("font-size", "12.5px")
    .text(([, m]) => `≈ ${fmt.num(m.tokens)}`);

  function draw() {
    const M = MODES[mode];
    modeT.text(M.title);
    gridP.attr("opacity", mode === "image" ? 0.55 : 0);
    outlines
      .attr("stroke", ([k]) => TAG[M.regions[k]].stroke)
      .attr("stroke-dasharray", ([k]) => (M.regions[k] === "lost" ? "6 4" : null))
      .attr("opacity", mode === "image" ? 0 : 1);

    body.selectAll("*").remove();
    let y = 88;
    M.blocks.forEach((b) => {
      const y0 = y;
      b.lines.forEach((l, i) =>
        body
          .append("text")
          .attr("class", "viz-mono")
          .attr("x", RX + 12)
          .attr("y", y + i * 17)
          .style("font-size", "12px")
          .style("white-space", "pre")
          .attr("xml:space", "preserve")
          .text(l)
      );
      const [kind, ...tl] = b.tag;
      const ty = y0 - 13;
      const th = 10 + tl.length * 16;
      const tg = body.append("g").attr("transform", `translate(${RX + 346},${ty})`);
      tg.append("rect").attr("width", W - RX - 346 - 12).attr("height", th).attr("rx", 3).attr("fill", TAG[kind].fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
      tl.forEach((l, i) =>
        tg
          .append("text")
          .attr("class", "viz-text")
          .attr("x", 8)
          .attr("y", 17 + i * 16)
          .style("font-size", "12.5px")
          .style("font-weight", 600)
          .text(`${i === 0 ? { lost: "✗ ", kept: "✓ ", warn: "! " }[kind] : "  "}${l}`)
      );
      if (b.lines.length) body.append("line").attr("x1", RX + 330).attr("x2", RX + 346).attr("y1", ty + th / 2).attr("y2", ty + th / 2).attr("stroke", C.ink).attr("stroke-width", 1.5);
      y += Math.max(b.lines.length * 17, th - 4) + 22;
    });

    bars.select("rect").attr("stroke", ([k]) => (k === mode ? C.orange : C.ink)).attr("stroke-width", ([k]) => (k === mode ? 4 : 1.5));
  }

  buttons(controls, {
    label: "Read the page with",
    options: [
      { label: "Plain OCR", value: "ocr" },
      { label: "Layout-aware parsing", value: "layout" },
      { label: "Page as image", value: "image" },
    ],
    value: mode,
    onChange: (v) => {
      mode = v;
      draw();
    },
  });
  draw();
}
