// Small SVG helpers for the FDE page (kept local so shared/ stays untouched).
import { C } from "../shared/js/viz.js";

/** Add an arrowhead marker to `svg` and return its url(#id). */
export function arrowMarker(svg, id, color = C.ink, size = 6) {
  let defs = svg.select("defs");
  if (defs.empty()) defs = svg.append("defs");
  defs
    .append("marker")
    .attr("id", id)
    .attr("viewBox", "0 0 10 10")
    .attr("refX", 8)
    .attr("refY", 5)
    .attr("markerWidth", size)
    .attr("markerHeight", size)
    .attr("orient", "auto-start-reverse")
    .append("path")
    .attr("d", "M0,0L10,5L0,10z")
    .attr("fill", color);
  return `url(#${id})`;
}

/** Greedy word-wrap by character count (no DOM measuring). */
export function wrapLines(str, max) {
  const lines = [];
  let cur = "";
  for (const w of String(str).split(/\s+/)) {
    if (cur && (cur + " " + w).length > max) {
      lines.push(cur);
      cur = w;
    } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Fill an existing <text> with wrapped <tspan>s. */
export function setWrapped(text, str, max, lh = 16) {
  const x = text.attr("x");
  text.text(null);
  wrapLines(str, max).forEach((line, i) =>
    text
      .append("tspan")
      .attr("x", x)
      .attr("dy", i ? lh : 0)
      .text(line)
  );
  return text;
}

/** Append a wrapped text block. */
export function textBlock(g, str, { x, y, max, lh = 16, cls = "viz-text", anchor = "start", size = null, weight = null, fill = null } = {}) {
  const t = g.append("text").attr("class", cls).attr("x", x).attr("y", y).attr("text-anchor", anchor);
  if (size) t.style("font-size", `${size}px`);
  if (weight) t.style("font-weight", weight);
  if (fill) t.style("fill", fill);
  return setWrapped(t, str, max, lh);
}

/** A labelled box: rect + centred (optionally two-line) label. Returns the group. */
export function box(g, { x, y, w, h, label, sub = null, fill = C.white, stroke = C.ink, sw = 2, size = 12, cls = "viz-label", subSize = 10.5 }) {
  const b = g.append("g").attr("transform", `translate(${x},${y})`);
  b.append("rect").attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", stroke).attr("stroke-width", sw);
  const lines = Array.isArray(label) ? label : [label];
  const total = lines.length + (sub ? 1 : 0);
  const lh = size + 3;
  const y0 = h / 2 - ((total - 1) * lh) / 2 + size * 0.36;
  lines.forEach((l, i) =>
    b
      .append("text")
      .attr("class", cls)
      .attr("x", w / 2)
      .attr("y", y0 + i * lh)
      .attr("text-anchor", "middle")
      .style("font-size", `${size}px`)
      .text(l)
  );
  if (sub)
    b.append("text")
      .attr("class", "viz-text sub")
      .attr("x", w / 2)
      .attr("y", y0 + lines.length * lh)
      .attr("text-anchor", "middle")
      .style("font-size", `${subSize}px`)
      .text(sub);
  return b;
}

/** Length along `pathEl` closest to point (px, py). */
export function lengthAt(pathEl, px, py, step = 2) {
  const L = pathEl.getTotalLength();
  let best = 0;
  let bd = Infinity;
  for (let l = 0; l <= L; l += step) {
    const q = pathEl.getPointAtLength(l);
    const d = (q.x - px) ** 2 + (q.y - py) ** 2;
    if (d < bd) (bd = d), (best = l);
  }
  return best;
}

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
