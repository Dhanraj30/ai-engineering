// Small drawing helpers used by several figures on this page.
import { C } from "../shared/js/viz.js";

/** Append an arrowhead marker to `svg` and return its url(). */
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

/** Diagonal hatch pattern (reserved-but-idle memory, wasted slots). */
export function hatchPattern(svg, id, { bg = C.paper, line = C.stone, width = 3 } = {}) {
  let defs = svg.select("defs");
  if (defs.empty()) defs = svg.append("defs");
  const p = defs
    .append("pattern")
    .attr("id", id)
    .attr("patternUnits", "userSpaceOnUse")
    .attr("width", 6)
    .attr("height", 6)
    .attr("patternTransform", "rotate(45)");
  p.append("rect").attr("width", 6).attr("height", 6).attr("fill", bg);
  p.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 6).attr("stroke", line).attr("stroke-width", width);
  return `url(#${id})`;
}

/** Bracket with end ticks, drawn horizontally at y from x1 to x2, label above. */
export function bracket(g, { x1, x2, y, label, color = C.ink, up = true, cls = "viz-label" }) {
  const t = up ? -6 : 6;
  const grp = g.append("g");
  grp
    .append("path")
    .attr("d", `M${x1},${y + t} V${y} H${x2} V${y + t}`)
    .attr("fill", "none")
    .attr("stroke", color)
    .attr("stroke-width", 2);
  grp
    .append("text")
    .attr("class", `${cls} halo`)
    .attr("x", (x1 + x2) / 2)
    .attr("y", up ? y - 8 : y + 18)
    .attr("text-anchor", "middle")
    .style("fill", color)
    .text(label);
  return grp;
}

/** Format seconds compactly: 0.045 -> "45 ms", 3.2 -> "3.2 s". */
export function secs(s) {
  if (s < 1) return `${Math.round(s * 1000)} ms`;
  return `${s < 10 ? s.toFixed(2) : s.toFixed(1)} s`;
}

/** Binary byte formatter that prefers "0.5 MB" over "512 KB" for KV sizes. */
export function kvBytes(b) {
  const KB = 1024;
  const MB = KB * 1024;
  const GB = MB * 1024;
  const trim = (v) => (v >= 100 ? Math.round(v).toString() : v >= 10 ? v.toFixed(1).replace(/\.0$/, "") : v.toFixed(2).replace(/0$/, "").replace(/\.0$/, ""));
  if (b >= GB * 0.95) return `${trim(b / GB)} GB`;
  if (b >= MB * 0.5) return `${trim(b / MB)} MB`;
  if (b >= KB) return `${trim(b / KB)} KB`;
  return `${b} B`;
}
