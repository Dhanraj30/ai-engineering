// H2 number tiles (with a quiz mode), H3 decision picker and H4 glossary.
import { NUMBERS, DECISIONS, GLOSSARY } from "./data.js";
import { TOPICS } from "../interview/questions.js";
import { articleBySlug } from "../shared/js/articles.js";

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const QUESTION = new Map(TOPICS.flatMap((t) => t.questions).map((q) => [q.n, q.q]));

/* ================= H2: numbers to have at your fingertips ================= */
export function mountNumbers(sel, ctlSel) {
  const root = document.querySelector(sel);
  const ctl = document.querySelector(ctlSel);
  root.classList.add("nums");
  root.innerHTML = NUMBERS.map(
    (n, i) => `<li class="num-tile" style="--tone:${n.tone}">
      <span class="num-fact" id="num-f-${i}">${esc(n.fact)}</span>
      <span class="num-ans"><b class="num-big">${esc(n.big)}</b><span class="num-value">${esc(n.value)}</span></span>
      <button type="button" class="btn btn--sm num-reveal" aria-expanded="false" aria-describedby="num-f-${i}">Reveal</button>
    </li>`
  ).join("");

  ctl.innerHTML = `
    <div class="control">
      <span class="control-label" id="num-mode-label"><span>Mode</span></span>
      <div class="btn-group" role="group" aria-labelledby="num-mode-label">
        <button type="button" class="btn btn--sm is-active" data-quiz="0" aria-pressed="true">Show all</button>
        <button type="button" class="btn btn--sm" data-quiz="1" aria-pressed="false">Quiz me</button>
      </div>
    </div>
    <p class="num-score" aria-live="polite"></p>`;
  const score = ctl.querySelector(".num-score");
  const tiles = [...root.querySelectorAll(".num-tile")];
  let quiz = false;

  const sync = () => {
    const shown = tiles.filter((t) => t.classList.contains("is-shown")).length;
    score.textContent = quiz ? `${shown} / ${tiles.length} revealed. Say the number before you reveal it.` : "";
  };
  ctl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-quiz]");
    if (!b) return;
    quiz = b.dataset.quiz === "1";
    ctl.querySelectorAll("[data-quiz]").forEach((x) => {
      x.classList.toggle("is-active", x === b);
      x.setAttribute("aria-pressed", x === b);
    });
    root.classList.toggle("is-quiz", quiz);
    tiles.forEach((t) => {
      t.classList.remove("is-shown");
      const r = t.querySelector(".num-reveal");
      r.textContent = "Reveal";
      r.setAttribute("aria-expanded", "false");
    });
    sync();
  });
  root.addEventListener("click", (e) => {
    const b = e.target.closest(".num-reveal");
    if (!b) return;
    const t = b.closest(".num-tile");
    const on = !t.classList.contains("is-shown");
    t.classList.toggle("is-shown", on);
    b.textContent = on ? "Hide" : "Reveal";
    b.setAttribute("aria-expanded", on);
    sync();
  });
}

/* ================= H3: decision picker ================= */
const SPLIT = { "→": " → ", ",": ", ", ";": "; ", "—": " — ", "+": " + " };
const HOW = { "→": "Work through these in order", ",": "Any of these, often together", ";": "Two options", "—": "Prefer the first", "+": "Combine all of these" };

export function mountPicker(sel) {
  const root = document.querySelector(sel);
  root.classList.add("pick");
  root.innerHTML = `
    <div class="pick-col">
      <p class="pick-head" id="pick-q">I have this problem…</p>
      <div class="pick-list" role="radiogroup" aria-labelledby="pick-q">
        ${DECISIONS.map(
          (d, i) => `<button type="button" class="pick-opt" role="radio" aria-checked="false" tabindex="-1" data-i="${i}">
            <span class="pick-n" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span><span>${esc(d.problem)}</span></button>`
        ).join("")}
      </div>
    </div>
    <div class="pick-col pick-col--answer">
      <div class="pick-panel"></div>
      <p class="sr-only pick-live" aria-live="polite"></p>
    </div>`;
  const opts = [...root.querySelectorAll(".pick-opt")];
  const panel = root.querySelector(".pick-panel");
  const live = root.querySelector(".pick-live");

  function select(i, focus = false, announce = true) {
    opts.forEach((o, j) => {
      o.setAttribute("aria-checked", j === i);
      o.tabIndex = j === i ? 0 : -1;
      o.classList.toggle("is-active", j === i);
    });
    if (focus) opts[i].focus();
    const d = DECISIONS[i];
    const parts = d.answer.split(SPLIT[d.join]).filter(Boolean);
    const sep = { "→": "→", ",": "·", ";": "·", "—": "—", "+": "+" }[d.join];
    const art = articleBySlug(d.link);
    if (announce) live.textContent = `Reach for: ${d.answer}`;
    panel.innerHTML = `
      <p class="pick-head">…reach for</p>
      <p class="pick-problem">${esc(d.problem)}</p>
      <ol class="pick-chain${parts.length > 1 ? "" : " is-single"}" aria-label="${esc(d.answer)}">
        ${parts
          .map(
            (p, j) =>
              `${j ? `<li class="pick-sep" aria-hidden="true" style="--d:${j * 2 - 1}">${sep}</li>` : ""}<li class="pick-step${/^not /.test(p) ? " is-not" : ""}" style="--d:${j * 2}">${esc(p)}</li>`
          )
          .join("")}
      </ol>
      ${parts.length > 1 ? `<p class="pick-how">${HOW[d.join]}.</p>` : ""}
      <div class="pick-more">
        <p class="pick-sub">Check your understanding</p>
        <ul>${d.qs.map((n) => `<li><a href="../interview/#q${n}"><span class="pick-q">Q${n}</span> ${esc(QUESTION.get(n) || "")}</a></li>`).join("")}</ul>
        ${art ? `<a class="pick-link" href="../${art.slug}/">Read the article: ${esc(art.title)} <span aria-hidden="true">→</span></a>` : ""}
      </div>`;
  }

  root.addEventListener("click", (e) => {
    const o = e.target.closest(".pick-opt");
    if (o) select(+o.dataset.i);
  });
  root.querySelector(".pick-list").addEventListener("keydown", (e) => {
    const i = opts.findIndex((o) => o.getAttribute("aria-checked") === "true");
    const n = opts.length;
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    select((to + n) % n, true);
  });
  select(0, false, false);
}

/* ================= H4: glossary ================= */
export function mountGlossary(sel) {
  const root = document.querySelector(sel);
  root.classList.add("glo");
  const letterOf = (t) => t.term.replace(/[^A-Za-z]/g, "")[0].toUpperCase();
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  root.innerHTML = `
    <div class="glo-bar">
      <label class="glo-search">
        <span class="control-label"><span>Search the glossary</span></span>
        <input type="search" class="text-input" placeholder="e.g. cache, attention, RAG" aria-describedby="glo-count" />
      </label>
      <p class="glo-count" id="glo-count" aria-live="polite"></p>
    </div>
    <nav class="glo-letters" aria-label="Jump to letter"></nav>
    <div class="glo-groups"></div>`;
  const input = root.querySelector("input");
  const count = root.querySelector(".glo-count");
  const nav = root.querySelector(".glo-letters");
  const groupsEl = root.querySelector(".glo-groups");

  function hl(text, q) {
    if (!q) return esc(text);
    const i = text.toLowerCase().indexOf(q);
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + `<mark>${esc(text.slice(i, i + q.length))}</mark>` + hl(text.slice(i + q.length), q);
  }

  function render() {
    const q = input.value.trim().toLowerCase();
    const hits = GLOSSARY.filter((g) => !q || g.term.toLowerCase().includes(q) || g.def.toLowerCase().includes(q));
    const by = new Map();
    for (const g of hits) {
      const L = letterOf(g);
      if (!by.has(L)) by.set(L, []);
      by.get(L).push(g);
    }
    nav.innerHTML = LETTERS.map((L) =>
      by.has(L)
        ? `<a href="#glo-${L}" class="glo-l">${L}</a>`
        : `<span class="glo-l is-off" aria-hidden="true">${L}</span>`
    ).join("");
    groupsEl.innerHTML = by.size
      ? [...by]
          .map(
            ([L, gs]) => `<section class="glo-group" id="glo-${L}" aria-labelledby="glo-h-${L}">
          <h3 class="glo-letter" id="glo-h-${L}">${L}</h3>
          <dl>${gs.map((g) => `<div class="glo-item"><dt>${hl(g.term, q)}</dt><dd>${hl(g.def, q)}</dd></div>`).join("")}</dl>
        </section>`
          )
          .join("")
      : `<p class="glo-empty">No terms match “${esc(input.value.trim())}”.</p>`;
    count.textContent = q ? `${hits.length} of ${GLOSSARY.length} terms match` : `${GLOSSARY.length} terms`;
  }

  nav.addEventListener("click", (e) => {
    const a = e.target.closest("a.glo-l");
    if (!a) return;
    e.preventDefault();
    const target = document.querySelector(a.getAttribute("href"));
    target?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    target?.querySelector("h3")?.setAttribute("tabindex", "-1");
    target?.querySelector("h3")?.focus({ preventScroll: true });
  });
  input.addEventListener("input", render);
  render();
}
