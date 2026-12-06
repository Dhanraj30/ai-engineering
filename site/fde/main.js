import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountGap } from "./gap.js";
import { mountRoles, mountSkills } from "./roles.js";
import { mountLifecycle } from "./lifecycle.js";
import { mountDiscovery, mountScoping, mountScoreboard } from "./discovery.js";
import { mountDecomposition } from "./decompose.js";
import { mountFramework } from "./framework.js";
import { mountDesigns, mountVectorCalc } from "./designs.js";
import { mountQuiz } from "./quiz.js";

initArticle("fde");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountGap,
  mountRoles,
  mountSkills,
  mountLifecycle,
  mountDiscovery,
  mountScoping,
  mountScoreboard,
  mountDecomposition,
  mountFramework,
  mountDesigns,
  mountVectorCalc,
  mountQuiz,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
