import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountDeck } from "./deck.js";
import { mountCoding } from "./coding.js";

initArticle("interview");

// Each widget is independent: one failing must never blank the page.
const figures = [() => mountHero("#hero-viz"), () => mountDeck("#deck-app"), () => mountCoding("#coding")];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
