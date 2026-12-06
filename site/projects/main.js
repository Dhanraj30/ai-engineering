import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountRoadmap } from "./roadmap.js";
import { mountDetails } from "./details.js";
import { mountMatrix } from "./matrix.js";
import { mountStack, mountReadme } from "./widgets.js";

initArticle("projects");

// The roadmap and the matrix open project plans, so mount the plans first.
let details = null;
const openPlan = (n) => details?.open(n);

// Each widget is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  () => (details = mountDetails("#projects-list", "#projects-bar")),
  () => mountRoadmap("#roadmap", "#roadmap-controls", "#roadmap-status", { onOpen: openPlan }),
  () => mountStack("#stack"),
  () => mountMatrix("#matrix", "#matrix-controls", "#matrix-summary", { onOpen: openPlan }),
  () => mountReadme("#readme-pick", "#readme-sheet"),
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
