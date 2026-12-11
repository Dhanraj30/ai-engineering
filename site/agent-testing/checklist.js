// A pre-production checklist the reader ticks through. A meter counts what is
// ready per group; ticks are kept in this browser (localStorage) only.
import { C } from "../shared/js/viz.js";
import { esc } from "./util.js";

const KEY = "aie-agent-testing-checklist";

const GROUPS = [
  {
    name: "Tests at every level",
    items: [
      "Unit tests cover every tool function, validator, parser and permission check.",
      "Component tests drive the loop with a scripted model: tool errors, step limits, approvals.",
      "Replay tests from recorded runs, and a cassette miss fails the test.",
      "Scenario evals with known end states pass their thresholds over several trials.",
      "Simulated users (including confused, impatient and adversarial personas) and a red-team pass.",
    ],
  },
  {
    name: "Tracing",
    items: [
      "Every run is traced: model and version, prompt template version, full prompt, retrieved chunk IDs, tool calls and results, output, latency and cost.",
      "Tool errors are recorded on their spans and returned to the model, never swallowed.",
    ],
  },
  {
    name: "Limits and permissions",
    items: [
      "Step, token, time and cost budgets per run.",
      "Hard limits enforced in tool code, not only in the prompt.",
      "Least-privilege tools, and human approval for irreversible or high-value actions.",
      "Idempotency keys on side effects; a dry-run mode for write tools.",
    ],
  },
  {
    name: "Release",
    items: [
      "A CI regression gate on every prompt, model, tool and retrieval change.",
      "A shadow and canary plan with rollback triggers written down in advance.",
      "Rollback tested; model versions pinned.",
      "A path for production failures back into the test suite.",
    ],
  },
];
const TOTAL = GROUPS.reduce((a, g) => a + g.items.length, 0);

export function mountChecklist() {
  const root = document.querySelector("#checklist");
  let state = {};
  try {
    state = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch {
    state = {};
  }

  root.className = "at-check";
  root.innerHTML = `
    <div class="at-check-top">
      <div class="at-check-meter" aria-hidden="true"><span></span></div>
      <div class="at-check-count" aria-live="polite"></div>
    </div>
    ${GROUPS.map(
      (g, gi) => `<fieldset class="at-check-group">
        <legend>${esc(g.name)} <span class="at-check-gcount" data-g="${gi}"></span></legend>
        ${g.items
          .map((it, ii) => {
            const id = `ck-${gi}-${ii}`;
            return `<label class="at-check-item" for="${id}"><input type="checkbox" id="${id}" data-k="${gi}.${ii}" ${state[`${gi}.${ii}`] ? "checked" : ""} /><span>${esc(it)}</span></label>`;
          })
          .join("")}
      </fieldset>`
    ).join("")}
    <div class="at-check-foot"><button type="button" class="btn btn--sm at-check-reset">Clear all ticks</button></div>`;

  const fill = root.querySelector(".at-check-meter span");
  const count = root.querySelector(".at-check-count");

  function render() {
    const boxes = [...root.querySelectorAll("input[type=checkbox]")];
    const n = boxes.filter((b) => b.checked).length;
    fill.style.width = `${(100 * n) / TOTAL}%`;
    fill.style.background = n === TOTAL ? C.mint : C.orange;
    const msg =
      n === TOTAL
        ? "Ready for a canary. Keep the ladder: shadow and canary still come first."
        : n >= TOTAL - 3
          ? "Close. Finish the gaps before real users see it."
          : n >= TOTAL / 2
            ? "Halfway there. The unticked lines are your next week of work."
            : "Not ready for real users yet. Start from the top: the cheap tests catch the most.";
    count.innerHTML = `<b>${n} of ${TOTAL}</b> · ${msg}`;
    GROUPS.forEach((g, gi) => {
      const k = boxes.filter((b) => b.dataset.k.startsWith(`${gi}.`) && b.checked).length;
      root.querySelector(`.at-check-gcount[data-g="${gi}"]`).textContent = `${k}/${g.items.length}`;
    });
    boxes.forEach((b) => b.closest(".at-check-item").classList.toggle("is-done", b.checked));
  }

  root.addEventListener("change", (e) => {
    const b = e.target;
    if (!b.dataset?.k) return;
    state[b.dataset.k] = b.checked;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage may be unavailable; ticks then last for this visit only */
    }
    render();
  });
  root.querySelector(".at-check-reset").addEventListener("click", () => {
    state = {};
    root.querySelectorAll("input[type=checkbox]").forEach((b) => (b.checked = false));
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    render();
  });
  render();
}
