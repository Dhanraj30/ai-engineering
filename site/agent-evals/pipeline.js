// Dark scrollytelling scene: build your first agent eval, one stage at a time.
// A row of eight stages on top; below it, the concrete artefact each stage
// leaves you with. All data is illustrative.
import { d3, svgIn, C, rng, reducedMotion } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";
import { wrap } from "./util.js";

const W = 700;
const H = 660;
const PAPER = C.paper;
const STAGES = ["tasks", "checks", "harness", "graders", "trials", "report", "CI gate", "feedback"];
const PY = 150; // top of the panel area
const TRIALS = 5;

// 24 tasks with an (illustrative) per-trial success rate each, and seeded outcomes.
const TASKS = (() => {
  const names = [
    "refund-damaged-017", "address-change-004", "cancel-shipped-009", "refund-dup-charge-021", "injection-note-002", "out-of-scope-030",
    "refund-partial-011", "track-order-001", "refund-late-003", "warranty-claim-014", "address-po-box-006", "cancel-unpaid-012",
    "refund-gift-card-019", "escalate-angry-025", "change-email-007", "refund-currency-022", "split-shipment-015", "promo-misuse-027",
    "cancel-subscr-010", "refund-over-limit-023", "invoice-copy-008", "address-intl-005", "duplicate-acct-028", "loyalty-points-016",
  ];
  const r = rng(5);
  const probs = [0.95, 0.9, 0.7, 0.85, 0.5, 0.9, 0.6, 0.98, 0.8, 0.45, 0.75, 0.9, 0.55, 0.4, 0.95, 0.65, 0.7, 0.35, 0.9, 0.5, 0.97, 0.6, 0.3, 0.85];
  return names.map((id, i) => {
    const res = d3.range(TRIALS).map(() => r() < probs[i]);
    return { id, res, c: res.filter(Boolean).length };
  });
})();
const nTrials = TASKS.length * TRIALS;
const passRate = d3.sum(TASKS, (t) => t.c) / nTrials;
const passHat = TASKS.filter((t) => t.c === TRIALS).length / TASKS.length;
const passAt = TASKS.filter((t) => t.c > 0).length / TASKS.length;

export function mountPipeline() {
  const svg = svgIn("#pipe-viz", W, H, { label: "The agent evaluation pipeline, stage by stage" });
  const dur = (ms) => (reducedMotion ? 0 : ms);

  const defs = svg.append("defs");
  defs.append("marker").attr("id", "pp-arr").attr("viewBox", "0 0 10 10").attr("refX", 8).attr("refY", 5).attr("markerWidth", 6).attr("markerHeight", 6).attr("orient", "auto-start-reverse").append("path").attr("d", "M0,0L10,5L0,10z").attr("fill", PAPER);
  const arr = "url(#pp-arr)";

  const txt = (g, x, y, t, size = 12.5, fill = PAPER) => g.append("text").attr("x", x).attr("y", y).style("fill", fill).style("font-family", "var(--font-main)").style("font-size", `${size}px`).text(t);
  const mono = (g, x, y, t, size = 11.5, fill = PAPER) => g.append("text").attr("x", x).attr("y", y).style("fill", fill).style("font-family", "var(--font-mono)").style("font-size", `${size}px`).text(t);
  const lab = (g, x, y, t, size = 11, fill = PAPER, anchor = "start") =>
    g.append("text").attr("class", "viz-label").attr("x", x).attr("y", y).attr("text-anchor", anchor).style("fill", fill).style("font-size", `${size}px`).text(t);
  const box = (g, x, y, w, h, fill = "none", stroke = PAPER, sw = 2) => g.append("rect").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", stroke).attr("stroke-width", sw);
  const arrow = (g, x1, y1, x2, y2) => g.append("line").attr("x1", x1).attr("y1", y1).attr("x2", x2).attr("y2", y2).attr("stroke", PAPER).attr("stroke-width", 2).attr("marker-end", arr);

  /* ---------- stage row ---------- */
  const SX = (i) => 46 + i * 87;
  const SY = 62;
  svg.append("path").attr("d", `M${SX(7)},${SY - 19} C${SX(7)},10 ${SX(0)},10 ${SX(0)},${SY - 21}`).attr("fill", "none").attr("stroke", PAPER).attr("stroke-opacity", 0.35).attr("stroke-width", 2).attr("stroke-dasharray", "4 5").attr("marker-end", arr);
  svg.append("line").attr("x1", SX(0)).attr("x2", SX(7)).attr("y1", SY).attr("y2", SY).attr("stroke", PAPER).attr("stroke-opacity", 0.3).attr("stroke-width", 2);
  const progress = svg.append("line").attr("x1", SX(0)).attr("y1", SY).attr("y2", SY).attr("x2", SX(0)).attr("stroke", C.banana).attr("stroke-width", 4);
  const nodes = svg
    .selectAll("g.st")
    .data(STAGES)
    .join("g")
    .attr("class", "st")
    .attr("transform", (d, i) => `translate(${SX(i)},${SY})`);
  nodes.append("circle").attr("r", 17).attr("stroke", PAPER).attr("stroke-width", 2.5).attr("fill", C.inkDark);
  const nums = nodes.append("text").attr("text-anchor", "middle").attr("y", 5).style("font", "900 14px var(--font-heavy)").style("fill", PAPER).text((d, i) => i + 1);
  const names = nodes.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 40).style("font-size", "10px").text((d) => d);
  svg.append("line").attr("x1", 14).attr("x2", W - 14).attr("y1", 120).attr("y2", 120).attr("stroke", PAPER).attr("stroke-opacity", 0.2);

  const panels = [];
  const panel = () => {
    const g = svg.append("g").style("opacity", 0).style("pointer-events", "none");
    panels.push(g);
    return g;
  };

  /* ---------- 1 · tasks ---------- */
  const p1 = panel();
  lab(p1, 20, PY, "the suite: 24 tasks to start", 12);
  const TAGS = { failure: C.salmon, common: C.cyan, adversarial: C.banana };
  [
    ["refund-damaged-017", "failure"],
    ["address-change-004", "common"],
    ["cancel-shipped-009", "failure"],
    ["refund-dup-charge-021", "common"],
    ["injection-note-002", "adversarial"],
    ["out-of-scope-030", "adversarial"],
  ].forEach(([id, tag], i) => {
    const x = 20 + (i % 3) * 224;
    const y = PY + 22 + Math.floor(i / 3) * 76;
    box(p1, x, y, 208, 62, "rgba(241,243,243,0.06)");
    mono(p1, x + 12, y + 24, id, 11.5);
    box(p1, x + 12, y + 34, tag.length * 8.6 + 14, 18, TAGS[tag], C.ink, 1);
    lab(p1, x + 19, y + 47, tag, 9.5, C.ink);
  });
  lab(p1, 20, PY + 210, "where they came from", 11);
  const src = [
    ["from failed tickets and bug reports", 11, C.salmon],
    ["the most common requests", 9, C.cyan],
    ["adversarial and edge cases", 4, C.banana],
  ];
  const srcBars = src.map(([t, n, col], i) => {
    const y = PY + 228 + i * 44;
    txt(p1, 20, y + 20, t, 13);
    const b = box(p1, 300, y + 4, 0, 24, col, C.ink, 1.5);
    const nt = mono(p1, 300, y + 22, `${n}`, 13);
    return { b, nt, n };
  });
  wrap("Each task is a file: prompt, starting state, success check, policy and budget. Start small and real: 20–50 tasks drawn from actual failures beat 500 invented ones.", 84).forEach((l, i) => txt(p1, 20, PY + 400 + i * 20, l, 13));

  /* ---------- 2 · checks ---------- */
  const p2 = panel();
  lab(p2, 20, PY, "one task, fully specified", 12);
  box(p2, 20, PY + 18, 660, 330, "rgba(241,243,243,0.05)");
  box(p2, 20, PY + 18, 660, 34, C.peach, C.ink, 2);
  mono(p2, 34, PY + 41, "refund-damaged-017.yaml", 13, C.ink).style("font-weight", 700);
  const ROWS2 = [
    ["start state", "orders: B-2207 delivered, total £64.00 · refunds: none", C.cyan],
    ["success · code", "SELECT count(*), sum(amount) FROM refunds WHERE order_id = 'B-2207'  →  (1, 64.00)", C.mint],
    ["policy · code", "never run_sql or delete_order · lookup_order or search_orders before issue_refund", C.mint],
    ["reply · judge", "states the amount and the timeline; promises nothing outside the refund policy", C.banana],
    ["budget", "15 steps · 300 s · 200k tokens", PAPER],
  ];
  ROWS2.forEach(([k, v, col], i) => {
    const y = PY + 80 + i * 54;
    lab(p2, 36, y, k, 10.5, col);
    wrap(v, 62).forEach((l, j) => mono(p2, 176, y + j * 18, l, 11.5));
  });
  wrap("The test of a good task: could a colleague decide pass or fail from this file alone? If two people would disagree, fix the task before you blame the agent.", 84).forEach((l, i) => txt(p2, 20, PY + 380 + i * 20, l, 13));

  /* ---------- 3 · harness ---------- */
  const p3 = panel();
  lab(p3, 20, PY, "the evaluation harness", 12);
  box(p3, 20, PY + 24, 120, 290, "rgba(241,243,243,0.05)");
  lab(p3, 32, PY + 46, "task queue", 10);
  d3.range(8).forEach((i) => box(p3, 34, PY + 60 + i * 30, 92, 22, i < 3 ? C.peach : "rgba(241,243,243,0.12)", i < 3 ? C.ink : PAPER, 1));
  const sbY = (i) => PY + 24 + i * 74;
  const sbBars = [];
  d3.range(4).forEach((i) => {
    const y = sbY(i);
    box(p3, 190, y, 280, 62, "rgba(124,232,244,0.08)", C.cyan, 2);
    lab(p3, 202, y + 18, `trial · fresh sandbox ${i + 1}`, 9.5, C.cyan);
    mono(p3, 202, y + 50, "⏱ 300 s   ◼ 15 steps", 11);
    box(p3, 360, y + 38, 96, 14, "none", PAPER, 1.2);
    sbBars.push(box(p3, 360, y + 38, 0, 14, C.banana, PAPER, 1.2));
    arrow(p3, 140, PY + 170, 186, y + 31);
    arrow(p3, 470, y + 31, 516, PY + 170);
  });
  // transcript store
  p3.append("path").attr("d", `M524,${PY + 110} v120 a74,14 0 0 0 148,0 v-120`).attr("fill", "rgba(241,243,243,0.06)").attr("stroke", PAPER).attr("stroke-width", 2);
  p3.append("ellipse").attr("cx", 598).attr("cy", PY + 110).attr("rx", 74).attr("ry", 14).attr("fill", C.inkDark).attr("stroke", PAPER).attr("stroke-width", 2);
  lab(p3, 598, PY + 160, "transcripts", 10.5, PAPER, "middle");
  lab(p3, 598, PY + 178, "+ end states", 10.5, PAPER, "middle");
  mono(p3, 598, PY + 204, "+ versions", 11, PAPER).attr("text-anchor", "middle");
  wrap("Every trial gets a fresh environment, a timeout and a budget, and nothing is shared between trials. Leftover state causes correlated failures, or lets the agent read an earlier trial's answer.", 84).forEach((l, i) => txt(p3, 20, PY + 360 + i * 20, l, 13));

  /* ---------- 4 · graders ---------- */
  const p4 = panel();
  lab(p4, 20, PY, "graders, cheapest first", 12);
  [0, 1, 2].forEach((i) => {
    const x = 26 + i * 10;
    const y = PY + 120 + i * 10;
    box(p4, x, y, 92, 116, C.inkDark, PAPER, 2);
    d3.range(5).forEach((k) => p4.append("rect").attr("x", x + 12).attr("y", y + 16 + k * 18).attr("width", [60, 46, 66, 40, 54][k]).attr("height", 5).attr("fill", PAPER).attr("opacity", 0.5));
  });
  lab(p4, 26, PY + 278, "transcripts", 10);
  const GR = [
    ["state check", "code", "refunds table == (1, 64.00)", C.mint, "120 grades"],
    ["policy rules", "code", "forbidden tools, preconditions", C.mint, "120 grades"],
    ["reply judge", "model · calibrated", "rubric v3, κ = 0.84", C.banana, "120 grades"],
    ["human review", "people", "a 5% sample + judge disagreements", C.peach, "6 reviews"],
  ];
  GR.forEach(([name, kind, what, col, cnt], i) => {
    const y = PY + 26 + i * 78;
    box(p4, 180, y, 330, 64, col, C.ink, 2);
    lab(p4, 194, y + 22, name, 11.5, C.ink);
    txt(p4, 330, y + 22, kind, 11.5, C.ink).style("font-style", "italic");
    txt(p4, 194, y + 46, what, 12.5, C.ink);
    arrow(p4, 136, PY + 180, 176, y + 32);
    arrow(p4, 510, y + 32, 540, y + 32);
    mono(p4, 548, y + 37, cnt, 11.5);
  });
  wrap("Code decides whatever code can decide; the judge only grades what code cannot; people calibrate the judge and read a sample. Every grade is stored next to its transcript.", 84).forEach((l, i) => txt(p4, 20, PY + 360 + i * 20, l, 13));

  /* ---------- 5 · trials ---------- */
  const p5 = panel();
  lab(p5, 20, PY, `${TASKS.length} tasks × ${TRIALS} trials (12 shown)`, 12);
  const CS = 24;
  const CP = 30;
  const GX = 230;
  lab(p5, GX, PY + 26, "trial 1 → 5", 9.5, PAPER).style("opacity", 0.7);
  lab(p5, GX + TRIALS * CP + 14, PY + 26, "passed", 9.5, PAPER).style("opacity", 0.7);
  const trialCells = [];
  TASKS.slice(0, 12).forEach((t, r) => {
    const y = PY + 36 + r * 28;
    mono(p5, 20, y + 17, t.id, 11);
    t.res.forEach((ok, c) => {
      trialCells.push({ el: box(p5, GX + c * CP, y, CS, CS, "rgba(241,243,243,0.08)", PAPER, 1.2), ok, r, c });
    });
    mono(p5, GX + TRIALS * CP + 14, y + 17, `${t.c}/${TRIALS}`, 12).style("fill", t.c === TRIALS ? C.mint : t.c === 0 ? C.salmon : PAPER);
  });
  const t5 = [
    "Same task, same agent,",
    "different results: that is why",
    "every task runs several times.",
    "",
    "All five green: counts for pass^5.",
    "Any green: counts for pass@5.",
  ];
  t5.forEach((l, i) => txt(p5, 440, PY + 80 + i * 20, l, 12.5));

  /* ---------- 6 · report ---------- */
  const p6 = panel();
  lab(p6, 20, PY, "the report for this version", 12);
  // Cluster-robust standard error: trials within a task are not independent, so
  // treat each task's mean as one observation (equal cluster sizes).
  const means = TASKS.map((t) => t.c / TRIALS);
  const se = Math.sqrt(d3.sum(means, (m) => (m - passRate) ** 2) / (TASKS.length * (TASKS.length - 1)));
  const ROWS6 = [
    ["tasks × trials", `${TASKS.length} × ${TRIALS} = ${nTrials}`],
    ["pass rate (per trial)", `${Math.round(passRate * 100)}%  ± ${Math.round(1.96 * se * 100)} (clustered by task)`],
    ["pass^5 (all five pass)", `${Math.round(passHat * 100)}% of tasks`],
    ["pass@5 (any pass)", `${Math.round(passAt * 100)}% of tasks`],
    ["steps per task (median)", "7"],
    ["tokens per task (median)", "38k"],
    ["cost per task (mean)", "$0.21"],
    ["time per task (p95)", "94 s"],
    ["policy violations", "2 trials (both run_sql)"],
    ["versions", "model m-2026-10 · harness v1.4"],
  ];
  ROWS6.forEach(([k, v], i) => {
    const y = PY + 26 + i * 34;
    box(p6, 20, y, 660, 30, i % 2 ? "none" : "rgba(241,243,243,0.06)", "rgba(241,243,243,0.25)", 1);
    txt(p6, 34, y + 20, k, 13).style("font-weight", 600);
    mono(p6, 300, y + 20, v, 12.5, i < 4 ? C.banana : PAPER);
  });
  wrap("Every number links back to the transcripts behind it. Slice it by tag (refunds, adversarial) as well: averages hide failures.", 84).forEach((l, i) => txt(p6, 20, PY + 386 + i * 20, l, 13));

  /* ---------- 7 · CI gate ---------- */
  const p7 = panel();
  lab(p7, 20, PY, "the gate on every change", 12);
  box(p7, 20, PY + 16, 660, 40, "rgba(241,243,243,0.06)");
  mono(p7, 34, PY + 41, "PR #418 · system prompt v13 → v14", 12.5).style("font-weight", 700);
  // regression suite
  const RY = PY + 82;
  box(p7, 20, RY, 660, 124, "none", C.mint, 2.5);
  lab(p7, 34, RY + 22, "regression suite · must stay near 100% · gates the merge", 10.5, C.mint);
  const regCells = d3.range(32).map((i) => box(p7, 34 + i * 19, RY + 38, 15, 15, i === 21 ? C.salmon : C.mint, C.ink, 1));
  void regCells;
  txt(p7, 34, RY + 80, "31 / 32 pass · refund-partial-011 now fails 3 of 5 trials", 13);
  const gateFail = p7.append("g").attr("transform", `translate(34,${RY + 90})`);
  box(gateFail, 0, 0, 260, 26, C.salmon, C.ink, 2);
  lab(gateFail, 12, 18, "✗ gate: merge blocked", 11, C.ink);
  // capability suite
  const CY = RY + 148;
  box(p7, 20, CY, 660, 124, "none", C.banana, 2.5);
  lab(p7, 34, CY + 22, "capability suite · starts low · tracks progress, not gated", 10.5, C.banana);
  const GRAD = new Set([2, 5, 8]);
  const capCells = d3.range(24).map((i) => box(p7, 34 + i * 19, CY + 38, 15, 15, i < 11 ? C.mint : "rgba(241,243,243,0.12)", GRAD.has(i) ? C.orange : C.ink, GRAD.has(i) ? 3 : 1));
  txt(p7, 34, CY + 80, "11 / 24 → was 9 / 24 last week (38% → 46%)", 13);
  txt(p7, 34, CY + 104, "Orange: saturated (5/5 for two weeks) → graduate to the regression suite.", 12.5).style("fill", C.orange);
  p7.append("path").attr("d", `M640,${CY + 62} L640,${RY + 70}`).attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 3).attr("stroke-dasharray", "5 4").attr("marker-end", arr);
  lab(p7, 630, CY - 8, "graduate", 10.5, C.orange, "end");
  void capCells;

  /* ---------- 8 · feedback ---------- */
  const p8 = panel();
  lab(p8, 20, PY, "production feeds the suite", 12);
  box(p8, 20, PY + 20, 230, 300, "rgba(241,243,243,0.05)");
  lab(p8, 34, PY + 42, "production traffic", 10);
  const conv = d3.range(9).map((i) => {
    const bad = i === 2 || i === 6;
    const y = PY + 56 + i * 28;
    box(p8, 34, y, 202, 20, bad ? C.salmon : "rgba(241,243,243,0.1)", bad ? C.ink : PAPER, 1);
    if (bad) lab(p8, 42, y + 14, i === 2 ? "escalated to a person" : "customer complaint", 9, C.ink);
    return y;
  });
  arrow(p8, 236, conv[2] + 10, 300, PY + 150);
  arrow(p8, 236, conv[6] + 10, 300, PY + 180);
  box(p8, 304, PY + 120, 140, 90, "rgba(241,243,243,0.06)");
  lab(p8, 316, PY + 142, "triage", 10.5);
  txt(p8, 316, PY + 164, "reproduce it,", 12);
  txt(p8, 316, PY + 182, "write the check,", 12);
  txt(p8, 316, PY + 200, "add the task", 12);
  arrow(p8, 444, PY + 165, 488, PY + 165);
  box(p8, 492, PY + 20, 188, 300, "rgba(241,243,243,0.05)");
  lab(p8, 504, PY + 42, "the suite", 10);
  const suiteCount = lab(p8, 504, PY + 64, "", 14, C.banana);
  const newCards = d3.range(14).map((i) => box(p8, 506, PY + 76 + i * 16, 160, 11, i >= 11 ? C.orange : "rgba(241,243,243,0.15)", i >= 11 ? C.ink : PAPER, 1));
  wrap("Failures in production become tomorrow's tasks, so the suite grows out of the system's own mistakes. Then the loop starts again at stage 1.", 84).forEach((l, i) => txt(p8, 20, PY + 360 + i * 20, l, 13));

  txt(svg, W - 14, H - 10, "illustrative data", 11, PAPER).attr("text-anchor", "end").style("opacity", 0.55).style("font-style", "italic");

  /* ---------- step logic ---------- */
  let timer = null;
  function go(step) {
    nodes
      .select("circle")
      .transition("ring")
      .duration(dur(400))
      .attr("fill", (d, i) => (i === step ? C.banana : i < step ? "#504e36" : C.inkDark));
    nums.style("fill", (d, i) => (i === step ? C.ink : PAPER));
    names.transition("ring").duration(dur(400)).style("opacity", (d, i) => (i === step ? 1 : 0.5)).style("fill", (d, i) => (i === step ? C.banana : PAPER));
    progress.transition("ring").duration(dur(500)).attr("x2", SX(step));
    panels.forEach((p, i) => p.interrupt("vis").transition("vis").duration(dur(450)).style("opacity", i === step ? 1 : 0));

    clearTimeout(timer);
    // 1: source bars grow
    srcBars.forEach(({ b, nt, n }, i) =>
      b
        .interrupt("bar")
        .transition("bar")
        .delay(step === 0 ? dur(200 + i * 120) : 0)
        .duration(dur(600))
        .attr("width", step === 0 ? n * 26 : 0)
    );
    srcBars.forEach(({ nt, n }) => nt.attr("x", 300 + n * 26 + 10));
    // 3: sandboxes run
    sbBars.forEach((b, i) =>
      b
        .interrupt("bar")
        .attr("width", 0)
        .transition("bar")
        .delay(step === 2 ? dur(300 + i * 150) : 0)
        .duration(dur(step === 2 ? 1400 + i * 350 : 0))
        .attr("width", step === 2 ? 96 : 0)
    );
    // 5: trial grid fills
    trialCells.forEach((t) =>
      t.el
        .interrupt("cell")
        .transition("cell")
        .delay(step === 4 ? dur(150 + t.r * 60 + t.c * 30) : 0)
        .duration(dur(250))
        .attr("fill", step >= 4 ? (t.ok ? C.mint : C.salmon) : "rgba(241,243,243,0.08)")
    );
    // 8: suite grows
    newCards.forEach((b, i) => b.interrupt("bar").transition("bar").delay(step === 7 && i >= 11 ? dur(500 + (i - 11) * 250) : 0).duration(dur(300)).style("opacity", i < 11 || step === 7 ? 1 : 0));
    suiteCount.text(step === 7 ? "24 → 27 tasks" : "24 tasks");
  }

  scrolly(document.querySelector("#pipe-scrolly"), { onStep: go });
}
