// Prompt makeover: start from "Summarise this contract." and switch the nine
// habits on one at a time. Each adds a specific piece to the prompt (coloured
// by habit) and something new you can check. Contract and metadata are made up.
import { C } from "../shared/js/viz.js";
import { esc } from "./parts.js";

const HABITS = [
  { name: "Clear, explicit instructions", color: C.sky, dark: true, check: "At most 5 bullets; “Not stated” when something is missing" },
  { name: "Persona or role", color: C.violet, dark: true, check: "Depth and tone fit a founder, not a court" },
  { name: "Examples", color: C.mint, check: "Bullets look like the good example, not the bad one" },
  { name: "Output format + delimiters", color: C.orange, check: "The output parses as JSON; data can't pass as instructions" },
  { name: "Sufficient context", color: C.cyan, check: "Every fact comes from the contract or the definitions" },
  { name: "Break into subtasks", color: C.magenta, check: "Each step can be tested and debugged on its own" },
  { name: "Time to think", color: C.banana, check: "Reasoning happens first and stays out of the user's view" },
  { name: "Iterate systematically", color: C.coral, check: "Every edit has a before-and-after score" },
  { name: "Version and organise", color: C.ink, dark: true, check: "You know exactly which prompt version is live" },
];

const CONTRACT = `MASTER SERVICES AGREEMENT between Acme Ltd (“Customer”) and Northwind Software (“Supplier”) …
4.1  Fees are payable within 45 days of each invoice. …
9.3  Supplier's total liability is limited to the fees paid in the previous 12 months. …
12.2 Either party may terminate on 30 days' written notice. …`;

// The prompt, in reading order. `h` = habit index that adds or changes the piece.
function pieces(on) {
  const out = [];
  const add = (h, text, cls = "") => out.push({ h, text, cls });
  if (on[1]) add(1, "You are a commercial lawyer who explains contracts to startup founders.");
  if (on[0])
    add(0, "Summarise the contract below for our founder, who is not a lawyer. Use at most 5 bullet points in plain English. Cover payment, termination and liability. If something is not in the contract, write “Not stated”.");
  else add(-1, "Summarise this contract.");
  if (on[4]) add(4, "<definitions>We are the Customer. Flag any liability without a cap.</definitions>\nUse only the contract and the definitions. Do not rely on outside knowledge.");
  if (on[2]) add(2, "Good bullet: “Either side can end the contract with 30 days' written notice (§12.2).”\nAvoid: “The termination clause is fairly standard.”");
  if (on[6]) add(6, "First, inside <thinking> tags, list the clauses that affect money or termination. Then write the answer. Only the answer is shown to the user.");
  if (on[3]) add(3, 'Return JSON only: {"bullets": [{"text": string, "clause": string}]}');
  if (on[3]) add(3, "<contract>", "is-tag");
  add(-1, CONTRACT, "is-contract");
  if (on[3]) add(3, "</contract>", "is-tag");
  return out;
}

export function mountMakeover() {
  const root = document.querySelector("#makeover-viz");
  root.classList.add("mk");
  root.innerHTML = `
    <div class="mk-habits">
      <div class="mk-head">Habits <span class="mk-count"></span></div>
      <div class="mk-list">${HABITS.map(
        (h, i) => `<button type="button" class="mk-habit" data-i="${i}" aria-pressed="false" style="--c:${h.color}">
            <i class="${h.dark ? "is-dark" : ""}">${i + 1}</i><span>${h.name}</span></button>`
      ).join("")}</div>
      <div class="mk-actions"><button type="button" class="btn btn--sm" data-act="next">Next habit</button><button type="button" class="btn btn--sm" data-act="all">All on</button><button type="button" class="btn btn--sm" data-act="reset">Reset</button></div>
    </div>
    <div class="mk-doc">
      <div class="mk-file"></div>
      <div class="mk-pipe" style="--c:${HABITS[5].color}"></div>
      <div class="mk-prompt" aria-live="polite"></div>
      <div class="mk-log" style="--c:${HABITS[7].color}"></div>
      <div class="mk-checks"><div class="mk-checks-head">What you can now check</div><ul></ul></div>
    </div>`;

  const on = HABITS.map(() => false);
  let last = -1;
  const habitBtns = [...root.querySelectorAll(".mk-habit")];
  const countEl = root.querySelector(".mk-count");
  const fileEl = root.querySelector(".mk-file");
  const pipeEl = root.querySelector(".mk-pipe");
  const promptEl = root.querySelector(".mk-prompt");
  const logEl = root.querySelector(".mk-log");
  const checksEl = root.querySelector(".mk-checks ul");

  function render() {
    habitBtns.forEach((b, i) => {
      b.classList.toggle("is-on", on[i]);
      b.setAttribute("aria-pressed", on[i]);
    });
    countEl.textContent = `${on.filter(Boolean).length} of 9 on`;
    const fresh = (h) => (h === last ? " is-new" : "");

    fileEl.className = `mk-file${on[8] ? " is-on" : ""}${fresh(8)}`;
    fileEl.style.setProperty("--c", HABITS[8].color);
    fileEl.innerHTML = on[8]
      ? `<b>prompts/contract_summary.yaml</b><span>v4</span><span>model: your-model-id</span><span>2026-11-30</span><span>eval 46/50</span><span>CI ✓</span>`
      : `<b>app.py, line 212</b><span>an f-string inside a function nobody owns</span>`;

    pipeEl.hidden = !on[5];
    pipeEl.className = `mk-pipe${fresh(5)}`;
    pipeEl.innerHTML = `<span>① Extract the clauses</span><b>→</b><span class="is-here">② Summarise · this prompt</span><b>→</b><span>③ Check each bullet cites a clause</span>`;

    promptEl.innerHTML = pieces(on)
      .map((p) => {
        const style = p.h >= 0 ? ` style="--c:${HABITS[p.h].color}"` : "";
        const cls = `mk-piece ${p.cls}${p.h >= 0 ? " is-habit" : ""}${p.h >= 0 ? fresh(p.h) : ""}`;
        const badge = p.h >= 0 && !p.cls.includes("is-tag") ? `<i class="${HABITS[p.h].dark ? "is-dark" : ""}">${p.h + 1}</i>` : "";
        return `<div class="${cls}"${style}>${badge}${esc(p.text)}</div>`;
      })
      .join("");

    logEl.hidden = !on[7];
    logEl.className = `mk-log${fresh(7)}`;
    logEl.innerHTML = `<b>Change log</b> v3 → v4: added “cite the clause”. One change only, re-ran the eval set: 41 → 46 of 50 contracts pass.`;

    const checks = HABITS.map((h, i) => ({ h, i })).filter(({ i }) => on[i]);
    checksEl.innerHTML = checks.length
      ? checks.map(({ h, i }) => `<li class="${fresh(i).trim()}" style="--c:${h.color}"><i class="${h.dark ? "is-dark" : ""}">${i + 1}</i>${h.check}</li>`).join("")
      : `<li class="mk-none">Nothing yet: “a good summary” isn't something you can test.</li>`;
  }

  function toggle(i) {
    on[i] = !on[i];
    last = on[i] ? i : -1;
    render();
  }
  habitBtns.forEach((b, i) => b.addEventListener("click", () => toggle(i)));
  root.querySelector('[data-act="next"]').addEventListener("click", () => {
    const i = on.indexOf(false);
    if (i >= 0) toggle(i);
  });
  root.querySelector('[data-act="all"]').addEventListener("click", () => {
    on.fill(true);
    last = -1;
    render();
  });
  root.querySelector('[data-act="reset"]').addEventListener("click", () => {
    on.fill(false);
    last = -1;
    render();
  });
  render();
}
