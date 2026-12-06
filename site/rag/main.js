import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountPipeline } from "./pipeline.js";
import { mountChunking } from "./chunking.js";
import { mountEmbed } from "./embed.js";
import { mountHybrid } from "./hybrid.js";
import { mountRerank } from "./rerank.js";
import { mountAnn } from "./ann.js";
import { mountMetrics } from "./metrics.js";
import { mountFailures } from "./failures.js";

initArticle("rag");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountPipeline,
  mountChunking,
  mountEmbed,
  mountHybrid,
  mountRerank,
  mountAnn,
  mountMetrics,
  mountFailures,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
