// Hero: the agent as three rings. The model at the core, the builder harness that
// ships with the agent product, and your harness around both. Guides (cyan) travel
// inward to steer the model before it acts; sensors (banana) travel outward with
// what the checks found. Loops while visible; reduced motion shows a still frame.
import { d3, svgIn, C, rng, visibleInterval, reducedMotion } from "../shared/js/viz.js";
import { KIND, arrows } from "./util.js";

const W = 1000;
const H = 420;
const CX = 500;
const CY = 208;
const R_MODEL = 56;
const R_BUILDER = 118;
const R_YOURS = 184;
const R_OUT = 204;

const BUILDER = ["agent loop", "system prompt", "tools & MCP", "compaction", "sandbox & git"];
const YOURS = [
  ["AGENTS.md", "guide"],
  ["skills", "guide"],
  ["path-scoped rules", "guide"],
  ["linters & types", "sensor"],
  ["tests", "sensor"],
  ["review agents", "sensor"],
];

export function mountHero(sel) {
  const svg = svgIn(sel, W, H);
  const arrow = arrows(svg, "hx-hero", { ink: C.ink }, 6);

  /* ---- rings ---- */
  const rings = [
    [R_YOURS, C.paper],
    [R_BUILDER, C.peach],
    [R_MODEL, C.magenta],
  ];
  svg
    .append("g")
    .selectAll("circle")
    .data(rings)
    .join("circle")
    .attr("cx", CX)
    .attr("cy", CY)
    .attr("r", (d) => d[0])
    .attr("fill", (d) => d[1])
    .attr("stroke", C.ink)
    .attr("stroke-width", 3);

  const pulses = svg.append("g").attr("pointer-events", "none");

  /* ---- ring labels (drawn over the pulses, with halos) ---- */
  const labels = svg.append("g");
  // Halos take the colour of the ring underneath, so pulses slide behind the words.
  const lab = (y, t, size, ring, cls = "viz-label") =>
    labels.append("text").attr("class", `${cls} halo`).attr("x", CX).attr("y", y).attr("text-anchor", "middle").style("font-size", `${size}px`).style("stroke", ring).text(t);
  lab(CY + 2, "model", 15, C.magenta);
  lab(CY + 19, "what you rent", 11, C.magenta, "viz-text");
  lab(CY - 82, "builder harness", 12, C.peach);
  lab(CY + 92, "ships with the agent", 12, C.peach, "viz-text");
  lab(CY - 146, "your harness", 13, C.paper);
  lab(CY + 158, "you build it, for your repo", 12, C.paper, "viz-text");

  /* ---- side lists ---- */
  const side = (x, title, items, fill) => {
    const g = svg.append("g").attr("transform", `translate(${x},0)`);
    g.append("text").attr("class", "viz-label").attr("x", 0).attr("y", 74).style("font-size", "12px").text(title);
    items.forEach(([name, kind], i) => {
      const y = 90 + i * 38;
      g.append("rect").attr("x", 0).attr("y", y).attr("width", 196).attr("height", 28).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2);
      if (kind) g.append("rect").attr("x", 8).attr("y", y + 8).attr("width", 12).attr("height", 12).attr("fill", KIND[kind].fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
      g.append("text")
        .attr("class", "viz-mono")
        .attr("x", kind ? 28 : 12)
        .attr("y", y + 19)
        .style("font-size", "13px")
        .text(name);
    });
    return g;
  };
  side(48, "ships with the agent", BUILDER.map((b) => [b, null]), C.peach);
  side(W - 48 - 196, "you add", YOURS, C.paper);

  /* ---- legend ---- */
  const legend = (x, kind, text, dir) => {
    const g = svg.append("g").attr("transform", `translate(${x},${H - 22})`);
    g.append("circle").attr("cx", 7).attr("cy", -4).attr("r", 7).attr("fill", KIND[kind].fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
    g.append("text").attr("class", "viz-text").attr("x", 22).attr("y", 0).style("font-size", "13px").text(text);
    g.append("text").attr("class", "viz-label").attr("x", 22).attr("y", -20).style("font-size", "11px").text(dir);
  };
  legend(48, "guide", "guide: steers before it acts", "inward");
  legend(W - 48 - 196, "sensor", "sensor: checks after it acts", "outward");

  const at = (r, a) => [CX + r * Math.sin(a), CY - r * Math.cos(a)];

  function stillFrame() {
    pulses.selectAll("*").remove();
    const still = [
      ["guide", 0.55, 160],
      ["guide", 2.4, 130],
      ["guide", 4.35, 170],
      ["sensor", 1.45, 95],
      ["sensor", 3.75, 140],
      ["sensor", 5.4, 110],
    ];
    for (const [kind, a, r] of still) {
      const inward = kind === "guide";
      const [x0, y0] = at(r + (inward ? 26 : -26), a);
      const [x1, y1] = at(r + (inward ? 6 : -6), a);
      pulses.append("line").attr("x1", x0).attr("y1", y0).attr("x2", x1).attr("y2", y1).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow("ink"));
      const [x, y] = at(r, a);
      pulses.append("circle").attr("cx", x).attr("cy", y).attr("r", 7).attr("fill", KIND[kind].fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
    }
  }

  if (reducedMotion) {
    stillFrame();
    return;
  }

  const rand = rng(7);
  let flip = false;
  function spawn() {
    flip = !flip;
    const kind = flip ? "guide" : "sensor";
    const a = rand() * Math.PI * 2;
    const [r0, r1] = kind === "guide" ? [R_OUT, R_MODEL + 4] : [R_MODEL + 4, R_OUT];
    const [x0, y0] = at(r0, a);
    const [x1, y1] = at(r1, a);
    pulses
      .append("circle")
      .attr("cx", x0)
      .attr("cy", y0)
      .attr("r", 7)
      .attr("fill", KIND[kind].fill)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.5)
      .attr("opacity", 0)
      .transition("pulse")
      .duration(250)
      .attr("opacity", 1)
      .transition("pulse")
      .duration(1900)
      .ease(d3.easeCubicInOut)
      .attr("cx", x1)
      .attr("cy", y1)
      .transition("pulse")
      .duration(300)
      .attr("opacity", 0)
      .attr("r", kind === "guide" ? 3 : 11)
      .remove();
  }

  stillFrame();
  visibleInterval(
    svg.node(),
    () => {
      if (pulses.select("line").size()) pulses.selectAll("*").remove();
      spawn();
    },
    520
  );
}
