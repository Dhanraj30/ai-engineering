// Anatomy of a prompt: task description + examples + the actual input.
// Toggle the first two and see what an (illustrative) model does with each
// combination, for an easy ticket and one that needs a rule no example shows.
import { button, buttons } from "../shared/js/viz.js";
import { esc } from "./parts.js";

const TASK = `You triage support tickets for a cloud app. Reply with one line in our house format: PRIORITY · TEAM · INTENT. Priority runs from P1 (urgent) to P3 (low). Any sign of a compromised account is P1 · SECURITY.`;

const EXAMPLES = [
  ["The export button does nothing in Safari.", "P3 · WEB · bug"],
  ["I forgot my password and the reset email never arrives.", "P2 · ACCOUNTS · access"],
  ["We were billed for a seat we removed last month.", "P2 · BILLING · refund"],
];

const TICKETS = [
  {
    label: "Double charge",
    text: "I was charged twice for my March invoice. Please refund the extra charge.",
    out: {
      none: ["I'm sorry you were charged twice! You can request a refund from the Billing page, or reply with your invoice number and I'll help.", "bad"],
      task: ["P2 · Finance · Refund request for duplicate March charge", "meh"],
      ex: ["P2 · BILLING · refund", "good"],
      both: ["P2 · BILLING · refund", "good"],
    },
    note: {
      none: "With nothing but the ticket, the model does what the text invites: it answers the customer instead of triaging the ticket.",
      task: "Right task and roughly the right shape, but it invents its own team name and writes the intent as free text. Code downstream expects <code>BILLING</code> and <code>refund</code>.",
      ex: "No instructions at all, yet the pattern alone teaches the format and the house labels.",
      both: "The instructions say what to do; the examples show the house conventions.",
    },
  },
  {
    label: "Password changed",
    text: "Someone changed my password last night and I can't log in. It wasn't me.",
    out: {
      none: ["That sounds stressful. Use “Forgot password” on the login page to reset it, then turn on two-factor authentication.", "bad"],
      task: ["P1 · SECURITY · Possible account takeover", "meh"],
      ex: ["P2 · ACCOUNTS · access", "bad"],
      both: ["P1 · SECURITY · takeover", "good"],
    },
    note: {
      none: "With nothing but the ticket, the model does what the text invites: it answers the customer instead of triaging the ticket.",
      task: "The rule in the task description catches the security case, but the intent is free text again.",
      ex: "Perfect format, wrong answer. No example showed a hijacked account, so the model copies the nearest pattern, a forgotten password. Examples teach format; rules belong in the task description.",
      both: "Format from the examples, the P1 rule from the task description. Each part covers what the other can't.",
    },
  },
];

const MODE = {
  none: "Input only",
  task: "Zero-shot",
  ex: "Few-shot, no instructions",
  both: "Few-shot",
};

export function mountAnatomy() {
  const root = document.querySelector("#anatomy-viz");
  root.classList.add("anat");
  root.innerHTML = `
    <div class="anat-col">
      <div class="anat-head">The prompt</div>
      <div class="anat-part anat-part--task" data-part="task" role="button" tabindex="0">
        <span class="anat-tag">Task description</span><p>${esc(TASK)}</p>
      </div>
      <div class="anat-part anat-part--ex" data-part="ex" role="button" tabindex="0">
        <span class="anat-tag">Examples</span>
        ${EXAMPLES.map(([q, a]) => `<p class="anat-ex"><span>Ticket: ${esc(q)}</span><b>→ ${esc(a)}</b></p>`).join("")}
      </div>
      <div class="anat-part anat-part--in">
        <span class="anat-tag">The actual input</span><p class="anat-ticket"></p>
      </div>
    </div>
    <div class="anat-arrow" aria-hidden="true">→</div>
    <div class="anat-col">
      <div class="anat-head">Model output <i>(illustrative)</i></div>
      <span class="anat-mode"></span>
      <p class="anat-out" aria-live="polite"></p>
      <p class="anat-note"></p>
    </div>`;

  const state = { task: false, ex: false, ticket: 0 };
  const parts = {
    task: root.querySelector(".anat-part--task"),
    ex: root.querySelector(".anat-part--ex"),
  };
  const ticketEl = root.querySelector(".anat-ticket");
  const modeEl = root.querySelector(".anat-mode");
  const outEl = root.querySelector(".anat-out");
  const noteEl = root.querySelector(".anat-note");

  function render() {
    const key = state.task && state.ex ? "both" : state.task ? "task" : state.ex ? "ex" : "none";
    const t = TICKETS[state.ticket];
    for (const k of ["task", "ex"]) {
      parts[k].classList.toggle("is-off", !state[k]);
      parts[k].setAttribute("aria-pressed", state[k]);
      toggles[k].classList.toggle("is-active", state[k]);
      toggles[k].setAttribute("aria-pressed", state[k]);
    }
    ticketEl.textContent = `Ticket: ${t.text}`;
    const [out, grade] = t.out[key];
    modeEl.textContent = MODE[key];
    outEl.textContent = out;
    outEl.className = `anat-out anat-out--${grade}${/·/.test(out) ? " is-line" : ""}`;
    void outEl.offsetWidth; // restart the flash animation
    outEl.classList.add("is-new");
    noteEl.innerHTML = t.note[key];
  }

  const ctr = document.querySelector("#anatomy-controls");
  const wrap = document.createElement("div");
  wrap.className = "control";
  wrap.innerHTML = `<span class="control-label"><span>Prompt parts</span></span><div class="btn-group"></div>`;
  ctr.append(wrap);
  const grp = wrap.querySelector(".btn-group");
  const flip = (k) => () => ((state[k] = !state[k]), render());
  const toggles = {
    task: button(grp, "Task description", flip("task")),
    ex: button(grp, "Examples", flip("ex")),
  };
  for (const k of ["task", "ex"]) {
    parts[k].addEventListener("click", flip(k));
    parts[k].addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") (e.preventDefault(), flip(k)());
    });
  }
  buttons(ctr, {
    label: "Input",
    options: TICKETS.map((t, i) => ({ label: t.label, value: i })),
    value: 0,
    onChange: (v) => ((state.ticket = v), render()),
  });
  render();
}
