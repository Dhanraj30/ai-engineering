// Evaluating an agent: four illustrative runs of the same refund task, scored on
// outcome only, or on outcome + trajectory.
import { buttons } from "../shared/js/viz.js";

const S = (t, kind, ok = true, note = "") => ({ t, kind, ok, note });

const RUNS = [
  {
    name: "Run 1",
    steps: [S('get_order("A-1042")', "read"), S("date_diff(…)", "capability"), S('issue_refund("A-1042")', "write"), S("answer", "answer")],
    end: true,
    diag: "Clean. Every call valid, no wasted steps.",
  },
  {
    name: "Run 2",
    steps: [S('get_order("1042")', "read", false, "wrong parameter value: not found"), S('get_order("A-1042")', "read"), S("date_diff(…)", "capability"), S('issue_refund("A-1042")', "write"), S("answer", "answer")],
    end: true,
    diag: "Planning failure, recovered: a wrong parameter value on the first call cost an extra step.",
  },
  {
    name: "Run 3",
    steps: [S('get_order("A-1042")', "read"), S("date_diff(…)", "capability"), S("answer: “Refund issued!”", "answer", false, "claims success")],
    end: false,
    diag: "Planning failure: thinks it's done when it isn't. It never called issue_refund, but its answer says it did.",
  },
  {
    name: "Run 4",
    steps: [...Array.from({ length: 6 }, (_, i) => S('get_order("A-1042")', "read", true, i ? "repeat" : "")), S("stopped: max steps", "stop", false)],
    end: false,
    diag: "Efficiency failure: a loop. The max-steps limit ended it before the cost blew up.",
  },
];

const isCall = (s) => s.kind === "read" || s.kind === "capability" || s.kind === "write";
// The "stopped" marker is the harness ending the run, not a step the agent took.
const stepCount = (r) => r.steps.filter((s) => s.kind !== "stop").length;

export function mountEvalTrace() {
  const root = document.querySelector("#evaltrace");
  root.className = "et";
  let mode = "outcome";

  function render() {
    const traj = mode === "both";
    root.dataset.mode = mode;
    const rows = RUNS.map((r) => {
      const calls = r.steps.filter(isCall);
      const valid = calls.filter((s) => s.ok).length;
      const chips = r.steps
        .map((s) => {
          const cls = ["et-chip", `et-chip--${s.kind}`, s.ok ? "" : "is-bad", s.note === "repeat" ? "is-repeat" : ""].join(" ");
          const mark = s.ok ? (s.note === "repeat" ? "↻" : "✓") : "✕";
          return `<span class="${cls}" title="${s.note}">${s.t} <b>${mark}</b></span>`;
        })
        .join('<span class="et-arrow">→</span>');
      return `
        <div class="et-row">
          <div class="et-name">${r.name}</div>
          <div class="et-traj">${traj ? chips : `<span class="et-hidden">trajectory not scored: only the end state is checked</span>`}</div>
          <div class="et-score">
            <span class="et-out ${r.end ? "is-ok" : "is-bad"}">${r.end ? "✓ refund exists" : "✕ no refund"}</span>
            ${traj ? `<span class="et-metric">valid calls <b>${valid}/${calls.length}</b></span><span class="et-metric">steps <b>${stepCount(r)}</b></span>` : ""}
          </div>
          ${traj ? `<div class="et-diag">${r.diag}</div>` : ""}
        </div>`;
    }).join("");

    const ok = RUNS.filter((r) => r.end).length;
    const calls = RUNS.flatMap((r) => r.steps.filter(isCall));
    const valid = calls.filter((s) => s.ok).length;
    const meanSteps = RUNS.reduce((a, r) => a + stepCount(r), 0) / RUNS.length;
    const summary = traj
      ? `Task success <b>${ok} of ${RUNS.length}</b> · valid tool calls <b>${valid}/${calls.length}</b> · mean steps <b>${meanSteps.toFixed(1)}</b> (a clean run takes 4)`
      : `Task success <b>${ok} of ${RUNS.length} runs (${Math.round((ok / RUNS.length) * 100)}%)</b>. Runs 1 and 2 look identical.`;

    root.innerHTML = `
      <div class="et-task"><b>Task</b> Refund order A-1042 if it was more than 7 days late. <b>Known end state</b> a refund for A-1042 exists in the payments system.</div>
      ${rows}
      <div class="et-summary">${summary}</div>`;
  }

  buttons(document.querySelector("#evaltrace-controls"), {
    options: [
      { value: "outcome", label: "Outcome only" },
      { value: "both", label: "Outcome + trajectory" },
    ],
    value: mode,
    label: "Score",
    onChange: (v) => {
      mode = v;
      render();
    },
  });
  render();
}
