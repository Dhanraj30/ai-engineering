// Small drawing helpers shared by this article's figures.
import { C } from "../shared/js/viz.js";

/** One colour per modality, used the same way in every figure on the page. */
export const MOD = {
  text: { fill: C.peach, label: "text" },
  image: { fill: C.cyan, label: "image" },
  audio: { fill: C.mint, label: "audio" },
  video: { fill: C.pink, label: "video" },
};

/** Arrowhead markers. Returns (name) => "url(#prefix-name)". */
export function arrows(svg, prefix, colors = { ink: C.ink, hl: C.orange }, size = 6) {
  const defs = svg.append("defs");
  for (const [name, fill] of Object.entries(colors)) {
    defs
      .append("marker")
      .attr("id", `${prefix}-${name}`)
      .attr("viewBox", "0 0 10 10")
      .attr("refX", 8)
      .attr("refY", 5)
      .attr("markerWidth", size)
      .attr("markerHeight", size)
      .attr("orient", "auto-start-reverse")
      .append("path")
      .attr("d", "M0,0L10,5L0,10z")
      .attr("fill", fill);
  }
  return (name) => `url(#${prefix}-${name})`;
}

/** Diagonal hatch pattern for "dropped" or "over budget" regions. */
export function hatch(svg, id, { bg = C.white, line = C.rose, width = 2 } = {}) {
  let defs = svg.select("defs");
  if (defs.empty()) defs = svg.append("defs");
  const p = defs
    .append("pattern")
    .attr("id", id)
    .attr("patternUnits", "userSpaceOnUse")
    .attr("width", 7)
    .attr("height", 7)
    .attr("patternTransform", "rotate(45)");
  p.append("rect").attr("width", 7).attr("height", 7).attr("fill", bg);
  p.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 7).attr("stroke", line).attr("stroke-width", width);
  return `url(#${id})`;
}

/** Greedy word wrap by character count (we never measure the DOM). */
export function wrap(text, max) {
  const words = text.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (cur && (cur + " " + w).length > max) {
      lines.push(cur);
      cur = w;
    } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Cancellable sleep for async animation loops. Rejects with STOP when the run id changes. */
export const STOP = Symbol("stop");
export function makeRunner() {
  let run = 0;
  return {
    next() {
      return ++run;
    },
    wait(ms, id) {
      return new Promise((res, rej) => setTimeout(() => (id === run ? res() : rej(STOP)), ms));
    },
    check(id) {
      if (id !== run) throw STOP;
    },
  };
}

/** Swallow our own cancellations (STOP, or an interrupted transition's undefined). */
export function quiet(e) {
  if (e !== STOP && e !== undefined) console.error(e);
}

/* ------------------------------------------------------------------ */
/* The little landscape used as "the image" throughout the article.    */
/* It is defined as a colour function on the unit square, so a figure  */
/* can sample it at any resolution (see the patch figure), and as      */
/* vector shapes for crisp thumbnails.                                 */
/* ------------------------------------------------------------------ */
const SUN = { x: 0.72, y: 0.26, r: 0.12 };
const farHill = (x) => 0.6 - 0.1 * Math.sin(Math.PI * x * 1.3 + 0.3);
const nearHill = (x) => 0.78 - 0.07 * Math.sin(Math.PI * x * 1.8 + 1.4);
const HOUSE = { x0: 0.2, x1: 0.38, y0: 0.6, y1: 0.76, roof: 0.5 };
const SKY = "#c8f4fa";

/** Colour of the scene at (u, v) in [0,1]², v pointing down. */
export function sceneColor(u, v, sunY = SUN.y) {
  const inRoof = v >= HOUSE.roof && v < HOUSE.y0 && Math.abs(u - (HOUSE.x0 + HOUSE.x1) / 2) <= ((v - HOUSE.roof) / (HOUSE.y0 - HOUSE.roof)) * ((HOUSE.x1 - HOUSE.x0) / 2 + 0.02);
  if (v >= nearHill(u)) return C.good;
  if (u >= HOUSE.x0 && u <= HOUSE.x1 && v >= HOUSE.y0 && v <= HOUSE.y1) {
    if (u > 0.26 && u < 0.32 && v > 0.67) return C.ink; // door
    return C.salmon;
  }
  if (inRoof) return C.rose;
  if (v >= farHill(u)) return C.mint;
  if ((u - SUN.x) ** 2 + (v - sunY) ** 2 <= SUN.r ** 2) return C.banana;
  return SKY;
}

/** Draw the scene as vector shapes into g, filling a size×size square at (x, y). */
export function drawScene(g, { x = 0, y = 0, size = 100, sunY = SUN.y, stroke = 2, clipId }) {
  const s = size;
  const root = g.append("g").attr("transform", `translate(${x},${y})`);
  if (clipId) {
    root.append("clipPath").attr("id", clipId).append("rect").attr("width", s).attr("height", s);
  }
  const inner = root.append("g").attr("clip-path", clipId ? `url(#${clipId})` : null);
  inner.append("rect").attr("width", s).attr("height", s).attr("fill", SKY);
  inner
    .append("circle")
    .attr("class", "scene-sun")
    .attr("cx", SUN.x * s)
    .attr("cy", sunY * s)
    .attr("r", SUN.r * s)
    .attr("fill", C.banana)
    .attr("stroke", C.ink)
    .attr("stroke-width", stroke * 0.6);
  const hill = (f) => {
    const pts = [];
    for (let i = 0; i <= 40; i++) pts.push([(i / 40) * s, f(i / 40) * s]);
    return `M${pts.map((p) => p.join(",")).join("L")}L${s},${s}L0,${s}Z`;
  };
  inner.append("path").attr("d", hill(farHill)).attr("fill", C.mint).attr("stroke", C.ink).attr("stroke-width", stroke * 0.6);
  const hx0 = HOUSE.x0 * s;
  const hx1 = HOUSE.x1 * s;
  inner
    .append("rect")
    .attr("x", hx0)
    .attr("y", HOUSE.y0 * s)
    .attr("width", hx1 - hx0)
    .attr("height", (HOUSE.y1 - HOUSE.y0) * s)
    .attr("fill", C.salmon)
    .attr("stroke", C.ink)
    .attr("stroke-width", stroke * 0.6);
  inner
    .append("path")
    .attr("d", `M${hx0 - 0.02 * s},${HOUSE.y0 * s} L${(hx0 + hx1) / 2},${HOUSE.roof * s} L${hx1 + 0.02 * s},${HOUSE.y0 * s}Z`)
    .attr("fill", C.rose)
    .attr("stroke", C.ink)
    .attr("stroke-width", stroke * 0.6);
  inner
    .append("rect")
    .attr("x", 0.26 * s)
    .attr("y", 0.67 * s)
    .attr("width", 0.06 * s)
    .attr("height", 0.09 * s)
    .attr("fill", C.ink);
  inner.append("path").attr("d", hill(nearHill)).attr("fill", C.good).attr("stroke", C.ink).attr("stroke-width", stroke * 0.6);
  root.append("rect").attr("width", s).attr("height", s).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", stroke);
  return root;
}
