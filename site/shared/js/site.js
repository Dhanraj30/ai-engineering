// Site chrome shared by every page: masthead, reading progress, "more
// articles" footer, KaTeX rendering, reveal-on-scroll and a tooltip.
import katex from "katex";
import "katex/dist/katex.min.css";
import { ARTICLES, PARTS, articleBySlug, neighbours } from "./articles.js";

export const SITE = {
  name: "AIE",
  fullName: "AI Engineering",
  tagline: "Visual, interactive articles on how modern AI systems work and how they are built",
  author: "Dhanraj Avhad",
  authorUrl: "https://github.com/Dhanraj30",
};

/** Path from the current page back to the site root ("./" on home, "../" in an article). */
export const ROOT = document.body.dataset.root ?? "./";

export const href = (slug) => `${ROOT}${slug}/`;
export const thumb = (slug) => `${ROOT}thumbs/${slug}.svg`;

export function brandMark(size = 34) {
  return `<svg class="brand-mark" width="${size}" height="${size}" viewBox="0 0 34 34" aria-hidden="true">
    <rect x="2" y="2" width="30" height="30" rx="3" fill="#fff" stroke="#232f3e" stroke-width="3"/>
    <path d="M2 10.5H32" stroke="#232f3e" stroke-width="3"/>
    <circle cx="7" cy="6.3" r="1.4" fill="#fc6a49"/>
    <rect x="6.5" y="15.5" width="6" height="11" fill="#fbd8bf" stroke="#232f3e" stroke-width="1.6"/>
    <rect x="14" y="15.5" width="6" height="11" fill="#f46ebb" stroke="#232f3e" stroke-width="1.6"/>
    <rect x="21.5" y="15.5" width="6" height="11" fill="#ffdf50" stroke="#232f3e" stroke-width="1.6"/>
  </svg>`;
}

export const brandWord = () =>
  `<span class="brand-word"><b>[</b>${SITE.name}<b>]</b></span><span class="brand-full">${SITE.fullName}</span>`;

function mountMasthead() {
  if (document.querySelector(".masthead")) return;
  const el = document.createElement("header");
  el.className = "masthead";
  el.innerHTML = `<a class="brand" href="${ROOT}" aria-label="${SITE.name}: all articles">${brandMark()}${brandWord()}</a>`;
  document.body.prepend(el);
}

function mountProgress() {
  const bar = document.createElement("div");
  bar.className = "progress";
  bar.innerHTML = "<span></span>";
  document.body.append(bar);
  const fill = bar.firstElementChild;

  const pill = document.createElement("a");
  pill.className = "home-pill";
  pill.href = ROOT;
  pill.textContent = "← All articles";
  document.body.append(pill);

  // On phones the pill sits over the content, so show it only while the reader
  // scrolls back up (or reaches the end), the usual "where's the menu" gesture.
  const narrow = matchMedia("(max-width: 950px)");
  let ticking = false;
  let lastY = scrollY;
  let goingUp = false;
  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? scrollY / max : 0;
    fill.style.transform = `scaleX(${p})`;
    if (Math.abs(scrollY - lastY) > 6) {
      goingUp = scrollY < lastY;
      lastY = scrollY;
    }
    const pastHero = scrollY > innerHeight * 0.9;
    pill.classList.toggle("is-visible", pastHero && (!narrow.matches || goingUp || p > 0.98));
    ticking = false;
  };
  addEventListener(
    "scroll",
    () => {
      if (!ticking) requestAnimationFrame(update), (ticking = true);
    },
    { passive: true }
  );
  update();
}

function mountMore(slug) {
  const picks = neighbours(slug, 3);
  const el = document.createElement("footer");
  el.className = "more";
  el.innerHTML = `
    <div class="more-inner">
      <h2>More articles</h2>
      <div class="more-grid">
        ${picks
          .map(
            (a) => `
          <a class="more-card" href="${href(a.slug)}">
            <img src="${thumb(a.slug)}" alt="" loading="lazy" />
            <h3>${a.title}</h3>
            <p>${a.description}</p>
          </a>`
          )
          .join("")}
      </div>
      ${siteFootHtml()}
    </div>`;
  document.body.append(el);
}

export function siteFootHtml() {
  return `<div class="site-foot">
    <p><strong>${SITE.name}</strong> (${SITE.fullName}) is written and built by <a href="${SITE.authorUrl}">${SITE.author}</a>.
    The articles follow the chapter structure of Chip Huyen's <em>AI Engineering</em> (O'Reilly, 2025) and draw on
    2025–26 sources listed at the end of each one. The visual-essay format is inspired by
    <a href="https://mlu-explain.github.io/">MLU-Explain</a>. Interactive figures are simplified teaching models, not benchmarks.</p>
  </div>`;
}

/** Render every element with class .tex (inline) or .tex-block (display) through KaTeX. */
export function renderMath(root = document) {
  root.querySelectorAll(".tex, .tex-block").forEach((el) => {
    if (el.dataset.rendered) return;
    const src = el.dataset.tex ?? el.textContent;
    katex.render(src, el, {
      displayMode: el.classList.contains("tex-block"),
      throwOnError: false,
    });
    el.dataset.rendered = "1";
  });
}

function initReveal() {
  const els = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    els.forEach((e) => e.classList.add("is-in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      }),
    { rootMargin: "0px 0px -10% 0px" }
  );
  els.forEach((e) => io.observe(e));
}

function fillKicker(slug) {
  const a = articleBySlug(slug);
  const k = document.querySelector("[data-kicker]");
  if (a && k && !k.textContent.trim()) k.textContent = `Part ${a.part} · ${PARTS[a.part]} · ${a.chapter}`;
  const by = document.querySelector("[data-byline]");
  if (by && !by.innerHTML.trim()) by.innerHTML = `By <a href="${SITE.authorUrl}">${SITE.author}</a>`;
}

/** Call once from every article's main.js. */
export function initArticle(slug) {
  document.body.classList.add("article");
  mountMasthead();
  mountProgress();
  fillKicker(slug);
  renderMath();
  initReveal();
  mountMore(slug);
}

/* ---------- Tooltip (one shared element) ---------- */
let tipEl;
export const tooltip = {
  show(html, event) {
    if (!tipEl) {
      tipEl = document.createElement("div");
      tipEl.className = "tooltip";
      tipEl.setAttribute("role", "tooltip");
      document.body.append(tipEl);
    }
    tipEl.innerHTML = html;
    tipEl.classList.add("is-visible");
    this.move(event);
  },
  move(event) {
    if (!tipEl || !event) return;
    const pad = 14;
    const w = tipEl.offsetWidth;
    const h = tipEl.offsetHeight;
    let x = event.clientX + pad;
    let y = event.clientY + pad;
    if (x + w > innerWidth - 8) x = event.clientX - w - pad;
    if (y + h > innerHeight - 8) y = event.clientY - h - pad;
    tipEl.style.left = `${x}px`;
    tipEl.style.top = `${y}px`;
  },
  hide() {
    tipEl?.classList.remove("is-visible");
  },
};

export { ARTICLES, PARTS };
