// Small drawing helpers shared by this article's figures.
import { C } from "../shared/js/viz.js";

/** Tool families, coloured as in the Agents, Tools & MCP article. */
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

/** Write wrapped lines into an SVG <text> as tspans. */
export function lines(textSel, arr, dy = 16) {
  const x = textSel.attr("x") ?? 0;
  textSel.selectAll("tspan").remove();
  arr.forEach((l, i) => textSel.append("tspan").attr("x", x).attr("dy", i ? dy : 0).text(l));
  return textSel;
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

/** Make an SVG group behave like a button: focusable, Enter/Space activates. */
export function clickable(g, label, onActivate) {
  g.attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", label)
    .style("cursor", "pointer")
    .on("click", onActivate)
    .on("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        onActivate(ev);
      }
    });
  return g;
}
