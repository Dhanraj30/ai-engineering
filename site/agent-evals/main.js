import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountShift } from "./shift.js";
import { mountVocab } from "./vocab.js";
import { mountGrade } from "./grade.js";
import { mountCalib } from "./calib.js";
import { mountPassK } from "./passk.js";
import { mountNoise } from "./noise.js";
import { mountPipeline } from "./pipeline.js";
import { mountHarness } from "./harness.js";

initArticle("agent-evals");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountShift,
  mountVocab,
  mountGrade,
  mountCalib,
  mountPassK,
  mountNoise,
  mountPipeline,
  mountHarness,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
