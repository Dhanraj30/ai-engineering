import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountPyramid } from "./pyramid.js";
import { mountIsolate } from "./isolate.js";
import { mountFlaky } from "./flaky.js";
import { mountDebug } from "./debug.js";
import { mountErrors } from "./errors.js";
import { mountSimUser } from "./simuser.js";
import { mountLadder } from "./ladder.js";
import { mountChecklist } from "./checklist.js";

initArticle("agent-testing");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountPyramid,
  mountIsolate,
  mountFlaky,
  mountDebug,
  mountErrors,
  mountSimUser,
  mountLadder,
  mountChecklist,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
