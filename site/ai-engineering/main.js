import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountStory } from "./story.js";
import { mountLabels } from "./labels.js";
import { mountLmTypes } from "./lmtypes.js";
import { mountApps, mountRollout } from "./apps.js";
import { mountCost, mountTail } from "./planning.js";
import { mountStack } from "./stack.js";
import { mountCompare } from "./compare.js";

initArticle("ai-engineering");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountStory,
  mountLabels,
  mountLmTypes,
  mountApps,
  mountRollout,
  mountCost,
  mountTail,
  mountStack,
  mountCompare,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
