import "./shared/styles/tokens.css";
import "./shared/styles/base.css";
import "./home.css";

import { ARTICLES, PARTS, READY } from "./shared/js/articles.js";
import { href, thumb, siteFootHtml } from "./shared/js/site.js";
import { mountClassroom } from "./shared/js/mascot.js";

/* ---------------- Cards ---------------- */
const TOOL_TAG = { interview: "Self-test", projects: "Hands-on", cheatsheet: "Reference" };
function card(a, { compact = false } = {}) {
  const ready = READY.has(a.slug);
  const link = ready ? href(a.slug) : null;
  const media = `<img src="${thumb(a.slug)}" alt="" loading="lazy" /><span class="card-part">${a.kind === "toolkit" ? TOOL_TAG[a.slug] : `Part ${a.part}`}</span>`;
  return `
  <article class="card" data-part="${a.part}">
    ${link ? `<a class="card-media" href="${link}" tabindex="-1" aria-hidden="true">${media}</a>` : `<div class="card-media">${media}</div>`}
    <div class="card-body">
      <h3 class="card-title">${link ? `<a href="${link}">${a.title}</a>` : a.title}</h3>
      <p class="card-desc">${a.description}</p>
      ${compact ? "" : `<p class="card-meta">${PARTS[a.part]} · ${a.chapter}</p>`}
      ${link ? `<a class="dive" href="${link}">Dive in →</a>` : `<span class="dive" aria-disabled="true" style="opacity:.55">Coming soon</span>`}
    </div>
  </article>`;
}

// Only published pages are listed; a page joins the grid when its slug is added to READY.
const live = ARTICLES.filter((a) => READY.has(a.slug));
const explainers = live.filter((a) => a.kind === "explainer");
const toolkit = live.filter((a) => a.kind === "toolkit");
document.querySelectorAll('[data-stat="articles"]').forEach((el) => (el.textContent = live.length));
document.querySelector("#articles").innerHTML = explainers.map((a) => card(a)).join("");
document.querySelector("#toolkit-grid").innerHTML = toolkit.map((a) => card(a, { compact: true })).join("");

// Part filter
const filters = document.querySelector("#filters");
const parts = ["all", ...new Set(explainers.map((a) => a.part))];
filters.innerHTML = parts
  .map((p) => `<button type="button" class="filter${p === "all" ? " is-active" : ""}" data-part="${p}">${p === "all" ? "All" : `${p} · ${PARTS[p]}`}</button>`)
  .join("");
filters.addEventListener("click", (e) => {
  const b = e.target.closest(".filter");
  if (!b) return;
  filters.querySelectorAll(".filter").forEach((x) => x.classList.toggle("is-active", x === b));
  document.querySelectorAll("#articles .card").forEach((c) => c.classList.toggle("is-hidden", b.dataset.part !== "all" && c.dataset.part !== b.dataset.part));
});

// Reading-order links
document.querySelectorAll(".plan-links").forEach((el) => {
  el.innerHTML = el.dataset.slugs
    .split(" ")
    .map((s) => ARTICLES.find((a) => a.slug === s))
    .filter((a) => READY.has(a.slug))
    .map((a) => `<a href="${href(a.slug)}">${a.title} →</a>`)
    .join("");
});

document.querySelector("#home-foot").innerHTML = siteFootHtml();

/* ---------------- Intro illustration: Dot at the whiteboard ---------------- */
mountClassroom("#intro-art");
