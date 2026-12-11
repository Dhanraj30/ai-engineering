import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountPatches } from "./patches.js";
import { mountFusion } from "./fusion.js";
import { mountClip } from "./clip.js";
import { mountAudio } from "./audio.js";
import { mountVideo } from "./video.js";
import { mountDocs } from "./docs.js";
import { mountMmRag } from "./mmrag.js";

initArticle("multimodal");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountPatches,
  mountFusion,
  mountClip,
  mountAudio,
  mountVideo,
  mountDocs,
  mountMmRag,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
