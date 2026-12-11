// The vocabulary of agent evals as one nested diagram. Hover, tap or tab to a
// part to read its one-line definition. Terms follow Anthropic's agent-evals guide.
import { svgIn, C } from "../shared/js/viz.js";
import { arrows } from "./util.js";

const W = 1100;
const H = 500;

const DEFS = {
  evalHarness: ["Evaluation harness", "The infrastructure that runs evals end to end: builds a clean environment per trial, runs trials in parallel with timeouts and budgets, stores transcripts, applies graders and writes the report."],
  suite: ["Suite", "A collection of tasks that measures one capability or behaviour, such as refunds or multi-file code edits."],
  task: ["Task", "One test: an input, a starting state and a success check, plus any forbidden actions and a budget."],
  trial: ["Trial", "One attempt at a task. Agents are non-deterministic, so every task is run as several trials."],
  env: ["Environment", "The world the agent acts on (database, files, browser), rebuilt from scratch for every trial so trials cannot leak into each other."],
  agentHarness: ["Agent harness", "Also called the scaffold: the code that turns a model into an agent. The loop, tool definitions, system prompt, context management, guardrails and stop rules."],
  model: ["Model", "The LLM that makes each decision. It is only ever scored together with its harness: change either and the score can move."],
  tools: ["Tools", "Functions the agent can call. Their results flow back into the transcript; their side effects change the environment."],
  transcript: ["Transcript", "Also called the trace or trajectory: the complete record of a trial. Every message, tool call, argument, result and the final reply."],
  outcome: ["Outcome", "The final state of the environment when the trial ends: is there a refund, do the tests pass, is the ticket closed?"],
  graders: ["Grader", "Logic that scores one aspect of a trial: code checks, an LLM judge with a rubric, or a person."],
  report: ["Report", "Grades rolled up over trials and tasks: pass rate with its interval, pass^k, and steps, cost and time per task, tagged with the model and harness versions."],
};

export function mountVocab() {
  const svg = svgIn("#vocab-viz", W, H, { label: "The vocabulary of agent evaluation as one diagram" });
  const arrow = arrows(svg, "vo");
  const info = document.querySelector("#vocab-info");
  const parts = {};
  let selected = null;

  const part = (key, bbox) => {
    const g = svg
      .append("g")
      .attr("class", "ae-part")
      .attr("tabindex", 0)
      .attr("role", "button")
      .attr("aria-label", `${DEFS[key][0]}: show definition`);
    g.on("mouseenter", () => select(key))
      .on("click", (ev) => {
        ev.stopPropagation();
        select(key);
      })
      .on("focus", () => select(key))
      .on("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          select(key);
        }
      });
    parts[key] = { g, bbox };
    return g;
  };
  const rect = (g, x, y, w, h, fill, sw = 2.5, dash = null) =>
    g.append("rect").attr("class", "ae-hit").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", sw).attr("stroke-dasharray", dash);
  const label = (g, x, y, t, size = 11, anchor = "start") =>
    g.append("text").attr("class", "viz-label").attr("x", x).attr("y", y).attr("text-anchor", anchor).style("font-size", `${size}px`).text(t);
  const text = (g, x, y, t, size = 12, cls = "viz-text") => g.append("text").attr("class", cls).attr("x", x).attr("y", y).style("font-size", `${size}px`).text(t);

  /* ---------- evaluation harness (outer) ---------- */
  const eh = part("evalHarness", [12, 12, 1076, 476]);
  rect(eh, 14, 14, 1072, 472, "rgba(255,255,255,0)", 2.5, "10 6");
  eh.append("rect").attr("x", 26).attr("y", 2).attr("width", 214).attr("height", 24).attr("fill", C.ink);
  eh.append("text").attr("class", "viz-label").attr("x", 36).attr("y", 19).style("font-size", "12px").attr("fill", C.white).style("fill", C.white).text("evaluation harness");

  /* ---------- suite + tasks ---------- */
  const su = part("suite", [38, 56, 196, 412]);
  rect(su, 40, 58, 192, 408, C.white);
  label(su, 54, 82, "suite: refunds", 11.5);
  const TASKS = ["refund-damaged-017", "refund-late-003", "refund-partial-011", "refund-dup-charge-021", "refund-injection-002"];
  TASKS.forEach((t, i) => {
    if (i === 0) return;
    const y = 98 + i * 58;
    su.append("rect").attr("x", 54).attr("y", y).attr("width", 164).attr("height", 44).attr("fill", C.paper).attr("stroke", C.ink).attr("stroke-width", 1.5);
    text(su, 64, y + 27, t, 11, "viz-mono");
  });
  text(su, 54, 446, "+ 23 more tasks", 11.5).style("opacity", 0.7);
  const tk = part("task", [52, 96, 168, 48]);
  rect(tk, 54, 98, 164, 44, C.peach, 2.5);
  text(tk, 64, 125, TASKS[0], 11, "viz-mono").style("font-weight", 700);

  svg.append("line").attr("x1", 218).attr("y1", 120).attr("x2", 262).attr("y2", 120).attr("stroke", C.ink).attr("stroke-width", 2.2).attr("marker-end", arrow("ink")).style("pointer-events", "none");

  /* ---------- trials (stacked) ---------- */
  [2, 1].forEach((k) => {
    svg.append("rect").attr("x", 270 + k * 10).attr("y", 72 - k * 10).attr("width", 440).attr("height", 330).attr("fill", C.paper).attr("stroke", C.ink).attr("stroke-width", 1.5).style("pointer-events", "none");
  });
  const tr = part("trial", [268, 70, 444, 334]);
  rect(tr, 270, 72, 440, 330, C.white);
  label(tr, 284, 94, "trial 1 of 5", 11.5);
  text(tr, 640, 94, "seed 1", 11, "viz-mono").style("opacity", 0.7);

  const en = part("env", [284, 106, 412, 284]);
  rect(en, 286, 108, 408, 280, "rgba(124,232,244,0.16)", 2);
  label(en, 298, 128, "environment · fresh every trial", 10.5);
  // data store inside the environment
  en.append("path").attr("d", "M592,300 v52 a46,10 0 0 0 92,0 v-52").attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  en.append("ellipse").attr("cx", 638).attr("cy", 300).attr("rx", 46).attr("ry", 10).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 2);
  text(en, 638, 334, "orders,", 11, "viz-mono").attr("text-anchor", "middle");
  text(en, 638, 350, "refunds", 11, "viz-mono").attr("text-anchor", "middle");

  const ah = part("agentHarness", [298, 140, 264, 238]);
  rect(ah, 300, 142, 260, 234, "rgba(244,110,187,0.12)", 2.5);
  label(ah, 312, 162, "agent harness (scaffold)", 10.5);
  ["loop · system prompt", "tool definitions", "context management", "guardrails · stop rules"].forEach((t, i) => text(ah, 314, 278 + i * 22, t, 12));

  const mo = part("model", [348, 180, 164, 62]);
  rect(mo, 350, 182, 160, 58, C.magenta, 2.5);
  label(mo, 430, 216, "model", 14, "middle");

  const to = part("tools", [580, 140, 108, 134]);
  rect(to, 582, 142, 104, 130, C.white, 2);
  label(to, 594, 162, "tools", 10.5);
  ["lookup_order", "issue_refund", "send_email"].forEach((t, i) => {
    to.append("rect").attr("x", 592).attr("y", 172 + i * 32).attr("width", 84).attr("height", 24).attr("fill", C.paper).attr("stroke", C.ink).attr("stroke-width", 1.2);
    text(to, 597, 188 + i * 32, t, 10, "viz-mono");
  });
  svg.append("line").attr("x1", 510).attr("y1", 212).attr("x2", 578).attr("y2", 212).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow("ink")).style("pointer-events", "none");
  svg.append("line").attr("x1", 634).attr("y1", 272).attr("x2", 634).attr("y2", 286).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow("ink")).style("pointer-events", "none");

  /* ---------- outputs of a trial ---------- */
  const ts = part("transcript", [744, 84, 150, 134]);
  rect(ts, 746, 86, 146, 130, C.white);
  label(ts, 758, 108, "transcript", 11);
  ["user: B-2207 broke…", "→ lookup_order(…)", "← {total: 64.00}", "→ issue_refund(…)", "reply: Refunded £64"].forEach((t, i) => text(ts, 758, 130 + i * 18, t, 10, "viz-mono"));

  const oc = part("outcome", [744, 262, 150, 104]);
  rect(oc, 746, 264, 146, 100, C.white);
  label(oc, 758, 286, "outcome", 11);
  text(oc, 758, 310, "end state:", 11);
  text(oc, 758, 330, "refunds +1 row", 11, "viz-mono").style("font-weight", 700);
  text(oc, 758, 348, "B-2207 · £64.00", 11, "viz-mono");

  [
    [710, 150, 742, 150],
    [694, 314, 742, 314],
  ].forEach(([x1, y1, x2, y2]) => svg.append("line").attr("x1", x1).attr("y1", y1).attr("x2", x2).attr("y2", y2).attr("stroke", C.ink).attr("stroke-width", 2.2).attr("marker-end", arrow("ink")).style("pointer-events", "none"));

  /* ---------- graders + report ---------- */
  const gr = part("graders", [924, 56, 148, 214]);
  rect(gr, 926, 58, 144, 210, C.white);
  label(gr, 938, 80, "graders", 11);
  [
    ["code", C.mint, "state + rules"],
    ["model", C.banana, "rubric judge"],
    ["human", C.peach, "a sample"],
  ].forEach(([t, f, sub], i) => {
    const y = 92 + i * 58;
    gr.append("rect").attr("x", 938).attr("y", y).attr("width", 120).attr("height", 48).attr("fill", f).attr("stroke", C.ink).attr("stroke-width", 1.5);
    label(gr, 948, y + 20, t, 10.5);
    text(gr, 948, y + 38, sub, 11);
  });
  [
    [892, 150, 922, 150],
    [892, 300, 922, 240],
  ].forEach(([x1, y1, x2, y2]) => svg.append("line").attr("x1", x1).attr("y1", y1).attr("x2", x2).attr("y2", y2).attr("stroke", C.ink).attr("stroke-width", 2.2).attr("marker-end", arrow("ink")).style("pointer-events", "none"));

  const rp = part("report", [924, 296, 148, 172]);
  rect(rp, 926, 298, 144, 168, C.white);
  label(rp, 938, 320, "report", 11);
  [
    ["pass rate", 0.71],
    ["pass^5", 0.38],
    ["cost / task", 0.42],
  ].forEach(([t, v], i) => {
    const y = 334 + i * 40;
    text(rp, 938, y + 10, t, 11);
    rp.append("rect").attr("x", 938).attr("y", y + 16).attr("width", 118).attr("height", 12).attr("fill", C.paper).attr("stroke", C.ink).attr("stroke-width", 1);
    rp.append("rect").attr("x", 938).attr("y", y + 16).attr("width", 118 * v).attr("height", 12).attr("fill", i === 2 ? C.stone : C.mint).attr("stroke", C.ink).attr("stroke-width", 1);
  });
  svg.append("line").attr("x1", 998).attr("y1", 268).attr("x2", 998).attr("y2", 294).attr("stroke", C.ink).attr("stroke-width", 2.2).attr("marker-end", arrow("ink")).style("pointer-events", "none");

  // ×5 trials note
  svg.append("text").attr("class", "viz-label").attr("x", 490).attr("y", 426).attr("text-anchor", "middle").style("font-size", "11px").text("× 5 trials per task, × every task in the suite");
  svg.append("text").attr("class", "viz-text").attr("x", 1072).attr("y", 478).attr("text-anchor", "end").style("font-size", "11px").style("font-style", "italic").style("opacity", 0.6).text("illustrative");

  /* ---------- selection ---------- */
  const hl = svg.append("rect").attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 4.5).style("pointer-events", "none");

  function select(key) {
    if (selected === key) return;
    selected = key;
    const [x, y, w, h] = parts[key].bbox;
    hl.interrupt("hl")
      .transition("hl")
      .duration(250)
      .attr("x", x - 3)
      .attr("y", y - 3)
      .attr("width", w + 6)
      .attr("height", h + 6);
    const [name, def] = DEFS[key];
    info.innerHTML = `<b>${name}</b><span>${def}</span>`;
  }

  // Inner parts must sit above outer ones for hit-testing; they were drawn in that order.
  hl.raise();
  select("task");
}
