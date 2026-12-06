// Scrollytelling: the seven-stage engagement lifecycle. Each stage lights up
// on the track, states its goal, and drops its outputs onto a growing shelf.
import { d3, svgIn, C } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";
import { arrowMarker, lengthAt, setWrapped } from "./util.js";

const STAGES = [
  { name: "Discover", goal: "Understand the business problem, users, data and constraints.", outs: ["problem statement", "stakeholder map", "success metric"] },
  { name: "Scope", goal: "Pick a valuable, feasible first slice.", outs: ["scoping doc"] },
  { name: "Prototype", goal: "Prove feasibility on real data, quickly.", outs: ["working prototype", "initial eval set"] },
  { name: "Evaluate", goal: "Measure quality against the agreed bar.", outs: ["eval report", "error analysis", "go / no-go"] },
  { name: "Pilot", goal: "Real users, limited scope, humans in the loop.", outs: ["usage metrics", "feedback", "fixes"] },
  { name: "Production", goal: "Harden it: security, monitoring, SLAs, scale.", outs: ["deployed system", "runbooks", "dashboards"] },
  { name: "Hand-off", goal: "The customer's team can own it; find the next use case.", outs: ["docs", "training", "product feedback", "expansion plan"] },
];
const POS = [
  [90, 80],
  [263, 80],
  [437, 80],
  [610, 80],
  [610, 212],
  [437, 212],
  [263, 212],
];

export function mountLifecycle() {
  const W = 700;
  const H = 660;
  const svg = svgIn("#life-viz", W, H, { label: "The seven-stage FDE engagement lifecycle" });
  const arrow = arrowMarker(svg, "life-arrow", C.ink, 6);

  // ---- track ----
  const d = "M90,80 H610 C688,80 688,212 610,212 H263";
  svg.append("path").attr("d", d).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 14);
  const base = svg.append("path").attr("d", d).attr("fill", "none").attr("stroke", C.white).attr("stroke-width", 9);
  const trail = svg.append("path").attr("d", d).attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 9);
  const L = base.node().getTotalLength();
  const Ls = POS.map(([x, y]) => lengthAt(base.node(), x, y));
  trail.attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L);

  const loop = svg.append("g").style("opacity", 0.35);
  loop
    .append("path")
    .attr("d", "M235,212 H70 C50,212 44,200 44,180 V104 C44,90 50,82 62,81")
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 2.5)
    .attr("stroke-dasharray", "7 6")
    .attr("marker-end", arrow);
  loop.append("text").attr("class", "viz-label").attr("x", 56).attr("y", 166).style("font-size", "11px").text("next use case");

  const st = svg
    .append("g")
    .selectAll("g")
    .data(STAGES)
    .join("g")
    .attr("transform", (s, i) => `translate(${POS[i]})`);
  st.append("circle").attr("class", "dot").attr("r", 24).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 3);
  st.append("text").attr("class", "viz-label num").attr("text-anchor", "middle").attr("y", 7).style("font-size", "18px").text((s, i) => i + 1);
  st.append("text")
    .attr("class", "viz-label name")
    .attr("text-anchor", "middle")
    .attr("y", (s, i) => (i < 4 ? 46 : 48))
    .style("font-size", "12px")
    .text((s) => s.name);

  // ---- goal panel ----
  svg.append("line").attr("x1", 30).attr("x2", W - 30).attr("y1", 290).attr("y2", 290).attr("stroke", C.ink).attr("stroke-width", 2);
  const goalTag = svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 318).style("fill", C.rose);
  const goal = svg.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 352).style("font-size", "21px").style("font-weight", 600);

  // ---- outputs shelf ----
  svg.append("line").attr("x1", 30).attr("x2", W - 30).attr("y1", 420).attr("y2", 420).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 446).text("key outputs so far");
  const count = svg.append("text").attr("class", "viz-mono").attr("x", W - 30).attr("y", 446).attr("text-anchor", "end");

  const tiles = STAGES.flatMap((s, i) => s.outs.map((o) => ({ stage: i, label: o })));
  const tw = 152;
  const th = 30;
  const x0 = (W - (4 * tw + 3 * 10)) / 2;
  const slot = (k) => [x0 + (k % 4) * (tw + 10), 462 + Math.floor(k / 4) * 38];
  const tile = svg
    .append("g")
    .selectAll("g")
    .data(tiles)
    .join("g")
    .attr("transform", (t, k) => `translate(${slot(k)})`)
    .style("opacity", 0);
  tile.append("rect").attr("class", "bg").attr("width", tw).attr("height", th).attr("stroke-width", 2);
  tile.append("rect").attr("width", 22).attr("height", th).attr("fill", C.ink);
  tile
    .append("text")
    .attr("class", "viz-label")
    .attr("x", 11)
    .attr("y", 20)
    .attr("text-anchor", "middle")
    .style("fill", C.white)
    .text((t) => t.stage + 1);
  tile
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", 30)
    .attr("y", 20)
    .style("font-size", "11.5px")
    .text((t) => t.label);

  let shown = -1;
  function go(step) {
    const s = STAGES[step];
    st.select(".dot")
      .transition("state")
      .duration(400)
      .attr("r", (x, i) => (i === step ? 28 : 24))
      .attr("fill", (x, i) => (i === step ? C.orange : i < step ? C.pink : C.white));
    trail.transition("trail").duration(700).ease(d3.easeCubicInOut).attr("stroke-dashoffset", L - Ls[step]);
    loop.transition("loop").duration(400).style("opacity", step === 6 ? 1 : 0.35);

    goalTag.text(`goal · stage ${step + 1} of 7`);
    setWrapped(goal, s.goal, 56, 27);
    goal.interrupt("in").style("opacity", 0).transition("in").duration(400).style("opacity", 1);

    tile.each(function (t, k) {
      const g = d3.select(this);
      const visible = t.stage <= step;
      const isNew = t.stage > shown && visible;
      g.select(".bg")
        .transition("look")
        .duration(400)
        .attr("fill", t.stage === step ? C.banana : C.white)
        .attr("stroke", t.stage === step ? C.ink : C.stone);
      if (isNew) {
        const [sx, sy] = POS[t.stage];
        const k2 = tiles.filter((u) => u.stage === t.stage).indexOf(t);
        g.interrupt("fly")
          .attr("transform", `translate(${sx - tw / 2},${sy - th / 2}) scale(0.4)`)
          .style("opacity", 0)
          .transition("fly")
          .delay(150 + k2 * 140)
          .duration(700)
          .ease(d3.easeCubicOut)
          .attr("transform", `translate(${slot(k)})`)
          .style("opacity", 1);
      } else if (!visible) {
        g.interrupt("fly").transition("fly").duration(300).style("opacity", 0);
      } else {
        g.interrupt("fly").attr("transform", `translate(${slot(k)})`).style("opacity", 1);
      }
    });
    shown = step;
    count.text(`${tiles.filter((t) => t.stage <= step).length} artefacts`);
  }

  scrolly(document.querySelector("#life-scrolly"), { onStep: go });
}
