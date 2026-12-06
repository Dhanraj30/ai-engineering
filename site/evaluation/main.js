import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountPerplexity } from "./perplexity.js";
import { mountPassK } from "./passk.js";
import { mountSimilarity, mountCosine } from "./similarity.js";
import { mountJudge } from "./judge.js";
import { mountElo } from "./elo.js";
import { mountLatency } from "./latency.js";
import { mountFunnel } from "./funnel.js";
import { mountSlicing } from "./slicing.js";
import { mountLoop } from "./loop.js";

initArticle("evaluation");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountPerplexity,
  mountPassK,
  mountSimilarity,
  mountCosine,
  mountJudge,
  mountElo,
  mountLatency,
  mountFunnel,
  mountSlicing,
  mountLoop,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
