// One plan per project, grouped by level: goal, what you'll learn, the build
// steps from the notes, what to measure, stretch goals and the articles it puts
// to work. Each plan opens like an accordion and has a "Done" tick that is saved.
import { reducedMotion } from "../shared/js/viz.js";
import { ROOT } from "../shared/js/site.js";
import { PROJECTS, LEVELS, levelOf, articleOf } from "./data.js";
import { store } from "./store.js";

const pad = (n) => String(n).padStart(2, "0");
const CODE = /\b(search_issues|create_issue|summarize_issue|lookup_order|update_address|issue_refund|create_ticket|SELECT)\b/g;
const fmt = (s) => s.replace(CODE, "<code>$1</code>");

function plan(p) {
  const tone = levelOf(p.level).tone;
  const links = [...p.main.map((s) => [s, true]), ...p.also.map((s) => [s, false])];
  const prev = p.builds ? PROJECTS[p.builds - 1] : null;
  const stepsLabel = p.listName === "Deliverables" ? "Deliverables" : "Build steps";
  return `
  <article class="pj" id="project-${p.n}" style="--tone:${tone}">
    <div class="pj-head">
      <h3 class="pj-h">
        <button type="button" class="pj-toggle" id="pj-btn-${p.n}" aria-expanded="false" aria-controls="pj-body-${p.n}">
          <span class="pj-n">${pad(p.n)}</span>
          <span class="pj-hgroup">
            <span class="pj-meta"><span class="pj-level">${p.level}</span>${
              p.star ? `<span class="pj-star">★ Most valuable</span>` : ""
            }<span class="pj-done-tag">✓ Done</span></span>
            <span class="pj-title">${p.title}</span>
            <span class="pj-pitch">${p.pitch}</span>
          </span>
          <span class="pj-caret" aria-hidden="true"></span>
        </button>
      </h3>
      <label class="pj-done">
        <input type="checkbox" data-n="${p.n}" aria-label="Mark project ${p.n}, ${p.short}, as done" />
        <span class="pj-box" aria-hidden="true"></span><span class="pj-done-t">Done</span>
      </label>
    </div>
    <div class="pj-body" id="pj-body-${p.n}" role="region" aria-labelledby="pj-btn-${p.n}" hidden>
      <div class="pj-main">
        <section class="pj-sec pj-goal">
          <h4>Goal</h4>
          <p>${fmt(p.build)}</p>
          ${prev ? `<p class="pj-builds">Builds on <a href="#project-${prev.n}" data-n="${prev.n}">Project ${prev.n} · ${prev.short}</a></p>` : ""}
        </section>
        <section class="pj-sec">
          <h4>${stepsLabel} <span class="pj-sub">${p.listName === "Steps" || p.listName === "Deliverables" ? "" : `(the notes' ${p.listName.toLowerCase()} list)`}</span></h4>
          <ol class="pj-steps">${p.list.map((s) => `<li><span>${fmt(s)}</span></li>`).join("")}</ol>
        </section>
      </div>
      <aside class="pj-side">
        <section class="pj-sec">
          <h4>What you'll learn</h4>
          <ul class="pj-chips">${p.skills.map((s) => `<li>${s}</li>`).join("")}</ul>
          ${p.teaches ? `<p>${p.teaches}</p>` : ""}
        </section>
        <section class="pj-sec">
          <h4>What to measure</h4>
          ${p.evaluate ? `<p>${p.evaluate}</p>` : ""}
          <ul class="pj-chips pj-chips--measure">${p.measure.map((s) => `<li>${s}</li>`).join("")}</ul>
        </section>
        ${
          p.stretch
            ? `<section class="pj-sec"><h4>Stretch goals</h4><ul class="pj-stretch">${p.stretch.map((s) => `<li>${s}</li>`).join("")}</ul></section>`
            : ""
        }
        <section class="pj-sec">
          <h4>Puts to work</h4>
          <ul class="pj-links">${links
            .map(([s, main]) => `<li><a class="${main ? "is-main" : ""}" href="${ROOT}${s}/">${articleOf(s).short}</a></li>`)
            .join("")}</ul>
        </section>
        ${p.note ? `<p class="pj-note">${p.note}</p>` : ""}
      </aside>
    </div>
  </article>`;
}

export function mountDetails(listSel, barSel) {
  const list = document.querySelector(listSel);
  const bar = document.querySelector(barSel);

  list.innerHTML = LEVELS.map((L) => {
    const ps = PROJECTS.filter((p) => p.level === L.id);
    const range = ps.length > 1 ? `Projects ${ps[0].n}–${ps.at(-1).n}` : `Project ${ps[0].n}`;
    return `<div class="pj-group" style="--tone:${L.tone}">
      <p class="pj-group-h"><span class="pj-swatch" aria-hidden="true"></span>${L.id}<span>${range}</span></p>
      ${ps.map(plan).join("")}
    </div>`;
  }).join("");

  bar.innerHTML = `
    <div class="pj-meter" aria-live="polite"></div>
    <div class="pj-actions">
      <button type="button" class="btn btn--sm" data-act="open">Expand all</button>
      <button type="button" class="btn btn--sm" data-act="close">Collapse all</button>
      <button type="button" class="btn btn--sm pj-reset" data-act="reset">Clear ticks</button>
    </div>`;
  const meter = bar.querySelector(".pj-meter");
  const resetBtn = bar.querySelector(".pj-reset");

  const art = (n) => list.querySelector(`#project-${n}`);
  function setOpen(n, open) {
    const a = art(n);
    a.querySelector(".pj-toggle").setAttribute("aria-expanded", open);
    a.querySelector(".pj-body").hidden = !open;
    a.classList.toggle("is-open", open);
  }

  list.addEventListener("click", (e) => {
    const t = e.target.closest(".pj-toggle");
    if (t) {
      const n = +t.id.replace("pj-btn-", "");
      setOpen(n, t.getAttribute("aria-expanded") !== "true");
      return;
    }
    const b = e.target.closest(".pj-builds a[data-n]");
    if (b) {
      e.preventDefault();
      open(+b.dataset.n);
    }
  });
  list.addEventListener("change", (e) => {
    const box = e.target.closest("input[type=checkbox][data-n]");
    if (box) store.set(+box.dataset.n, box.checked);
  });

  let armed = null;
  bar.addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "open" || act === "close") PROJECTS.forEach((p) => setOpen(p.n, act === "open"));
    if (act === "reset") {
      if (!store.count()) return;
      if (armed) {
        clearTimeout(armed);
        armed = null;
        resetBtn.textContent = "Clear ticks";
        resetBtn.classList.remove("is-armed");
        store.reset();
      } else {
        resetBtn.textContent = "Click again to clear";
        resetBtn.classList.add("is-armed");
        armed = setTimeout(() => {
          armed = null;
          resetBtn.textContent = "Clear ticks";
          resetBtn.classList.remove("is-armed");
        }, 3000);
      }
    }
  });

  function render() {
    PROJECTS.forEach((p) => {
      const done = store.isDone(p.n);
      const a = art(p.n);
      a.classList.toggle("is-done", done);
      a.querySelector("input[type=checkbox]").checked = done;
    });
    const d = store.count();
    meter.innerHTML = `<b>${d}</b><span>/ 12 built</span>
      <span class="pj-cells" aria-hidden="true">${PROJECTS.map(
        (p) => `<i class="${store.isDone(p.n) ? "on" : ""}" style="--tone:${levelOf(p.level).tone}"></i>`
      ).join("")}</span>`;
    resetBtn.disabled = d === 0;
  }
  store.subscribe(render);
  render();

  /** Open a plan, scroll it into view and flash it. */
  function open(n, { scroll = true } = {}) {
    setOpen(n, true);
    const a = art(n);
    if (scroll) {
      a.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
      history.replaceState(null, "", `#project-${n}`);
    }
    a.classList.remove("is-flash");
    void a.offsetWidth; // restart the flash animation
    a.classList.add("is-flash");
    a.querySelector(".pj-toggle").focus({ preventScroll: true });
  }

  // Arriving with #project-N in the URL opens that plan.
  const m = location.hash.match(/^#project-(\d+)$/);
  if (m && +m[1] >= 1 && +m[1] <= 12) {
    setOpen(+m[1], true);
    requestAnimationFrame(() => art(+m[1]).scrollIntoView({ block: "start" }));
  }

  return { open };
}
