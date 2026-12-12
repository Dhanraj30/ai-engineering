// "Your first harness": a checklist the reader ticks through for their own repo.
// A meter counts what is in place per group; ticks are kept in this browser
// (localStorage) only.
import { C } from "../shared/js/viz.js";
import { esc } from "./util.js";

const KEY = "aie-harness-checklist";

const GROUPS = [
  {
    name: "Guides",
    items: [
      "AGENTS.md is a short map (about a hundred lines at most) that points into docs/ and lists the commands that check the work.",
      "Specs, design decisions and conventions live in the repo, not in chat threads or people's heads.",
      "Rules for one folder, and how-tos for one kind of task, load only when needed (path-scoped rules, skills).",
    ],
  },
  {
    name: "Sensors",
    items: [
      "Strict type checking and linters, with custom messages that tell the agent how to fix each problem.",
      "At least one structural test that enforces your module boundaries.",
      "Lint, fast tests and a secret scan run in a pre-commit hook, not only as a request in AGENTS.md.",
      "A review agent (or review prompt) for what code cannot check: near-duplicates, over-engineering, a misread spec.",
    ],
  },
  {
    name: "Long tasks",
    items: [
      "A JSON feature list (every feature failing until tested like a user) and a progress file the agent updates at the end of each session.",
      "An init script, plus a quick end-to-end check that every session runs before it starts new work.",
    ],
  },
  {
    name: "The loop",
    items: [
      "A log of recurring mistakes; once a week, the top one becomes a guide or a sensor.",
      "You read the agent's lint suppressions and raised thresholds: they show where the rules or the code need work.",
      "A scheduled clean-up agent opens small refactor pull requests against your golden principles.",
      "Your eval suite re-runs on every harness change, and every result records the harness version.",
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

  root.className = "hx-check";
  root.innerHTML = `
    <div class="hx-check-top">
      <div class="hx-check-meter" aria-hidden="true"><span></span></div>
      <div class="hx-check-count" aria-live="polite"></div>
    </div>
    ${GROUPS.map(
      (g, gi) => `<fieldset class="hx-check-group">
        <legend>${esc(g.name)} <span class="hx-check-gcount" data-g="${gi}"></span></legend>
        ${g.items
          .map((it, ii) => {
            const id = `hx-ck-${gi}-${ii}`;
            return `<label class="hx-check-item" for="${id}"><input type="checkbox" id="${id}" data-k="${gi}.${ii}" ${state[`${gi}.${ii}`] ? "checked" : ""} /><span>${esc(it)}</span></label>`;
          })
          .join("")}
      </fieldset>`
    ).join("")}
    <div class="hx-check-foot"><button type="button" class="btn btn--sm hx-check-reset">Clear all ticks</button></div>`;

  const fill = root.querySelector(".hx-check-meter span");
  const count = root.querySelector(".hx-check-count");

  function render() {
    const boxes = [...root.querySelectorAll("input[type=checkbox]")];
    const n = boxes.filter((b) => b.checked).length;
    fill.style.width = `${(100 * n) / TOTAL}%`;
    fill.style.background = n === TOTAL ? C.mint : C.orange;
    const msg =
      n === TOTAL
        ? "A complete first harness. Now keep steering: every recurring mistake is a new control."
        : n >= TOTAL - 3
          ? "Nearly there. The unticked lines are this week's work."
          : n >= TOTAL / 2
            ? "Halfway. Sensors that run on their own are usually the next best investment."
            : "Start small: a map in AGENTS.md, a pre-commit hook and one structural test take an afternoon.";
    count.innerHTML = `<b>${n} of ${TOTAL}</b> · ${msg}`;
    GROUPS.forEach((g, gi) => {
      const k = boxes.filter((b) => b.dataset.k.startsWith(`${gi}.`) && b.checked).length;
      root.querySelector(`.hx-check-gcount[data-g="${gi}"]`).textContent = `${k}/${g.items.length}`;
    });
    boxes.forEach((b) => b.closest(".hx-check-item").classList.toggle("is-done", b.checked));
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
  root.querySelector(".hx-check-reset").addEventListener("click", () => {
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
