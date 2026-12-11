// Architecture map: the eleven components of a production agent around the
// model. Click (or tab to) a component to see what it does and what breaks
// without it. The client, model provider and business systems sit outside.
import { svgIn, C } from "../shared/js/viz.js";
import { arrows, clickable } from "./util.js";

const W = 940;
const H = 440;

const GROUP = {
  edge: ["edge", "Edge"],
  control: ["control", "Control"],
  act: ["act", "Action"],
  data: ["data", "Data"],
};

// x, y are centres; the orchestrator is a container drawn from its corner.
const COMP = [
  {
    id: "gateway", name: "API gateway", x: 200, y: 60, w: 130, h: 44, fill: C.peach, group: "edge",
    does: "The single entry point. Terminates TLS, routes requests, enforces rate limits and per-tenant quotas, and caps request size.",
    without: "Every client reaches the agent directly. One noisy tenant can use up the capacity everyone shares, and there is no single place to throttle or shed load.",
  },
  {
    id: "auth", name: "Authentication", x: 200, y: 150, w: 130, h: 44, fill: C.peach, group: "edge",
    does: "Establishes who the user is and which tenant they belong to, and attaches that identity to the task, so every later step, tool call and memory lookup can check it.",
    without: "The agent acts without knowing on whose behalf. Authorisation checks downstream have nothing to check against, and tenant isolation has no tenant.",
  },
  {
    id: "orch", name: "Orchestrator", container: { x: 290, y: 110, w: 250, h: 180 }, fill: C.paper, group: "control",
    does: "Runs the loop: assembles context, calls the model, interprets its proposal, and decides what happens next. Owns budgets and stop conditions, retries, timeouts, fallbacks, parallelism, checkpoints and approvals.",
    without: "The model's output drives the system directly. Nothing enforces a budget, retries a flaky call or stops a runaway loop.",
  },
  {
    id: "state", name: "State machine", x: 415, y: 250, w: 200, h: 44, fill: C.white, group: "control", sub: "pending → running → …",
    does: "Gives every task an explicit state (pending, running, waiting_for_approval, completed, failed) and allows only legal transitions between them.",
    without: "State is implicit in a running process. After a crash nobody can say whether the refund step ran, and a task can be in two states at once.",
  },
  {
    id: "model", name: "Model interface", x: 740, y: 60, w: 130, h: 44, fill: C.magenta, group: "control", two: ["Model", "interface"],
    does: "One wrapper around the model providers: prompt assembly, structured output and tool-call parsing, timeouts, model routing and fallback, and token accounting for budgets.",
    without: "Provider-specific code spreads everywhere. A provider outage or a model change means edits all over the codebase, and nobody is counting tokens.",
  },
  {
    id: "registry", name: "Tool registry", x: 740, y: 150, w: 130, h: 44, fill: C.white, group: "act",
    does: "The catalogue of tools: names, schemas, descriptions, versions, owners, risk level (read or write) and who may use each one. The model is shown only the tools allowed for this user and task.",
    without: "Tools are hard-coded into prompts. There is no allowlist and no versioning, and every user's agent sees every tool.",
  },
  {
    id: "approval", name: "Approval gates", x: 600, y: 245, w: 84, h: 54, fill: C.banana, group: "act", two: ["Approval", "gates"],
    does: "Pause the task in waiting_for_approval before an irreversible or high-impact action, show a person exactly what will happen, and resume or cancel on their answer.",
    without: "The agent's first wrong decision about a refund, an email or a deletion is also the final one.",
  },
  {
    id: "exec", name: "Execution service", x: 740, y: 245, w: 130, h: 44, fill: C.stone, group: "act", two: ["Execution", "service"],
    does: "Actually runs tool calls: validates arguments, checks authorisation server-side, uses short-lived scoped credentials, and applies timeouts, retries and idempotency keys.",
    without: "Model-written arguments go straight to production systems, with whatever credentials the agent process happens to hold.",
  },
  {
    id: "store", name: "Memory / state store", x: 415, y: 350, w: 220, h: 44, fill: C.cyan, group: "data",
    does: "Durable storage for task state, checkpoints, tool results and long-term memory, partitioned by tenant and user.",
    without: "A crash loses all progress, a long approval wait ties up a worker, and memory has nowhere scoped to live.",
  },
  {
    id: "validate", name: "Response validation", x: 200, y: 250, w: 130, h: 44, fill: C.peach, group: "edge", two: ["Response", "validation"],
    does: "Checks the final answer before it leaves: schema, policy and safety checks, PII redaction, and grounding or citation checks where they apply.",
    without: "Whatever the model wrote reaches the user, including malformed output and data it should never have revealed.",
  },
  {
    id: "obs", name: "Observability", bar: { x: 20, y: 398, w: 900, h: 32 }, fill: C.mist, group: "data",
    does: "Traces every model call, tool call, state transition and decision, with latency and cost, so any run can be replayed and debugged, and alerts when budgets, breakers or error rates trip.",
    without: "When a run goes wrong you have its final answer and nothing else. You cannot tell a bad plan from a bad tool from a bad prompt.",
  },
];

const EXT = [
  { id: "client", name: "Client", x: 60, y: 60, w: 84, h: 44 },
  { id: "llm", name: "LLM provider", x: 875, y: 60, w: 90, h: 44, two: ["LLM", "provider"] },
  { id: "systems", name: "Business systems", x: 875, y: 245, w: 90, h: 44, two: ["Business", "systems"] },
];

// [path, from, to, twoWay?, label?]
const EDGES = [
  ["M102,60 H133", "client", "gateway"],
  ["M200,82 V126", "gateway", "auth"],
  ["M265,150 H287", "auth", "orch"],
  ["M290,250 H268", "orch", "validate"],
  ["M135,250 H60 V85", "validate", "client"],
  ["M540,130 H600 V60 H672", "orch", "model", true],
  ["M805,60 H827", "model", "llm"],
  ["M540,150 H672", "orch", "registry"],
  ["M740,172 V220", "registry", "exec"],
  ["M540,245 H555", "orch", "approval"],
  ["M642,245 H672", "approval", "exec"],
  ["M805,245 H827", "exec", "systems"],
  ["M415,272 V325", "state", "store", true],
];

export function mountArch() {
  const svg = svgIn("#arch-viz", W, H, { label: "Production agent architecture: click a component" });
  const url = arrows(svg, "as-arch", { ink: C.ink, hl: C.orange }, 6);
  const info = document.querySelector("#arch-info");
  const edgeG = svg.append("g");
  const nodeG = svg.append("g");

  svg.append("text").attr("class", "viz-label").attr("x", 210).attr("y", 108).style("font-size", "10px").attr("opacity", 0.6).text("request");
  svg.append("text").attr("class", "viz-label").attr("x", 68).attr("y", 205).style("font-size", "10px").attr("opacity", 0.6).text("response");

  const edges = EDGES.map(([d, a, b, two]) => {
    const el = edgeG
      .append("path")
      .attr("d", d)
      .attr("fill", "none")
      .attr("stroke", C.ink)
      .attr("stroke-width", 2.5)
      .attr("marker-end", url("ink"))
      .attr("marker-start", two ? url("ink") : null);
    return { el, a, b, two };
  });

  /* externals */
  for (const e of EXT) {
    const g = nodeG.append("g").attr("transform", `translate(${e.x},${e.y})`);
    g.append("rect").attr("x", -e.w / 2).attr("y", -e.h / 2).attr("width", e.w).attr("height", e.h).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "5 4").attr("opacity", 0.8);
    const t = (e.two ?? [e.name]);
    t.forEach((l, i) => g.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", t.length === 1 ? 5 : i ? 13 : -2).style("font-size", "10.5px").attr("opacity", 0.75).text(l));
  }

  /* components */
  const nodes = {};
  // Draw the container first so the state machine sits on top of it.
  const order = ["orch", ...COMP.map((c) => c.id).filter((id) => id !== "orch")];
  for (const id of order) {
    const c = COMP.find((k) => k.id === id);
    const g = nodeG.append("g");
    let bx;
    if (c.container) {
      const { x, y, w, h } = c.container;
      g.attr("transform", `translate(${x},${y})`);
      bx = g.append("rect").attr("class", "bx").attr("width", w).attr("height", h).attr("rx", 3).attr("fill", c.fill).attr("stroke", C.ink).attr("stroke-width", 3);
      g.append("rect").attr("width", w).attr("height", 34).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 3).attr("pointer-events", "none");
      g.append("text").attr("class", "viz-label").attr("x", 12).attr("y", 23).style("font-size", "13px").text("Orchestrator");
      g.append("text").attr("class", "viz-text").attr("x", 12).attr("y", 62).style("font-size", "12px").text("runs the loop · budgets ·");
      g.append("text").attr("class", "viz-text").attr("x", 12).attr("y", 79).style("font-size", "12px").text("retries · approvals");
      g.append("text").attr("class", "viz-text").attr("x", 12).attr("y", 104).style("font-size", "11px").attr("opacity", 0.7).text("the model only ever talks to this box");
    } else if (c.bar) {
      const { x, y, w, h } = c.bar;
      g.attr("transform", `translate(${x},${y})`);
      bx = g.append("rect").attr("class", "bx").attr("width", w).attr("height", h).attr("rx", 3).attr("fill", c.fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
      g.append("text").attr("class", "viz-label").attr("x", 14).attr("y", 21).style("font-size", "12.5px").text("Observability");
      g.append("text").attr("class", "viz-text").attr("x", 150).attr("y", 21).style("font-size", "12px").text("traces, logs, metrics and cost from every box above");
    } else {
      g.attr("transform", `translate(${c.x},${c.y})`);
      bx = g.append("rect").attr("class", "bx").attr("x", -c.w / 2).attr("y", -c.h / 2).attr("width", c.w).attr("height", c.h).attr("rx", 3).attr("fill", c.fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
      if (c.two) c.two.forEach((l, i) => g.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", i ? 14 : -2).style("font-size", "11px").text(l));
      else {
        g.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", c.sub ? -3 : 5).style("font-size", "11.5px").text(c.name);
        if (c.sub) g.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").attr("y", 14).style("font-size", "10.5px").text(c.sub);
      }
    }
    clickable(g, `${c.name}: show what it does`, (ev) => {
      ev?.stopPropagation?.();
      select(c.id);
    });
    nodes[c.id] = { g, bx, c };
  }

  function select(id) {
    const c = COMP.find((k) => k.id === id);
    for (const [k, n] of Object.entries(nodes)) {
      const on = k === id;
      n.bx.attr("stroke", on ? C.orange : C.ink).attr("stroke-width", on ? 5 : n.c.container ? 3 : 2.5);
      n.g.attr("aria-pressed", on);
    }
    // keep the inner state machine visible above a highlighted container
    for (const e of edges) {
      const on = e.a === id || e.b === id;
      e.el.attr("stroke", on ? C.orange : C.ink).attr("stroke-width", on ? 4 : 2.5).attr("marker-end", url(on ? "hl" : "ink")).attr("marker-start", e.two ? url(on ? "hl" : "ink") : null);
    }
    const [cls, tag] = GROUP[c.group];
    info.innerHTML = `
      <div class="as-tag as-tag--${cls}"><b>${tag}</b></div>
      <h4>${c.name}</h4>
      <p><b>What it does.</b> ${c.does}</p>
      <p class="as-without"><b>Without it.</b> ${c.without}</p>`;
  }

  select("orch");
}
