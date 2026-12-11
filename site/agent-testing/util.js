// Small drawing helpers shared by this article's figures.
import { C } from "../shared/js/viz.js";

/** Span kinds, coloured the same in every trace on the page. */
export const SPAN = {
  root: { fill: C.stone, label: "agent run" },
  llm: { fill: C.magenta, label: "model call" },
  tool: { fill: C.peach, label: "tool call" },
  guard: { fill: C.cyan, label: "check" },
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

/** Write wrapped lines into an SVG <text> as tspans. */
export function setLines(textSel, lines, lineHeight = 16) {
  const x = textSel.attr("x");
  textSel.selectAll("tspan").remove();
  lines.forEach((l, i) => textSel.append("tspan").attr("x", x).attr("dy", i ? lineHeight : 0).text(l));
}

/** Escape text for innerHTML. */
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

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

/** A magnifying glass drawn at the origin of `g`: lens radius r, handle to the lower right. */
export function magnifier(g, r = 30) {
  g.append("line")
    .attr("x1", r * 0.7)
    .attr("y1", r * 0.7)
    .attr("x2", r * 1.55)
    .attr("y2", r * 1.55)
    .attr("stroke", C.ink)
    .attr("stroke-width", 9)
    .attr("stroke-linecap", "square");
  const lens = g.append("circle").attr("class", "lens").attr("r", r).attr("fill", C.white).attr("fill-opacity", 0.25).attr("stroke", C.ink).attr("stroke-width", 5);
  g.append("path")
    .attr("d", `M${-r * 0.55},${-r * 0.15} A${r * 0.6},${r * 0.6} 0 0 1 ${-r * 0.15},${-r * 0.55}`)
    .attr("fill", "none")
    .attr("stroke", C.white)
    .attr("stroke-width", 3)
    .attr("stroke-linecap", "round");
  return lens;
}
