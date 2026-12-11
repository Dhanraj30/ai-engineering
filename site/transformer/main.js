import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountOrder } from "./order.js";
import { mountRope } from "./rope.js";
import { mountQkv } from "./qkv.js";
import { mountMask } from "./mask.js";
import { mountHeads } from "./heads.js";
import { mountBlock } from "./block.js";
import { mountFamilies } from "./families.js";
import { mountMoe } from "./moe.js";

initArticle("transformer");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountOrder,
  mountRope,
  mountQkv,
  mountMask,
  mountHeads,
  mountBlock,
  mountFamilies,
  mountMoe,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
