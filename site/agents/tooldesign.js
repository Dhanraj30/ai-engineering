// The agent–computer interface: the same job ("change a ticket's status") as a
// tool that is hard for a model to use, and one built for it. Each numbered
// marker maps to one design tip. Both designs are illustrative.
import { buttons } from "../shared/js/viz.js";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const mark = (n) => `<span class="td-mark" data-n="${n}">${n}</span>`;

const DESIGNS = {
  bad: {
    def: [
      `<span class="td-k">name:</span> "ticket" ${mark(1)}`,
      `<span class="td-k">description:</span> "Ticket tool."`,
      `<span class="td-k">parameters:</span>`,
      `  action: string  <span class="td-c"># "update"? "close"? "set"?</span> ${mark(4)}`,
      `  data:   string`,
      ``,
      `<span class="td-k">name:</span> "ticket_v2" ${mark(3)}`,
      `<span class="td-k">description:</span> "Ticket tool (new)."`,
    ],
    result: [`${esc("<ticket T-311: 2,400 lines of history,")}`, `${esc(" attachments, audit log, metadata…>")} ${mark(5)}`],
    error: [`Error 400 ${mark(6)}`],
  },
  good: {
    def: [
      `<span class="td-k">name:</span> "set_ticket_status" ${mark(1)}`,
      `<span class="td-k">description:</span> "Change the status of one support`,
      `  ticket. Use after the issue is fixed or when you`,
      `  need more information from the customer.`,
      `  Example: set_ticket_status(ticket_id="T-311",`,
      `           status="resolved")" ${mark(2)}`,
      `<span class="td-k">parameters:</span>`,
      `  ticket_id: string, pattern "T-&lt;digits&gt;"  (required)`,
      `  status: enum ["open", "pending", "resolved"] ${mark(4)}`,
      `<span class="td-c"># one tool, one job: no ticket_v2</span> ${mark(3)}`,
    ],
    result: [`{"ticket_id": "T-311", "status": "resolved"} ${mark(5)}`],
    error: [`Ticket "311" not found. IDs look like "T-311".`, `Use search_tickets to find one by customer email. ${mark(6)}`],
  },
};

const TIPS = [
  {
    tip: "Clear name and description, written for a model",
    bad: "“ticket” and “Ticket tool.” say nothing about what it does or when to use it.",
    good: "The name says what it does; the description says when to use it.",
  },
  {
    tip: "Examples of usage",
    bad: "No example, so the model has to guess the argument format.",
    good: "One worked example in the description shows the exact call shape.",
  },
  {
    tip: "Few, non-overlapping tools",
    bad: "Two tools with the same vague job: the model must guess which one to pick.",
    good: "One tool per job, so there is never a choice to get wrong.",
  },
  {
    tip: "Poka-yoke: make mistakes hard",
    bad: "Free-text “action” and “data” invite invented values.",
    good: "An enum and a strict ID pattern make most invalid calls impossible to write (for file tools: require absolute paths).",
  },
  {
    tip: "Concise, meaningful results",
    bad: "A 2,400-line dump floods the context and buries the one field that matters.",
    good: "Return just what the model needs to take its next step.",
  },
  {
    tip: "Errors the model can act on",
    bad: "“Error 400” gives the model nothing to fix.",
    good: "Say what went wrong and what to try next.",
  },
];

export function mountToolDesign(sel) {
  const root = document.querySelector(sel);
  root.className = "td";
  root.innerHTML = `
    <div class="td-top"></div>
    <div class="td-grid">
      <div class="td-card td-card--def"><div class="td-head">What the model is told</div><pre class="td-code td-def"></pre></div>
      <div class="td-card"><div class="td-head">What it gets back</div>
        <div class="td-sub">a successful call</div><pre class="td-code td-res"></pre>
        <div class="td-sub">a call with a bad ID</div><pre class="td-code td-err"></pre>
      </div>
    </div>
    <ol class="td-tips"></ol>`;
  const top = root.querySelector(".td-top");
  const def = root.querySelector(".td-def");
  const res = root.querySelector(".td-res");
  const err = root.querySelector(".td-err");
  const tips = root.querySelector(".td-tips");

  function render(mode) {
    const d = DESIGNS[mode];
    root.dataset.mode = mode;
    def.innerHTML = d.def.join("\n");
    res.innerHTML = d.result.join("\n");
    err.innerHTML = d.error.join("\n");
    // Tip 2 (examples) has no marker in the bad design: show it in the list only.
    tips.innerHTML = TIPS.map(
      (t, i) => `<li><span class="td-mark">${i + 1}</span><span><b>${t.tip}.</b> ${mode === "bad" ? t.bad : t.good}</span></li>`
    ).join("");
  }

  buttons(top, {
    options: [
      { value: "bad", label: "Hard for a model" },
      { value: "good", label: "Built for a model" },
    ],
    value: "bad",
    onChange: render,
  });
  render("bad");
}
