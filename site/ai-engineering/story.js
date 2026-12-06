// Scrollytelling: language model → self-supervision → LLM → foundation model →
// thousands of apps → AI engineering → specialist vs generalist.
import { d3, svgIn, C, reducedMotion } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";

const W = 700;
const H = 660;
const CTX = ["Language", "models", "predict", "the", "next"];
const NEXT = [
  ["token", 0.61],
  ["word", 0.22],
  ["step", 0.07],
  ["thing", 0.04],
];
const SENT = ["The", "label", "is", "simply", "the", "next", "token"];
const MODALITIES = [
  ["Text", "¶"],
  ["Images", "▣"],
  ["Audio", "∿"],
  ["Video", "▶"],
];
const APPS = ["Coding", "Image & video", "Writing", "Education", "Chatbots", "Search & summaries", "Data extraction", "Workflow agents"];
const ADAPT = [
  ["instructions", "prompts"],
  ["reference docs", "context · RAG"],
  ["tools", "agents"],
  ["feedback", "evals"],
];

const chipW = (t, px = 8.6) => Math.max(28, t.length * px + 18);

export function mountStory() {
  const svg = svgIn("#story-viz", W, H, { label: "From language models to AI engineering" });
  const defs = svg.append("defs");
  defs
    .append("marker")
    .attr("id", "st-arrow")
    .attr("viewBox", "0 0 10 10")
    .attr("refX", 8)
    .attr("refY", 5)
    .attr("markerWidth", 6)
    .attr("markerHeight", 6)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,0L10,5L0,10z")
    .attr("fill", C.ink);

  const g = {};
  const layer = (name) => (g[name] = svg.append("g").attr("class", `st-${name}`).style("opacity", 0));

  /* ---------- the model (persistent, morphs) ---------- */
  const SMALL = { x: 255, y: 250, w: 190, h: 100 };
  const BIG = { x: 225, y: 215, w: 250, h: 170 };
  layer("model");
  const mRect = g.model.append("rect").attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 3);
  const mLabel = g.model.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("x", 350).style("font-size", "13px");
  const grid = (cols, rows, box, pad) =>
    d3.range(cols * rows).map((i) => ({
      x: box.x + pad + ((i % cols) + 0.5) * ((box.w - 2 * pad) / cols),
      y: box.y + 38 + (Math.floor(i / cols) + 0.5) * ((box.h - 50) / rows),
    }));
  const dotsSmall = g.model.append("g");
  dotsSmall.selectAll("circle").data(grid(6, 2, SMALL, 20)).join("circle").attr("cx", (d) => d.x).attr("cy", (d) => d.y).attr("r", 6).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const dotsBig = g.model.append("g").style("opacity", 0);
  dotsBig.selectAll("circle").data(grid(11, 5, BIG, 14)).join("circle").attr("cx", (d) => d.x).attr("cy", (d) => d.y).attr("r", 4.5).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.2);
  // badges for step 5
  const badges = g.model.append("g").style("opacity", 0);
  [["API", BIG.x + 8], ["open weights", BIG.x + BIG.w - 8 - chipW("open weights", 7.4)]].forEach(([t, x]) => {
    const w = chipW(t, 7.4);
    badges.append("rect").attr("x", x).attr("y", BIG.y - 13).attr("width", w).attr("height", 24).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 2);
    badges.append("text").attr("class", "viz-label").attr("x", x + w / 2).attr("y", BIG.y + 4).attr("text-anchor", "middle").style("font-size", "11px").text(t);
  });

  function setModel(box, label, dur) {
    mRect.transition("box").duration(dur).ease(d3.easeCubicInOut).attr("x", box.x).attr("y", box.y).attr("width", box.w).attr("height", box.h);
    mLabel.transition("box").duration(dur).ease(d3.easeCubicInOut).attr("y", box.y + 25);
    mLabel.text(label);
  }

  /* ---------- step 0: tokens in, distribution out ---------- */
  layer("tokens");
  g.tokens.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 62).text("tokens so far");
  {
    const gap = 8;
    const total = d3.sum(CTX, (t) => chipW(t)) + gap * (CTX.length - 1);
    let x = (W - total) / 2;
    CTX.forEach((t) => {
      const w = chipW(t);
      g.tokens.append("rect").attr("x", x).attr("y", 88).attr("width", w).attr("height", 34).attr("rx", 3).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2);
      g.tokens.append("text").attr("class", "viz-mono").attr("x", x + w / 2).attr("y", 110).attr("text-anchor", "middle").style("font-size", "15px").text(t);
      x += w + gap;
    });
  }
  g.tokens.append("path").attr("d", "M350,130V240").attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", "url(#st-arrow)");

  layer("out");
  g.out.append("path").attr("d", "M350,356V400").attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", "url(#st-arrow)");
  g.out.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 432).text("next-token probability");
  const ox = 250;
  const ow = 330;
  const oy = d3.scaleBand().domain(d3.range(NEXT.length)).range([448, 600]).padding(0.25);
  const orow = g.out
    .selectAll("g.o")
    .data(NEXT)
    .join("g")
    .attr("class", "o")
    .attr("transform", (d, i) => `translate(${ox},${oy(i)})`);
  orow.append("rect").attr("width", ow).attr("height", oy.bandwidth()).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
  orow.append("rect").attr("class", "bar").attr("height", oy.bandwidth()).attr("width", 0).attr("fill", (d, i) => (i === 0 ? C.orange : C.banana)).attr("stroke", C.ink).attr("stroke-width", 1.5);
  orow.append("text").attr("class", "viz-mono").attr("x", -12).attr("y", oy.bandwidth() / 2 + 5).attr("text-anchor", "end").style("font-size", "14px").text((d) => d[0]);
  orow.append("text").attr("class", "viz-mono").attr("x", (d) => ow * d[1] + 8).attr("y", oy.bandwidth() / 2 + 5).style("font-size", "12px").text((d) => `${Math.round(d[1] * 100)}%`);

  /* ---------- step 1: self-supervision ---------- */
  layer("selfsup");
  g.selfsup.append("path").attr("d", "M350,440V396").attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", "url(#st-arrow)");
  g.selfsup.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 432).text("any text from the web");
  const sChips = [];
  {
    const gap = 6;
    const total = d3.sum(SENT, (t) => chipW(t, 8.2)) + gap * (SENT.length - 1);
    let x = (W - total) / 2;
    SENT.forEach((t, i) => {
      const w = chipW(t, 8.2);
      const cg = g.selfsup.append("g").attr("transform", `translate(${x},486)`);
      const r = cg.append("rect").attr("y", -17).attr("width", w).attr("height", 34).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
      cg.append("text").attr("class", "viz-mono").attr("x", w / 2).attr("y", 5).attr("text-anchor", "middle").style("font-size", "14px").text(t);
      sChips.push({ x, w, r, i });
      x += w + gap;
    });
  }
  const sBracket = g.selfsup.append("path").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2);
  const sBracketT = g.selfsup.append("text").attr("class", "viz-label").attr("y", 458).style("font-size", "11px").text("context");
  const sLabelT = g.selfsup.append("text").attr("class", "viz-label").attr("y", 528).attr("text-anchor", "middle").style("font-size", "11px").text("label ↑");
  const sEx = g.selfsup.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 568).attr("text-anchor", "middle").style("font-size", "15px");
  const sCount = g.selfsup.append("text").attr("class", "viz-label").attr("x", W / 2).attr("y", 610).attr("text-anchor", "middle").style("font-size", "13px");

  function selfsupFrame(k) {
    // k = label position 1..n-1
    sChips.forEach((c) =>
      c.r
        .transition("ss")
        .duration(280)
        .attr("fill", c.i < k ? C.peach : c.i === k ? C.banana : C.white)
        .attr("opacity", c.i > k ? 0.45 : 1)
    );
    const x0 = sChips[0].x;
    const x1 = sChips[k - 1].x + sChips[k - 1].w;
    sBracket.transition("ss").duration(280).attr("d", `M${x0},466V462H${x1}V466`);
    sBracketT.transition("ss").duration(280).attr("x", x0);
    sLabelT.transition("ss").duration(280).attr("x", sChips[k].x + sChips[k].w / 2);
    sEx.html(
      `“${SENT.slice(0, k).join(" ")}” → <tspan font-weight="700" fill="${C.rose}">“${SENT[k]}”</tspan>`
    );
    sCount.text(`${k} example${k > 1 ? "s" : ""} from one sentence · human labels: 0`);
  }
  let ssK = 0;
  let ssTimer = null;
  function startSelfsup() {
    stopSelfsup();
    ssK = 0;
    const tick = () => {
      ssK = (ssK % (SENT.length - 1)) + 1;
      selfsupFrame(ssK);
    };
    tick();
    if (!reducedMotion) ssTimer = setInterval(tick, 1300);
  }
  function stopSelfsup() {
    clearInterval(ssTimer);
    ssTimer = null;
  }

  /* ---------- step 2: scale ---------- */
  layer("meters");
  const meterBase = 384;
  const meters = [
    { x: 62, label: "data", note: "trillions", note2: "of tokens" },
    { x: 142, label: "model size", note: "grows", note2: "enormously" },
  ];
  const meterFill = [];
  meters.forEach((m) => {
    g.meters.append("rect").attr("x", m.x).attr("y", 190).attr("width", 44).attr("height", meterBase - 190).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    meterFill.push(g.meters.append("rect").attr("x", m.x).attr("y", meterBase).attr("width", 44).attr("height", 0).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2));
    g.meters.append("text").attr("class", "viz-label").attr("x", m.x + 22).attr("y", meterBase + 20).attr("text-anchor", "middle").style("font-size", "11px").text(m.label);
    g.meters.append("text").attr("class", "viz-mono").attr("x", m.x + 22).attr("y", 172).attr("text-anchor", "middle").style("font-size", "11px").text(m.note);
    g.meters.append("text").attr("class", "viz-mono").attr("x", m.x + 22).attr("y", 184).attr("text-anchor", "middle").style("font-size", "10px").attr("opacity", 0.7).text(m.note2);
  });
  g.meters.append("text").attr("class", "viz-label").attr("x", 350).attr("y", 180).attr("text-anchor", "middle").style("font-size", "13px").text("scale data and model size ↑");

  /* ---------- step 3: modalities ---------- */
  layer("modal");
  g.modal.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 175).text("multimodal in");
  MODALITIES.forEach(([name, icon], i) => {
    const y = 198 + i * 50;
    g.modal.append("rect").attr("x", 30).attr("y", y).attr("width", 140).attr("height", 38).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2);
    g.modal.append("text").attr("class", "viz-text").attr("x", 50).attr("y", y + 26).attr("text-anchor", "middle").style("font-size", "18px").style("font-weight", 700).text(icon);
    g.modal.append("text").attr("class", "viz-label").attr("x", 70).attr("y", y + 24).text(name);
    g.modal.append("path").attr("d", `M174,${y + 19} C 196,${y + 19} 200,300 ${BIG.x - 4},300`).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.8).attr("marker-end", "url(#st-arrow)");
  });
  layer("gp");
  g.gp.append("text").attr("class", "viz-label").attr("x", 350).attr("y", 412).attr("text-anchor", "middle").style("font-size", "13px").text("general-purpose");

  /* ---------- step 4: apps ---------- */
  layer("apps");
  g.apps.append("text").attr("class", "viz-label").attr("x", 520).attr("y", 140).text("thousands of apps");
  const appY = (i) => 160 + i * 36;
  const appG = g.apps
    .selectAll("g.app")
    .data(APPS)
    .join("g")
    .attr("class", "app")
    .attr("transform", (d, i) => `translate(520,${appY(i)})`);
  const appLines = g.apps
    .selectAll("path.fan")
    .data(APPS)
    .join("path")
    .attr("class", "fan")
    .attr("d", (d, i) => `M${BIG.x + BIG.w + 2},300 C 500,300 495,${appY(i) + 14} 518,${appY(i) + 14}`)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5)
    .attr("opacity", 0.6);
  appG.append("rect").attr("width", 160).attr("height", 28).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2);
  appG.append("text").attr("class", "viz-text").attr("x", 10).attr("y", 19).style("font-size", "13px").style("font-weight", 600).text((d) => d);
  const YOURS = 4; // "Chatbots"
  const yoursTag = g.apps.append("text").attr("class", "viz-label halo").attr("x", 686).attr("y", appY(YOURS) - 5).attr("text-anchor", "end").style("font-size", "10px").style("opacity", 0).text("your task");

  /* ---------- step 5: the shift ---------- */
  layer("shift");
  g.shift.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 40).text("the hard problem shifts");
  g.shift.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 80).style("font-size", "20px").style("font-weight", 700).attr("opacity", 0.55).text("“train a model”");
  const strike = g.shift.append("line").attr("x1", 26).attr("x2", 26).attr("y1", 73).attr("y2", 73).attr("stroke", C.red).attr("stroke-width", 4);
  g.shift.append("text").attr("class", "viz-text").attr("x", 210).attr("y", 80).style("font-size", "20px").text("→");
  g.shift.append("text").attr("class", "viz-text").attr("x", 245).attr("y", 80).style("font-size", "20px").style("font-weight", 700).text("“make this general model");
  g.shift.append("text").attr("class", "viz-text").attr("x", 245).attr("y", 108).style("font-size", "20px").style("font-weight", 700).text("reliably useful for my specific task”");
  g.shift.append("rect").attr("x", 243).attr("y", 113).attr("width", 380).attr("height", 7).attr("fill", C.orange).attr("opacity", 0.55);

  layer("adapt");
  ADAPT.forEach(([a, b], i) => {
    const x = 125 + (i % 2) * 230;
    const y = 462 + Math.floor(i / 2) * 62;
    g.adapt.append("rect").attr("x", x).attr("y", y).attr("width", 200).attr("height", 48).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    g.adapt.append("text").attr("class", "viz-label").attr("x", x + 12).attr("y", y + 21).style("font-size", "12px").text(a);
    g.adapt.append("text").attr("class", "viz-mono").attr("x", x + 12).attr("y", y + 38).style("font-size", "11.5px").attr("opacity", 0.75).text(b);
  });
  g.adapt.append("path").attr("d", "M300,458 C 300,430 330,420 336,394").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", "url(#st-arrow)");
  g.adapt.append("path").attr("d", "M400,458 C 400,430 370,420 364,394").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", "url(#st-arrow)");
  g.adapt.append("text").attr("class", "viz-label").attr("x", 350).attr("y", 606).attr("text-anchor", "middle").style("font-size", "13px").text("AI engineering = adapting it");
  g.adapt.append("text").attr("class", "viz-text").attr("x", 350).attr("y", 628).attr("text-anchor", "middle").style("font-size", "13px").text("+ finetuning (PEFT) and serving");

  /* ---------- step 6: analogy ---------- */
  layer("analogy");
  drawAnalogy(g.analogy);

  /* ---------------- step logic ---------------- */
  const ORDER = ["tokens", "out", "selfsup", "meters", "modal", "gp", "apps", "shift", "adapt", "model", "analogy"];
  const STEPS = [
    { show: ["model", "tokens", "out"], dim: [] },
    { show: ["model", "tokens", "selfsup"], dim: ["tokens"] },
    { show: ["model", "selfsup", "meters"], dim: ["selfsup"] },
    { show: ["model", "modal", "gp"], dim: [] },
    { show: ["model", "modal", "gp", "apps"], dim: ["modal"] },
    { show: ["model", "modal", "apps", "shift", "adapt"], dim: ["modal"] },
    { show: ["analogy"], dim: [] },
  ];
  const LABEL = ["language model", "language model", "large language model", "foundation model", "foundation model", "foundation model", "foundation model"];

  let first = true;
  function go(step) {
    const s = STEPS[step];
    const dur = first ? 0 : 550;
    first = false;
    ORDER.forEach((name) => {
      const on = s.show.includes(name);
      g[name]
        .interrupt("vis")
        .transition("vis")
        .duration(dur)
        .style("opacity", on ? (s.dim.includes(name) ? 0.22 : 1) : 0);
      g[name].style("pointer-events", on ? null : "none");
    });

    setModel(step >= 2 ? BIG : SMALL, LABEL[step], dur ? 700 : 0);
    dotsSmall.transition("dots").duration(dur).style("opacity", step >= 2 ? 0 : 1);
    dotsBig.transition("dots").duration(dur).style("opacity", step >= 2 ? 1 : 0);
    mRect.transition("fill").duration(dur).attr("fill", step >= 3 ? C.pink : C.magenta);
    badges.transition("vis").duration(dur).style("opacity", step === 5 ? 1 : 0);

    orow.select(".bar").transition("bar").delay(step === 0 ? 250 : 0).duration(step === 0 ? 700 : 200).attr("width", (d) => (step === 0 ? ow * d[1] : 0));

    if (step === 1) startSelfsup();
    else stopSelfsup();
    if (step === 2) sCount.text("→ trillions of tokens, zero human labels");

    meterFill.forEach((r, i) =>
      r
        .transition("meter")
        .delay(step === 2 ? 200 + i * 200 : 0)
        .duration(step === 2 ? 900 : 200)
        .ease(d3.easeCubicOut)
        .attr("y", step === 2 ? 205 : meterBase)
        .attr("height", step === 2 ? meterBase - 205 : 0)
    );

    appLines
      .attr("stroke-dasharray", function () {
        const L = this.getTotalLength();
        return `${L} ${L}`;
      })
      .transition("draw")
      .delay((d, i) => (step === 4 ? i * 60 : 0))
      .duration(step === 4 ? 500 : 0)
      .attr("stroke-dashoffset", step >= 4 ? 0 : function () {
        return this.getTotalLength();
      })
      .attr("opacity", (d, i) => (step === 5 && i !== YOURS ? 0.15 : 0.6));
    appG.transition("hl").duration(dur).style("opacity", (d, i) => (step === 5 && i !== YOURS ? 0.25 : 1));
    appG.select("rect").transition("hl").duration(dur).attr("fill", (d, i) => (step === 5 && i === YOURS ? C.orange : C.banana)).attr("stroke-width", (d, i) => (step === 5 && i === YOURS ? 3 : 2));
    yoursTag.transition("hl").duration(dur).style("opacity", step === 5 ? 1 : 0);
    strike.transition("strike").delay(step === 5 ? 400 : 0).duration(step === 5 ? 500 : 0).attr("x2", step === 5 ? 178 : 26);
  }

  scrolly(document.querySelector("#story-scrolly"), { onStep: go });
}

/* Two-panel analogy: specialist (traditional ML) vs generalist (AI engineering). */
function drawAnalogy(root) {
  const person = (g, x, y, s, fill) => {
    g.append("circle").attr("cx", x).attr("cy", y - 34 * s).attr("r", 17 * s).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("path")
      .attr("d", `M${x - 32 * s},${y + 30 * s} C ${x - 32 * s},${y - 12 * s} ${x + 32 * s},${y - 12 * s} ${x + 32 * s},${y + 30 * s} Z`)
      .attr("fill", fill)
      .attr("stroke", C.ink)
      .attr("stroke-width", 2.5);
  };
  const box = (g, x, y, w, h, title, sub, fill = C.white) => {
    g.append("rect").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("text").attr("class", "viz-label").attr("x", x + w / 2).attr("y", y + (sub ? 20 : h / 2 + 4)).attr("text-anchor", "middle").style("font-size", "11.5px").text(title);
    if (sub) g.append("text").attr("class", "viz-text").attr("x", x + w / 2).attr("y", y + 37).attr("text-anchor", "middle").style("font-size", "12px").text(sub);
  };
  const arrow = (g, d) => g.append("path").attr("d", d).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", "url(#st-arrow)");

  // panel frames
  [[24, "traditional ML", "hire and train a specialist from school"], [362, "AI engineering", "hire a brilliant generalist, then brief them"]].forEach(([x, t, sub]) => {
    root.append("rect").attr("x", x).attr("y", 24).attr("width", 314).attr("height", 612).attr("fill", "rgba(255,255,255,0.85)").attr("stroke", C.ink).attr("stroke-width", 3);
    root.append("text").attr("class", "viz-label").attr("x", x + 16).attr("y", 54).style("font-size", "15px").text(t);
    root.append("text").attr("class", "viz-text").attr("x", x + 16).attr("y", 76).style("font-size", "13px").text(sub);
  });

  // ---- left: specialist ----
  const L = root.append("g");
  box(L, 60, 104, 242, 50, "your labelled data", "collected for one task", C.peach);
  arrow(L, "M181,158V190");
  box(L, 60, 196, 242, 50, "train from scratch", "features, architecture", C.magenta);
  arrow(L, "M181,250V296");
  person(L, 181, 352, 1.15, C.white);
  // mortarboard
  L.append("path").attr("d", "M151,300 L181,288 L211,300 L181,312 Z").attr("fill", C.ink);
  L.append("line").attr("x1", 205).attr("y1", 302).attr("x2", 205).attr("y2", 318).attr("stroke", C.ink).attr("stroke-width", 2);
  L.append("text").attr("class", "viz-label").attr("x", 181).attr("y", 412).attr("text-anchor", "middle").style("font-size", "12px").text("the specialist");
  arrow(L, "M181,422V456");
  box(L, 90, 462, 182, 40, "one task", null, C.banana);
  L.append("text").attr("class", "viz-text").attr("x", 181).attr("y", 540).attr("text-anchor", "middle").style("font-size", "13px").text("Great at the job it was trained for.");
  L.append("text").attr("class", "viz-text").attr("x", 181).attr("y", 560).attr("text-anchor", "middle").style("font-size", "13px").text("A new job means training again.");

  // ---- right: generalist ----
  const R = root.append("g");
  person(R, 519, 214, 1.35, C.pink);
  // star badge
  R.append("path").attr("d", d3.symbol(d3.symbolStar, 260)()).attr("transform", "translate(519,232)").attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 1.5);
  R.append("text").attr("class", "viz-label").attr("x", 519).attr("y", 118).attr("text-anchor", "middle").style("font-size", "12px").text("the generalist");
  R.append("text").attr("class", "viz-mono").attr("x", 519).attr("y", 134).attr("text-anchor", "middle").style("font-size", "11px").attr("opacity", 0.7).text("(a foundation model)");
  const items = [
    ["instructions", "prompts"],
    ["reference docs", "context · RAG"],
    ["tools", "agents"],
    ["feedback", "evals"],
  ];
  items.forEach(([t, s], i) => {
    const x = 380 + (i % 2) * 142;
    const y = 330 + Math.floor(i / 2) * 64;
    box(R, x, y, 132, 50, t, s, C.white);
  });
  arrow(R, "M451,326 C 451,296 480,290 496,266");
  arrow(R, "M593,326 C 593,296 558,290 542,266");
  arrow(R, "M519,462V490");
  box(R, 412, 496, 214, 40, "many tasks", null, C.banana);
  R.append("text").attr("class", "viz-text").attr("x", 519).attr("y", 572).attr("text-anchor", "middle").style("font-size", "13px").text("Already capable. Your job is the");
  R.append("text").attr("class", "viz-text").attr("x", 519).attr("y", 592).attr("text-anchor", "middle").style("font-size", "13px").text("briefing, the tools and the checking.");
}
