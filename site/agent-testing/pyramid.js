// The test pyramid for agents: five layers, from unit tests on deterministic code
// (fast, cheap, many) to simulated users and red-teaming (slow, costly, few).
// Click a layer for what it tests, catches and costs. Costs are illustrative.
import { svgIn, C } from "../shared/js/viz.js";
import { arrows, esc } from "./util.js";

const W = 560;
const H = 440;
const CX = 240;
const TOP = 34;
const BASE = 406;
const HW_TOP = 72;
const HW_BASE = 222;

// Bottom to top.
const LAYERS = [
  {
    name: "Unit tests",
    sub: "tools · parsers · validators · permissions",
    fill: C.mint,
    speed: "ms",
    model: "None.",
    tests: "Your deterministic code: each tool function, argument validation, output parsers, permission checks, step and budget limits, prompt-template rendering.",
    catches: ["a refund tool that rounds £42.505 the wrong way", "a validator that accepts amount = −10", "a read-only role allowed to call issue_refund", "a template that silently drops the policy section"],
    cost: "Milliseconds per test; free.",
    runs: "Every commit.",
    count: "Hundreds to thousands.",
  },
  {
    name: "Component tests",
    sub: "real loop · scripted model",
    fill: C.cyan,
    speed: "< 1 s",
    model: "A stub that returns pre-written tool calls and replies.",
    tests: "The agent's control flow: the loop, tool dispatch, error handling, retries, approval gates and stop conditions.",
    catches: ["a tool error swallowed instead of shown to the model", "a loop that ignores max_steps", "an approval gate skipped for one tool", "state lost between turns"],
    cost: "Well under a second per test; free.",
    runs: "Every commit.",
    count: "Dozens to hundreds.",
  },
  {
    name: "Record & replay",
    sub: "real responses, played back",
    fill: C.banana,
    speed: "~1 s",
    model: "Responses recorded from one real run.",
    tests: "Your code against realistic model and tool payloads, the same way every time.",
    catches: ["a parser that breaks on the real model's formatting", "a refactor that changes what the model is sent", "a tool schema change that breaks old calls"],
    cost: "About a second per test; free after recording.",
    runs: "Every pull request.",
    count: "Dozens.",
    blind: "Blind spot: model or prompt changes. Re-record on purpose.",
  },
  {
    name: "Scenario evals",
    sub: "real model · mock backend",
    fill: C.peach,
    speed: "minutes",
    model: "The real model, several trials per task.",
    tests: "Model behaviour on realistic tasks with known end states: tool choice, arguments, policy, recovery from errors.",
    catches: ["the wrong tool for a request", "the right tool with the wrong order ID", "a policy ignored in one run out of five", "a regression after a prompt change"],
    cost: "Minutes per suite; you pay for model tokens.",
    runs: "Pull requests that touch prompts, tools or models; nightly.",
    count: "Tens to hundreds of tasks.",
    link: true,
  },
  {
    name: "Simulated users",
    sub: "+ red-team",
    fill: C.salmon,
    speed: "hours",
    model: "The real model, plus a second model playing the user.",
    tests: "Whole conversations with personas and goals, and deliberate attacks.",
    catches: ["a confused user leads the agent to the wrong order", "an impatient user talks it out of confirming", "prompt injection through a tool result", "cost blowing up on a long conversation"],
    cost: "Tens of minutes to hours; tokens for two models.",
    runs: "Nightly and before each release.",
    count: "A few hundred conversations.",
  },
];

const N = LAYERS.length;
const LH = (BASE - TOP) / N;
const hw = (y) => HW_TOP + ((HW_BASE - HW_TOP) * (y - TOP)) / (BASE - TOP);

export function mountPyramid() {
  const svg = svgIn("#pyramid-viz", W, H, { label: "A five-layer test pyramid for agents" });
  const panel = document.querySelector("#pyramid-info");
  const url = arrows(svg, "at-pyr", { ink: C.ink }, 7);

  // index 0 = bottom layer; draw from the top down
  const yTop = (i) => BASE - (i + 1) * LH;
  const layer = svg
    .append("g")
    .selectAll("g")
    .data(LAYERS.map((d, i) => ({ ...d, i })))
    .join("g")
    .attr("class", "at-pyr-layer")
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", (d) => `Show details for ${d.name}`)
    .style("cursor", "pointer");

  layer
    .append("path")
    .attr("class", "shape")
    .attr("d", (d) => {
      const y0 = yTop(d.i) + 3;
      const y1 = yTop(d.i) + LH - 3;
      return `M${CX - hw(y0)},${y0} L${CX + hw(y0)},${y0} L${CX + hw(y1)},${y1} L${CX - hw(y1)},${y1} Z`;
    })
    .attr("fill", (d) => d.fill)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2.5)
    .attr("stroke-linejoin", "round");
  layer
    .append("text")
    .attr("class", "viz-label")
    .attr("x", CX)
    .attr("y", (d) => yTop(d.i) + LH / 2 - 2)
    .attr("text-anchor", "middle")
    .style("font-size", "14px")
    .text((d) => d.name);
  layer
    .append("text")
    .attr("class", "viz-text")
    .attr("x", CX)
    .attr("y", (d) => yTop(d.i) + LH / 2 + 16)
    .attr("text-anchor", "middle")
    .style("font-size", "12.5px")
    .text((d) => d.sub);
  layer
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", (d) => CX + hw(yTop(d.i) + LH / 2) + 10)
    .attr("y", (d) => yTop(d.i) + LH / 2 + 5)
    .style("font-size", "12.5px")
    .style("font-weight", 600)
    .text((d) => d.speed);

  /* ---- axis: slow/costly/few at the top, fast/cheap/many at the bottom ---- */
  const AX = 528;
  svg
    .append("line")
    .attr("x1", AX)
    .attr("x2", AX)
    .attr("y1", TOP + 14)
    .attr("y2", BASE - 14)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("marker-start", url("ink"))
    .attr("marker-end", url("ink"));
  svg.append("text").attr("class", "viz-label").attr("x", W - 6).attr("y", TOP - 4).attr("text-anchor", "end").style("font-size", "11px").text("slow · costly · few");
  svg.append("text").attr("class", "viz-label").attr("x", W - 6).attr("y", BASE + 22).attr("text-anchor", "end").style("font-size", "11px").text("fast · cheap · many");
  svg.append("text").attr("class", "viz-text").attr("x", 14).attr("y", BASE + 22).style("font-size", "11.5px").attr("opacity", 0.75).text("right of each layer: time per test (illustrative)");

  function select(d) {
    layer
      .select(".shape")
      .attr("stroke", (e) => (e.i === d.i ? C.orange : C.ink))
      .attr("stroke-width", (e) => (e.i === d.i ? 5 : 2.5));
    layer.filter((e) => e.i === d.i).raise();
    panel.innerHTML = `
      <div class="at-panel-kicker">Layer ${d.i + 1} of ${N}${d.i === 0 ? " · the base" : d.i === N - 1 ? " · the top" : ""}</div>
      <h3>${esc(d.name)}</h3>
      <p>${esc(d.tests)}</p>
      <dl class="at-facts">
        <dt>Model</dt><dd>${esc(d.model)}</dd>
        <dt>Speed, cost</dt><dd>${esc(d.cost)}</dd>
        <dt>Runs</dt><dd>${esc(d.runs)}</dd>
        <dt>How many</dt><dd>${esc(d.count)}</dd>
      </dl>
      <div class="at-panel-sub">Catches, for example</div>
      <ul>${d.catches.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
      ${d.blind ? `<p class="at-panel-note">${esc(d.blind)}</p>` : ""}
      ${d.link ? `<p class="at-panel-note">Grading these runs (outcome, trajectory, pass^k) is covered in <a href="../agent-evals/">Evaluating Agents</a>.</p>` : ""}`;
  }

  layer.on("click", (e, d) => select(d)).on("keydown", (e, d) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      select(d);
    }
  });
  select(layer.data()[0]);
}

