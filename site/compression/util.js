// Small helpers used by several compression figures (kept local to this page).
import { C } from "../shared/js/viz.js";

/** Add an arrowhead marker to `svg` and return its url(). Ids must be unique per page. */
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
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,0L10,5L0,10z")
    .attr("fill", color);
  return `url(#${id})`;
}

/** Write multi-line text into an SVG <text> as tspans. */
export function lines(textSel, arr, lh = 16) {
  textSel.selectAll("tspan").remove();
  arr.forEach((t, i) =>
    textSel
      .append("tspan")
      .attr("x", textSel.attr("x"))
      .attr("dy", i === 0 ? 0 : lh)
      .html(t)
  );
  return textSel;
}

/** Standard normal sampler driven by a seeded uniform generator (Box–Muller). */
export function normalFrom(rand) {
  return () => {
    let u = 0;
    while (u === 0) u = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
  };
}

/** Diverging fill for signed weights: sky (negative) → white → magenta (positive). */
export function divergingFill(v, max) {
  const t = Math.max(-1, Math.min(1, v / max));
  return t < 0 ? mix(C.white, C.sky, -t) : mix(C.white, C.magenta, t);
}

function mix(a, b, t) {
  const pa = hex(a);
  const pb = hex(b);
  const c = pa.map((x, i) => Math.round(x + (pb[i] - x) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function hex(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
