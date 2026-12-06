// Hero: one engagement travels a winding road through the seven lifecycle
// stages. Each stage it reaches lights up and leaves an artefact behind.
import { d3, svgIn, C, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { lengthAt } from "./util.js";

const STAGES = [
  { name: "Discover", out: "problem statement" },
  { name: "Scope", out: "scoping doc" },
  { name: "Prototype", out: "prototype + eval set" },
  { name: "Evaluate", out: "go / no-go" },
  { name: "Pilot", out: "usage metrics" },
  { name: "Production", out: "runbooks" },
  { name: "Hand-off", out: "product feedback" },
];
const P = [
  [80, 262],
  [220, 150],
  [360, 262],
  [500, 150],
  [640, 262],
  [780, 150],
  [920, 262],
];

export function mountHero(sel) {
  const W = 1000;
  const H = 400;
  const svg = svgIn(sel, W, H);
  const pts = [[0, 200], ...P, [1000, 196]];
  const d = d3.line().curve(d3.curveCatmullRom.alpha(0.5))(pts);

  // ---- the road ----
  const road = svg.append("g");
  road.append("path").attr("d", d).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 34);
  road.append("path").attr("d", d).attr("fill", "none").attr("stroke", C.white).attr("stroke-width", 28);
  const centre = road.append("path").attr("d", d).attr("fill", "none").attr("stroke", C.stone).attr("stroke-width", 2.5).attr("stroke-dasharray", "10 9");
  const trail = road.append("path").attr("d", d).attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 6);
  const pathEl = centre.node();
  const L = pathEl.getTotalLength();
  const Ls = P.map(([x, y]) => lengthAt(pathEl, x, y));
  trail.attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L);

  svg.append("text").attr("class", "viz-label").attr("x", 6).attr("y", 172).text("kickoff");
  svg.append("text").attr("class", "viz-label").attr("x", 996).attr("y", 168).attr("text-anchor", "end").text("next use case →");

  // ---- stages ----
  const stage = svg
    .append("g")
    .selectAll("g")
    .data(STAGES)
    .join("g")
    .attr("transform", (s, i) => `translate(${P[i][0]},${P[i][1]})`);
  stage.append("circle").attr("class", "dot").attr("r", 21).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 3);
  stage
    .append("text")
    .attr("class", "viz-label")
    .attr("text-anchor", "middle")
    .attr("y", 6)
    .style("font-size", "16px")
    .text((s, i) => i + 1);
  const up = (i) => i % 2 === 1; // stages on a crest label above
  stage
    .append("text")
    .attr("class", "viz-label")
    .attr("text-anchor", "middle")
    .attr("y", (s, i) => (up(i) ? -36 : 48))
    .style("font-size", "14px")
    .text((s) => s.name);
  const chip = stage
    .append("g")
    .attr("class", "chip")
    .attr("transform", (s, i) => `translate(0,${up(i) ? -72 : 60})`)
    .style("opacity", 0);
  const cw = (s) => s.out.length * 7.3 + 18;
  chip
    .append("rect")
    .attr("x", (s) => -cw(s) / 2)
    .attr("width", cw)
    .attr("height", 24)
    .attr("fill", C.banana)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2);
  chip
    .append("text")
    .attr("class", "viz-mono")
    .attr("text-anchor", "middle")
    .attr("y", 16)
    .style("font-size", "12px")
    .text((s) => s.out);

  // ---- the marker ----
  const marker = svg.append("g").attr("class", "marker");
  marker.append("rect").attr("x", -11).attr("y", -11).attr("width", 22).attr("height", 22).attr("transform", "rotate(45)").attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 3);
  const placeAt = (l) => {
    const p = pathEl.getPointAtLength(l);
    marker.attr("transform", `translate(${p.x},${p.y})`);
    trail.attr("stroke-dashoffset", L - l);
  };

  let cur = 0;
  let timer = null;
  let running = false;

  function light(i, on) {
    stage
      .filter((s, j) => j === i)
      .select(".dot")
      .transition("fill")
      .duration(300)
      .attr("fill", on ? C.magenta : C.white);
    stage
      .filter((s, j) => j === i)
      .select(".chip")
      .transition("chip")
      .duration(on ? 450 : 300)
      .style("opacity", on ? 1 : 0);
  }

  function reset() {
    marker.interrupt("move");
    cur = Ls[0] - 40;
    placeAt(cur);
    STAGES.forEach((s, i) => light(i, false));
  }

  function go(i) {
    if (!running) return;
    if (i >= STAGES.length) {
      // run off toward the next use case, then start again
      const from = cur;
      marker
        .transition("move")
        .duration(900)
        .ease(d3.easeCubicIn)
        .tween("pos", () => (t) => placeAt((cur = from + (L - from) * t)))
        .style("opacity", 0);
      timer = setTimeout(() => {
        reset();
        marker.transition("fade").duration(300).style("opacity", 1);
        timer = setTimeout(() => go(0), 700);
      }, 2200);
      return;
    }
    const from = cur;
    const to = Ls[i];
    marker
      .transition("move")
      .duration(i === 0 ? 600 : 1000)
      .ease(d3.easeCubicInOut)
      .tween("pos", () => (t) => placeAt((cur = from + (to - from) * t)))
      .on("end", () => {
        light(i, true);
        timer = setTimeout(() => go(i + 1), 650);
      });
  }

  reset();
  if (reducedMotion) {
    STAGES.forEach((s, i) => light(i, true));
    placeAt((cur = Ls[6]));
    return;
  }
  whileVisible(
    svg.node(),
    () => {
      running = true;
      reset();
      timer = setTimeout(() => go(0), 400);
    },
    () => {
      running = false;
      clearTimeout(timer);
      marker.interrupt("move");
    }
  );
}
