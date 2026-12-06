// Memory: one illustrative coding chat with a six-message context window, under
// three overflow policies. The state is recomputed from scratch for (policy, t).
import { buttons, button } from "../shared/js/viz.js";

const CAP = 6;
const MSGS = [
  { id: 1, role: "user", text: "Write all code in TypeScript, please.", save: "Preference: write code in TypeScript", key: true },
  { id: 2, role: "model", text: "Will do: TypeScript from here on." },
  { id: 3, role: "user", text: "I'm building a CLI that renames photos.", save: "Project: a CLI that renames photos" },
  { id: 4, role: "model", text: "Good plan: scan, preview, then rename." },
  { id: 5, role: "user", text: "Add a <code>--dry-run</code> flag.", save: "Decision: support <code>--dry-run</code>" },
  { id: 6, role: "model", text: "Done: <code>--dry-run</code> prints changes without renaming." },
  { id: 7, role: "user", text: "Sort the photos by date taken." },
  { id: 8, role: "model", text: "Sorting by date taken, oldest first." },
  { id: 9, role: "user", text: "Now write the rename function." },
];
const LAST = MSGS.length + 1; // t = 10: the model answers

const POLICIES = [
  { value: "fifo", label: "Drop oldest (FIFO)" },
  { value: "summary", label: "Summarise old turns" },
  { value: "longterm", label: "FIFO + long-term store" },
];

const ANSWERS = {
  fifo: {
    ok: false,
    code: "def rename_photos(folder, dry_run=False):",
    why: "Python. The TypeScript instruction fell out of the window when message #7 arrived, and nothing else remembered it.",
  },
  summary: {
    ok: true,
    code: "function renamePhotos(folder: string, dryRun = false) {",
    why: "TypeScript. The summary kept the instruction in one slot instead of four. The cost: an extra model call to write the summary, and some detail lost.",
  },
  longterm: {
    ok: true,
    code: "function renamePhotos(folder: string, dryRun = false) {",
    why: "TypeScript. The preference was saved to the store at message #1 and retrieved when it became relevant. It will still be there next session.",
  },
};

function simulate(policy, t) {
  const win = [];
  const dropped = [];
  const store = [];
  let summarised = null;
  const n = Math.min(t, MSGS.length);
  for (let i = 0; i < n; i++) {
    const m = MSGS[i];
    // Only what changed on the latest message is marked fresh.
    for (const x of [...win, ...store]) x.fresh = false;
    win.push({ ...m, fresh: true });
    if (policy === "longterm" && m.save) store.push({ text: m.save, fresh: true, key: m.key });
    if (policy === "longterm" && m.id === 9) {
      store[0].retrieved = true;
      win.unshift({ role: "memory", text: "Retrieved: write code in TypeScript", fresh: true, key: true });
    }
    while (win.length > CAP) {
      if (policy === "summary") {
        const old = win.splice(0, 4);
        summarised = old.map((o) => o.id);
        win.unshift({ role: "summary", text: "Summary of #1–#4: user wants TypeScript; building a photo-renaming CLI (scan, preview, rename).", fresh: true, key: true });
      } else {
        const k = win.findIndex((w) => w.role === "user" || w.role === "model");
        dropped.push(win.splice(k, 1)[0]);
      }
    }
  }
  if (t > MSGS.length) for (const x of [...win, ...store]) x.fresh = false;
  return { win, dropped, store, summarised };
}

const TAG = { user: "user", model: "model", summary: "summary", memory: "memory" };

export function mountMemory() {
  const root = document.querySelector("#memory");
  root.className = "mem";
  root.innerHTML = `
    <div class="mem-grid">
      <section class="mem-win">
        <div class="mem-head"><b>Context window</b><span>short-term · ${CAP} messages</span></div>
        <ol class="mem-slots"></ol>
        <div class="mem-dropped"></div>
      </section>
      <section class="mem-side">
        <div class="mem-box mem-store">
          <div class="mem-head"><b>Long-term store</b><span>external: vector DB, key–value, files</span></div>
          <ul class="mem-facts"></ul>
        </div>
        <div class="mem-box mem-weights">
          <div class="mem-head"><b>Internal knowledge</b><span>model weights</span></div>
          <p>Knows what TypeScript and a CLI are, from training. It cannot learn your preference mid-conversation.</p>
        </div>
      </section>
    </div>
    <div class="mem-answer" aria-live="polite"></div>`;
  const slots = root.querySelector(".mem-slots");
  const droppedEl = root.querySelector(".mem-dropped");
  const facts = root.querySelector(".mem-facts");
  const storeBox = root.querySelector(".mem-store");
  const answer = root.querySelector(".mem-answer");

  let policy = "fifo";
  let t = 1;

  function render() {
    const s = simulate(policy, t);
    slots.innerHTML = Array.from({ length: CAP }, (_, i) => {
      const m = s.win[i];
      if (!m) return `<li class="mem-slot mem-slot--empty"><span>empty</span></li>`;
      const cls = ["mem-slot", `mem-slot--${m.role}`, m.fresh ? "is-new" : "", m.key ? "is-key" : ""].join(" ");
      const num = m.id ? `<i>#${m.id}</i>` : "";
      return `<li class="${cls}"><span class="mem-tag">${TAG[m.role]}</span><span class="mem-text">${num}${m.text}</span></li>`;
    }).join("");

    if (policy === "summary") {
      droppedEl.innerHTML = s.summarised
        ? `<span class="mem-dlabel">Summarised</span> messages #${s.summarised[0]}–#${s.summarised.at(-1)} now share one slot`
        : `<span class="mem-dlabel">Summarised</span> nothing yet: the window still has room`;
    } else {
      droppedEl.innerHTML =
        `<span class="mem-dlabel">Dropped</span>` +
        (s.dropped.length
          ? s.dropped.map((m) => `<span class="mem-drop${m.key ? " is-key" : ""}">#${m.id}${m.key ? " the instruction" : ""}</span>`).join("")
          : " nothing yet: the window still has room");
    }

    storeBox.classList.toggle("is-off", policy !== "longterm");
    facts.innerHTML =
      policy !== "longterm"
        ? `<li class="mem-fact mem-fact--off">Not used by this policy</li>`
        : s.store.length
          ? s.store.map((f) => `<li class="mem-fact${f.fresh ? " is-new" : ""}${f.retrieved ? " is-hit" : ""}">${f.text}${f.retrieved ? " <b>← retrieved</b>" : ""}</li>`).join("") +
            `<li class="mem-fact mem-fact--off">Acknowledgements like “Will do” are not saved</li>`
          : `<li class="mem-fact mem-fact--off">Nothing saved yet</li>`;

    if (t >= LAST) {
      const a = ANSWERS[policy];
      answer.className = `mem-answer ${a.ok ? "is-ok" : "is-bad"}`;
      answer.innerHTML = `<span class="mem-verdict">${a.ok ? "✓" : "✕"} The model answers</span><code>${a.code}</code><p>${a.why}</p>`;
    } else if (t === MSGS.length) {
      answer.className = "mem-answer";
      answer.innerHTML = `<span class="mem-verdict">Next</span><p>The model writes the function, seeing only what is in the window right now.</p>`;
    } else {
      answer.className = "mem-answer";
      const next = MSGS[t];
      answer.innerHTML = `<span class="mem-verdict">Next</span><p>Message #${next.id} (${next.role}): “${next.text}”</p>`;
    }
    nextBtn.textContent = t >= MSGS.length ? "Model answers ›" : "Next message ›";
    nextBtn.disabled = t >= LAST;
  }

  const controls = document.querySelector("#memory-controls");
  buttons(controls, {
    options: POLICIES,
    value: policy,
    small: true,
    label: "Overflow policy",
    onChange: (v) => {
      policy = v;
      render();
    },
  });
  const nextBtn = button(controls, "Next message ›", () => {
    t = Math.min(LAST, t + 1);
    render();
  });
  button(
    controls,
    "Reset",
    () => {
      t = 1;
      render();
    },
    { small: true }
  );
  render();
}
