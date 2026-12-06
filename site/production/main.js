import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountArchitecture } from "./architecture.js";
import { mountPii } from "./guardrails.js";
import { mountRouter } from "./router.js";
import { mountCache } from "./cache.js";
import { mountObservability } from "./observability.js";
import { mountFeedback } from "./feedback.js";
import { mountOwasp } from "./owasp.js";

initArticle("production");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountArchitecture,
  () => mountPii("#pii-demo"),
  mountRouter,
  mountCache,
  mountObservability,
  () => mountFeedback("#feedback-demo"),
  () => mountOwasp("#owasp"),
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
