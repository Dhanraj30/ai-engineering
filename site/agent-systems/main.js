import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountArch } from "./arch.js";
import { mountDurable } from "./durable.js";
import { mountResilience } from "./resilience.js";
import { mountMulti } from "./multiagent.js";
import { mountMemoryManager, mountTenant } from "./memory.js";
import { mountSecure } from "./secure.js";

initArticle("agent-systems");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountArch,
  mountDurable,
  mountResilience,
  mountMulti,
  mountMemoryManager,
  mountTenant,
  mountSecure,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
