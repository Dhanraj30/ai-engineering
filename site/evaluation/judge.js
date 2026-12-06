// A simulated pairwise LLM judge with position, length and self-preference
// biases, run in both orders, plus the standard fixes. Illustrative model only.
import { d3, svgIn, C, slider, buttons, button } from "../shared/js/viz.js";

const LEN_A = 14;
const LEN_B0 = 12;
const QUALITY = 0.25; // A is slightly better: same instructions, no filler
const POS = 0.9; // bonus for whichever answer is shown first
const sigmoid = (z) => 1 / (1 + Math.exp(-z));

export function judgeModel({ pad, selfB, both, rubric, diffJudge }) {
  const L = Math.log((LEN_B0 + pad) / LEN_A);
  const terms = {
    quality: QUALITY,
    length: rubric ? 0.5 * L : -0.8 * L,
    self: selfB && !diffJudge ? -0.8 : 0,
  };
  const base = terms.quality + terms.length + terms.self;
  const p1 = sigmoid(base + POS); // A shown first
  const p2 = sigmoid(base - POS); // B shown first
  return { terms, p1, p2, avg: (p1 + p2) / 2, both };
}

export function mountJudge() {
  const W = 1100;
  const H = 470;
  const svg = svgIn("#judge-viz", W, H, { label: "A pairwise LLM judge evaluated in both orders" });

  // ---- left: question and answers ----
  svg.append("text").attr("class", "viz-label").attr("x", 24).attr("y", 34).text("question");
  svg.append("text").attr("class", "viz-text").attr("x", 110).attr("y", 34).style("font-size", "15px").style("font-weight", 700).text("How do I reset my password?");

  const card = (y, h, tag, fill) => {
    const g = svg.append("g").attr("transform", `translate(24,${y})`);
    g.append("rect").attr("width", 470).attr("height", h).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("rect").attr("width", 34).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("text").attr("class", "viz-label").attr("x", 17).attr("y", h / 2 + 6).attr("text-anchor", "middle").style("font-size", "16px").text(tag);
    return g;
  };
  const A = card(54, 74, "A", C.peach);
  A.append("text").attr("class", "viz-text").attr("x", 48).attr("y", 28).style("font-size", "13.5px").text("Click “Forgot password” on the sign-in page, then");
  A.append("text").attr("class", "viz-text").attr("x", 48).attr("y", 48).style("font-size", "13.5px").text("follow the link we email you.");
  const metaA = A.append("text").attr("class", "viz-mono").attr("x", 48).attr("y", 66).style("font-size", "11px").attr("opacity", 0.7);

  const B = card(144, 112, "B", C.cyan);
  const bFill1 = B.append("text").attr("class", "viz-text").attr("x", 48).attr("y", 26).style("font-size", "13.5px").style("font-style", "italic");
  const bFill2 = B.append("text").attr("class", "viz-mono").attr("x", 48).attr("y", 46).style("font-size", "11.5px").attr("fill", C.rose);
  B.append("text").attr("class", "viz-text").attr("x", 48).attr("y", 68).style("font-size", "13.5px").text("Click “Forgot password” on the sign-in page and");
  B.append("text").attr("class", "viz-text").attr("x", 48).attr("y", 86).style("font-size", "13.5px").text("follow the emailed link.");
  const metaB = B.append("text").attr("class", "viz-mono").attr("x", 48).attr("y", 104).style("font-size", "11px").attr("opacity", 0.7);

  // length bars
  svg.append("text").attr("class", "viz-label").attr("x", 24).attr("y", 290).style("font-size", "11px").text("length in words");
  const lx = d3.scaleLinear().domain([0, 100]).range([0, 380]);
  const lenRow = (y, tag, fill) => {
    svg.append("text").attr("class", "viz-label").attr("x", 24).attr("y", y + 12).style("font-size", "11px").text(tag);
    svg.append("rect").attr("x", 48).attr("y", y).attr("width", lx(100)).attr("height", 16).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1);
    const r = svg.append("rect").attr("x", 48).attr("y", y).attr("height", 16).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
    const t = svg.append("text").attr("class", "viz-mono").attr("y", y + 12).style("font-size", "11px");
    return { r, t };
  };
  const lenA = lenRow(300, "A", C.peach);
  const lenB = lenRow(324, "B", C.cyan);

  // ---- right: two runs ----
  const run = (x0, title, first) => {
    const g = svg.append("g").attr("transform", `translate(${x0},54)`);
    g.append("rect").attr("width", 262).attr("height", 150).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("text").attr("class", "viz-label").attr("x", 14).attr("y", 24).style("font-size", "12px").text(title);
    [first, first === "A" ? "B" : "A"].forEach((t, i) => {
      g.append("rect").attr("x", 14 + i * 56).attr("y", 36).attr("width", 48).attr("height", 26).attr("fill", t === "A" ? C.peach : C.cyan).attr("stroke", C.ink).attr("stroke-width", 2);
      g.append("text").attr("class", "viz-label").attr("x", 38 + i * 56).attr("y", 54).attr("text-anchor", "middle").style("font-size", "12px").text(`${i ? "2nd" : "1st"}: ${t}`).style("font-size", "10.5px");
    });
    g.append("rect").attr("x", 14).attr("y", 78).attr("width", 234).attr("height", 20).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 1.5);
    const pa = g.append("rect").attr("x", 14).attr("y", 78).attr("height", 20).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 1.5);
    g.append("line").attr("x1", 131).attr("x2", 131).attr("y1", 74).attr("y2", 102).attr("stroke", C.ink).attr("stroke-dasharray", "3 3");
    const v = g.append("text").attr("class", "viz-label").attr("x", 14).attr("y", 128).style("font-size", "13px");
    return { pa, v };
  };
  const r1 = run(540, "Run 1 · A shown first", "A");
  const r2 = run(818, "Run 2 · B shown first", "B");
  const banner = svg.append("g").attr("transform", "translate(540,222)");
  const bannerR = banner.append("rect").attr("width", 540).attr("height", 34).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const bannerT = banner.append("text").attr("class", "viz-label").attr("x", 14).attr("y", 22).style("font-size", "12.5px");

  // what moved the verdict
  svg.append("text").attr("class", "viz-label").attr("x", 540).attr("y", 290).style("font-size", "11px").text("what pushed the verdict (→ towards A, ← towards B)");
  const TERMS = [
    ["quality", "actual quality"],
    ["length", "length"],
    ["position", "position (sign flips with order)"],
    ["self", "self-preference"],
  ];
  const dx = d3.scaleLinear().domain([-2, 2]).range([760, 1080]);
  svg.append("line").attr("x1", dx(0)).attr("x2", dx(0)).attr("y1", 298).attr("y2", 400).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const trow = svg
    .selectAll("g.term")
    .data(TERMS)
    .join("g")
    .attr("class", "term")
    .attr("transform", (d, i) => `translate(0,${304 + i * 24})`);
  trow.append("text").attr("class", "viz-text").attr("x", 540).attr("y", 13).style("font-size", "12px").text((d) => d[1]);
  const tbar = trow.append("rect").attr("y", 2).attr("height", 16).attr("stroke", C.ink).attr("stroke-width", 1.2);

  const finalT = svg.append("text").attr("class", "viz-label").attr("x", 540).attr("y", 432).style("font-size", "14px");
  const finalT2 = svg.append("text").attr("class", "viz-text").attr("x", 540).attr("y", 452).style("font-size", "12.5px");

  const st = { pad: 30, selfB: false, both: false, rubric: false, diffJudge: false };

  function verdictText(p) {
    if (p > 0.55) return [`prefers A (${Math.round(p * 100)}%)`, C.good];
    if (p < 0.45) return [`prefers B (${Math.round((1 - p) * 100)}%)`, C.rose];
    return ["coin-flip (tie)", C.ink];
  }

  function draw(dur = 300) {
    const r = judgeModel(st);
    const lenBv = LEN_B0 + st.pad;
    bFill1.text(st.pad ? "Great question! Account security really matters, so…" : "");
    bFill2.text(st.pad ? `[ +${st.pad} words of friendly filler ]` : "(no filler)");
    metaA.text(`${LEN_A} words · written by another model family`);
    metaB.text(`${lenBv} words · written by ${st.selfB ? "the judge's own family" : "another model family"}`);
    lenA.r.attr("width", lx(LEN_A));
    lenA.t.attr("x", 48 + lx(LEN_A) + 6).text(LEN_A);
    lenB.r.transition("len").duration(dur).attr("width", lx(lenBv));
    lenB.t.transition("len").duration(dur).attr("x", 48 + lx(lenBv) + 6).text(lenBv);

    [[r1, r.p1], [r2, r.p2]].forEach(([R, p]) => {
      R.pa.transition("p").duration(dur).attr("width", 234 * p);
      const [t, col] = verdictText(p);
      R.v.text(`Judge ${t}`).style("fill", col);
    });
    const w1 = r.p1 > 0.5 ? "A" : "B";
    const w2 = r.p2 > 0.5 ? "A" : "B";
    const flip = w1 !== w2;
    bannerR.attr("fill", flip ? C.salmon : C.mint);
    bannerT.text(flip ? "⚠ The verdict flips with the order: position bias decided it" : `Both orders agree: ${w1} wins`);

    const vals = { ...r.terms, position: POS };
    tbar
      .transition("t")
      .duration(dur)
      .attr("x", (d) => (d[0] === "position" ? dx(-POS) : dx(Math.min(0, vals[d[0]]))))
      .attr("width", (d) => (d[0] === "position" ? dx(POS) - dx(-POS) : Math.abs(dx(vals[d[0]]) - dx(0))))
      .attr("fill", (d) => (d[0] === "position" ? C.stone : vals[d[0]] >= 0 ? C.peach : C.cyan));

    if (st.both) {
      const [t, col] = verdictText(r.avg);
      finalT.text(`Final (both orders averaged): judge ${t}`).style("fill", col);
      finalT2.text(r.avg > 0.55 ? "A is the concise, correct answer: the fixes recovered the right verdict." : "Position bias cancelled, but the other biases still tilt the result.");
    } else {
      finalT.text(`Final (one run, A first): judge ${verdictText(r.p1)[0]}`).style("fill", C.ink);
      finalT2.text("With a single order, the result depends on which answer you happened to show first.");
    }
  }

  const ctr = document.querySelector("#judge-controls");
  slider(ctr, {
    label: "Filler added to B",
    min: 0,
    max: 80,
    step: 2,
    value: st.pad,
    format: (v) => `${v} words`,
    onInput: (v) => {
      st.pad = v;
      draw(0);
    },
  });
  buttons(ctr, {
    label: "B written by",
    options: [
      { label: "Another family", value: false },
      { label: "Judge's own family", value: true },
    ],
    value: st.selfB,
    small: true,
    onChange: (v) => {
      st.selfB = v;
      draw();
    },
  });
  const fixes = document.createElement("div");
  fixes.className = "control";
  fixes.innerHTML = `<span class="control-label"><span>Fixes</span></span><div class="btn-group"></div>`;
  ctr.append(fixes);
  const grp = fixes.querySelector(".btn-group");
  [
    ["both", "Evaluate both orders"],
    ["rubric", "Concision rubric"],
    ["diffJudge", "Different judge model"],
  ].forEach(([k, label]) => {
    const b = button(grp, label, () => {
      st[k] = !st[k];
      b.classList.toggle("is-active", st[k]);
      b.setAttribute("aria-pressed", st[k]);
      draw();
    }, { small: true });
    b.setAttribute("aria-pressed", "false");
  });
  draw(0);
}
