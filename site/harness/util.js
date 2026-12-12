// Small drawing helpers shared by this article's figures.
import { C } from "../shared/js/viz.js";

/** Colours for the two kinds of control, the same in every figure on the page. */
export const KIND = {
  guide: { fill: C.cyan, label: "guide" },
  sensor: { fill: C.banana, label: "sensor" },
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

/** Rough width of a run of text in px for a given font size (no DOM measuring). */
export const textW = (s, size = 12, k = 0.56) => s.length * size * k;

/** Escape text for innerHTML. */
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Make an SVG group behave like a button: click, Enter/Space, and optionally hover/focus. */
export function asButton(sel, label, onPick, { hover = false } = {}) {
  sel
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", label)
    .style("cursor", "pointer")
    .on("click", (e, d) => {
      e.stopPropagation();
      onPick(d);
    })
    .on("keydown", (e, d) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onPick(d);
      }
    });
  if (hover) sel.on("mouseenter", (e, d) => onPick(d)).on("focus", (e, d) => onPick(d));
  return sel;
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
