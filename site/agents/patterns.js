// Workflow patterns: the augmented LLM building block, the five workflow patterns
// and the autonomous agent, as switchable animated schematics.
import { d3, svgIn, C, buttons, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { arrows, makeRunner, quiet } from "./util.js";

const FILL = {
  in: C.peach,
  out: C.banana,
  llm: C.magenta,
  gate: C.white,
  sat: C.cyan,
  env: C.stone,
  code: C.white,
  fail: C.white,
  human: C.peach,
};

const n = (id, x, y, title, sub = "", kind = "llm", w = 136, h = 54) => ({ id, x, y, title, sub, kind, w, h, shape: kind === "gate" ? "diamond" : "rect" });

const PATTERNS = [
  {
    id: "augmented",
    name: "Augmented LLM",
    kind: "block",
    how: "One model call with retrieval, tools and memory attached.",
    good: "Most simple apps. Every other pattern is built out of this block.",
    nodes: [n("in", 90, 225, "In", "", "in", 100), n("llm", 450, 225, "LLM", "one call", "llm", 200, 70), n("out", 810, 225, "Out", "", "out", 100), n("ret", 290, 95, "Retrieval", "", "sat", 140, 46), n("tools", 450, 95, "Tools", "", "sat", 140, 46), n("mem", 610, 95, "Memory", "", "sat", 140, 46)],
    edges: [
      { id: "in-llm", from: "in", to: "llm" },
      { id: "llm-out", from: "llm", to: "out" },
      { id: "ret", from: "llm", to: "ret", d: "M400,190 L300,118", dashed: true },
      { id: "tools", from: "llm", to: "tools", d: "M450,190 L450,118", dashed: true },
      { id: "mem", from: "llm", to: "mem", d: "M500,190 L600,118", dashed: true },
    ],
    flow: () => [["in-llm"], ["ret", "tools", "mem"], ["~ret", "~tools", "~mem"], ["llm-out"]],
  },
  {
    id: "chaining",
    name: "Prompt chaining",
    kind: "workflow",
    how: "A fixed sequence of calls. Each step processes the previous step's output, with programmatic checks (“gates”) in between.",
    good: "Generate an outline → check it → write the document. Translate → proofread.",
    nodes: [n("in", 80, 160, "In", "", "in", 100), n("l1", 250, 160, "LLM 1", "outline"), n("gate", 430, 160, "Gate", "check", "gate", 116, 92), n("l2", 610, 160, "LLM 2", "write"), n("out", 810, 160, "Out", "", "out", 100), n("fail", 430, 290, "Fail", "stop or fix", "fail", 150, 50)],
    edges: [
      { id: "in-l1", from: "in", to: "l1" },
      { id: "l1-gate", from: "l1", to: "gate" },
      { id: "gate-l2", from: "gate", to: "l2", label: "pass", lx: 517, ly: 150 },
      { id: "l2-out", from: "l2", to: "out" },
      { id: "gate-fail", from: "gate", to: "fail", label: "fail", lx: 446, ly: 236, anchor: "start" },
    ],
    flow: (run) => (run % 3 === 2 ? [["in-l1"], ["l1-gate"], ["gate-fail"]] : [["in-l1"], ["l1-gate"], ["gate-l2"], ["l2-out"]]),
  },
  {
    id: "routing",
    name: "Routing",
    kind: "workflow",
    how: "Classify the input, then send it to a specialised prompt, model or flow.",
    good: "Support triage (refund vs tech issue). Easy questions to a small model, hard ones to a big model.",
    nodes: [n("in", 80, 170, "In", "", "in", 100), n("router", 260, 170, "Router", "classify"), n("a", 530, 65, "Refund flow", "specialised prompt", "llm", 170), n("b", 530, 170, "Tech-issue flow", "specialised prompt", "llm", 170), n("c", 530, 275, "Small model", "easy questions", "llm", 170), n("out", 810, 170, "Out", "", "out", 100)],
    edges: [
      { id: "in-router", from: "in", to: "router" },
      { id: "r-a", from: "router", to: "a" },
      { id: "r-b", from: "router", to: "b" },
      { id: "r-c", from: "router", to: "c" },
      { id: "a-out", from: "a", to: "out" },
      { id: "b-out", from: "b", to: "out" },
      { id: "c-out", from: "c", to: "out" },
    ],
    requests: ["“I want my money back”", "“The app crashes on login”", "“What are your opening hours?”"],
    flow: (run) => {
      const k = "abc"[run % 3];
      return [["in-router"], [`r-${k}`], [`${k}-out`]];
    },
  },
  {
    id: "parallel",
    name: "Parallelization",
    kind: "workflow",
    how: "Run sub-tasks at the same time (sectioning), or run the same task several times and vote (voting).",
    good: "A guardrail check running in parallel with the answer. Several reviewers looking at the same work.",
    nodes: [n("in", 80, 175, "In", "", "in", 100), n("p1", 370, 70, "LLM", "sub-task A"), n("p2", 370, 175, "LLM", "sub-task B"), n("p3", 370, 280, "LLM", "sub-task C"), n("agg", 620, 175, "Aggregate", "merge", "code", 140), n("out", 820, 175, "Out", "", "out", 100)],
    edges: [
      { id: "in-p1", from: "in", to: "p1" },
      { id: "in-p2", from: "in", to: "p2" },
      { id: "in-p3", from: "in", to: "p3" },
      { id: "p1-agg", from: "p1", to: "agg" },
      { id: "p2-agg", from: "p2", to: "agg" },
      { id: "p3-agg", from: "p3", to: "agg" },
      { id: "agg-out", from: "agg", to: "out" },
    ],
    flow: () => [["in-p1", "in-p2", "in-p3"], ["p1-agg", "p2-agg", "p3-agg"], ["agg-out"]],
  },
  {
    id: "orchestrator",
    name: "Orchestrator–workers",
    kind: "workflow",
    how: "A central LLM breaks the task down dynamically, delegates the pieces to workers, then synthesises their results. Unlike parallelization, the sub-tasks aren't fixed in advance: watch the number of workers change from run to run.",
    good: "Multi-file code changes. Research across many sources.",
    nodes: [n("in", 62, 170, "In", "", "in", 90), n("orch", 220, 170, "Orchestrator", "plans sub-tasks", "llm", 160), n("w1", 452, 50, "Worker", "", "llm", 130, 46), n("w2", 452, 130, "Worker", "", "llm", 130, 46), n("w3", 452, 210, "Worker", "", "llm", 130, 46), n("w4", 452, 290, "Worker", "", "llm", 130, 46), n("synth", 672, 170, "Synthesiser", "", "llm", 150), n("out", 826, 170, "Out", "", "out", 84)],
    edges: [
      { id: "in-orch", from: "in", to: "orch" },
      ...[1, 2, 3, 4].flatMap((k) => [
        { id: `o-w${k}`, from: "orch", to: `w${k}` },
        { id: `w${k}-s`, from: `w${k}`, to: "synth" },
      ]),
      { id: "synth-out", from: "synth", to: "out" },
    ],
    workers: (run) => [2, 4, 3][run % 3],
    flow(run) {
      const k = d3.range(1, this.workers(run) + 1);
      return [["in-orch"], k.map((i) => `o-w${i}`), k.map((i) => `w${i}-s`), ["synth-out"]];
    },
  },
  {
    id: "evaluator",
    name: "Evaluator–optimizer",
    kind: "workflow",
    how: "One LLM generates, another evaluates and gives feedback, and the loop repeats until the result is good enough.",
    good: "Literary translation. Code review loops.",
    nodes: [n("in", 80, 150, "In", "", "in", 100), n("gen", 320, 150, "Generator", "LLM", "llm", 150), n("eval", 580, 150, "Evaluator", "LLM", "llm", 150), n("out", 810, 150, "Out", "", "out", 100)],
    edges: [
      { id: "in-gen", from: "in", to: "gen" },
      { id: "gen-eval", from: "gen", to: "eval", label: "draft", lx: 450, ly: 140 },
      { id: "eval-out", from: "eval", to: "out", label: "accept", lx: 707, ly: 140 },
      { id: "fb", from: "eval", to: "gen", d: "M580,177 C580,280 320,280 320,177", label: "feedback", lx: 450, ly: 268 },
    ],
    flow: (run) => {
      const rounds = 1 + (run % 2);
      const beats = [["in-gen"]];
      for (let r = 0; r < rounds; r++) beats.push(["gen-eval"], ["fb"]);
      beats.push(["gen-eval"], ["eval-out"]);
      return beats;
    },
  },
  {
    id: "agent",
    name: "Autonomous agent",
    kind: "agent",
    how: "The LLM loops with tools on its own, using feedback from the environment, until it is done or hits a stop condition.",
    good: "Open-ended tasks where the steps can't be predicted in advance, such as coding agents.",
    nodes: [n("human", 80, 140, "Human", "the goal", "human", 110), n("llm", 320, 140, "LLM", "agent", "llm", 150), n("env", 650, 140, "Environment", "tools, files, APIs", "env", 170), n("stop", 320, 278, "Stop?", "", "gate", 110, 76), n("out", 650, 278, "Out", "", "out", 110)],
    edges: [
      { id: "human-llm", from: "human", to: "llm" },
      { id: "act", from: "llm", to: "env", d: "M395,128 C470,70 500,70 565,128", label: "action", lx: 480, ly: 70 },
      { id: "fb", from: "env", to: "llm", d: "M565,152 C500,210 470,210 395,152", label: "feedback", lx: 480, ly: 220 },
      { id: "llm-stop", from: "llm", to: "stop" },
      { id: "stop-out", from: "stop", to: "out", label: "done, max steps or budget", lx: 482, ly: 266 },
    ],
    flow: () => [["human-llm"], ["act"], ["fb"], ["act"], ["fb"], ["act"], ["fb"], ["llm-stop"], ["stop-out"]],
  },
];

const KIND_TAG = {
  block: ["Building block", ""],
  workflow: ["Workflow", "your code decides the path"],
  agent: ["Agent", "the model decides the path"],
};

function edgePath(e, N) {
  if (e.d) return e.d;
  const a = N[e.from];
  const b = N[e.to];
  if (Math.abs(a.x - b.x) < 5) {
    const dir = b.y > a.y ? 1 : -1;
    return `M${a.x},${a.y + (dir * a.h) / 2} V${b.y - (dir * b.h) / 2 - dir * 2}`;
  }
  const x1 = a.x + a.w / 2;
  const x2 = b.x - b.w / 2 - 2;
  if (Math.abs(a.y - b.y) < 2) return `M${x1},${a.y} H${x2}`;
  const mx = (x1 + x2) / 2;
  return `M${x1},${a.y} C${mx},${a.y} ${mx},${b.y} ${x2},${b.y}`;
}

export function mountPatterns() {
  const W = 900;
  const H = 340;
  const svg = svgIn("#patterns-viz", W, H, { label: "Agentic workflow patterns" });
  const url = arrows(svg, "ag-pat", { ink: C.ink, hl: C.orange }, 6);
  const scene = svg.append("g");
  const info = document.querySelector("#patterns-info");
  const runner = makeRunner();
  let visible = false;
  let current = PATTERNS[0];
  let runCount = 0;
  let S = null; // handles for the current scene

  function draw(P) {
    scene.selectAll("*").remove();
    const N = Object.fromEntries(P.nodes.map((d) => [d.id, d]));
    const edgeG = scene.append("g");
    const pkG = scene.append("g");
    const nodeG = scene.append("g");
    const tagT = scene.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 26).style("font-size", "11px");

    const edges = {};
    for (const e of P.edges) {
      const p = edgeG
        .append("path")
        .attr("d", edgePath(e, N))
        .attr("fill", "none")
        .attr("stroke", C.ink)
        .attr("stroke-width", 2.5)
        .attr("stroke-dasharray", e.dashed ? "6 5" : null)
        .attr("marker-end", e.dashed ? null : url("ink"));
      if (e.label)
        edgeG
          .append("text")
          .attr("class", "viz-text halo")
          .attr("x", e.lx)
          .attr("y", e.ly)
          .attr("text-anchor", e.anchor ?? "middle")
          .style("font-size", "12px")
          .text(e.label);
      edges[e.id] = { el: p, e };
    }

    const nodes = {};
    for (const d of P.nodes) {
      const g = nodeG.append("g").attr("transform", `translate(${d.x},${d.y})`);
      if (d.shape === "diamond") {
        g.append("path")
          .attr("class", "bx")
          .attr("d", `M0,${-d.h / 2} L${d.w / 2},0 L0,${d.h / 2} L${-d.w / 2},0 Z`)
          .attr("fill", FILL[d.kind])
          .attr("stroke", C.ink)
          .attr("stroke-width", 2.5);
      } else {
        g.append("rect")
          .attr("class", "bx")
          .attr("x", -d.w / 2)
          .attr("y", -d.h / 2)
          .attr("width", d.w)
          .attr("height", d.h)
          .attr("rx", 3)
          .attr("fill", FILL[d.kind])
          .attr("stroke", d.kind === "fail" ? C.rose : C.ink)
          .attr("stroke-width", 2.5)
          .attr("stroke-dasharray", d.kind === "fail" ? "5 3" : null);
      }
      const title = g.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", d.sub ? -2 : 5).style("font-size", "13px").text(d.title);
      const sub = g.append("text").attr("class", "viz-text").attr("text-anchor", "middle").attr("y", 15).style("font-size", "11.5px").text(d.sub);
      nodes[d.id] = { g, title, sub, d };
    }
    S = { N, edges, nodes, pkG, tagT };
  }

  function setInfo(P) {
    const [tag, sub] = KIND_TAG[P.kind];
    info.innerHTML = `
      <div class="ag-kind ag-kind--${P.kind}"><b>${tag}</b>${sub ? ` · ${sub}` : ""}</div>
      <h4>${P.name}</h4>
      <p><b>How it works.</b> ${P.how}</p>
      <p><b>Good for.</b> ${P.good}</p>`;
  }

  /* per-run label changes */
  function onRun(P, run) {
    if (P.id === "routing") S.tagT.text(`request: ${P.requests[run % 3]}`);
    if (P.id === "parallel") {
      const voting = run % 2 === 1;
      S.tagT.text(voting ? "voting: the same task, three times" : "sectioning: three different sub-tasks");
      ["p1", "p2", "p3"].forEach((id, i) => S.nodes[id].sub.text(voting ? `attempt ${i + 1}` : `sub-task ${"ABC"[i]}`));
      S.nodes.agg.sub.text(voting ? "vote" : "merge");
    }
    if (P.id === "orchestrator") {
      const k = P.workers(run);
      S.tagT.text(`this run: the orchestrator chose ${k} sub-tasks`);
      [1, 2, 3, 4].forEach((i) => {
        const on = i <= k;
        S.nodes[`w${i}`].g.transition("dim").duration(300).style("opacity", on ? 1 : 0.2);
        S.edges[`o-w${i}`].el.transition("dim").duration(300).attr("opacity", on ? 1 : 0.15);
        S.edges[`w${i}-s`].el.transition("dim").duration(300).attr("opacity", on ? 1 : 0.15);
      });
    }
    if (P.id === "evaluator") S.tagT.text(`this run: ${1 + (run % 2)} round${run % 2 ? "s" : ""} of feedback before the evaluator accepts`);
  }

  function flash(id, on) {
    const nd = S.nodes[id];
    if (!nd) return;
    nd.g.select(".bx").transition("flash").duration(200).attr("stroke", on ? C.orange : nd.d.kind === "fail" ? C.rose : C.ink).attr("stroke-width", on ? 5 : 2.5);
  }

  async function travelEdge(key, id) {
    const rev = key.startsWith("~");
    const { el, e } = S.edges[key.replace("~", "")];
    const node = el.node();
    const L = node.getTotalLength();
    el.attr("stroke", C.orange).attr("stroke-width", 4).attr("marker-end", e.dashed ? null : url("hl"));
    const pk = S.pkG.append("circle").attr("class", "pk").attr("r", 7).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2);
    try {
      await pk
        .transition("move")
        .duration(Math.max(450, L * 2.6))
        .ease(d3.easeCubicInOut)
        .attrTween("transform", () => (t) => {
          const p = node.getPointAtLength((rev ? 1 - t : t) * L);
          return `translate(${p.x},${p.y})`;
        })
        .end();
    } finally {
      pk.remove();
      el.attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", e.dashed ? null : url("ink"));
    }
    runner.check(id);
    const target = rev ? e.from ?? null : e.to;
    if (target) {
      flash(target, true);
      setTimeout(() => S && flash(target, false), 380);
    }
  }

  async function animate(P, id) {
    try {
      for (;;) {
        const run = runCount++;
        onRun(P, run);
        await runner.wait(350, id);
        for (const beat of P.flow(run)) {
          await Promise.all(beat.map((k) => travelEdge(k, id)));
          await runner.wait(220, id);
        }
        await runner.wait(1100, id);
      }
    } catch (e) {
      quiet(e);
    }
  }

  function select(P) {
    current = P;
    runCount = 0;
    const id = runner.next();
    draw(P);
    setInfo(P);
    onRun(P, 0);
    if (visible && !reducedMotion) animate(P, id);
  }

  buttons(document.querySelector("#patterns-controls"), {
    options: PATTERNS.map((p) => ({ value: p.id, label: p.name })),
    value: PATTERNS[0].id,
    small: true,
    onChange: (v) => select(PATTERNS.find((p) => p.id === v)),
  });
  select(PATTERNS[0]);

  whileVisible(
    svg.node(),
    () => {
      visible = true;
      if (!reducedMotion) {
        runCount = 0;
        animate(current, runner.next());
      }
    },
    () => {
      visible = false;
      runner.next();
      svg.selectAll(".pk").interrupt("move");
    }
  );
}
