// Small helpers used by several finetuning figures (kept local to this page).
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

/** A small padlock glyph centred at (x, y): "frozen". */
export function padlock(g, x, y, color = C.ink, s = 1) {
  const p = g.append("g").attr("transform", `translate(${x},${y}) scale(${s})`);
  p.append("path")
    .attr("d", "M-4.5,-1 V-5 a4.5,4.5 0 0 1 9,0 V-1")
    .attr("fill", "none")
    .attr("stroke", color)
    .attr("stroke-width", 2);
  p.append("rect").attr("x", -7).attr("y", -1.5).attr("width", 14).attr("height", 10).attr("rx", 1.5).attr("fill", color);
  return p;
}

/** Decimal gigabytes (1 GB = 1e9 bytes), formatted for labels. */
export function gb(bytes) {
  const v = bytes / 1e9;
  if (v >= 100) return `${Math.round(v).toLocaleString()} GB`;
  if (v >= 10) return `${+v.toFixed(1)} GB`;
  if (v >= 1) return `${+v.toFixed(2)} GB`;
  return `${Math.round(v * 1000)} MB`;
}

/** Inverse standard-normal CDF (Acklam's rational approximation). */
export function invNorm(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - lo) return -invNorm(1 - p);
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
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
