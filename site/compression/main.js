import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountQuant } from "./quant.js";
import { mountPrune } from "./prune.js";
import { mountLowRank } from "./lowrank.js";
import { mountDistil } from "./distil.js";
import { mountRoute } from "./route.js";
import { mountPick } from "./pick.js";

initArticle("compression");

// Each figure is independent: one failing must never blank the page.
const figures = [() => mountHero("#hero-viz"), mountQuant, mountPrune, mountLowRank, mountDistil, mountRoute, mountPick];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
