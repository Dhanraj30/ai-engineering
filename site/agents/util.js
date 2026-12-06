// Small drawing helpers shared by this article's figures.
import { C } from "../shared/js/viz.js";

/** Tool families, coloured the same everywhere in the article. */
export const KIND = {
  read: { fill: C.cyan, label: "read" },
  capability: { fill: C.mint, label: "capability" },
  write: { fill: C.salmon, label: "write" },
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
    get id() {
      return run;
    },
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
