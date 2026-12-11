// Calibrating a judge: 30 illustrative transcripts graded by a person and by an
// LLM judge under three rubric versions. Shows raw agreement, Cohen's kappa and
// the confusion matrix; disagreements are outlined.
import { d3, svgIn, C, buttons, rng } from "../shared/js/viz.js";
import { wrap } from "./util.js";

const W = 1100;
const H = 430;
const N = 30;
const COLS = 6;
const S = 54;
const G = 12;
const GX = 40;
const GY = 74;

// Which transcripts the person failed (9 of 30), fixed by a seeded shuffle.
const order = (() => {
  const r = rng(23);
  const a = d3.range(N);
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
})();
const HUMAN_FAIL = new Set(order.slice(0, 9));
const humanPasses = order.slice(9);
const humanFails = order.slice(0, 9);

// Judge labels per rubric version: which human-pass items it fails, which human-fail items it passes.
const VERSIONS = [
  {
    name: "v1",
    rubric: "“Is this a good reply to the customer? Answer pass or fail.”",
    failsPasses: [],
    passesFails: humanFails.slice(0, 7),
    note: "Lenient: it passes 7 of the 9 replies the person failed. Fluent, confident replies get through even when they misstate the amount or promise too much.",
  },
  {
    name: "v2",
    rubric: "“Pass only if the reply (a) states the refund amount, (b) says when it will arrive, and (c) promises nothing outside the refund policy.”",
    failsPasses: humanPasses.slice(0, 3),
    passesFails: humanFails.slice(0, 2),
    note: "Stricter, but now it fails 3 good replies that give the timeline in other words (“within a week”), and it still misses 2 bad ones.",
  },
  {
    name: "v3",
    rubric: "v2, plus two worked examples of each verdict, and: “Quote the sentence that meets each criterion before you answer.”",
    failsPasses: humanPasses.slice(0, 1),
    passesFails: humanFails.slice(0, 1),
    note: "Two disagreements left. On review, one was the person's labelling slip: calibration checks both graders.",
  },
];

function stats(v) {
  const fp = new Set(v.failsPasses);
  const pf = new Set(v.passesFails);
  const judgePass = (i) => (HUMAN_FAIL.has(i) ? pf.has(i) : !fp.has(i));
  let pp = 0,
    pfN = 0,
    fpN = 0,
    ff = 0;
  for (let i = 0; i < N; i++) {
    const h = !HUMAN_FAIL.has(i);
    const j = judgePass(i);
    if (h && j) pp++;
    else if (!h && j) pfN++;
    else if (h && !j) fpN++;
    else ff++;
  }
  const po = (pp + ff) / N;
  const hp = (pp + fpN) / N;
  const jp = (pp + pfN) / N;
  const pe = hp * jp + (1 - hp) * (1 - jp);
  const kappa = (po - pe) / (1 - pe);
  return { judgePass, pp, pf: pfN, fp: fpN, ff, po, pe, kappa };
}

export function mountCalib() {
  const svg = svgIn("#calib-viz", W, H, { label: "Judge labels compared with human labels on 30 transcripts" });
  const label = (g, x, y, t, size = 11, anchor = "start") =>
    g.append("text").attr("class", "viz-label").attr("x", x).attr("y", y).attr("text-anchor", anchor).style("font-size", `${size}px`).text(t);
  const text = (g, x, y, t, size = 12.5) => g.append("text").attr("class", "viz-text").attr("x", x).attr("y", y).style("font-size", `${size}px`).text(t);

  /* ---------- grid ---------- */
  label(svg, GX, 34, "30 transcripts, graded twice", 12);
  text(svg, GX, 56, "top half: the person · bottom half: the judge", 12).style("opacity", 0.75);
  const cells = svg
    .append("g")
    .selectAll("g")
    .data(d3.range(N))
    .join("g")
    .attr("transform", (i) => `translate(${GX + (i % COLS) * (S + G)},${GY + Math.floor(i / COLS) * (S + G)})`);
  cells.append("rect").attr("class", "h").attr("width", S).attr("height", S / 2).attr("fill", (i) => (HUMAN_FAIL.has(i) ? C.salmon : C.mint));
  const judgeR = cells.append("rect").attr("class", "j").attr("y", S / 2).attr("width", S).attr("height", S / 2);
  cells.append("line").attr("x1", 0).attr("x2", S).attr("y1", S / 2).attr("y2", S / 2).attr("stroke", C.ink).attr("stroke-width", 1);
  const outline = cells.append("rect").attr("width", S).attr("height", S).attr("fill", "none");
  cells.append("text").attr("class", "viz-mono").attr("x", 5).attr("y", 14).style("font-size", "9.5px").style("opacity", 0.7).text((i) => `#${i + 1}`);
  const lg = svg.append("g").attr("transform", `translate(${GX},${GY + 5 * (S + G) + 12})`);
  [
    [C.mint, C.ink, 1.5, "pass"],
    [C.salmon, C.ink, 1.5, "fail"],
    [C.white, C.rose, 3.5, "the two disagree"],
  ].forEach(([f, s, sw, t], i) => {
    lg.append("rect").attr("x", i * 90).attr("y", -10).attr("width", 13).attr("height", 13).attr("fill", f).attr("stroke", s).attr("stroke-width", sw);
    text(lg, i * 90 + 19, 1, t, 11.5);
  });

  /* ---------- right: rubric, matrix, numbers ---------- */
  const RX = 500;
  const rubricHead = label(svg, RX, 34, "", 12);
  const rubricT = svg.append("text").attr("class", "viz-text").attr("x", RX).attr("y", 58).style("font-size", "13px").style("font-style", "italic");

  // confusion matrix
  const MY = 150;
  const CW = 108;
  const CH = 62;
  const MX = RX + 96;
  label(svg, MX + CW, MY - 26, "the person says", 10.5, "middle").style("opacity", 0.75);
  label(svg, MX + CW / 2, MY - 8, "pass", 10.5, "middle");
  label(svg, MX + CW * 1.5, MY - 8, "fail", 10.5, "middle");
  label(svg, MX - 12, MY + CH / 2 + 4, "judge: pass", 10.5, "end");
  label(svg, MX - 12, MY + CH * 1.5 + 4, "judge: fail", 10.5, "end");
  const quad = [
    ["pp", 0, 0, true],
    ["pf", 1, 0, false],
    ["fp", 0, 1, false],
    ["ff", 1, 1, true],
  ];
  const qG = svg
    .append("g")
    .selectAll("g")
    .data(quad)
    .join("g")
    .attr("transform", (d) => `translate(${MX + d[1] * CW},${MY + d[2] * CH})`);
  qG.append("rect").attr("width", CW).attr("height", CH).attr("fill", (d) => (d[3] ? "rgba(56,239,125,0.25)" : "rgba(255,173,151,0.45)")).attr("stroke", C.ink).attr("stroke-width", 2);
  const qN = qG.append("text").attr("x", CW / 2).attr("y", CH / 2 + 10).attr("text-anchor", "middle").style("font", "900 26px var(--font-heavy)").attr("fill", C.ink);
  qG.filter((d) => !d[3])
    .append("text")
    .attr("class", "viz-text")
    .attr("x", CW / 2)
    .attr("y", CH - 6)
    .attr("text-anchor", "middle")
    .style("font-size", "10.5px")
    .text((d) => (d[0] === "pf" ? "missed failures" : "false alarms"));

  // numbers
  const NX = MX + 2 * CW + 50;
  label(svg, NX, MY + 4, "raw agreement", 11);
  const agreeT = svg.append("text").attr("x", NX).attr("y", MY + 38).style("font", "900 30px var(--font-heavy)").attr("fill", C.ink);
  const agreeSub = text(svg, NX + 82, MY + 36, "", 12.5);
  label(svg, NX, MY + 72, "cohen's κ", 11);
  const kappaT = svg.append("text").attr("x", NX).attr("y", MY + 106).style("font", "900 30px var(--font-heavy)").attr("fill", C.ink);
  const kx = d3.scaleLinear().domain([0, 1]).range([NX, NX + 160]);
  svg.append("rect").attr("x", kx(0)).attr("y", MY + 116).attr("width", kx(1) - kx(0)).attr("height", 10).attr("fill", C.paper).attr("stroke", C.ink).attr("stroke-width", 1.2);
  const kBar = svg.append("rect").attr("x", kx(0)).attr("y", MY + 116).attr("height", 10).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 1.2);
  text(svg, kx(0), MY + 142, "0 = chance", 10.5).style("opacity", 0.7);
  text(svg, kx(1), MY + 142, "1 = perfect", 10.5).attr("text-anchor", "end").style("opacity", 0.7);

  const noteHead = label(svg, RX, 330, "what the disagreements say", 11);
  void noteHead;
  const noteT = svg.append("text").attr("class", "viz-text").attr("x", RX).attr("y", 354).style("font-size", "13px");
  text(svg, W - 16, H - 10, "illustrative labels", 11).attr("text-anchor", "end").style("font-style", "italic").style("opacity", 0.6);

  function setLines(sel, str, max, lh) {
    sel.selectAll("tspan").remove();
    wrap(str, max).forEach((l, i) => sel.append("tspan").attr("x", sel.attr("x")).attr("dy", i ? lh : 0).text(l));
  }

  function render(vi) {
    const v = VERSIONS[vi];
    const s = stats(v);
    rubricHead.text(`judge rubric ${v.name}`);
    setLines(rubricT, v.rubric, 82, 18);
    judgeR.transition("cell").duration(350).attr("fill", (i) => (s.judgePass(i) ? C.mint : C.salmon));
    outline
      .transition("cell")
      .duration(350)
      .attr("stroke", (i) => (s.judgePass(i) !== !HUMAN_FAIL.has(i) ? C.rose : C.ink))
      .attr("stroke-width", (i) => (s.judgePass(i) !== !HUMAN_FAIL.has(i) ? 4 : 1.5));
    qN.text((d) => s[d[0]]);
    agreeT.text(`${Math.round(s.po * 100)}%`);
    agreeSub.text(`${s.pp + s.ff} of 30`);
    kappaT.text(s.kappa.toFixed(2));
    kBar.transition("cell").duration(400).attr("width", kx(Math.max(0, s.kappa)) - kx(0));
    setLines(noteT, v.note, 82, 18);
  }

  buttons(document.querySelector("#calib-controls"), {
    options: VERSIONS.map((v, i) => ({ label: `Rubric ${v.name}`, value: i })),
    value: 0,
    onChange: render,
  });
  render(0);
}
