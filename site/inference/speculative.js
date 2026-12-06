// Speculative decoding (dark section).
//  - mountSpecScrolly: one worked example in seven scroll steps. A draft model
//    proposes k = 4 tokens, the target verifies them in one pass, tokens are
//    accepted with probability min(1, p/q), the first rejection is resampled
//    from max(0, p - q), and a fully accepted round earns a bonus token.
//  - mountSpecSim: many simulated rounds for a chosen acceptance rate and k,
//    next to the expected tokens per target pass, (1 - a^(k+1)) / (1 - a).
import { d3, svgIn, C, slider, button, rng, reducedMotion } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";
import { hatchPattern, arrowMarker } from "./util.js";

const DUR = reducedMotion ? 0 : 500;

/* ---------------- the worked example (probabilities are illustrative) ---------------- */
// Round 1: the draft proposes "return a * b"; the target wants "+" (the function is add).
const ROUND1 = [
  { t: "return", q: 0.62, p: 0.91 },
  { t: "a", q: 0.7, p: 0.6, u: 0.41 },
  { t: "*", q: 0.55, p: 0.05, u: 0.63 },
  { t: "b", q: 0.8, p: 0.83 },
];
// Round 2: everything is accepted and the extra distribution gives a bonus "(".
const ROUND2 = [
  { t: "b", q: 0.93, p: 0.97 },
  { t: "↵", q: 0.81, p: 0.9 },
  { t: "def", q: 0.64, p: 0.71 },
  { t: "sub", q: 0.38, p: 0.45 },
];
const BONUS = { t: "(", p: 0.96 };
// Position 3 of round 1: target p and draft q over the candidates.
const LEFT = [
  { t: "+", p: 0.88, q: 0.3 },
  { t: "*", p: 0.05, q: 0.55 },
  { t: "−", p: 0.04, q: 0.13 },
  { t: "other", p: 0.03, q: 0.02 },
];
// Generated tokens as they land in the code (line, column in characters).
const CTX = [
  { t: "return", line: 1, col: 4, round: 1, kind: "acc" },
  { t: "a", line: 1, col: 11, round: 1, kind: "acc" },
  { t: "+", line: 1, col: 13, round: 1, kind: "res" },
  { t: "b", line: 1, col: 15, round: 2, kind: "acc" },
  { t: "↵", line: 1, col: 17, round: 2, kind: "acc" },
  { t: "def", line: 2, col: 0, round: 2, kind: "acc" },
  { t: "sub", line: 2, col: 4, round: 2, kind: "acc" },
  { t: "(", line: 2, col: 7, round: 2, kind: "bonus" },
];
const GHOST = [
  { t: "return", col: 4 },
  { t: "a", col: 11 },
  { t: "*", col: 13 },
  { t: "b", col: 15 },
];

const HEAD = [
  ["two models, one job", "context so far: a line of code"],
  ["the draft proposes k = 4 tokens", "four cheap, autoregressive draft steps; each records q"],
  ["the target verifies in one pass", "all four positions at once, like a short prefill"],
  ["accept with probability min(1, p/q)", "walk left to right until the first rejection"],
  ["resample, discard the rest", "round 1: three tokens for one target pass"],
  ["all accepted? a bonus token", "round 2: five tokens for one target pass"],
  ["faster, and exactly the same output", "eight tokens, two target passes"],
];

function txt(g, x, y, s, { size = 13, cls = "viz-text", anchor = "start", fill = null, weight = null } = {}) {
  const t = g
    .append("text")
    .attr("class", cls)
    .attr("x", x)
    .attr("y", y)
    .attr("text-anchor", anchor)
    .style("font-size", `${size}px`)
    .text(s);
  if (fill) t.style("fill", fill);
  if (weight) t.style("font-weight", weight);
  return t;
}

export function mountSpecScrolly() {
  const W = 700;
  const H = 640;
  const svg = svgIn("#spec-viz", W, H, { label: "Speculative decoding: a draft model proposes four tokens and the target model verifies them in one pass" });
  const hatch = hatchPattern(svg, "sp-hatch", { bg: "#2b3546", line: "#56637a", width: 2 });

  const head = txt(svg, 22, 30, "", { cls: "viz-label", size: 14, fill: C.banana });
  const sub = txt(svg, 22, 50, "", { size: 13 });

  /* ---- context (the code being written) ---- */
  const cx0 = 42;
  const cw = 10.2; // JetBrains Mono advance at 17px
  const lineY = [96, 126, 156];
  svg.append("rect").attr("x", 20).attr("y", 66).attr("width", 660).attr("height", 108).attr("fill", "rgba(241,243,243,0.05)").attr("stroke", C.paper).attr("stroke-opacity", 0.5).attr("stroke-width", 1.5);
  txt(svg, 668, 84, "context", { cls: "viz-label", size: 11, anchor: "end" }).attr("opacity", 0.7);
  txt(svg, cx0, lineY[0], "def add(a, b):", { cls: "viz-mono", size: 17 });
  const ghostG = svg.append("g").style("opacity", 0);
  GHOST.forEach((d) => {
    ghostG
      .append("rect")
      .attr("x", cx0 + d.col * cw - 3)
      .attr("y", lineY[1] - 17)
      .attr("width", d.t.length * cw + 6)
      .attr("height", 23)
      .attr("fill", "none")
      .attr("stroke", C.cyan)
      .attr("stroke-width", 1.5)
      .attr("stroke-dasharray", "3 3");
    txt(ghostG, cx0 + d.col * cw, lineY[1], d.t, { cls: "viz-mono", size: 17, fill: C.cyan });
  });
  const ctxFill = { acc: C.mint, res: C.orange, bonus: C.banana };
  const ctxG = svg
    .append("g")
    .selectAll("g")
    .data(CTX)
    .join("g")
    .style("opacity", 0);
  ctxG
    .append("rect")
    .attr("x", (d) => cx0 + d.col * cw - 1)
    .attr("y", (d) => lineY[d.line] - 17)
    .attr("width", (d) => d.t.length * cw + 1.5)
    .attr("height", 23)
    .attr("fill", (d) => ctxFill[d.kind])
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5);
  ctxG
    .append("text")
    .attr("class", "viz-mono on-light")
    .attr("x", (d) => cx0 + d.col * cw)
    .attr("y", (d) => lineY[d.line])
    .style("font-size", "17px")
    .text((d) => d.t);

  /* ---- the two models ---- */
  const models = svg.append("g");
  const draftBox = models.append("rect").attr("x", 20).attr("y", 194).attr("width", 128).attr("height", 44).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 2.5);
  txt(models, 30, 212, "draft", { cls: "viz-label on-light", size: 12 });
  txt(models, 30, 229, "small · fast", { cls: "viz-text on-light", size: 12 });
  const targetBox = models.append("rect").attr("x", 20).attr("y", 276).attr("width", 172).attr("height", 112).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 3);
  txt(models, 32, 298, "target", { cls: "viz-label on-light", size: 13 });
  txt(models, 32, 318, "big · slow per step", { cls: "viz-text on-light", size: 12 });
  txt(models, 32, 336, "its output is the", { cls: "viz-text on-light", size: 12 });
  txt(models, 32, 352, "one you want", { cls: "viz-text on-light", size: 12 });
  const modelNote = txt(models, 20, 420, "", { size: 12 }).attr("opacity", 0.85);
  const draftArrow = models.append("path").attr("d", "M152,216 H204").attr("stroke", C.cyan).attr("stroke-width", 2.5).attr("marker-end", arrowMarker(svg, "sp-arrow-c", C.cyan)).style("opacity", 0);

  /* ---- five columns: four draft positions + the extra position ---- */
  const COLX = [252, 344, 436, 528, 626];
  const colsG = svg.append("g");
  const cols = colsG
    .selectAll("g.col")
    .data(d3.range(5))
    .join("g")
    .attr("class", "col")
    .attr("transform", (i) => `translate(${COLX[i]},0)`);

  // draft chips
  const chipG = cols.append("g").attr("class", "chip").style("opacity", 0);
  const chipR = chipG.append("rect").attr("x", -40).attr("y", 196).attr("width", 80).attr("height", 40).attr("stroke", C.ink).attr("stroke-width", 2);
  const chipT = chipG.append("text").attr("class", "viz-mono on-light").attr("y", 222).attr("text-anchor", "middle").style("font-size", "17px");
  const strike = chipG.append("line").attr("x1", -30).attr("x2", 30).attr("y1", 216).attr("y2", 216).attr("stroke", C.red).attr("stroke-width", 3).style("opacity", 0);
  const qT = chipG.append("text").attr("class", "viz-mono").attr("y", 256).attr("text-anchor", "middle").style("font-size", "12px");

  // target's probabilities: q (draft) beside p (target)
  const base = 372;
  const ph = 84;
  const barsG = cols.append("g").attr("class", "bars").style("opacity", 0);
  const qBar = barsG.append("rect").attr("x", -17).attr("width", 15).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const pBar = barsG.append("rect").attr("x", 2).attr("width", 15).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const qV = barsG.append("text").attr("class", "viz-mono").attr("x", -3).attr("text-anchor", "end").style("font-size", "10px");
  const pV = barsG.append("text").attr("class", "viz-mono").attr("x", 3).attr("text-anchor", "start").style("font-size", "10px");
  barsG.append("line").attr("x1", -26).attr("x2", 26).attr("y1", base).attr("y2", base).attr("stroke", C.paper).attr("stroke-width", 1.5);
  const qLab = barsG.append("text").attr("class", "viz-mono").attr("x", -10).attr("y", base + 14).attr("text-anchor", "middle").style("font-size", "11px").text("q");
  barsG.append("text").attr("class", "viz-mono").attr("x", 10).attr("y", base + 14).attr("text-anchor", "middle").style("font-size", "11px").text("p");

  // one-pass bracket
  const passG = svg.append("g").style("opacity", 0);
  passG
    .append("path")
    .attr("d", `M${COLX[0] - 34},${base + 22} V${base + 30} H${COLX[4] + 34} V${base + 22}`)
    .attr("fill", "none")
    .attr("stroke", C.magenta)
    .attr("stroke-width", 2.5);
  passG.append("path").attr("d", `M192,${base - 40} H${COLX[0] - 40}`).attr("stroke", C.magenta).attr("stroke-width", 2.5).attr("marker-end", arrowMarker(svg, "sp-arrow-m", C.magenta));
  txt(passG, (COLX[0] + COLX[4]) / 2, base + 50, "one target forward pass: a distribution for every position", { size: 12.5, anchor: "middle", fill: C.pink, weight: 700 });

  // judgement rows
  const judgeG = cols.append("g").attr("class", "judge").style("opacity", 0);
  const ratioT = judgeG.append("text").attr("class", "viz-mono").attr("y", 414).attr("text-anchor", "middle").style("font-size", "12.5px");
  const coinG = judgeG.append("g").attr("transform", "translate(0,440)");
  const coinC = coinG.append("circle").attr("cx", -24).attr("r", 9).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const coinT = coinG.append("text").attr("class", "viz-mono").attr("x", -10).attr("y", 4).style("font-size", "12px");
  const verdR = judgeG.append("rect").attr("x", -40).attr("y", 458).attr("width", 80).attr("height", 26).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const verdT = judgeG.append("text").attr("class", "viz-label on-light").attr("y", 476).attr("text-anchor", "middle").style("font-size", "11px");
  const rowLabs = svg.append("g").style("opacity", 0);
  txt(rowLabs, 200, 414, "p/q", { cls: "viz-label", size: 11, anchor: "end" }).attr("opacity", 0.75);
  txt(rowLabs, 200, 444, "coin u", { cls: "viz-label", size: 11, anchor: "end" }).attr("opacity", 0.75);
  txt(rowLabs, 200, 476, "result", { cls: "viz-label", size: 11, anchor: "end" }).attr("opacity", 0.75);

  /* ---- leftover distribution at the rejected position ---- */
  const leftG = svg.append("g").style("opacity", 0);
  txt(leftG, 20, 518, "position 3 rejected:", { cls: "viz-label", size: 11 });
  txt(leftG, 20, 538, "resample from", { size: 12.5 });
  txt(leftG, 20, 556, "max(0, p − q),", { cls: "viz-mono", size: 12.5, fill: C.orange });
  txt(leftG, 20, 574, "renormalised", { size: 12.5 });
  const lsum = d3.sum(LEFT, (d) => Math.max(0, d.p - d.q));
  const lb = 586;
  const lh = 62;
  LEFT.forEach((d, i) => {
    const gx = 236 + i * 118;
    const g = leftG.append("g").attr("transform", `translate(${gx},0)`);
    const lo = Math.max(0, d.p - d.q);
    const bars = [
      [d.q, C.cyan, "q"],
      [d.p, C.magenta, "p"],
      [lo, C.orange, "left"],
    ];
    bars.forEach(([v, f, l], j) => {
      g.append("rect")
        .attr("x", j * 19)
        .attr("y", lb - v * lh)
        .attr("width", 15)
        .attr("height", Math.max(0.5, v * lh))
        .attr("fill", f)
        .attr("stroke", C.ink)
        .attr("stroke-width", 1);
    });
    g.append("line").attr("x1", -4).attr("x2", 58).attr("y1", lb).attr("y2", lb).attr("stroke", C.paper).attr("stroke-width", 1.5);
    txt(g, 27, lb + 17, d.t, { cls: "viz-mono", size: 14, anchor: "middle", weight: 600 });
    txt(g, 62, lb - 4, lo > 0 ? `${Math.round((lo / lsum) * 100)}%` : "0", { cls: "viz-mono", size: 12, fill: lo > 0 ? C.orange : null, weight: 700 });
  });
  const leftKey = leftG.append("g").attr("transform", "translate(236,514)");
  [
    [C.cyan, "q draft"],
    [C.magenta, "p target"],
    [C.orange, "leftover"],
  ].forEach(([f, t], i) => {
    leftKey.append("rect").attr("x", i * 110).attr("y", -10).attr("width", 11).attr("height", 11).attr("fill", f).attr("stroke", C.ink);
    txt(leftKey, i * 110 + 16, 0, t, { size: 12 });
  });

  /* ---- tally ---- */
  const tally = txt(svg, 22, 628, "", { cls: "viz-mono", size: 13.5, fill: C.banana });
  txt(svg, 680, 628, "probabilities are illustrative", { size: 10.5, anchor: "end" }).attr("opacity", 0.6);

  /* ---- summary (last step) ---- */
  const sumG = svg.append("g").style("opacity", 0);
  const TOKS = ["return", "a", "+", "b", "↵", "def", "sub", "("];
  txt(sumG, 22, 218, "standard decode: one target pass per token", { cls: "viz-label", size: 12 });
  TOKS.forEach((t, i) => {
    sumG.append("rect").attr("x", 22 + i * 82).attr("y", 230).attr("width", 76).attr("height", 34).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2);
    txt(sumG, 60 + i * 82, 252, t, { cls: "viz-mono on-light", size: 13, anchor: "middle" });
  });
  txt(sumG, 22, 290, "8 target passes", { cls: "viz-mono", size: 13 });
  txt(sumG, 22, 336, "speculative: cheap draft steps, then one target pass per round", { cls: "viz-label", size: 12 });
  [
    { x: 22, toks: 3, label: "round 1 → 3 tokens" },
    { x: 352, toks: 5, label: "round 2 → 5 tokens" },
  ].forEach((r) => {
    d3.range(4).forEach((j) =>
      sumG
        .append("rect")
        .attr("x", r.x + j * 24)
        .attr("y", 356)
        .attr("width", 18)
        .attr("height", 34)
        .attr("fill", C.cyan)
        .attr("stroke", C.ink)
        .attr("stroke-width", 1.5)
    );
    sumG.append("rect").attr("x", r.x + 100).attr("y", 350).attr("width", 76).attr("height", 46).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2.5);
    txt(sumG, r.x + 138, 378, "verify", { cls: "viz-label on-light", size: 11, anchor: "middle" });
    txt(sumG, r.x + 186, 378, `→ ${r.toks}`, { cls: "viz-mono", size: 14, weight: 600 });
    txt(sumG, r.x, 414, r.label, { cls: "viz-mono", size: 12.5 }).attr("opacity", 0.85);
  });
  txt(sumG, 22, 446, "2 target passes + 8 draft steps for the same 8 tokens", { cls: "viz-mono", size: 13 });
  const facts = [
    [C.mint, "the output distribution is exactly the target model's"],
    [C.banana, "greedy decoding: keep tokens until the first mismatch"],
    [C.cyan, "biggest wins when the draft agrees often: code, predictable text"],
    [C.pink, "Medusa / EAGLE-style: extra prediction heads instead of a draft model"],
  ];
  facts.forEach(([f, t], i) => {
    sumG.append("rect").attr("x", 22).attr("y", 482 + i * 30).attr("width", 12).attr("height", 12).attr("fill", f).attr("stroke", C.ink);
    txt(sumG, 44, 493 + i * 30, t, { size: 14 });
  });

  /* ---------------- state per step ---------------- */
  const fade = (sel, on, dim = 1) => sel.transition("fade").duration(DUR).style("opacity", on ? dim : 0);

  function chipState(step, i) {
    const r2 = step >= 5;
    if (i === 4) {
      if (r2) return { fill: C.banana, t: BONUS.t, dash: null };
      return { fill: "none", t: "", dash: "4 4" };
    }
    const d = (r2 ? ROUND2 : ROUND1)[i];
    if (r2) return { fill: C.mint, t: d.t };
    if (step <= 2) return { fill: C.cyan, t: d.t };
    if (step === 3) return { fill: [C.mint, C.mint, C.salmon, C.cyan][i], t: d.t, dim: i === 3 };
    // step 4: resampled + discarded
    return [
      { fill: C.mint, t: d.t },
      { fill: C.mint, t: d.t },
      { fill: C.orange, t: "+" },
      { fill: hatch, t: d.t, struck: true, dim: true },
    ][i];
  }

  function judgeState(step, i) {
    const r2 = step >= 5;
    if (i === 4) {
      if (r2) return { ratio: "", coin: "", v: "bonus", fill: C.banana };
      return { ratio: "", coin: "", v: step >= 4 ? "unused" : "", fill: "none" };
    }
    const d = (r2 ? ROUND2 : ROUND1)[i];
    const ratio = d.p / d.q;
    const rt = ratio >= 1 ? `${ratio.toFixed(2)} ≥ 1` : ratio.toFixed(2);
    if (r2) return { ratio: rt, coin: "not needed", v: "keep", fill: C.mint };
    if (i === 3) return { ratio: "", coin: "", v: step >= 4 ? "discard" : "…", fill: step >= 4 ? hatch : "none" };
    const coin = d.u == null ? "not needed" : d.u.toFixed(2);
    if (i < 2) return { ratio: rt, coin, coinOn: d.u != null, v: "keep", fill: C.mint };
    return { ratio: rt, coin, coinOn: true, v: step >= 4 ? "→ +" : "reject", fill: step >= 4 ? C.orange : C.red };
  }

  function go(step) {
    const s = Math.max(0, step);
    head.text(HEAD[s][0]);
    sub.text(HEAD[s][1]);
    const summary = s === 6;

    // context
    fade(ghostG, s >= 1 && s <= 3);
    ctxG.transition("fade")
      .duration(DUR)
      .delay((d, i) => (reducedMotion ? 0 : d.round === 2 && s === 5 ? 200 + i * 60 : 0))
      .style("opacity", (d) => ((d.round === 1 && s >= 4) || (d.round === 2 && s >= 5) ? 1 : 0));

    // models
    fade(models, !summary);
    draftBox.transition("pulse").duration(DUR).attr("stroke", s === 1 ? C.banana : C.ink).attr("stroke-width", s === 1 ? 4 : 2.5);
    targetBox.transition("pulse").duration(DUR).attr("stroke", s === 2 ? C.banana : C.ink).attr("stroke-width", s === 2 ? 4 : 3);
    draftArrow.transition("fade").duration(DUR).style("opacity", s >= 1 && s <= 5 ? 1 : 0);
    modelNote.text(
      s === 0
        ? "several draft steps cost about as much as one target step"
        : ""
    );

    // columns
    colsG.transition("fade").duration(DUR).style("opacity", summary ? 0 : 1);
    chipG
      .transition("fade")
      .duration(DUR)
      .delay((i) => (s === 1 && !reducedMotion ? i * 260 : 0))
      .style("opacity", (i) => {
        if (s < 1 || (i === 4 && s < 2)) return 0;
        return chipState(s, i).dim ? 0.55 : 1;
      });
    chipR
      .attr("stroke-dasharray", (i) => chipState(s, i).dash ?? null)
      .attr("stroke", (i) => (i === 4 && s < 5 ? C.paper : C.ink))
      .transition("morph")
      .duration(DUR)
      .attr("fill", (i) => chipState(s, i).fill);
    chipT.text((i) => chipState(s, i).t);
    strike.transition("fade").duration(DUR).style("opacity", (i) => (chipState(s, i).struck ? 1 : 0));
    qT.text((i) => {
      if (i === 4) return s >= 2 ? (s >= 5 ? "bonus slot" : "next position") : "";
      if (i === 2 && s === 4) return "resampled";
      const d = (s >= 5 ? ROUND2 : ROUND1)[i];
      return `q ${d.q.toFixed(2)}`;
    });

    // bars
    barsG.transition("fade").duration(DUR).style("opacity", s >= 2 ? 1 : 0);
    const val = (i) => {
      if (i === 4) return { q: 0, p: s >= 5 ? BONUS.p : 0 };
      return (s >= 5 ? ROUND2 : ROUND1)[i];
    };
    qBar.transition("grow")
      .duration(DUR)
      .attr("y", (i) => base - val(i).q * ph)
      .attr("height", (i) => val(i).q * ph)
      .style("opacity", (i) => (i === 4 ? 0 : 1));
    // the extra position: computed in round 1 but unused (dashed), the bonus in round 2
    const extraIdle = (i) => i === 4 && s < 5;
    pBar.attr("stroke-dasharray", (i) => (extraIdle(i) ? "3 3" : null))
      .attr("stroke", (i) => (extraIdle(i) ? C.magenta : C.ink))
      .transition("grow")
      .duration(DUR)
      .attr("fill", (i) => (extraIdle(i) ? "none" : C.magenta))
      .attr("y", (i) => base - (extraIdle(i) ? 0.6 : val(i).p) * ph)
      .attr("height", (i) => (extraIdle(i) ? 0.6 : val(i).p) * ph);
    qV.attr("y", (i) => base - val(i).q * ph - 4).text((i) => (i === 4 ? "" : val(i).q.toFixed(2)));
    pV.attr("y", (i) => base - val(i).p * ph - 4).text((i) => (i === 4 && s < 5 ? "" : val(i).p.toFixed(2)));
    qLab.style("opacity", (i) => (i === 4 ? 0 : 1));
    fade(passG, s === 2);

    // judgement
    judgeG.transition("fade").duration(DUR).style("opacity", (i) => (s >= 3 && (i < 4 || s >= 4) ? 1 : 0));
    fade(rowLabs, s >= 3 && !summary);
    ratioT.text((i) => judgeState(s, i).ratio);
    coinT.text((i) => judgeState(s, i).coin).attr("x", (i) => (judgeState(s, i).coinOn ? -10 : 0)).attr("text-anchor", (i) => (judgeState(s, i).coinOn ? "start" : "middle")).style("font-size", (i) => (judgeState(s, i).coinOn ? "12px" : "10.5px")).attr("opacity", (i) => (judgeState(s, i).coinOn ? 1 : 0.6));
    coinC.style("opacity", (i) => (judgeState(s, i).coinOn ? 1 : 0));
    verdR.attr("stroke", (i) => (judgeState(s, i).fill === "none" ? "none" : C.ink)).transition("morph").duration(DUR).attr("fill", (i) => judgeState(s, i).fill);
    verdT
      .text((i) => judgeState(s, i).v)
      .attr("class", (i) => (judgeState(s, i).fill === "none" || judgeState(s, i).fill === hatch ? "viz-label" : "viz-label on-light"));

    fade(leftG, s === 4);
    fade(sumG, summary);
    tally.text(
      [
        "",
        "draft steps: 4 (cheap) · target passes: 0",
        "draft steps: 4 · target passes: 1",
        "draft steps: 4 · target passes: 1",
        "round 1: 1 target pass → 3 tokens",
        "round 2: 1 target pass → 5 tokens (4 accepted + 1 bonus)",
        "",
      ][s]
    );
  }

  go(0);
  scrolly(document.querySelector("#spec-scrolly"), { onStep: (i) => go(i) });
}

/* ================= Simulator ================= */
const ROWS = 10;

export function mountSpecSim() {
  const W = 1100;
  const H = 470;
  const svg = svgIn("#specsim-viz", W, H, { label: "Simulated rounds of speculative decoding and the expected tokens per target pass" });
  const hatch = hatchPattern(svg, "ss-hatch", { bg: "#2b3546", line: "#7a879b", width: 2 });

  let alpha = 0.7;
  let k = 4;
  let seed = 3;

  /* ---- left: rounds ---- */
  const x0 = 116;
  const pitch = 34;
  const cs = 28;
  const y0 = 82;
  txt(svg, 20, 30, "each row = one target pass", { cls: "viz-label", size: 12 });
  const KIND = {
    acc: { f: C.mint, l: "accepted draft" },
    res: { f: C.orange, l: "resampled at first rejection" },
    dis: { f: hatch, l: "discarded draft" },
    bon: { f: C.banana, l: "bonus" },
  };
  const lg = svg.append("g").attr("transform", "translate(20,52)");
  let lx = 0;
  Object.values(KIND).forEach((d) => {
    lg.append("rect").attr("x", lx).attr("y", -11).attr("width", 13).attr("height", 13).attr("fill", d.f).attr("stroke", C.ink);
    txt(lg, lx + 19, 0, d.l, { size: 12 });
    lx += 19 + d.l.length * 6.2 + 22;
  });
  const rowLab = svg
    .append("g")
    .selectAll("text")
    .data(d3.range(ROWS))
    .join("text")
    .attr("class", "viz-mono")
    .attr("x", x0 - 14)
    .attr("y", (r) => y0 + r * pitch + cs / 2 + 4)
    .attr("text-anchor", "end")
    .style("font-size", "12px")
    .text((r) => `pass ${r + 1}`);
  void rowLab;
  const cellsG = svg.append("g");
  const gainG = svg.append("g");
  const statL = txt(svg, 20, y0 + ROWS * pitch + 30, "", { cls: "viz-mono", size: 13 });

  /* ---- right: expected tokens per pass vs k ---- */
  const P = { l: 690, r: 1050, t: 96, b: 388 };
  const kx = d3.scaleLinear().domain([1, 10]).range([P.l, P.r]);
  const ky = d3.scaleLinear().domain([0, 11]).range([P.b, P.t]);
  txt(svg, P.l - 40, 30, "per target pass, on average", { cls: "viz-label", size: 12 });
  const rlg = svg.append("g").attr("transform", `translate(${P.l - 40},52)`);
  [
    [C.banana, "tokens produced", null],
    [C.salmon, "draft tokens thrown away", "6 4"],
  ].forEach(([f, t, dash], i) => {
    rlg.append("line").attr("x1", i * 170).attr("x2", i * 170 + 22).attr("y1", -4).attr("y2", -4).attr("stroke", f).attr("stroke-width", 3.5).attr("stroke-dasharray", dash);
    txt(rlg, i * 170 + 28, 0, t, { size: 12 });
  });
  const ax = svg.append("g").attr("class", "axis").attr("transform", `translate(0,${P.b})`).call(d3.axisBottom(kx).ticks(10).tickFormat(d3.format("d")));
  const ay = svg.append("g").attr("class", "axis").attr("transform", `translate(${P.l},0)`).call(d3.axisLeft(ky).ticks(5));
  [ax, ay].forEach((a) => a.selectAll("text").style("fill", C.paper));
  [ax, ay].forEach((a) => a.selectAll("line, path").style("stroke", C.paper));
  txt(svg, (P.l + P.r) / 2, P.b + 36, "draft length k", { cls: "viz-label", size: 12, anchor: "middle" });
  const ceilL = svg.append("line").attr("x1", P.l).attr("x2", P.r).attr("stroke", C.paper).attr("stroke-dasharray", "3 5").attr("stroke-width", 1.5);
  const ceilT = txt(svg, P.r, 0, "", { size: 12, anchor: "end" }).attr("class", "viz-text halo");
  const tokP = svg.append("path").attr("fill", "none").attr("stroke", C.banana).attr("stroke-width", 3.5);
  const wasteP = svg.append("path").attr("fill", "none").attr("stroke", C.salmon).attr("stroke-width", 3).attr("stroke-dasharray", "6 4");
  const curK = svg.append("line").attr("y1", P.t).attr("y2", P.b).attr("stroke", C.paper).attr("stroke-opacity", 0.5);
  const tokD = svg.append("circle").attr("r", 6.5).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2);
  const wasteD = svg.append("circle").attr("r", 5.5).attr("fill", C.salmon).attr("stroke", C.ink).attr("stroke-width", 2);
  const statR = txt(svg, P.l - 40, y0 + ROWS * pitch + 30, "", { cls: "viz-mono", size: 13 });

  const expected = (a, kk) => (a >= 1 ? kk + 1 : (1 - a ** (kk + 1)) / (1 - a));
  const thrown = (a, kk) => kk - (expected(a, kk) - 1);

  function simulate(rand, a, kk) {
    const cells = [];
    for (let i = 0; i < kk; i++) {
      if (rand() < a) cells.push("acc");
      else {
        cells.push("res");
        for (let j = i + 1; j < kk; j++) cells.push("dis");
        return cells;
      }
    }
    cells.push("bon");
    return cells;
  }

  function draw() {
    const rand = rng(seed);
    const rows = d3.range(ROWS).map(() => simulate(rand, alpha, k));
    const flat = rows.flatMap((cells, r) => cells.map((kind, i) => ({ r, i, kind, key: `${r}-${i}` })));
    const dur = reducedMotion ? 0 : 260;
    cellsG
      .selectAll("rect")
      .data(flat, (d) => d.key)
      .join(
        (enter) => enter.append("rect").attr("width", cs).attr("height", cs).attr("stroke", C.ink).attr("stroke-width", 1.5).style("opacity", 0),
        (update) => update,
        (exit) => exit.remove()
      )
      .attr("x", (d) => x0 + d.i * pitch)
      .attr("y", (d) => y0 + d.r * pitch)
      .attr("fill", (d) => KIND[d.kind].f)
      .style("opacity", 0)
      .transition("in")
      .delay((d) => (reducedMotion ? 0 : d.r * 55 + d.i * 22))
      .duration(dur)
      .style("opacity", 1);
    const gains = rows.map((c) => c.filter((t) => t !== "dis").length);
    gainG
      .selectAll("text")
      .data(gains)
      .join("text")
      .attr("class", "viz-mono")
      .attr("x", (g, r) => x0 + rows[r].length * pitch + 6)
      .attr("y", (g, r) => y0 + r * pitch + cs / 2 + 5)
      .style("font-size", "13px")
      .style("font-weight", 600)
      .style("fill", (g) => (g === k + 1 ? C.banana : null))
      .text((g) => `+${g}`);

    // a long run for a stable average
    const big = rng(seed * 7919 + 1);
    let tot = 0;
    const RUNS = 2000;
    for (let n = 0; n < RUNS; n++) tot += simulate(big, alpha, k).filter((t) => t !== "dis").length;
    statL.text(`these ${ROWS} passes: ${(d3.sum(gains) / ROWS).toFixed(2)} tokens/pass · ${d3.format(",")(RUNS)} passes: ${(tot / RUNS).toFixed(2)}`);

    // right chart
    const ks = d3.range(1, 11);
    const line = d3
      .line()
      .x((d) => kx(d[0]))
      .y((d) => ky(Math.min(11, d[1])));
    tokP.transition().duration(400).attr("d", line(ks.map((kk) => [kk, expected(alpha, kk)])));
    wasteP.transition().duration(400).attr("d", line(ks.map((kk) => [kk, thrown(alpha, kk)])));
    const ceil = 1 / (1 - alpha);
    const cy = ky(Math.min(11, ceil));
    ceilL.transition().duration(400).attr("y1", cy).attr("y2", cy).style("opacity", ceil <= 11 ? 1 : 0);
    ceilT.transition().duration(400).attr("y", cy - 6).style("opacity", ceil <= 11 ? 1 : 0);
    ceilT.text(`ceiling as k → ∞: 1 / (1 − α) = ${ceil.toFixed(1)}`);
    const e = expected(alpha, k);
    curK.transition().duration(400).attr("x1", kx(k)).attr("x2", kx(k));
    tokD.transition().duration(400).attr("cx", kx(k)).attr("cy", ky(e));
    wasteD.transition().duration(400).attr("cx", kx(k)).attr("cy", ky(thrown(alpha, k)));
    statR.text(`formula: (1 − ${alpha.toFixed(2)}^${k + 1}) / (1 − ${alpha.toFixed(2)}) = ${e.toFixed(2)} tokens/pass`);
  }

  const ctr = document.querySelector("#specsim-controls");
  slider(ctr, {
    label: 'Acceptance rate <span class="var">α</span>',
    min: 0.05,
    max: 0.95,
    step: 0.05,
    value: alpha,
    format: (v) => v.toFixed(2),
    onInput: (v) => ((alpha = v), draw()),
  });
  slider(ctr, {
    label: 'Draft length <span class="var">k</span>',
    min: 1,
    max: 10,
    step: 1,
    value: k,
    onInput: (v) => ((k = v), draw()),
  });
  button(ctr, "New random draws", () => {
    seed += 1;
    draw();
  });
  draw();
}
