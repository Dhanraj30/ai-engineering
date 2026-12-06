// Hero: an agent going round think → act → observe, calling tools, until it is
// done and answers. Two illustrative tasks alternate.
import { d3, svgIn, C, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { KIND, arrows, wrap, makeRunner, quiet } from "./util.js";

const W = 1000;
const H = 420;
const CX = 500;
const CY = 205;
const R = 140;
const NW = 130;
const NH = 46;

const NODES = [
  { id: "think", label: "Think", a: -90, fill: C.peach, phase: "thought" },
  { id: "act", label: "Act", a: 30, fill: C.magenta, phase: "tool call" },
  { id: "observe", label: "Observe", a: 150, fill: C.banana, phase: "observation" },
];
const TOOLS = [
  { id: "search", name: "web_search", kind: "read" },
  { id: "weather", name: "get_weather", kind: "read" },
  { id: "calc", name: "calculator", kind: "capability" },
  { id: "email", name: "send_email", kind: "write" },
];

const SCENARIOS = [
  {
    goal: "Is it warmer in Lisbon or Oslo right now?",
    steps: [
      { at: "think", text: ["I need both", "temperatures."] },
      { at: "act", tool: "weather", text: ['get_weather("Lisbon")'] },
      { at: "observe", text: ["Lisbon: 18°C"] },
      { at: "think", text: ["Now Oslo."] },
      { at: "act", tool: "weather", text: ['get_weather("Oslo")'] },
      { at: "observe", text: ["Oslo: −2°C"] },
      { at: "think", text: ["18 > −2.", "I can answer."] },
    ],
    answer: "Lisbon, by 20°C.",
  },
  {
    goal: "Email Sam the total for three €18.50 lunches.",
    steps: [
      { at: "think", text: ["Total first. Let a", "tool do the maths."] },
      { at: "act", tool: "calc", text: ['calculator("3 * 18.50")'] },
      { at: "observe", text: ["55.5"] },
      { at: "think", text: ["Now send it."] },
      { at: "act", tool: "email", text: ['send_email(to="Sam", …)'] },
      { at: "observe", text: ["sent ✓"] },
      { at: "think", text: ["Done."] },
    ],
    answer: "Sent Sam the €55.50 total.",
  },
];

const rad = (a) => (a * Math.PI) / 180;
const pt = (a) => [CX + R * Math.cos(rad(a)), CY + R * Math.sin(rad(a))];

export function mountHero(sel) {
  const svg = svgIn(sel, W, H);
  const url = arrows(svg, "ag-hero", { ink: C.ink, hl: C.orange }, 7);
  const N = Object.fromEntries(NODES.map((n) => [n.id, { ...n, x: pt(n.a)[0], y: pt(n.a)[1] }]));
  const toolY = (i) => 82 + i * 60;
  const TX = 870;

  /* ---- ring ---- */
  svg.append("circle").attr("cx", CX).attr("cy", CY).attr("r", R).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "3 7").attr("opacity", 0.35);
  const arcD = (a1, a2) => {
    const [x1, y1] = pt(a1);
    const [x2, y2] = pt(a2);
    return `M${x1},${y1} A${R},${R} 0 0 1 ${x2},${y2}`;
  };
  svg
    .append("g")
    .selectAll("path")
    .data([[-55, -20], [80, 100], [200, 235]])
    .join("path")
    .attr("d", (d) => arcD(...d))
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 2.5)
    .attr("marker-end", url("ink"));

  /* ---- tools ---- */
  svg.append("text").attr("class", "viz-label").attr("x", TX - 95).attr("y", 40).text("tools");
  svg.append("text").attr("class", "viz-text").attr("x", TX + 95).attr("y", 40).attr("text-anchor", "end").style("font-size", "12px").attr("opacity", 0.7).text("your code runs them");
  const toolLinks = svg
    .append("g")
    .selectAll("path")
    .data(TOOLS)
    .join("path")
    .attr("d", (d, i) => `M${N.act.x + NW / 2},${N.act.y} C${N.act.x + NW / 2 + 40},${N.act.y} ${TX - 95 - 40},${toolY(i)} ${TX - 95},${toolY(i)}`)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5)
    .attr("opacity", 0.18);
  const tools = svg
    .append("g")
    .selectAll("g")
    .data(TOOLS)
    .join("g")
    .attr("transform", (d, i) => `translate(${TX},${toolY(i)})`);
  tools.append("rect").attr("x", -95).attr("y", -21).attr("width", 190).attr("height", 42).attr("rx", 3).attr("fill", (d) => KIND[d.kind].fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
  tools.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").attr("y", 5).style("font-size", "14px").style("font-weight", 600).text((d) => d.name);
  const legend = svg.append("g").attr("transform", `translate(${TX - 95},${toolY(4) - 6})`);
  ["read", "capability", "write"].forEach((k, i) => {
    const g = legend.append("g").attr("transform", `translate(${[0, 60, 152][i]},0)`);
    g.append("rect").attr("width", 12).attr("height", 12).attr("y", -10).attr("fill", KIND[k].fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
    g.append("text").attr("class", "viz-text").attr("x", 17).style("font-size", "12px").text(k);
  });

  /* ---- goal + answer cards ---- */
  svg.append("text").attr("class", "viz-label").attr("x", 24).attr("y", 62).text("goal");
  svg.append("rect").attr("x", 24).attr("y", 72).attr("width", 240).attr("height", 108).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const goalT = svg.append("text").attr("class", "viz-text").attr("x", 40).attr("y", 104).style("font-size", "17px").style("font-weight", 600);

  const doneD = `M${N.think.x - NW / 2},${N.think.y} H296 V300 H${268}`;
  svg.append("path").attr("d", doneD).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "6 5").attr("opacity", 0.35).attr("marker-end", url("ink"));
  const donePath = svg.append("path").attr("d", doneD).attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 4).attr("marker-end", url("hl")).attr("opacity", 0);
  svg.append("text").attr("class", "viz-text halo").attr("x", 302).attr("y", 214).style("font-size", "12px").attr("opacity", 0.75).text("done?");

  svg.append("text").attr("class", "viz-label").attr("x", 24).attr("y", 250).text("answer");
  const ansRect = svg.append("rect").attr("x", 24).attr("y", 260).attr("width", 240).attr("height", 80).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const ansT = svg.append("text").attr("class", "viz-text").attr("x", 40).attr("y", 292).style("font-size", "17px").style("font-weight", 600);

  /* ---- orbiting dot (under the nodes, so it disappears into each one) ---- */
  const dot = svg.append("circle").attr("r", 10).attr("fill", C.rose).attr("stroke", C.ink).attr("stroke-width", 2.5);

  /* ---- nodes ---- */
  const nodes = svg
    .append("g")
    .selectAll("g")
    .data(NODES.map((n) => N[n.id]))
    .join("g")
    .attr("transform", (d) => `translate(${d.x},${d.y})`);
  nodes.append("rect").attr("x", -NW / 2).attr("y", -NH / 2).attr("width", NW).attr("height", NH).attr("rx", 3).attr("fill", (d) => d.fill).attr("stroke", C.ink).attr("stroke-width", 3);
  nodes.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 6).style("font-size", "16px").text((d) => d.label);

  /* ---- centre readout ---- */
  const phaseT = svg.append("text").attr("class", "viz-label").attr("x", CX).attr("y", CY - 26).attr("text-anchor", "middle").style("font-size", "11px").attr("opacity", 0.7);
  const bodyT = svg.append("text").attr("class", "viz-mono").attr("x", CX).attr("y", CY + 2).attr("text-anchor", "middle").style("font-size", "15px").style("font-weight", 600);
  const stepT = svg.append("text").attr("class", "viz-label").attr("x", CX).attr("y", 398).attr("text-anchor", "middle").style("font-size", "11px").attr("opacity", 0.6);

  function setText(el, lines) {
    el.selectAll("tspan").remove();
    lines.forEach((l, i) => el.append("tspan").attr("x", el.attr("x")).attr("dy", i ? 20 : 0).text(l));
  }
  function highlight(id, toolId) {
    nodes.select("rect").transition("hl").duration(250).attr("stroke", (d) => (d.id === id ? C.orange : C.ink)).attr("stroke-width", (d) => (d.id === id ? 5 : 3));
    tools.select("rect").transition("hl").duration(250).attr("stroke", (d) => (d.id === toolId ? C.orange : C.ink)).attr("stroke-width", (d) => (d.id === toolId ? 5 : 2.5));
    toolLinks.transition("hl").duration(250).attr("stroke", (d) => (d.id === toolId ? C.orange : C.ink)).attr("stroke-width", (d) => (d.id === toolId ? 4 : 1.5)).attr("opacity", (d) => (d.id === toolId ? 1 : 0.18));
  }
  function show(sc, k, step) {
    const node = N[step.at];
    phaseT.text(node.phase);
    setText(bodyT, step.text);
    stepT.text(`step ${k + 1} of ${sc.steps.length}`);
  }

  /* ---- animation ---- */
  const runner = makeRunner();
  let angle = -90;
  const moveTo = (target) => {
    const from = angle;
    let to = target;
    while (to <= from) to += 360;
    angle = to;
    return dot
      .transition("orbit")
      .duration(650 + (to - from) * 2)
      .ease(d3.easeCubicInOut)
      .attrTween("transform", () => (t) => {
        const [x, y] = pt(from + (to - from) * t);
        return `translate(${x},${y})`;
      })
      .end();
  };

  async function play(sc, id) {
    goalT.selectAll("tspan").remove();
    wrap(sc.goal, 24).forEach((l, i) => goalT.append("tspan").attr("x", 40).attr("dy", i ? 22 : 0).text(l));
    ansT.text("");
    ansRect.attr("fill", C.white);
    donePath.attr("opacity", 0);
    for (let k = 0; k < sc.steps.length; k++) {
      const step = sc.steps[k];
      runner.check(id);
      await moveTo(N[step.at].a);
      highlight(step.at, step.tool ?? (step.at === "observe" ? sc.steps[k - 1].tool : null));
      show(sc, k, step);
      await runner.wait(step.at === "think" ? 1500 : 1250, id);
    }
    // done: leave the loop
    highlight(null, null);
    phaseT.text("final answer");
    setText(bodyT, ["no more tool calls"]);
    const L = donePath.node().getTotalLength();
    donePath.attr("opacity", 1).attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition("draw").duration(700).attr("stroke-dashoffset", 0);
    await runner.wait(700, id);
    ansRect.attr("fill", C.banana);
    ansT.text(sc.answer);
    await runner.wait(2800, id);
  }

  async function loop(id) {
    let k = 0;
    try {
      for (;;) await play(SCENARIOS[k++ % SCENARIOS.length], id);
    } catch (e) {
      quiet(e);
    }
  }

  dot.attr("transform", `translate(${pt(-90)})`);
  if (reducedMotion) {
    const sc = SCENARIOS[0];
    wrap(sc.goal, 24).forEach((l, i) => goalT.append("tspan").attr("x", 40).attr("dy", i ? 22 : 0).text(l));
    show(sc, sc.steps.length - 1, sc.steps.at(-1));
    highlight("think", null);
    donePath.attr("opacity", 1);
    ansRect.attr("fill", C.banana);
    ansT.text(sc.answer);
    return;
  }

  whileVisible(
    svg.node(),
    () => loop(runner.next()),
    () => {
      runner.next();
      dot.interrupt("orbit").attr("transform", `translate(${pt(angle)})`);
      donePath.interrupt("draw");
    }
  );
}
