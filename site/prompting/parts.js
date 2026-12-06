// The eight things that compete for space in a context window (from the notes'
// "What fills the context window" figure), with one colour each. Shared by the
// hero, the budget figure and the desk scene so a colour always means one thing.
import { C } from "../shared/js/viz.js";

export const PARTS = [
  { id: "sys", label: "System prompt", short: "system", tiny: "sys", color: C.violet, text: C.white },
  { id: "tools", label: "Tool definitions", short: "tools", tiny: "tools", color: C.magenta, text: C.ink },
  { id: "ex", label: "Few-shot examples", short: "examples", tiny: "ex.", color: C.mint, text: C.ink },
  { id: "docs", label: "Retrieved documents", short: "docs", tiny: "docs", color: C.cyan, text: C.ink },
  { id: "hist", label: "Conversation history", short: "history", tiny: "hist.", color: C.sky, text: C.white },
  { id: "res", label: "Tool results", short: "tool results", tiny: "results", color: C.banana, text: C.ink },
  { id: "mem", label: "Memory notes", short: "memory", tiny: "mem.", color: C.coral, text: C.ink },
  { id: "user", label: "User request", short: "request", tiny: "req.", color: C.peach, text: C.ink },
];

export const PART = Object.fromEntries(PARTS.map((p) => [p.id, p]));

/** 1234 -> "1.2k", 200000 -> "200k", 1e6 -> "1M". */
export function ktok(n) {
  if (n >= 1e6) return `${+(n / 1e6).toFixed(n % 1e6 ? 1 : 0)}M`;
  if (n >= 1000) return `${+(n / 1000).toFixed(n < 10000 && n % 1000 ? 1 : 0)}k`;
  return `${Math.round(n)}`;
}

export const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Arrow-head marker in `svg`'s defs; returns the url() to use. */
export function arrowMarker(svg, id, color) {
  let defs = svg.select("defs");
  if (defs.empty()) defs = svg.append("defs");
  defs
    .append("marker")
    .attr("id", id)
    .attr("viewBox", "0 0 10 10")
    .attr("refX", 8)
    .attr("refY", 5)
    .attr("markerWidth", 6)
    .attr("markerHeight", 6)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,0L10,5L0,10z")
    .attr("fill", color);
  return `url(#${id})`;
}
