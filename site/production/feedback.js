// Explicit vs implicit feedback: act like a user in a mock chat and watch each
// action land in a signal log, with what that signal usually means (from the notes).
// The conversation itself is illustrative.

const USER_Q = "Summarise this refund email for my manager.";
const ANSWER =
  "The customer bought a blender that stopped working after a week. They want a full refund, have attached the receipt, and ask for a reply by Friday.";
const ALT =
  "A customer is asking for a refund on a faulty blender (stopped working within a week). Receipt attached; they would like an answer by Friday.";

// Implicit signals and what they usually mean (notes, §11.4).
const TABLE = [
  { id: "stop", signal: "Stopping generation early", means: "Answer going the wrong way", tone: "bad" },
  { id: "rephrase", signal: "“No, I meant…”, rephrasing", means: "Misunderstanding / error", tone: "bad" },
  { id: "regen", signal: "Regenerating", means: "Unsatisfied", tone: "bad" },
  { id: "edit", signal: "Editing the AI's output", means: "Partially right; the edit is gold-standard data", tone: "gold" },
  { id: "copy", signal: "Copying, sharing, accepting", means: "Satisfied", tone: "good" },
  { id: "human", signal: "Complaints, negative sentiment, asking for a human", means: "Failure", tone: "bad" },
  { id: "long", signal: "Conversation length", means: "Ambiguous: engaged or struggling", tone: "neutral" },
];

const ACTIONS = [
  { id: "up", label: "Thumbs up", kind: "explicit", means: "Satisfied", tone: "good" },
  { id: "down", label: "Thumbs down", kind: "explicit", means: "Unsatisfied", tone: "bad" },
  { id: "stop", label: "Stop", kind: "implicit" },
  { id: "regen", label: "Regenerate", kind: "implicit" },
  { id: "edit", label: "Edit answer", kind: "implicit" },
  { id: "copy", label: "Copy", kind: "implicit" },
  { id: "rephrase", label: "No, I meant…", kind: "implicit" },
  { id: "human", label: "Ask for a human", kind: "implicit" },
  { id: "long", label: "Keep chatting", kind: "implicit" },
];

export function mountFeedback(sel) {
  const root = document.querySelector(sel);
  root.classList.add("fb");
  root.innerHTML = `
    <div class="fb-chat">
      <div class="fb-bar"><span>Assistant</span><span class="fb-counts"></span></div>
      <div class="fb-thread" aria-live="polite"></div>
      <div class="fb-actions" role="group" aria-label="User actions"></div>
      <div class="fb-log"><span class="fb-log-label">Signal log</span><div class="fb-log-items"><span class="fb-log-empty">Click an action above.</span></div></div>
    </div>
    <div class="fb-side">
      <div class="fb-explicit"><b>Explicit</b> thumbs up/down, star ratings, “was this helpful?”, written comments, choosing between two responses.</div>
      <div class="table-wrap fb-table-wrap">
        <table class="table fb-table">
          <thead><tr><th>Implicit signal</th><th>Usually means</th></tr></thead>
          <tbody>${TABLE.map((r) => `<tr data-id="${r.id}" class="tone-${r.tone}"><td>${r.signal}</td><td>${r.means}</td></tr>`).join("")}</tbody>
        </table>
      </div>
    </div>`;

  const thread = root.querySelector(".fb-thread");
  const logEl = root.querySelector(".fb-log-items");
  const counts = root.querySelector(".fb-counts");
  const rows = [...root.querySelectorAll(".fb-table tbody tr")];
  const explicitBox = root.querySelector(".fb-explicit");
  let log = [];
  let state;

  function reset() {
    state = { answer: ANSWER, stopped: false, edited: false, regen: 0, extra: [], tag: "", rating: null };
  }

  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

  function render() {
    let body = esc(state.answer);
    if (state.stopped) body = esc(state.answer.slice(0, 52)) + "… <span class=\"fb-tag\">stopped</span>";
    if (state.edited)
      body = esc(state.answer)
        .replace("stopped working after a week", '<del>stopped working after a week</del> <ins>broke within 7 days of delivery</ins>');
    thread.innerHTML = `
      <div class="fb-msg fb-user">${USER_Q}</div>
      <div class="fb-msg fb-bot">${body}${state.tag ? ` <span class="fb-tag">${state.tag}</span>` : ""}${state.rating ? ` <span class="fb-tag fb-tag--${state.rating}">${state.rating === "up" ? "rated ▲" : "rated ▼"}</span>` : ""}</div>
      ${state.extra.map((m) => `<div class="fb-msg ${m.cls}">${m.text}</div>`).join("")}`;
    const ex = log.filter((l) => l.kind === "explicit").length;
    counts.textContent = log.length ? `${ex} explicit · ${log.length - ex} implicit` : "";
  }

  function act(a) {
    const row = TABLE.find((r) => r.id === a.id);
    reset();
    switch (a.id) {
      case "up":
      case "down":
        state.rating = a.id;
        break;
      case "stop":
        state.stopped = true;
        break;
      case "regen":
        state.answer = ALT;
        state.tag = "regenerated · 2/2";
        break;
      case "edit":
        state.edited = true;
        state.tag = "edited by user";
        break;
      case "copy":
        state.tag = "copied ✓";
        break;
      case "rephrase":
        state.extra.push({ cls: "fb-user", text: "No, I meant in one line, for Slack." });
        break;
      case "human":
        state.extra.push({ cls: "fb-sys", text: "Conversation handed to a human agent." });
        break;
      case "long":
        state.extra.push({ cls: "fb-user", text: "Can you make it more formal?" });
        state.extra.push({ cls: "fb-bot", text: "Certainly. Here is a more formal version…" });
        state.extra.push({ cls: "fb-user", text: "Shorter, please. And mention the receipt." });
        break;
    }
    const entry = { label: a.label, kind: a.kind, means: row ? row.means : a.means, tone: row ? row.tone : a.tone };
    log.unshift(entry);
    log = log.slice(0, 8);
    logEl.innerHTML = log
      .map((l, i) => `<span class="fb-chip tone-${l.tone}${i === 0 ? " is-new" : ""}"><b>${l.kind}</b> ${l.label} → ${l.means}</span>`)
      .join("");
    rows.forEach((r) => r.classList.toggle("is-hit", r.dataset.id === a.id));
    explicitBox.classList.toggle("is-hit", a.kind === "explicit");
    render();
  }

  const bar = root.querySelector(".fb-actions");
  ACTIONS.forEach((a) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `btn btn--sm fb-btn fb-btn--${a.kind}`;
    b.textContent = a.label;
    b.addEventListener("click", () => act(a));
    bar.append(b);
  });

  reset();
  render();
}
