// The roadmap: twelve stops on a winding road, filterable by level and by the
// article each project puts to work. Clicking a stop opens its plan below.
import { buttons } from "../shared/js/viz.js";
import { PROJECTS, LEVELS, ARTICLES, levelOf, articleOf } from "./data.js";
import { store } from "./store.js";

const PER_ROW = 4;
const pad = (n) => String(n).padStart(2, "0");

/** Grid cell for project index i on a snake: rows alternate direction. */
function cell(i) {
  const r = Math.floor(i / PER_ROW);
  const k = i % PER_ROW;
  const c = r % 2 === 0 ? k : PER_ROW - 1 - k;
  const last = i === PROJECTS.length - 1;
  const turn = k === PER_ROW - 1;
  const dir = last ? "" : turn ? "down" : r % 2 === 0 ? "right" : "left";
  return { r: r + 1, c: c + 1, dir };
}

export function mountRoadmap(frameSel, controlsSel, statusSel, { onOpen } = {}) {
  const frame = document.querySelector(frameSel);
  const controls = document.querySelector(controlsSel);
  const status = document.querySelector(statusSel);
  const used = new Set(PROJECTS.flatMap((p) => [...p.main, ...p.also]));
  const state = { level: "all", art: "all" };

  buttons(controls, {
    label: "Level",
    small: true,
    value: "all",
    options: [{ label: "All", value: "all" }, ...LEVELS.map((l) => ({ label: l.id, value: l.id }))],
    onChange: (v) => ((state.level = v), render()),
  });
  buttons(controls, {
    label: "Puts to work",
    small: true,
    value: "all",
    options: [{ label: "Any article", value: "all" }, ...ARTICLES.filter((a) => used.has(a.slug)).map((a) => ({ label: a.short, value: a.slug }))],
    onChange: (v) => ((state.art = v), render()),
  });

  frame.innerHTML = `
    <ul class="rm-legend" aria-label="Levels">
      ${LEVELS.map((l) => `<li style="--tone:${l.tone}">${l.id}</li>`).join("")}
      <li class="rm-legend-done">Done</li>
    </ul>
    <ol class="rm-grid">
      ${PROJECTS.map((p, i) => {
        const { r, c, dir } = cell(i);
        const arts = [...p.main.map((s) => [s, true]), ...p.also.map((s) => [s, false])];
        return `<li class="rm-stop${dir ? ` rm-stop--${dir}` : ""}" data-n="${p.n}" style="--r:${r};--c:${c};--tone:${levelOf(p.level).tone}">
          <a class="rm-tile" href="#project-${p.n}" data-n="${p.n}">
            <span class="rm-top">
              <span class="rm-n">${pad(p.n)}</span>
              <span class="rm-level">${p.level}</span>
              ${p.star ? `<span class="rm-star" title="The notes rate this the most valuable of the twelve" aria-label="most valuable">★</span>` : ""}
              <span class="rm-flag" aria-hidden="true"></span>
            </span>
            <span class="rm-name">${p.name}</span>
            <span class="rm-arts">${arts
              .map(([s, main]) => `<span class="rm-art${main ? " is-main" : ""}" data-a="${s}">${articleOf(s).short}</span>`)
              .join("")}</span>
            <span class="sr-only rm-sr"></span>
          </a>
        </li>`;
      }).join("")}
    </ol>`;

  const stops = [...frame.querySelectorAll(".rm-stop")];

  frame.addEventListener("click", (e) => {
    const a = e.target.closest(".rm-tile");
    if (!a) return;
    e.preventDefault();
    onOpen?.(+a.dataset.n);
  });

  function render() {
    let shown = 0;
    const next = PROJECTS.find((p) => !store.isDone(p.n))?.n;
    stops.forEach((li) => {
      const p = PROJECTS[+li.dataset.n - 1];
      const okLevel = state.level === "all" || p.level === state.level;
      const okArt = state.art === "all" || p.main.includes(state.art) || p.also.includes(state.art);
      const on = okLevel && okArt;
      if (on) shown++;
      const done = store.isDone(p.n);
      li.classList.toggle("is-dim", !on);
      li.classList.toggle("is-done", done);
      li.classList.toggle("is-next", p.n === next);
      li.querySelectorAll(".rm-art").forEach((s) => s.classList.toggle("is-hit", s.dataset.a === state.art));
      li.querySelector(".rm-flag").textContent = done ? "✓ Done" : p.n === next ? "Next" : "";
      li.querySelector(".rm-sr").textContent = done ? " (done)" : on ? "" : " (filtered out)";
    });
    const d = store.count();
    const filters = [state.level === "all" ? "" : state.level, state.art === "all" ? "" : `puts ${articleOf(state.art).short} to work`].filter(Boolean);
    status.innerHTML = `Showing <b>${shown}</b> of 12 projects${filters.length ? ` (${filters.join(" · ")})` : ""} · <b>${d}</b> done${
      next ? ` · next up: <a href="#project-${next}" data-n="${next}">Project ${next}</a>` : " · all twelve built"
    }`;
  }

  status.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-n]");
    if (!a) return;
    e.preventDefault();
    onOpen?.(+a.dataset.n);
  });

  store.subscribe(render);
  render();
}
