// Keep quality left: the stages a change passes through, from the agent's own
// editing loop to checks that run continuously. Pick an issue to see the earliest
// stage that can catch it. The cost bars are illustrative: the shape is the point.
import { svgIn, C, buttons, reducedMotion } from "../shared/js/viz.js";
import { arrows, esc } from "./util.js";

const W = 1000;
const H = 404;
const X0 = 15;
const COL = 150;
const GAP = 14;
const HEAD_Y = 40;
const CHIP_Y = 116;
const BASE = 386;
const BAR_MAX = 96;

const STAGES = [
  { id: "edit", name: "while editing", sub: "inside the agent's loop", controls: ["LSP diagnostics", "type check"], cost: 0.07 },
  { id: "commit", name: "before commit", sub: "pre-commit hook", controls: ["lint", "fast tests", "structural tests", "secret scan"], cost: 0.13 },
  { id: "push", name: "on push", sub: "seconds", controls: ["relevant lints", "(Stripe: < 5 s)"], cost: 0.2 },
  { id: "ci", name: "CI", sub: "minutes", controls: ["full test suite", "the same checks", "review agent"], cost: 0.34 },
  { id: "merge", name: "after merge", sub: "slower, costlier", controls: ["mutation testing", "architecture review"], cost: 0.58 },
  { id: "cont", name: "continuous", sub: "outside any change", controls: ["dead code", "dependency freshness", "clean-up agents", "doc gardening", "SLO monitors"], cost: null },
];

const ISSUES = [
  {
    value: "type",
    label: "Type error",
    first: "edit",
    also: ["commit", "ci"],
    chips: ["type check", "LSP diagnostics"],
    earliest: "While the agent is still editing. A language server or a quick type-checker run flags it within seconds, inside the agent's own loop, before anything is committed.",
    slip: "The pre-commit hook and CI run the type checker again, so it cannot reach the main branch unseen. Each later catch costs another round trip.",
    note: "A strongly typed language gives you this sensor for free: one reason Böckeler counts typing towards how harnessable a codebase is.",
  },
  {
    value: "layers",
    label: "Layer violation",
    first: "commit",
    also: ["ci"],
    chips: ["structural tests"],
    earliest: "Before commit. A structural test or an import rule takes milliseconds, so it belongs in the pre-commit hook, where the agent sees the message and fixes the import itself.",
    slip: "CI runs it again. If neither exists, the shortcut reaches review, and an agent that copies existing patterns will soon copy it somewhere else.",
    note: "Stripe's rule of thumb: if a lint would fail in CI, it should fail earlier, in the editor or on push.",
  },
  {
    value: "key",
    label: "Leaked API key",
    first: "commit",
    also: ["ci"],
    chips: ["secret scan"],
    earliest: "Before commit. A secret scanner such as Gitleaks in the pre-commit hook stops the key before it enters history. Böckeler ran GitLeaks exactly this way in her experiment.",
    slip: "Once pushed, the key is in the remote history. CI can still flag it, but by then the fix is to revoke and rotate the key, not to delete a line.",
    note: "The clearest case for keeping quality left: here the cost does not rise gently, it jumps.",
  },
  {
    value: "weak",
    label: "Weak tests (surviving mutants)",
    first: "merge",
    also: ["cont"],
    partly: ["ci"],
    chips: ["mutation testing"],
    earliest: "After merge, or on a schedule. Mutation testing changes the code on purpose and checks that some test fails. It is resource-intensive, so Böckeler ran it incrementally on changed code.",
    slip: "A review agent in CI may spot a test that asserts very little. Continuous checks on test quality catch the rest over time.",
    note: "Coverage is no defence: she found a file with 100% statement coverage and 13 surviving mutants.",
  },
  {
    value: "drift",
    label: "Slow drift (duplicated helpers)",
    first: "cont",
    partly: ["ci", "merge"],
    chips: ["clean-up agents"],
    earliest: "Continuously. Recurring clean-up agents scan for deviations from your golden principles and open small refactor pull requests: OpenAI calls it garbage collection.",
    slip: "Review agents in CI and an architecture review after merge catch some of it, one change at a time. Drift is spread across many changes, so no single gate sees all of it.",
    note: "Böckeler's AI modularity review found a date-range parameter repeated so widely that one change touched over 40 files.",
  },
];

export function mountLeft() {
  const svg = svgIn("#left-viz", W, H, { label: "Stages from editing to continuous checks, with the earliest stage that catches each issue" });
  const info = document.querySelector("#left-info");
  const url = arrows(svg, "hx-left", { ink: C.ink }, 7);
  const colX = (i) => X0 + i * (COL + GAP);

  /* ---- time arrow ---- */
  svg.append("line").attr("x1", X0 + 70).attr("x2", W - X0 - 60).attr("y1", 18).attr("y2", 18).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", url("ink"));
  svg.append("text").attr("class", "viz-label").attr("x", X0).attr("y", 22).style("font-size", "11px").text("earlier");
  svg.append("text").attr("class", "viz-label").attr("x", W - X0).attr("y", 22).attr("text-anchor", "end").style("font-size", "11px").text("later");

  /* ---- stages ---- */
  const stage = svg
    .append("g")
    .selectAll("g")
    .data(STAGES.map((d, i) => ({ ...d, i })))
    .join("g")
    .attr("transform", (d) => `translate(${colX(d.i)},0)`);
  stage.append("rect").attr("class", "head").attr("y", HEAD_Y).attr("width", COL).attr("height", 48).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  stage.append("text").attr("class", "viz-label").attr("x", COL / 2).attr("y", HEAD_Y + 20).attr("text-anchor", "middle").style("font-size", "12.5px").text((d) => d.name);
  stage.append("text").attr("class", "viz-text").attr("x", COL / 2).attr("y", HEAD_Y + 38).attr("text-anchor", "middle").style("font-size", "11.5px").text((d) => d.sub);
  const tag = stage.append("text").attr("class", "tag viz-label").attr("x", COL / 2).attr("y", HEAD_Y + 66).attr("text-anchor", "middle").style("font-size", "10.5px");

  const chip = stage
    .selectAll("g.ctl")
    .data((d) => d.controls.map((c, j) => ({ name: c, j, stage: d.id, note: c.startsWith("(") })))
    .join("g")
    .attr("class", "ctl")
    .attr("transform", (c) => `translate(5,${CHIP_Y + c.j * 32})`);
  chip
    .append("rect")
    .attr("width", COL - 10)
    .attr("height", 26)
    .attr("fill", (c) => (c.note ? "none" : C.paper))
    .attr("stroke", (c) => (c.note ? "none" : C.ink))
    .attr("stroke-width", 1.5);
  chip
    .append("text")
    .attr("class", "viz-text")
    .attr("x", (COL - 10) / 2)
    .attr("y", 17.5)
    .attr("text-anchor", "middle")
    .style("font-size", "11.5px")
    .style("font-weight", (c) => (c.note ? 400 : 600))
    .style("font-style", (c) => (c.note ? "italic" : "normal"))
    .text((c) => c.name);

  /* ---- cost bars ---- */
  svg.append("text").attr("class", "viz-label").attr("x", X0).attr("y", BASE - BAR_MAX - 12).style("font-size", "11px").text("cost to find and fix · illustrative");
  const bar = stage
    .filter((d) => d.cost !== null)
    .append("rect")
    .attr("class", "bar")
    .attr("x", 25)
    .attr("width", COL - 50)
    .attr("y", (d) => BASE - BAR_MAX * d.cost)
    .attr("height", (d) => BAR_MAX * d.cost)
    .attr("fill", C.stone)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2);
  // Drift has no single moment of discovery: its cost depends on how long it has run.
  const contCost = stage.filter((d) => d.cost === null).append("g");
  const contRect = contCost
    .append("rect")
    .attr("x", 25)
    .attr("width", COL - 50)
    .attr("y", BASE - BAR_MAX)
    .attr("height", BAR_MAX)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("stroke-dasharray", "5 4");
  ["small if paid", "every week,", "large if left", "for months"].forEach((t, i) =>
    contCost.append("text").attr("class", "viz-text").attr("x", COL / 2).attr("y", BASE - BAR_MAX + 24 + i * 18).attr("text-anchor", "middle").style("font-size", "12px").style("font-style", "italic").text(t)
  );
  svg.append("line").attr("x1", X0).attr("x2", W - X0).attr("y1", BASE).attr("y2", BASE).attr("stroke", C.ink).attr("stroke-width", 2);

  function render(value) {
    const iss = ISSUES.find((d) => d.value === value);
    const role = (id) => (id === iss.first ? "first" : iss.also?.includes(id) ? "also" : iss.partly?.includes(id) ? "partly" : "none");
    const T = reducedMotion ? 0 : 350;
    stage
      .transition("issue")
      .duration(T)
      .attr("opacity", (d) => (role(d.id) === "none" ? 0.38 : 1));
    stage
      .select(".head")
      .attr("fill", (d) => (role(d.id) === "first" ? C.orange : C.white))
      .attr("stroke", (d) => (role(d.id) === "none" ? C.ink : role(d.id) === "first" ? C.ink : C.orange))
      .attr("stroke-width", (d) => (role(d.id) === "also" || role(d.id) === "partly" ? 4 : 2.5))
      .attr("stroke-dasharray", (d) => (role(d.id) === "partly" ? "6 4" : null));
    tag.text((d) => ({ first: "▲ earliest catch", also: "also catches it", partly: "catches some", none: "" })[role(d.id)]);
    chip
      .select("rect")
      .attr("stroke", (c) => (c.note ? "none" : c.stage === iss.first && iss.chips.includes(c.name) ? C.orange : C.ink))
      .attr("stroke-width", (c) => (c.stage === iss.first && iss.chips.includes(c.name) ? 4 : 1.5));
    bar.attr("fill", (d) => (d.id === iss.first ? C.orange : C.stone));
    contRect.attr("stroke", iss.first === "cont" ? C.orange : C.ink).attr("stroke-width", iss.first === "cont" ? 4 : 2);

    const firstStage = STAGES.find((s) => s.id === iss.first);
    info.innerHTML = `
      <div class="hx-panel-kicker">Earliest catch · ${esc(firstStage.name)}</div>
      <h3>${esc(iss.label)}</h3>
      <dl class="hx-facts">
        <dt>Catch it</dt><dd>${esc(iss.earliest)}</dd>
        <dt>If it slips</dt><dd>${esc(iss.slip)}</dd>
      </dl>
      <p class="hx-panel-note">${esc(iss.note)}</p>`;
  }

  buttons(document.querySelector("#left-controls"), {
    label: "Pick an issue",
    options: ISSUES.map(({ value, label }) => ({ value, label })),
    value: "layers",
    onChange: render,
    small: true,
  });
  render("layers");
}
