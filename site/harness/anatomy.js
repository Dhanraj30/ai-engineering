// Anatomy of a harness: the model in the middle, the builder harness that ships
// with the agent product on the inner orbit, your harness on the outer orbit.
// Hover, tap, tab or click a part for what it gives the model, the failure it
// prevents and its kind. Parts follow LangChain's and Böckeler's descriptions.
import { svgIn, C } from "../shared/js/viz.js";
import { KIND, asButton, esc } from "./util.js";

const W = 680;
const H = 560;
const CX = 340;
const CY = 290;

const BUILDER = [
  {
    id: "prompt",
    lines: ["system prompt"],
    kind: "guide",
    name: "System prompt",
    gives: "The product's standing instructions: what the agent is for, how to use its tools, how to behave.",
    prevents: "A model that does not know it can edit files, run commands or ask before risky steps.",
    type: "Guide · inferential. Written by the builder; you add to it, you rarely replace it.",
  },
  {
    id: "context",
    lines: ["context", "management"],
    name: "Context management",
    gives: "Compaction (summarising old turns when the window fills), offloading big tool outputs to files while keeping the head and tail, and skills that load only when relevant.",
    prevents: "Context rot: reasoning that degrades as the window fills with stale history and raw logs.",
    type: "Infrastructure. It decides how much of everything else fits.",
  },
  {
    id: "tools",
    lines: ["tools & MCP"],
    name: "Tools and MCP servers",
    gives: "Hands: read and edit files, run shell commands, search, and reach other systems through MCP servers. Their descriptions are part of the prompt too.",
    prevents: "An agent that can only talk about the code instead of changing and running it.",
    type: "Infrastructure. Running tests and linters through a tool is how your sensors reach the model.",
  },
  {
    id: "sandbox",
    lines: ["sandbox, files", "& git"],
    name: "Sandbox, filesystem and git",
    gives: "A safe place to run code (allow-listed commands, no open network), durable state between steps, and commits to roll back to.",
    prevents: "Lost work, and damage outside the task.",
    type: "Infrastructure. It is also where your checks run.",
  },
  {
    id: "subagents",
    lines: ["sub-agents"],
    name: "Sub-agents",
    gives: "A fresh context window for a side task, such as searching the codebase or reviewing a diff, that returns only a summary.",
    prevents: "One window clogged with exploration that the main task no longer needs.",
    type: "Infrastructure. A sub-agent that reviews a diff is an inferential sensor.",
  },
  {
    id: "loop",
    lines: ["agent loop"],
    name: "Agent loop",
    gives: "The cycle of think, call a tool, read the result and go again, until the model decides it is done or hits a limit.",
    prevents: "A one-shot answer with no chance to look at what happened and correct it.",
    type: "Infrastructure. Without a loop, no sensor can feed anything back.",
  },
];

const YOURS = [
  {
    id: "agentsmd",
    lines: ["AGENTS.md map"],
    kind: "guide",
    name: "AGENTS.md, written as a map",
    gives: "A short table of contents loaded at the start of every session: what the repo is, where the docs live, how to run the checks, the golden principles.",
    prevents: "The agent guessing your conventions, or reading half the repository to find them.",
    type: "Guide · inferential. Loaded every time, so keep it short.",
  },
  {
    id: "rules",
    lines: ["path-scoped", "rules"],
    kind: "guide",
    name: "Path-scoped rules",
    gives: "Rules that load only when the agent works on matching files, such as everything under migrations/.",
    prevents: "Every session paying for rules that matter in one folder.",
    type: "Guide · inferential. Loaded by the software when a path matches.",
  },
  {
    id: "skills",
    lines: ["skills"],
    kind: "guide",
    name: "Skills",
    gives: "A packaged how-to (instructions, sometimes with a script) that the model loads on demand when its description matches the task.",
    prevents: "Explaining the same procedure every time, or loading it when nobody needs it.",
    type: "Guide · inferential; a bundled script makes it partly computational.",
  },
  {
    id: "hooks",
    lines: ["hooks"],
    name: "Hooks",
    gives: "Scripts the software runs at fixed moments, such as before a commit, after an edit, or when the agent tries to stop. They run every time, whatever the model decides.",
    prevents: "“I told it to run the tests and it didn't.” An instruction can be skipped; a hook cannot.",
    type: "A delivery mechanism, usually for computational sensors.",
  },
  {
    id: "lint",
    lines: ["type checker", "& linters"],
    kind: "sensor",
    name: "Type checker and linters",
    gives: "Fast, deterministic feedback on types, style, size and complexity, with messages that tell the agent how to fix the problem.",
    prevents: "Whole classes of mistakes reaching a human reviewer.",
    type: "Sensor · computational. Run through a language server, the same checks also guide while the agent edits.",
  },
  {
    id: "tests",
    lines: ["tests &", "structural tests"],
    kind: "sensor",
    name: "Tests and structural tests",
    gives: "Evidence that behaviour still works, plus rules about the code's shape, such as which module may import which.",
    prevents: "Regressions, and architecture that drifts one shortcut at a time.",
    type: "Sensor · computational.",
  },
  {
    id: "review",
    lines: ["review agents"],
    kind: "sensor",
    name: "Review agents",
    gives: "A second model reading the change for what code cannot check: near-duplicates, over-engineering, a design that fights the architecture.",
    prevents: "Design problems that pass every linter.",
    type: "Sensor · inferential. Slower, costs tokens and can disagree with itself, so run it where it pays.",
  },
  {
    id: "progress",
    lines: ["progress file"],
    kind: "guide",
    name: "Progress file",
    gives: "A handover note for the next session: what is done, what is broken, what comes next. Read together with the git log and a feature list.",
    prevents: "A fresh session starting from nothing and redoing, or breaking, the last session's work.",
    type: "Guide · inferential. The agent writes it for its future self.",
  },
];

export function mountAnatomy() {
  const svg = svgIn("#anatomy-viz", W, H, { label: "The model, the builder harness around it, and your harness around both" });
  const panel = document.querySelector("#anatomy-info");

  const place = (list, rx, ry, ring, w, h) =>
    list.map((d, i) => {
      const a = (i / list.length) * Math.PI * 2;
      return { ...d, ring, w, h, x: CX + rx * Math.sin(a), y: CY - ry * Math.cos(a) };
    });
  const parts = [...place(BUILDER, 138, 124, "builder", 122, 40), ...place(YOURS, 252, 222, "yours", 142, 40)];

  /* ---- orbits and spokes ---- */
  const bg = svg.append("g");
  bg.append("ellipse").attr("cx", CX).attr("cy", CY).attr("rx", 252).attr("ry", 222).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-dasharray", "6 5").attr("opacity", 0.45);
  bg.append("ellipse").attr("cx", CX).attr("cy", CY).attr("rx", 138).attr("ry", 124).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-dasharray", "6 5").attr("opacity", 0.45);
  const spokes = bg
    .selectAll("line")
    .data(parts)
    .join("line")
    .attr("x1", CX)
    .attr("y1", CY)
    .attr("x2", (d) => d.x)
    .attr("y2", (d) => d.y)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5)
    .attr("opacity", 0.15);

  /* ---- model ---- */
  svg.append("circle").attr("cx", CX).attr("cy", CY).attr("r", 50).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 3);
  svg.append("text").attr("class", "viz-label").attr("x", CX).attr("y", CY + 5).attr("text-anchor", "middle").style("font-size", "14px").text("model");

  /* ---- legends ---- */
  const sw = (g, y, fill, text) => {
    g.append("rect").attr("x", 0).attr("y", y - 11).attr("width", 14).attr("height", 14).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
    g.append("text").attr("class", "viz-text").attr("x", 22).attr("y", y).style("font-size", "12.5px").text(text);
  };
  const legL = svg.append("g").attr("transform", "translate(10,22)");
  sw(legL, 0, C.peach, "builder harness (inner)");
  sw(legL, 22, C.white, "your harness (outer)");
  const legR = svg.append("g").attr("transform", "translate(500,22)");
  sw(legR, 0, KIND.guide.fill, "guide");
  sw(legR, 22, KIND.sensor.fill, "sensor");

  /* ---- parts ---- */
  const g = svg
    .append("g")
    .selectAll("g")
    .data(parts)
    .join("g")
    .attr("class", "hx-part")
    .attr("transform", (d) => `translate(${d.x - d.w / 2},${d.y - d.h / 2})`);
  g.append("rect")
    .attr("class", "shape")
    .attr("width", (d) => d.w)
    .attr("height", (d) => d.h)
    .attr("fill", (d) => (d.ring === "builder" ? C.peach : C.white))
    .attr("stroke", C.ink)
    .attr("stroke-width", 2.5);
  g.filter((d) => d.kind)
    .append("rect")
    .attr("x", 0)
    .attr("y", 0)
    .attr("width", 10)
    .attr("height", (d) => d.h)
    .attr("fill", (d) => KIND[d.kind].fill)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5);
  g.append("text")
    .attr("class", "viz-text")
    .attr("text-anchor", "middle")
    .style("font-size", "13px")
    .style("font-weight", 600)
    .each(function (d) {
      const t = this;
      const x = d.w / 2 + (d.kind ? 5 : 0);
      const y0 = d.lines.length === 1 ? d.h / 2 + 4.5 : d.h / 2 - 3;
      d.lines.forEach((l, i) => {
        const span = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
        span.setAttribute("x", x);
        span.setAttribute("y", y0 + i * 15);
        span.textContent = l;
        t.append(span);
      });
    });

  function select(d) {
    g.select(".shape")
      .attr("stroke", (e) => (e.id === d.id ? C.orange : C.ink))
      .attr("stroke-width", (e) => (e.id === d.id ? 5 : 2.5));
    spokes.attr("opacity", (e) => (e.id === d.id ? 0.9 : 0.15)).attr("stroke", (e) => (e.id === d.id ? C.orange : C.ink)).attr("stroke-width", (e) => (e.id === d.id ? 2.5 : 1.5));
    g.filter((e) => e.id === d.id).raise();
    const ring = d.ring === "builder" ? "Builder harness · ships with the agent product" : "Your harness · you add it for your repo";
    panel.innerHTML = `
      <div class="hx-panel-kicker">${ring}</div>
      <h3>${esc(d.name)}</h3>
      <dl class="hx-facts">
        <dt>Gives the model</dt><dd>${esc(d.gives)}</dd>
        <dt>Prevents</dt><dd>${esc(d.prevents)}</dd>
        <dt>Kind</dt><dd>${d.kind ? `<span class="hx-swatch" style="background:${KIND[d.kind].fill}"></span>` : ""}${esc(d.type)}</dd>
      </dl>`;
  }

  asButton(g, "", select, { hover: true });
  g.attr("aria-label", (d) => `${d.name}: show details`);
  select(parts.find((d) => d.id === "agentsmd"));
}
