import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountLadder } from "./ladder.js";
import { mountAnatomy } from "./anatomy.js";
import { mountTemplate } from "./template.js";
import { mountNeedle } from "./needle.js";
import { mountMakeover } from "./makeover.js";
import { mountBudget } from "./budget.js";
import { mountDesk } from "./desk.js";
import { mountAttacks } from "./attacks.js";
import { mountInject } from "./inject.js";
import { mountDefence } from "./defence.js";

initArticle("prompting");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountLadder,
  mountAnatomy,
  mountTemplate,
  mountNeedle,
  mountMakeover,
  mountBudget,
  mountDesk,
  mountAttacks,
  mountInject,
  mountDefence,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
