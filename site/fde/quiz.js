// "Check yourself": six questions on the article, each with an explanation.
import { esc } from "./util.js";

const QS = [
  {
    q: "A support agent can issue refunds up to a limit. Where should that limit be enforced?",
    opts: ["In the system prompt, by telling the model the limit", "In the tool's code, with anything above the limit sent for human approval", "In the output guardrail, after the reply is written"],
    a: 1,
    why: "Enforce permissions and action limits in code, not in prompts. Above the limit, issue_refund itself routes the request to human approval; refunds also carry idempotency keys and an audit-log entry.",
  },
  {
    q: "You sample 500 support emails and 40% are “where is my parcel?”. What is a good first slice?",
    opts: ["Auto-send replies to every kind of email", "Drafts for “where is my parcel?” that an agent approves with one click", "Compensation offers, the most sensitive emails"],
    a: 1,
    why: "High volume, simple, data available through the tracking API, and low risk. A human approves first; auto-sending high-confidence replies is phase 2. Compensation needs legal sign-off, so it stays human.",
  },
  {
    q: "Which lifecycle stage ends with a go/no-go decision?",
    opts: ["Prototype", "Evaluate", "Pilot"],
    a: 1,
    why: "Evaluate measures quality against the agreed bar and produces an eval report, an error analysis and a go/no-go. The prototype proves feasibility first; real users arrive in the pilot.",
  },
  {
    q: "5M documents × ~10 chunks × 1,024 dimensions × 4 bytes is roughly…",
    opts: ["20 GB", "200 GB", "2 TB"],
    a: 1,
    why: "About 50M chunks at 4 KB per float32 vector is about 200 GB of raw vectors: plan to shard or compress (product quantisation or lower precision).",
  },
  {
    q: "Which of these belongs in step 1 of the design questions, the requirements?",
    opts: ["What a wrong answer costs", "Which reranker to use", "How the monitoring dashboard looks"],
    a: 0,
    why: "Requirements cover users, use case, inputs and outputs, volume, latency SLO, cost ceiling, accuracy bar and what a wrong answer costs. Model, retrieval and monitoring choices come later.",
  },
  {
    q: "Why build the eval set together with the customer?",
    opts: ["It is cheaper than building it alone", "It turns arguments about “quality” into numbers both sides accept", "Customers usually have labelled data ready"],
    a: 1,
    why: "A shared eval set replaces opinions with numbers both sides trust, and it is the bar the evaluate stage measures against.",
  },
];

export function mountQuiz() {
  const root = document.querySelector("#quiz");
  const answers = QS.map(() => null);
  root.innerHTML = `
    <div class="quiz-head"><span class="quiz-score"></span><button type="button" class="btn btn--sm quiz-reset">Start again</button></div>
    <ol class="quiz-list">${QS.map(
      (x, i) => `<li class="quiz-q" data-i="${i}">
        <p class="quiz-text">${esc(x.q)}</p>
        <div class="quiz-opts">${x.opts.map((o, j) => `<button type="button" class="quiz-opt" data-j="${j}"><span class="quiz-letter">${"ABC"[j]}</span>${esc(o)}</button>`).join("")}</div>
        <p class="quiz-why" aria-live="polite"></p>
      </li>`
    ).join("")}</ol>`;
  const items = [...root.querySelectorAll(".quiz-q")];
  const score = root.querySelector(".quiz-score");

  function render() {
    items.forEach((li, i) => {
      const chosen = answers[i];
      const done = chosen != null;
      li.classList.toggle("is-done", done);
      li.querySelectorAll(".quiz-opt").forEach((b, j) => {
        b.disabled = done;
        b.classList.toggle("is-right", done && j === QS[i].a);
        b.classList.toggle("is-wrong", done && j === chosen && j !== QS[i].a);
      });
      const why = li.querySelector(".quiz-why");
      why.innerHTML = done ? `<b>${chosen === QS[i].a ? "Right." : "Not quite."}</b> ${esc(QS[i].why)}` : "";
    });
    const n = answers.filter((a) => a != null).length;
    const ok = answers.filter((a, i) => a === QS[i].a).length;
    score.innerHTML = n ? `<b>${ok}</b> of ${n} answered correctly${n === QS.length ? " · all done" : ""}` : `${QS.length} questions`;
  }

  root.addEventListener("click", (e) => {
    const b = e.target.closest(".quiz-opt");
    if (b) {
      answers[+b.closest(".quiz-q").dataset.i] = +b.dataset.j;
      render();
    }
    if (e.target.closest(".quiz-reset")) {
      answers.fill(null);
      render();
    }
  });
  render();
}
