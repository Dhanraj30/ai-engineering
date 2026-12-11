// Drawing helpers shared by this article's figures.
import { d3, C } from "../shared/js/viz.js";

/** Query, key and value keep the same colours in every figure on the page. */
export const QKV = {
  q: { fill: C.peach, stroke: C.coral },
  k: { fill: C.pink, stroke: C.magenta },
  v: { fill: C.banana, stroke: C.ink },
};

/** Diverging fill for the numbers inside a vector: blue negative, white zero, coral positive. */
export const vecColor = d3
  .scaleDiverging(d3.piecewise(d3.interpolateRgb, [C.sky, C.white, C.coral]))
  .domain([-1.2, 0, 1.2])
  .clamp(true);

/** Append an arrowhead marker and return its url(). */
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

/** Number with a typographic minus and no "-0.0". */
export function num(v, d = 1) {
  const r = +(+v).toFixed(d);
  if (r === 0) return (0).toFixed(d);
  return `${r < 0 ? "−" : ""}${Math.abs(r).toFixed(d)}`;
}

/** A token chip: rect + centred mono text. Returns the group. */
export function chip(parent, text, { x = 0, y = 0, w = 60, h = 28, fill = C.peach, size = 13, sw = 2 } = {}) {
  const g = parent.append("g").attr("transform", `translate(${x},${y})`);
  g.append("rect")
    .attr("x", -w / 2)
    .attr("y", -h / 2)
    .attr("width", w)
    .attr("height", h)
    .attr("rx", 3)
    .attr("fill", fill)
    .attr("stroke", C.ink)
    .attr("stroke-width", sw);
  g.append("text")
    .attr("class", "viz-mono")
    .attr("text-anchor", "middle")
    .attr("y", size * 0.36)
    .style("font-size", `${size}px`)
    .text(text);
  return g;
}

/**
 * A vector drawn as a strip of coloured cells. Returns the rect selection so
 * callers can recolour it later with `.data(newValues).attr("fill", ...)`.
 */
export function vecCells(parent, values, { x = 0, y = 0, size = 14, vertical = false, color = vecColor, sw = 1 } = {}) {
  return parent
    .append("g")
    .attr("transform", `translate(${x},${y})`)
    .selectAll("rect")
    .data(values)
    .join("rect")
    .attr("x", (d, i) => (vertical ? 0 : i * size))
    .attr("y", (d, i) => (vertical ? i * size : 0))
    .attr("width", size)
    .attr("height", size)
    .attr("fill", (d) => color(d))
    .attr("stroke", C.ink)
    .attr("stroke-width", sw);
}

/** Greedy word wrap by character count (figures never measure the DOM). */
export function wrap(text, max) {
  const words = text.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (cur && `${cur} ${w}`.length > max) {
      lines.push(cur);
      cur = w;
    } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Replace the tspans of a <text> with wrapped lines. */
export function setLines(textSel, text, max, lineHeight = 17) {
  const x = textSel.attr("x");
  textSel.selectAll("tspan").remove();
  wrap(text, max).forEach((line, i) => {
    textSel
      .append("tspan")
      .attr("x", x)
      .attr("dy", i === 0 ? 0 : lineHeight)
      .text(line);
  });
}

/** Cancellable sleeps for async animation loops: a stale run rejects with STOP. */
export const STOP = Symbol("stop");
export function makeRunner() {
  let run = 0;
  return {
    next() {
      return ++run;
    },
    cancel() {
      run++;
    },
    wait(ms, id) {
      return new Promise((res, rej) => setTimeout(() => (id === run ? res() : rej(STOP)), ms));
    },
  };
}

/** Ignore our own cancellations; report anything else. */
export function quiet(e) {
  if (e !== STOP && e !== undefined) console.error(e);
}

export function softmaxRow(scores) {
  const m = Math.max(...scores.filter((s) => s > -Infinity));
  const ex = scores.map((s) => (s === -Infinity ? 0 : Math.exp(s - m)));
  const z = ex.reduce((a, b) => a + b, 0);
  return ex.map((e) => e / z);
}
