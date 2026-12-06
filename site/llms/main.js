import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountSelfSup } from "./selfsup.js";
import { mountBpeSteps, mountTokenizer } from "./bpe.js";
import { mountTransformer } from "./transformer.js";
import { mountAttention, mountScaleDemo } from "./attention.js";
import { mountScaling, mountMoE } from "./scaling.js";
import { mountTraining } from "./training.js";
import { mountSampling } from "./sampling.js";
import { mountVote, mountConstrained, mountSnowball } from "./generation.js";

initArticle("llms");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  () => mountSelfSup("#selfsup"),
  () => mountBpeSteps("#bpe-steps", "#bpe-steps-controls"),
  () => mountTokenizer("#tokenizer"),
  mountTransformer,
  mountAttention,
  mountScaleDemo,
  mountScaling,
  mountMoE,
  mountTraining,
  mountSampling,
  mountVote,
  mountConstrained,
  mountSnowball,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
