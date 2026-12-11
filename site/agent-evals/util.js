// Small drawing helpers shared by this article's figures.
import { C } from "../shared/js/viz.js";

/** Step kinds in a transcript, coloured the same in every figure of the article. */
export const KIND = {
  read: { fill: C.cyan, label: "read tool" },
  write: { fill: C.magenta, label: "write tool" },
  reply: { fill: C.banana, label: "reply" },
  error: { fill: C.red, label: "error / stop" },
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
export function lines(textSel, text, max, lh = 16) {
  const x = textSel.attr("x");
  textSel.selectAll("tspan").remove();
  wrap(text, max).forEach((l, i) =>
    textSel
      .append("tspan")
      .attr("x", x)
      .attr("dy", i ? lh : 0)
      .text(l)
  );
  return textSel;
}

/** A pass/fail badge: a circle with a tick or a cross. Returns the group. */
export function badge(parent, x, y, ok, r = 13) {
  const g = parent.append("g").attr("transform", `translate(${x},${y})`);
  g.append("circle").attr("r", r).attr("fill", ok ? C.mint : C.salmon).attr("stroke", C.ink).attr("stroke-width", 2);
  g.append("text")
    .attr("text-anchor", "middle")
    .attr("y", r * 0.38)
    .style("font", `900 ${Math.round(r * 1.05)}px var(--font-heavy)`)
    .attr("fill", C.ink)
    .text(ok ? "✓" : "✗");
  return g;
}

/** Binomial draw: number of successes in n trials with probability p. */
export function binom(n, p, rand = Math.random) {
  let k = 0;
  for (let i = 0; i < n; i++) if (rand() < p) k++;
  return k;
}

/** Cancellable sleep for async animation loops. */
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
