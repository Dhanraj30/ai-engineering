import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountTimeline } from "./timeline.js";
import { mountRoofline, mountCeiling } from "./roofline.js";
import { mountMetrics } from "./metrics.js";
import { mountSpecScrolly, mountSpecSim } from "./speculative.js";
import { mountKV } from "./kvcache.js";
import { mountPaged } from "./paged.js";
import { mountBatching, mountDisagg } from "./batching.js";
import { mountPrefix } from "./prefix.js";
import { mountParallel } from "./parallel.js";
import { mountDesign } from "./design.js";

initArticle("inference");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountTimeline,
  mountRoofline,
  mountCeiling,
  mountMetrics,
  mountSpecScrolly,
  mountSpecSim,
  mountKV,
  mountPaged,
  mountBatching,
  mountDisagg,
  mountPrefix,
  mountParallel,
  mountDesign,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
