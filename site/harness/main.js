import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountAnatomy } from "./anatomy.js";
import { mountLoop } from "./loop.js";
import { mountQuadrant } from "./quadrant.js";
import { mountLeft } from "./left.js";
import { mountMap } from "./map.js";
import { mountShift } from "./shift.js";
import { mountEntropy } from "./entropy.js";
import { mountChecklist } from "./checklist.js";

initArticle("harness");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountAnatomy,
  mountLoop,
  mountQuadrant,
  mountLeft,
  mountMap,
  mountShift,
  mountEntropy,
  mountChecklist,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
