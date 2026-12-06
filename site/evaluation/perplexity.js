// Entropy, cross-entropy and perplexity on one next-token distribution.
// P = the true distribution for a kind of text; Q = the model's prediction (draggable).
import { d3, svgIn, C, buttons, button } from "../shared/js/viz.js";

const TEXTS = {
  code: {
    label: "Structured text (code)",
    prompt: "for i in range(",
    tokens: ["len(", "n", "10", "0,", "1,", "x"],
    P: [0.62, 0.2, 0.1, 0.04, 0.03, 0.01],
    Q: [0.45, 0.25, 0.12, 0.08, 0.06, 0.04],
  },
  creative: {
    label: "Creative text",
    prompt: "Once upon a time there was a",
    tokens: ["little", "young", "king", "girl", "dragon", "small"],
    P: [0.22, 0.2, 0.17, 0.16, 0.13, 0.12],
    Q: [0.3, 0.22, 0.14, 0.14, 0.1, 0.1],
  },
};

const log2 = (v) => Math.log(v) / Math.LN2;
const MINQ = 0.005;

export function mountPerplexity() {
  const W = 1100;
  const H = 440;
  const svg = svgIn("#ppl-viz", W, H, { label: "Entropy, cross-entropy and perplexity for a next-token distribution" });
  const m = { l: 70, r: 470, t: 76, b: 110 };
  const x = d3.scaleBand().domain(d3.range(6)).range([m.l, W - m.r]).padding(0.18);
  const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);

  const promptT = svg.append("text").attr("class", "viz-mono").attr("x", m.l).attr("y", 32).style("font-size", "16px");
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")));
  svg.append("g").attr("class", "gridline").selectAll("line").data([0.2, 0.4, 0.6, 0.8, 1]).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(0)).attr("y2", y(0)).attr("stroke", C.ink).attr("stroke-width", 2);

  // legend
  const lg = svg.append("g").attr("transform", `translate(${m.l},56)`);
  lg.append("rect").attr("y", -10).attr("width", 12).attr("height", 12).attr("fill", C.stone).attr("stroke", C.ink);
  lg.append("text").attr("class", "viz-text").attr("x", 17).attr("y", 0).style("font-size", "12px").text("P: true distribution");
  lg.append("rect").attr("x", 160).attr("y", -10).attr("width", 12).attr("height", 12).attr("fill", C.banana).attr("stroke", C.ink);
  lg.append("text").attr("class", "viz-text").attr("x", 177).attr("y", 0).style("font-size", "12px").text("Q: model's prediction (drag me)");

  const bw = x.bandwidth() / 2 - 3;
  const cols = svg
    .append("g")
    .selectAll("g")
    .data(d3.range(6))
    .join("g")
    .attr("transform", (i) => `translate(${x(i)},0)`);
  const pBar = cols.append("rect").attr("x", 0).attr("width", bw).attr("fill", C.stone).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const qBar = cols.append("rect").attr("x", bw + 6).attr("width", bw).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2);
  const qHandle = cols.append("rect").attr("x", bw + 2).attr("width", bw + 8).attr("height", 8).attr("fill", C.ink);
  const qPct = cols.append("text").attr("class", "viz-mono").attr("x", bw + 6 + bw / 2).attr("text-anchor", "middle").style("font-size", "11px");
  const tokT = cols.append("text").attr("class", "viz-mono").attr("x", x.bandwidth() / 2).attr("y", H - m.b + 20).attr("text-anchor", "middle").style("font-size", "14px").style("font-weight", 600);
  const surT = cols.append("text").attr("class", "viz-mono").attr("x", x.bandwidth() / 2).attr("y", H - m.b + 40).attr("text-anchor", "middle").style("font-size", "11px");
  svg.append("text").attr("class", "viz-text").attr("x", m.l - 8).attr("y", H - m.b + 40).attr("text-anchor", "end").style("font-size", "11px").text("surprise");
  svg.append("text").attr("class", "viz-text").attr("x", (m.l + W - m.r) / 2).attr("y", H - m.b + 66).attr("text-anchor", "middle").style("font-size", "12px").attr("opacity", 0.8).text("surprise of a token = −log₂ Q(token), in bits");
  const hit = cols.append("rect").attr("x", 0).attr("y", m.t - 10).attr("width", x.bandwidth()).attr("height", H - m.b - m.t + 10).attr("fill", "transparent").style("cursor", "ns-resize");

  // ---- right panel ----
  const px = W - m.r + 50;
  const panel = svg.append("g").attr("transform", `translate(${px},40)`);
  const row = (y0, label, sub) => {
    panel.append("text").attr("class", "viz-label").attr("y", y0).style("font-size", "12px").text(label);
    const v = panel.append("text").attr("class", "viz-label").attr("x", 395).attr("y", y0 + 6).attr("text-anchor", "end").style("font-size", "26px");
    const st = panel.append("text").attr("class", "viz-text").attr("y", y0 + 20).style("font-size", "12px").attr("opacity", 0.8).text(sub);
    v.sub = st;
    return v;
  };
  const hV = row(10, "Entropy H(P)", "unpredictability of the text itself");
  const ceV = row(66, "Cross-entropy H(P, Q)", "average surprise under your model");
  // comparison bar
  const cbY = 112;
  const cbx = d3.scaleLinear().domain([0, 4]).range([0, 395]);
  panel.append("rect").attr("y", cbY).attr("width", 395).attr("height", 18).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const cbH = panel.append("rect").attr("y", cbY).attr("height", 18).attr("fill", C.stone).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const cbGap = panel.append("rect").attr("y", cbY).attr("height", 18).attr("fill", C.rose).attr("fill-opacity", 0.7).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const gapT = panel.append("text").attr("class", "viz-text").attr("y", cbY + 36).style("font-size", "12px");

  const pplV = row(196, "Perplexity 2^H(P, Q)", "");
  const pplSub = pplV.sub;
  const dice = panel.append("g").attr("transform", `translate(0,238)`);
  const NDICE = 12;
  const dw = 26;
  const diceSlots = dice
    .selectAll("g")
    .data(d3.range(NDICE))
    .join("g")
    .attr("transform", (i) => `translate(${i * (dw + 7)},0)`);
  diceSlots.append("rect").attr("width", dw).attr("height", dw).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("opacity", 0.35);
  const diceFill = diceSlots.append("rect").attr("height", dw).attr("width", 0).attr("fill", C.magenta);
  diceSlots.append("rect").attr("class", "edge").attr("width", dw).attr("height", dw).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("opacity", 0);
  const bestT = panel.append("text").attr("class", "viz-text").attr("y", 292).style("font-size", "12px");

  // ---- state ----
  let kind = "code";
  let P = [...TEXTS.code.P];
  let Q = [...TEXTS.code.Q];

  function draw(dur = 250) {
    const T = TEXTS[kind];
    promptT.text(`${T.prompt} ▍ next token?`);
    pBar.transition("b").duration(dur).attr("y", (i) => y(P[i])).attr("height", (i) => y(0) - y(P[i]));
    qBar.transition("b").duration(dur).attr("y", (i) => y(Q[i])).attr("height", (i) => y(0) - y(Q[i]));
    qHandle.transition("b").duration(dur).attr("y", (i) => y(Q[i]) - 4);
    qPct.transition("b").duration(dur).attr("y", (i) => y(Q[i]) - 10).text((i) => `${Math.round(Q[i] * 100)}%`);
    tokT.text((i) => T.tokens[i]);
    surT.text((i) => `${(-log2(Q[i])).toFixed(1)} b`);

    const Hp = -d3.sum(P, (p) => (p > 0 ? p * log2(p) : 0));
    const CE = -d3.sum(P, (p, i) => (p > 0 ? p * log2(Q[i]) : 0));
    const ppl = 2 ** CE;
    hV.text(`${Hp.toFixed(2)} bits`);
    ceV.text(`${CE.toFixed(2)} bits`);
    cbH.attr("width", cbx(Math.min(Hp, 4)));
    cbGap.attr("x", cbx(Math.min(Hp, 4))).attr("width", Math.max(0, cbx(Math.min(CE, 4)) - cbx(Math.min(Hp, 4))));
    gapT.text(CE - Hp < 0.005 ? "Q matches P: cross-entropy = entropy, the floor" : `gap (KL divergence) = ${(CE - Hp).toFixed(2)} bits of avoidable surprise`);
    pplV.text(ppl.toFixed(1));
    pplSub.text(`≈ torn between ${ppl.toFixed(1)} equally likely choices`);
    diceFill.attr("width", (i) => dw * Math.max(0, Math.min(1, ppl - i)));
    diceSlots.select(".edge").attr("opacity", (i) => (i < Math.ceil(ppl) ? 1 : 0));
    bestT.text(ppl > NDICE ? `(${ppl.toFixed(0)} choices: off the scale)` : `Best possible here: 2^H(P) = ${(2 ** Hp).toFixed(1)} choices`);
  }

  // drag to set Q[i]; others rescale so Q still sums to 1
  hit.call(
    d3.drag().on("start drag", function (e, i) {
      const [, my] = d3.pointer(e, svg.node());
      const v = Math.max(MINQ, Math.min(0.97, y.invert(my)));
      const rest = d3.sum(Q, (q, j) => (j === i ? 0 : q));
      const scale = (1 - v) / rest;
      Q = Q.map((q, j) => (j === i ? v : Math.max(MINQ, q * scale)));
      const s = d3.sum(Q);
      Q = Q.map((q) => q / s);
      draw(0);
    })
  );

  buttons(document.querySelector("#ppl-controls"), {
    label: "Kind of text (sets P)",
    options: Object.entries(TEXTS).map(([k, t]) => ({ label: t.label, value: k })),
    value: kind,
    onChange: (k) => {
      kind = k;
      P = [...TEXTS[k].P];
      Q = [...TEXTS[k].Q];
      draw(400);
    },
  });
  const act = document.querySelector("#ppl-actions");
  button(act, "Q = P (perfect model)", () => {
    Q = [...P];
    draw(400);
  }, { small: true });
  button(act, "Q uniform (knows nothing)", () => {
    Q = P.map(() => 1 / P.length);
    draw(400);
  }, { small: true });
  button(act, "Confident and wrong", () => {
    const worst = d3.minIndex(P);
    Q = P.map((_, i) => (i === worst ? 0.9 : 0.1 / (P.length - 1)));
    draw(400);
  }, { small: true });
  draw(0);
}
