// Reference-based scoring: exact match vs lexical (BLEU, ROUGE, edit distance)
// vs semantic similarity on one question, plus a draggable cosine-similarity demo.
import { d3, svgIn, C, buttons } from "../shared/js/viz.js";

const QUESTION = "How do I cancel my subscription?";
const REF = "Go to Settings, then Billing, and click Cancel plan.";
const CANDS = [
  { key: "exact", label: "Exact copy", text: REF, correct: true, semantic: 1.0 },
  { key: "para", label: "Paraphrase", text: "Head to your account preferences, open the payments tab and end your subscription there.", correct: true, semantic: 0.86 },
  { key: "partial", label: "Incomplete", text: "Go to Settings.", correct: false, semantic: 0.58 },
  { key: "contra", label: "Contradiction", text: "Go to Settings, then Billing, but you cannot cancel the plan.", correct: false, semantic: 0.84 },
  { key: "off", label: "Off-topic", text: "Our support team is available by chat around the clock.", correct: false, semantic: 0.18 },
];

const toks = (s) => s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
const ngrams = (t, n) => d3.range(t.length - n + 1).map((i) => t.slice(i, i + n).join(" "));
const counts = (arr) => arr.reduce((m, g) => m.set(g, (m.get(g) ?? 0) + 1), new Map());
function clipped(cand, ref) {
  const rc = counts(ref);
  let hit = 0;
  counts(cand).forEach((v, g) => (hit += Math.min(v, rc.get(g) ?? 0)));
  return hit;
}
/** BLEU-2: brevity penalty × geometric mean of clipped 1- and 2-gram precision (no smoothing). */
export function bleu2(c, r) {
  const ct = toks(c);
  const rt = toks(r);
  const p1 = clipped(ct, rt) / Math.max(ct.length, 1);
  const p2 = clipped(ngrams(ct, 2), ngrams(rt, 2)) / Math.max(ct.length - 1, 1);
  const bp = ct.length >= rt.length ? 1 : Math.exp(1 - rt.length / Math.max(ct.length, 1));
  return bp * Math.sqrt(p1 * p2);
}
export function rouge1(c, r) {
  const rt = toks(r);
  return clipped(toks(c), rt) / rt.length;
}
function editSim(a, b) {
  a = toks(a).join(" ");
  b = toks(b).join(" ");
  const d = d3.range(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return 1 - d[b.length] / Math.max(a.length, b.length, 1);
}

function marked(text, other) {
  const set = new Set(toks(other));
  return text
    .split(/(\s+)/)
    .map((w) => {
      const core = w.toLowerCase().replace(/[^a-z0-9]/g, "");
      return core && set.has(core) ? `<mark>${w}</mark>` : w;
    })
    .join("");
}

export function mountSimilarity() {
  const root = document.querySelector("#sim-viz");
  root.innerHTML = `
    <div class="sim">
      <p class="sim-q"><b>Question</b> ${QUESTION}</p>
      <div class="sim-row"><span class="sim-tag">Reference</span><p class="sim-ref"></p></div>
      <div class="sim-row"><span class="sim-tag sim-tag--cand">Candidate</span><p class="sim-cand"></p><span class="sim-verdict"></span></div>
      <div class="sim-bars"></div>
    </div>`;
  const refEl = root.querySelector(".sim-ref");
  const candEl = root.querySelector(".sim-cand");
  const verdict = root.querySelector(".sim-verdict");

  const W = 1060;
  const H = 230;
  const svg = svgIn(root.querySelector(".sim-bars"), W, H, { label: "Scores from five similarity metrics" });
  const METRICS = [
    { key: "em", label: "Exact match", note: "1 only if identical" },
    { key: "bleu", label: "BLEU-2", note: "n-gram precision · translation" },
    { key: "rouge", label: "ROUGE-1 recall", note: "word recall · summarisation" },
    { key: "edit", label: "Edit similarity", note: "1 − character edit distance" },
    { key: "sem", label: "Semantic", note: "embedding cosine (illustrative)" },
  ];
  const x = d3.scaleLinear().domain([0, 1]).range([260, 860]);
  const yb = d3.scaleBand().domain(d3.range(METRICS.length)).range([12, H - 8]).padding(0.28);
  const rows = svg
    .selectAll("g")
    .data(METRICS)
    .join("g")
    .attr("transform", (d, i) => `translate(0,${yb(i)})`);
  rows.append("text").attr("class", "viz-label").attr("x", 20).attr("y", yb.bandwidth() / 2 - 1).style("font-size", "12px").text((d) => d.label);
  rows.append("text").attr("class", "viz-text").attr("x", 20).attr("y", yb.bandwidth() / 2 + 14).style("font-size", "11.5px").attr("opacity", 0.7).text((d) => d.note);
  rows.append("rect").attr("x", x(0)).attr("width", x(1) - x(0)).attr("height", yb.bandwidth()).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const bars = rows.append("rect").attr("x", x(0)).attr("width", 0).attr("height", yb.bandwidth()).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const vals = rows.append("text").attr("class", "viz-mono").attr("y", yb.bandwidth() / 2 + 5).style("font-size", "13px").style("font-weight", 600);
  const agree = rows.append("text").attr("class", "viz-label").attr("x", 1040).attr("y", yb.bandwidth() / 2 + 4).attr("text-anchor", "end").style("font-size", "11px");
  svg.append("line").attr("x1", x(0.5)).attr("x2", x(0.5)).attr("y1", 4).attr("y2", H - 4).attr("stroke", C.ink).attr("stroke-dasharray", "3 4").attr("opacity", 0.5);
  svg.append("text").attr("class", "viz-mono").attr("x", x(0.5) + 4).attr("y", H - 2).style("font-size", "10px").attr("opacity", 0.6).text("0.5 threshold");

  function show(key) {
    const cand = CANDS.find((c) => c.key === key);
    refEl.innerHTML = marked(REF, cand.text);
    candEl.innerHTML = marked(cand.text, REF);
    verdict.textContent = cand.correct ? "✓ actually correct" : "✗ actually wrong";
    verdict.className = `sim-verdict ${cand.correct ? "is-ok" : "is-bad"}`;
    const v = {
      em: cand.text.trim() === REF.trim() ? 1 : 0,
      bleu: bleu2(cand.text, REF),
      rouge: rouge1(cand.text, REF),
      edit: editSim(cand.text, REF),
      sem: cand.semantic,
    };
    const fill = (d) => (d.key === "sem" ? C.violet : d.key === "em" ? C.sky : C.banana);
    bars
      .transition("bar")
      .duration(450)
      .attr("width", (d) => Math.max(0, x(v[d.key]) - x(0)))
      .attr("fill", fill)
      .attr("fill-opacity", (d) => (d.key === "sem" ? 0.75 : 1));
    vals
      .transition("bar")
      .duration(450)
      .attr("x", (d) => x(v[d.key]) + 8)
      .text((d) => v[d.key].toFixed(2));
    // does the metric's pass/fail (at 0.5) agree with the truth?
    agree
      .text((d) => ((v[d.key] >= 0.5) === cand.correct ? "agrees ✓" : "misleads ✗"))
      .style("fill", (d) => ((v[d.key] >= 0.5) === cand.correct ? C.good : C.rose));
  }

  buttons(document.querySelector("#sim-controls"), {
    label: "Candidate answer",
    options: CANDS.map((c) => ({ label: c.label, value: c.key })),
    value: "para",
    onChange: show,
  });
  show("para");
}

/* ---------------- cosine similarity in 2-D ---------------- */
const PHRASES = [
  // text, angle (deg), length, label anchor, dx, dy
  ["cancel my plan", 12, 1.0, "start", 20, 22],
  ["how do I unsubscribe", 42, 0.85, "end", -20, 4],
  ["end my subscription", 27, 1.25, "middle", 0, -16],
  ["upgrade to premium", -30, 0.95, "start", 12, 16],
  ["reset my password", 112, 0.95, "end", -10, -8],
  ["I forgot my login", 126, 0.82, "end", -10, 4],
  ["best pizza near me", 208, 0.95, "middle", 0, 24],
];

export function mountCosine() {
  const W = 760;
  const H = 440;
  const svg = svgIn("#cos-viz", W, H, { label: "Two embedding vectors and the cosine of the angle between them" });
  const O = [250, 236];
  const U = 160; // px per unit
  const toPx = ([a, b]) => [O[0] + a * U, O[1] - b * U];
  const fromPx = ([px, py]) => [(px - O[0]) / U, (O[1] - py) / U];
  const polar = (deg, r) => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)];

  const defs = svg.append("defs");
  [["a", C.magenta], ["b", C.sky]].forEach(([id, col]) =>
    defs
      .append("marker")
      .attr("id", `cos-${id}`)
      .attr("viewBox", "0 0 10 10")
      .attr("refX", 7)
      .attr("refY", 5)
      .attr("markerWidth", 5)
      .attr("markerHeight", 5)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,0L10,5L0,10z")
      .attr("fill", col)
  );

  // axes
  svg.append("line").attr("x1", 20).attr("x2", 490).attr("y1", O[1]).attr("y2", O[1]).attr("stroke", C.ink).attr("opacity", 0.35);
  svg.append("line").attr("x1", O[0]).attr("x2", O[0]).attr("y1", 20).attr("y2", 420).attr("stroke", C.ink).attr("opacity", 0.35);
  svg.append("circle").attr("cx", O[0]).attr("cy", O[1]).attr("r", U).attr("fill", "none").attr("stroke", C.ink).attr("stroke-dasharray", "3 5").attr("opacity", 0.25);
  svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 30).text("embedding space (2-D slice)");

  // phrase points
  const pts = PHRASES.map(([t, deg, r, anchor, dx, dy]) => ({ t, v: polar(deg, r), anchor, dx, dy }));
  const pg = svg
    .append("g")
    .selectAll("g")
    .data(pts)
    .join("g")
    .attr("transform", (d) => `translate(${toPx(d.v)})`)
    .style("cursor", "pointer")
    .on("click", (e, d) => {
      vec[active] = [...d.v];
      draw();
    });
  pg.append("circle").attr("r", 6).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  pg.append("text")
    .attr("class", "viz-text halo")
    .attr("x", (d) => d.dx)
    .attr("y", (d) => d.dy)
    .attr("text-anchor", (d) => d.anchor)
    .style("font-size", "12.5px")
    .text((d) => d.t);

  const arc = svg.append("path").attr("fill", C.orange).attr("fill-opacity", 0.25).attr("stroke", C.orange).attr("stroke-width", 2);
  const thetaT = svg.append("text").attr("class", "viz-mono halo").style("font-size", "12px");
  const vec = { a: [...pts[0].v], b: [...pts[1].v] };
  let active = "b";
  const lines = {};
  const heads = {};
  ["a", "b"].forEach((k) => {
    const col = k === "a" ? C.magenta : C.sky;
    lines[k] = svg.append("line").attr("x1", O[0]).attr("y1", O[1]).attr("stroke", col).attr("stroke-width", 4).attr("marker-end", `url(#cos-${k})`);
    heads[k] = svg
      .append("g")
      .style("cursor", "grab")
      .call(
        d3.drag().on("start drag", (e) => {
          active = k;
          activeBtns.set(k);
          let v = fromPx(d3.pointer(e, svg.node()));
          const len = Math.hypot(...v);
          if (len < 0.15) v = v.map((c) => (c / (len || 1)) * 0.15);
          if (len > 1.45) v = v.map((c) => (c / len) * 1.45);
          vec[k] = v;
          draw();
        })
      );
    heads[k].append("circle").attr("r", 14).attr("fill", col).attr("fill-opacity", 0.25).attr("stroke", col).attr("stroke-width", 2);
    heads[k].append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 4).style("font-size", "12px").text(k.toUpperCase());
  });

  // readout panel
  const px = 560;
  const panel = svg.append("g").attr("transform", `translate(${px},40)`);
  panel.append("rect").attr("x", -14).attr("y", -24).attr("width", 192).attr("height", 380).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const nameA = panel.append("text").attr("class", "viz-text").attr("y", 0).style("font-size", "12px").style("fill", C.rose);
  const nameB = panel.append("text").attr("class", "viz-text").attr("y", 18).style("font-size", "12px").style("fill", C.aqua);
  const dotT = panel.append("text").attr("class", "viz-mono").attr("y", 58).style("font-size", "12.5px");
  const lenT = panel.append("text").attr("class", "viz-mono").attr("y", 80).style("font-size", "12.5px");
  const angT = panel.append("text").attr("class", "viz-mono").attr("y", 102).style("font-size", "12.5px");
  panel.append("text").attr("class", "viz-label").attr("y", 146).style("font-size", "12px").text("cosine similarity");
  const cosT = panel.append("text").attr("class", "viz-label").attr("y", 190).style("font-size", "38px");
  const gx = d3.scaleLinear().domain([-1, 1]).range([0, 164]);
  const gauge = panel.append("g").attr("transform", "translate(0,214)");
  gauge.append("rect").attr("width", 82).attr("height", 14).attr("fill", C.salmon).attr("stroke", C.ink).attr("stroke-width", 1.5);
  gauge.append("rect").attr("x", 82).attr("width", 82).attr("height", 14).attr("fill", C.mint).attr("stroke", C.ink).attr("stroke-width", 1.5);
  [-1, 0, 1].forEach((v) => gauge.append("text").attr("class", "viz-mono").attr("x", gx(v)).attr("y", 30).attr("text-anchor", "middle").style("font-size", "10.5px").text(v));
  const needle = gauge.append("path").attr("d", "M0,-8 L-6,-16 H6 Z").attr("fill", C.ink);
  const meanT = panel.append("text").attr("class", "viz-text").attr("y", 274).style("font-size", "12.5px").style("font-weight", 700);
  const meanT2 = panel.append("text").attr("class", "viz-text").attr("y", 292).style("font-size", "12px");
  const meanT3 = panel.append("text").attr("class", "viz-text").attr("y", 310).style("font-size", "12px");

  const nameOf = (v) => pts.find((p) => Math.abs(p.v[0] - v[0]) < 1e-9 && Math.abs(p.v[1] - v[1]) < 1e-9)?.t;

  function draw() {
    ["a", "b"].forEach((k) => {
      const [x2, y2] = toPx(vec[k]);
      const len = Math.hypot(x2 - O[0], y2 - O[1]);
      const sh = (len - 16) / len; // stop the line short of the handle
      lines[k].attr("x2", O[0] + (x2 - O[0]) * sh).attr("y2", O[1] + (y2 - O[1]) * sh);
      heads[k].attr("transform", `translate(${x2},${y2})`);
      heads[k].select("circle").attr("stroke-width", active === k ? 3.5 : 2);
    });
    const [a, b] = [vec.a, vec.b];
    const dot = a[0] * b[0] + a[1] * b[1];
    const na = Math.hypot(...a);
    const nb = Math.hypot(...b);
    const cos = dot / (na * nb);
    const angA = Math.atan2(a[1], a[0]);
    const angB = Math.atan2(b[1], b[0]);
    let d = angB - angA;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const r = 46;
    const steps = d3.range(0, 1.0001, 0.05).map((t) => {
      const ang = angA + d * t;
      return [O[0] + r * Math.cos(ang), O[1] - r * Math.sin(ang)];
    });
    arc.attr("d", `M${O}L${steps.map((p) => p.join(",")).join("L")}Z`);
    const mid = angA + d / 2;
    thetaT.attr("x", O[0] + (r + 24) * Math.cos(mid) - 12).attr("y", O[1] - (r + 24) * Math.sin(mid) + 4).text(`θ ${Math.round(Math.abs((d * 180) / Math.PI))}°`);

    nameA.text(`A: ${nameOf(a) ? `“${nameOf(a)}”` : "(custom vector)"}`);
    nameB.text(`B: ${nameOf(b) ? `“${nameOf(b)}”` : "(custom vector)"}`);
    dotT.text(`a·b   = ${dot.toFixed(2)}`);
    lenT.text(`‖a‖‖b‖ = ${(na * nb).toFixed(2)}`);
    angT.text(`angle  = ${Math.round(Math.abs((d * 180) / Math.PI))}°`);
    cosT.text(cos.toFixed(2));
    needle.attr("transform", `translate(${gx(cos)},0)`);
    const [t1, t2, t3] =
      cos > 0.85 ? ["Same neighbourhood", "Near-identical meaning,", "whatever the wording."] : cos > 0.4 ? ["Related", "Overlapping topic,", "different intent."] : cos > -0.2 ? ["Unrelated", "Roughly orthogonal:", "nothing in common."] : ["Opposite directions", "Rare for real text", "embeddings."];
    meanT.text(t1);
    meanT2.text(t2);
    meanT3.text(t3);
  }

  const activeBtns = buttons(document.querySelector("#cos-controls"), {
    label: "Clicking a phrase moves",
    options: [
      { label: "Arrow A", value: "a" },
      { label: "Arrow B", value: "b" },
    ],
    value: active,
    small: true,
    onChange: (v) => {
      active = v;
      draw();
    },
  });
  draw();
}
