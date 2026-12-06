import "../shared/styles/tokens.css";
import "../shared/styles/base.css";
import "../shared/styles/article.css";
import "./style.css";

import { initArticle } from "../shared/js/site.js";
import { mountHero } from "./hero.js";
import { mountReact } from "./react.js";
import { mountCompound } from "./compound.js";
import { mountCalling } from "./calling.js";
import { mountToolDesign } from "./tooldesign.js";
import { mountPatterns } from "./patterns.js";
import { mountMemory } from "./memory.js";
import { mountEvalTrace } from "./evaltrace.js";
import { mountMxN, mountMcpArch } from "./mcp.js";
import { mountSession } from "./session.js";
import { mountGuard } from "./guard.js";

initArticle("agents");

// Each figure is independent: one failing must never blank the page.
const figures = [
  () => mountHero("#hero-viz"),
  mountReact,
  mountCompound,
  mountCalling,
  () => mountToolDesign("#tooldesign"),
  mountPatterns,
  mountMemory,
  mountEvalTrace,
  mountMxN,
  mountMcpArch,
  mountSession,
  mountGuard,
];
for (const mount of figures) {
  try {
    mount();
  } catch (err) {
    console.error("figure failed to mount", err);
  }
}
