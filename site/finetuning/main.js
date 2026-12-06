import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountDecide } from "./decide.js";
import { mountMemory } from "./memory.js";
import { mountBits, mountQuant } from "./formats.js";
import { mountLoraCount, mountLifecycle } from "./lora.js";
import { mountTactics } from "./tactics.js";
import { mountMerging } from "./merging.js";
import { mountCurve, mountFlywheel, mountSynth, mountDedupe } from "./data.js";

initArticle("finetuning");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountDecide,
  mountMemory,
  mountBits,
  mountQuant,
  mountLoraCount,
  mountLifecycle,
  mountTactics,
  mountMerging,
  mountCurve,
  mountFlywheel,
  mountSynth,
  mountDedupe,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
