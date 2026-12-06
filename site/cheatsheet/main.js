import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountFormulas } from "./formulas.js";
import { mountNumbers, mountPicker, mountGlossary } from "./widgets.js";
import { READING, READING_NOTE } from "./data.js";

initArticle("cheatsheet");

function mountReading(sel) {
  const root = document.querySelector(sel);
  root.innerHTML =
    READING.map((g) => `<h3>${g.group}</h3><ul>${g.items.map((i) => `<li>${i}</li>`).join("")}</ul>`).join("") +
    `<p class="reading-note">${READING_NOTE}</p>`;
}

// Each widget is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  () => mountFormulas("#formula-grid"),
  () => mountNumbers("#numbers-grid", "#numbers-controls"),
  () => mountPicker("#picker"),
  () => mountGlossary("#glossary-app"),
  () => mountReading("#reading-list"),
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
