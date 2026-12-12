// Guides and sensors × computational and inferential, filled with example
// controls from Böckeler's articles and OpenAI's write-up. Pick a recurring
// mistake to see which guide and which sensor the steering loop would add.
import { svgIn, C, buttons, reducedMotion } from "../shared/js/viz.js";
import { KIND, textW, esc } from "./util.js";

const W = 1000;
const H = 432;
const X1 = 172;
const X2 = 588;
const XE = 990;
const Y1 = 72;
const Y2 = 222;
const RH = 140;

const CELLS = {
  gc: { x: X1, y: Y1, w: X2 - X1 - 10, chips: ["language server (LSP)", "codemods", "bootstrap scripts", "CLIs and scripts"] },
  gi: { x: X2, y: Y1, w: XE - X2, chips: ["AGENTS.md", "skills", "architecture docs", "how-to guides", "functional spec"] },
  sc: { x: X1, y: Y2, w: X2 - X1 - 10, chips: ["type checker", "linters", "tests", "structural tests", "mutation testing", "secret scanning"] },
  si: { x: X2, y: Y2, w: XE - X2, chips: ["review agent", "LLM judge", "AI modularity review"] },
};

const MISTAKES = [
  {
    value: "print",
    label: "print() instead of the logger",
    guide: ["AGENTS.md"],
    sensor: ["linters"],
    g: "One golden principle in AGENTS.md: log through the structured logger, never print().",
    s: "A lint rule that bans print() in application code (Ruff's T201 does this), with a message that names the logger to use instead.",
    why: "Code can check this exactly, so a computational sensor is cheap, instant and never misses. The guide makes it right first time more often; the lint makes sure.",
  },
  {
    value: "layers",
    label: "UI imports the database",
    guide: ["architecture docs"],
    sensor: ["structural tests"],
    g: "An architecture doc that shows the layers and which may import which, linked from AGENTS.md.",
    s: "A structural test or an import rule (import-linter, dependency-cruiser, ArchUnit) in the pre-commit hook, whose message restates the layering. The code below is one.",
    why: "Imports are visible to code, so this is computational. In Böckeler's experiment, an import rule with a well-written message could stand in for a prose description of the structure, and the agent fixed its own violations from the message alone.",
  },
  {
    value: "weak",
    label: "tests that assert nothing",
    guide: ["skills"],
    sensor: ["mutation testing", "review agent"],
    g: "A how-to-test skill: what a good test looks like in this repo, with one worked example.",
    s: "Mutation testing on the changed files, run incrementally because it is expensive. A review agent can also flag tests that only check that nothing crashed.",
    why: "Coverage cannot see this. In Böckeler's experiment one file had 100% statement coverage and mutation testing still found 13 surviving mutants.",
  },
  {
    value: "dupe",
    label: "re-implements a helper",
    guide: ["AGENTS.md"],
    sensor: ["review agent", "AI modularity review"],
    g: "A golden principle (prefer the shared utilities to a hand-rolled helper) and an index of those utilities in the docs.",
    s: "The same idea written twice is semantic, so use inferential sensors: a review agent on each change and a modularity review across files now and then. A duplicate-code checker only finds copy-paste.",
    why: "Böckeler's AI modularity review found near-duplicate route files that her coupling metrics missed. Run model-based reviews more than once: results vary between runs.",
  },
  {
    value: "intent",
    label: "misreads the feature",
    guide: ["functional spec"],
    sensor: [],
    human: true,
    g: "A clearer spec, written before the agent starts: acceptance criteria and examples, kept in the repo.",
    s: "No sensor can settle this on its own. Correctness is outside any sensor's remit if nobody said clearly what was wanted. A person checks the behaviour; approved fixtures (approval tests) can help in places.",
    why: "Böckeler rates behaviour as the hardest thing to harness today: it leans heavily on AI-written tests, which she does not think are good enough yet.",
  },
];

export function mountQuadrant() {
  const svg = svgIn("#quad-viz", W, H, { label: "A two by two grid of guides and sensors, computational and inferential" });
  const info = document.querySelector("#quad-info");

  /* ---- column headers ---- */
  const colHead = (x, w, title, sub) => {
    svg.append("text").attr("class", "viz-label").attr("x", x + w / 2).attr("y", 28).attr("text-anchor", "middle").style("font-size", "13px").text(title);
    svg.append("text").attr("class", "viz-text").attr("x", x + w / 2).attr("y", 50).attr("text-anchor", "middle").style("font-size", "12.5px").text(sub);
  };
  colHead(X1, X2 - X1 - 10, "computational", "deterministic · fast · cheap · runs on the CPU");
  colHead(X2, XE - X2, "inferential", "semantic · slower · costs tokens · non-deterministic");

  /* ---- row headers ---- */
  const rowHead = (y, kind, title, a, b) => {
    svg.append("rect").attr("x", 10).attr("y", y).attr("width", 150).attr("height", RH).attr("fill", KIND[kind].fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
    svg.append("text").attr("class", "viz-label").attr("x", 85).attr("y", y + RH / 2 - 8).attr("text-anchor", "middle").style("font-size", "15px").text(title);
    svg.append("text").attr("class", "viz-text").attr("x", 85).attr("y", y + RH / 2 + 14).attr("text-anchor", "middle").style("font-size", "12.5px").text(a);
    svg.append("text").attr("class", "viz-text").attr("x", 85).attr("y", y + RH / 2 + 31).attr("text-anchor", "middle").style("font-size", "12px").style("font-style", "italic").text(b);
  };
  rowHead(Y1, "guide", "guide", "before it acts", "feedforward");
  rowHead(Y2, "sensor", "sensor", "after it acts", "feedback");

  /* ---- cells and chips ---- */
  const chipData = [];
  for (const [key, c] of Object.entries(CELLS)) {
    svg.append("rect").attr("x", c.x).attr("y", c.y).attr("width", c.w).attr("height", RH).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    let x = c.x + 14;
    let y = c.y + 16;
    for (const name of c.chips) {
      const w = Math.round(textW(name, 13, 0.56) + 24);
      if (x + w > c.x + c.w - 14) {
        x = c.x + 14;
        y += 40;
      }
      chipData.push({ key, name, x, y, w });
      x += w + 10;
    }
  }
  const chips = svg
    .append("g")
    .selectAll("g")
    .data(chipData)
    .join("g")
    .attr("transform", (d) => `translate(${d.x},${d.y})`);
  chips
    .append("rect")
    .attr("class", "chip")
    .attr("width", (d) => d.w)
    .attr("height", 30)
    .attr("fill", (d) => (d.key[0] === "g" ? KIND.guide.fill : KIND.sensor.fill))
    .attr("stroke", C.ink)
    .attr("stroke-width", 2);
  chips
    .append("text")
    .attr("class", "viz-text")
    .attr("x", (d) => d.w / 2)
    .attr("y", 20)
    .attr("text-anchor", "middle")
    .style("font-size", "13px")
    .style("font-weight", 600)
    .text((d) => d.name);

  /* ---- the human ---- */
  const human = svg.append("g").attr("transform", `translate(${X1},${Y2 + RH + 14})`);
  const humanRect = human.append("rect").attr("width", XE - X1).attr("height", 40).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "7 5");
  human.append("text").attr("class", "viz-label").attr("x", 16).attr("y", 25).style("font-size", "12.5px").text("human");
  human
    .append("text")
    .attr("class", "viz-text")
    .attr("x", 84)
    .attr("y", 25)
    .style("font-size", "13px")
    .text("steers the harness, and judges what no sensor can: did it build the right thing?");

  function render(value) {
    const m = MISTAKES.find((d) => d.value === value);
    const picked = new Set([...m.guide, ...m.sensor]);
    const T = reducedMotion ? 0 : 300;
    chips
      .transition("pick")
      .duration(T)
      .attr("opacity", (d) => (picked.has(d.name) ? 1 : 0.28));
    chips
      .select(".chip")
      .attr("stroke", (d) => (picked.has(d.name) ? C.orange : C.ink))
      .attr("stroke-width", (d) => (picked.has(d.name) ? 4.5 : 2));
    humanRect
      .attr("stroke", m.human ? C.orange : C.ink)
      .attr("stroke-width", m.human ? 4.5 : 2)
      .attr("stroke-dasharray", m.human ? null : "7 5")
      .attr("fill", m.human ? "rgba(255,153,0,0.12)" : C.white);

    const sensorNames = m.sensor.length ? m.sensor.join(" + ") : "a person";
    info.innerHTML = `
      <div class="hx-panel-kicker">The steering loop · recurring mistake</div>
      <h3>${esc(m.label)}</h3>
      <dl class="hx-facts">
        <dt><span class="hx-swatch" style="background:${KIND.guide.fill}"></span>Guide: ${esc(m.guide.join(" + "))}</dt><dd>${esc(m.g)}</dd>
        <dt><span class="hx-swatch" style="background:${m.sensor.length ? KIND.sensor.fill : C.white}"></span>Sensor: ${esc(sensorNames)}</dt><dd>${esc(m.s)}</dd>
        <dt>Why this pair</dt><dd>${esc(m.why)}</dd>
      </dl>`;
  }

  buttons(document.querySelector("#quad-controls"), {
    label: "Recurring mistake",
    options: MISTAKES.map(({ value, label }) => ({ value, label })),
    value: "print",
    onChange: render,
    small: true,
  });
  render("print");
}
