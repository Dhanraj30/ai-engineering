// Subagents and multi-agent patterns: one agent as the baseline, then supervisor,
// sequential, parallel, hierarchical and debate. Each animates who talks to whom;
// the meters compare cost, latency and coordination overhead with one agent
// (illustrative levels, not measurements).
import { d3, svgIn, C, buttons, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { arrows, makeRunner, quiet } from "./util.js";

const W = 860;
const KX = 860 / 660; // layouts below were drawn on a 660-wide grid
const H = 330;
const FILL = { in: C.peach, out: C.banana, lead: C.magenta, sub: C.pink, code: C.white, tool: C.cyan, judge: C.mist };

const n = (id, x, y, title, sub = "", kind = "sub", w = 112, h = 46) => ({ id, x: x * KX, y, title, sub, kind, w, h });

const PATTERNS = [
  {
    id: "single",
    name: "One agent",
    nodes: [n("in", 70, 205, "Task", "", "in", 84), n("a", 300, 205, "Agent", "one context", "lead", 140, 56), n("tools", 300, 90, "Tools", "search, read, run", "tool", 150, 44), n("out", 570, 205, "Answer", "", "out", 96)],
    edges: [["in", "a"], ["a", "tools", true], ["a", "out"]],
    flow: [["in-a"], ["a-tools"], ["~a-tools"], ["a-tools"], ["~a-tools"], ["a-out"]],
    meters: { cost: [1, "baseline"], lat: [2, "baseline"], coord: [0, "none"] },
    how: "One model loop with tools and a single context window. No handoffs, nothing to coordinate.",
    when: "The default, and enough for most tasks, including many that look as if they need a team.",
    watch: "On broad tasks the context fills up, and long tool results crowd out the instructions.",
    prov: "Even alone, log which tool result each claim came from.",
  },
  {
    id: "supervisor",
    name: "Supervisor",
    nodes: [n("in", 190, 40, "Task", "", "in", 84, 40), n("s", 190, 170, "Supervisor", "routes, checks", "lead", 140, 56), n("out", 190, 300, "Answer", "", "out", 96, 40), n("w1", 480, 62, "Research", "can browse"), n("w2", 480, 170, "Analysis", "can run code"), n("w3", 480, 278, "Writer", "drafts only")],
    edges: [["in", "s"], ["s", "w1", true], ["s", "w2", true], ["s", "w3", true], ["s", "out"]],
    flow: [["in-s"], ["s-w1"], ["~s-w1"], ["s-w2"], ["~s-w2"], ["s-w3"], ["~s-w3"], ["s-out"]],
    meters: { cost: [3, "higher"], lat: [3, "higher"], coord: [3, "medium"] },
    how: "A supervisor agent hands subtasks to specialist agents and checks what comes back. The specialists never talk to each other: everything goes through the supervisor.",
    when: "Steps need different tools or permissions: a research agent that may browse, an analysis agent that may run code, a writer that may do neither.",
    watch: "The supervisor is a bottleneck and a single point of failure, and every result costs a round trip through it.",
    prov: "Tag each claim with the specialist that produced it.",
  },
  {
    id: "sequential",
    name: "Sequential",
    nodes: [n("in", 50, 170, "Task", "", "in", 70), n("r", 182, 170, "Research", "gathers", "sub", 110), n("an", 340, 170, "Analysis", "compares", "sub", 110), n("rep", 498, 170, "Report", "writes", "sub", 110), n("out", 618, 170, "Out", "", "out", 60)],
    edges: [["in", "r"], ["r", "an", false, "check"], ["an", "rep", false, "check"], ["rep", "out"]],
    flow: [["in-r"], ["r-an"], ["an-rep"], ["rep-out"]],
    meters: { cost: [2, "a little higher"], lat: [4, "sum of stages"], coord: [1, "low"] },
    how: "A pipeline: each agent's validated output becomes the next agent's input, as in research → analysis → report.",
    when: "Stages need different instructions or tools but always run in the same order. Often this is really a workflow, and that is fine.",
    watch: "Latency is the sum of every stage, and an early mistake flows downstream unless every handoff is checked.",
    prov: "Keep each stage's output, so a wrong claim can be traced to the stage that introduced it.",
  },
  {
    id: "parallel",
    name: "Parallel",
    nodes: [n("in", 48, 170, "Task", "", "in", 66), n("l", 170, 170, "Lead", "splits", "lead", 104), n("w1", 340, 62, "Worker", "subtopic A"), n("w2", 340, 170, "Worker", "subtopic B"), n("w3", 340, 278, "Worker", "subtopic C"), n("m", 508, 170, "Merge", "validate, combine", "code", 122), n("out", 624, 170, "Out", "", "out", 56)],
    edges: [["in", "l"], ["l", "w1"], ["l", "w2"], ["l", "w3"], ["w1", "m"], ["w2", "m"], ["w3", "m"], ["m", "out"]],
    flow: [["in-l"], ["l-w1", "l-w2", "l-w3"], ["w1-m", "w2-m", "w3-m"], ["m-out"]],
    meters: { cost: [4, "high: tokens × workers"], lat: [1, "lower"], coord: [2, "merge step"] },
    how: "A lead splits the task into independent subtasks; workers run at the same time, each in its own clean context; a merge step validates and combines their results.",
    when: "Broad, separable work, such as researching many sources at once. Wall-clock time drops even as total tokens rise.",
    watch: "Workers duplicating each other's searches, mismatched output formats, and a bill that grows with every worker. Cap the number of workers.",
    prov: "Keep worker IDs and sources attached to every claim through the merge.",
  },
  {
    id: "hierarchical",
    name: "Hierarchical",
    nodes: [n("in", 120, 40, "Task", "", "in", 80, 40), n("s", 120, 170, "Supervisor", "", "lead", 124, 48), n("out", 120, 300, "Answer", "", "out", 90, 40), n("l1", 340, 100, "Team lead", "", "lead", 112, 44), n("l2", 340, 240, "Team lead", "", "lead", 112, 44), n("w1", 550, 55, "Worker", "", "sub", 100, 40), n("w2", 550, 145, "Worker", "", "sub", 100, 40), n("w3", 550, 195, "Worker", "", "sub", 100, 40), n("w4", 550, 285, "Worker", "", "sub", 100, 40)],
    edges: [["in", "s"], ["s", "l1", true], ["s", "l2", true], ["l1", "w1", true], ["l1", "w2", true], ["l2", "w3", true], ["l2", "w4", true], ["s", "out"]],
    flow: [["in-s"], ["s-l1", "s-l2"], ["l1-w1", "l1-w2", "l2-w3", "l2-w4"], ["~l1-w1", "~l1-w2", "~l2-w3", "~l2-w4"], ["~s-l1", "~s-l2"], ["s-out"]],
    meters: { cost: [5, "highest"], lat: [4, "high"], coord: [5, "highest"] },
    how: "A tree of delegation: a supervisor manages team leads, and each lead manages its own workers.",
    when: "Very large tasks with clear sub-areas, where a single supervisor could not keep track of every worker.",
    watch: "Every layer adds handoffs, latency and another place for context to get lost. The hardest pattern to debug: trace the whole tree.",
    prov: "Record the full path, supervisor → lead → worker, for every claim.",
  },
  {
    id: "debate",
    name: "Debate",
    nodes: [n("in", 56, 170, "Task", "", "in", 76), n("a", 250, 66, "Agent A", "answers", "sub", 112), n("b", 250, 274, "Agent B", "answers", "sub", 112), n("j", 450, 170, "Judge", "decides", "judge", 112), n("out", 604, 170, "Answer", "", "out", 90)],
    edges: [["in", "a"], ["in", "b"], ["a", "b", true, "critique"], ["a", "j"], ["b", "j"], ["j", "out"]],
    flow: [["in-a", "in-b"], ["a-b"], ["~a-b"], ["a-b"], ["~a-b"], ["a-j", "b-j"], ["j-out"]],
    meters: { cost: [4, "agents × rounds"], lat: [4, "high: rounds"], coord: [3, "medium"] },
    how: "Several agents answer independently, then read and critique each other's answers for a fixed number of rounds; a judge or a vote settles the result. This is the multi-agent debate idea of Du et al. (2023).",
    when: "Questions where independent attempts can catch each other's reasoning and factual errors.",
    watch: "Cost multiplies by agents × rounds, and agents can talk each other into the same wrong answer. Fix the number of rounds in advance.",
    prov: "Record which agent proposed each answer, and who changed their mind in which round.",
  },
];

function edgePath(a, b) {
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

const METERS = [
  ["cost", "Cost", "cost"],
  ["lat", "Latency", "lat"],
  ["coord", "Coordination", "coord"],
];

export function mountMulti() {
  const svg = svgIn("#multi-viz", W, H, { label: "Multi-agent patterns: who talks to whom" });
  const url = arrows(svg, "as-multi", { ink: C.ink, hl: C.orange }, 6);
  const scene = svg.append("g");
  const info = document.querySelector("#multi-info");
  const metersEl = document.querySelector("#multi-meters");
  const runner = makeRunner();
  let visible = false;
  let current = PATTERNS[0];
  let S = null;

  function draw(P) {
    scene.selectAll("*").remove();
    const N = Object.fromEntries(P.nodes.map((d) => [d.id, d]));
    const edgeG = scene.append("g");
    const pkG = scene.append("g");
    const nodeG = scene.append("g");
    const tagT = scene.append("text").attr("class", "viz-label").attr("x", 14).attr("y", 22).style("font-size", "10.5px").attr("opacity", 0.75);
    const edges = {};
    for (const [a, b, two, label] of P.edges) {
      const el = edgeG
        .append("path")
        .attr("d", edgePath(N[a], N[b]))
        .attr("fill", "none")
        .attr("stroke", C.ink)
        .attr("stroke-width", 2.5)
        .attr("marker-end", url("ink"))
        .attr("marker-start", two ? url("ink") : null);
      if (label) {
        const vertical = Math.abs(N[a].x - N[b].x) < 5;
        edgeG
          .append("text")
          .attr("class", "viz-text halo")
          .attr("x", vertical ? N[a].x + 8 : (N[a].x + N[a].w / 2 + N[b].x - N[b].w / 2) / 2)
          .attr("y", vertical ? (N[a].y + N[b].y) / 2 + 4 : N[a].y - 9)
          .attr("text-anchor", vertical ? "start" : "middle")
          .style("font-size", "11px")
          .text(label);
      }
      edges[`${a}-${b}`] = { el, two, a, b };
    }
    const nodes = {};
    for (const d of P.nodes) {
      const g = nodeG.append("g").attr("transform", `translate(${d.x},${d.y})`);
      g.append("rect").attr("class", "bx").attr("x", -d.w / 2).attr("y", -d.h / 2).attr("width", d.w).attr("height", d.h).attr("rx", 3).attr("fill", FILL[d.kind]).attr("stroke", C.ink).attr("stroke-width", 2.5);
      g.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", d.sub ? -2 : 5).style("font-size", "12px").text(d.title);
      if (d.sub) g.append("text").attr("class", "viz-text").attr("text-anchor", "middle").attr("y", 14).style("font-size", "11px").text(d.sub);
      nodes[d.id] = { g, d };
    }
    S = { edges, nodes, pkG, tagT };
  }

  function setInfo(P) {
    info.innerHTML = `
      <h4>${P.name}</h4>
      <p><b>How it works.</b> ${P.how}</p>
      <p><b>Worth it when.</b> ${P.when}</p>
      <p><b>Watch out for.</b> ${P.watch}</p>
      <p><span class="as-tag as-tag--watch"><b>Provenance</b></span> ${P.prov}</p>`;
    metersEl.innerHTML =
      `<div class="as-meters-head">Compared with one agent<span>illustrative levels</span></div>` +
      METERS.map(([k, label, cls]) => {
        const [lvl, text] = P.meters[k];
        const bars = Array.from({ length: 5 }, (_, i) => `<i class="${i < lvl ? "is-on" : ""}"></i>`).join("");
        return `<div class="as-meter-row"><div class="as-meter-label"><span>${label}</span><span>${text}</span></div><div class="as-bars as-bars--${cls}" role="img" aria-label="${label}: ${lvl} of 5">${bars}</div></div>`;
      }).join("");
  }

  function flash(id, on) {
    const nd = S?.nodes[id];
    if (!nd) return;
    nd.g.select(".bx").transition("flash").duration(200).attr("stroke", on ? C.orange : C.ink).attr("stroke-width", on ? 5 : 2.5);
  }

  async function travel(key, id) {
    const rev = key.startsWith("~");
    const k = key.replace("~", "");
    const E = S.edges[k];
    const node = E.el.node();
    const L = node.getTotalLength();
    E.el.attr("stroke", C.orange).attr("stroke-width", 4).attr("marker-end", url("hl")).attr("marker-start", E.two ? url("hl") : null);
    const pk = S.pkG.append("circle").attr("class", "pk").attr("r", 7).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2);
    try {
      await pk
        .transition("move")
        .duration(Math.max(420, L * 2.6))
        .ease(d3.easeCubicInOut)
        .attrTween("transform", () => (t) => {
          const p = node.getPointAtLength((rev ? 1 - t : t) * L);
          return `translate(${p.x},${p.y})`;
        })
        .end();
    } finally {
      pk.remove();
      E.el.attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", url("ink")).attr("marker-start", E.two ? url("ink") : null);
    }
    runner.check(id);
    const target = rev ? E.a : E.b;
    flash(target, true);
    setTimeout(() => flash(target, false), 360);
  }

  function tag(P, beat, total) {
    if (P.id === "debate") {
      const round = beat <= 0 ? "independent answers" : beat <= 2 ? "round 1: critique" : beat <= 4 ? "round 2: critique" : "judge decides";
      S.tagT.text(round);
    } else S.tagT.text(beat < total - 1 ? `message ${beat + 1} of ${total}` : "done");
  }

  async function animate(P, id) {
    try {
      for (;;) {
        await runner.wait(300, id);
        for (let b = 0; b < P.flow.length; b++) {
          tag(P, b, P.flow.length);
          await Promise.all(P.flow[b].map((k) => travel(k, id)));
          await runner.wait(180, id);
        }
        await runner.wait(1200, id);
      }
    } catch (e) {
      quiet(e);
    }
  }

  function select(P) {
    current = P;
    const id = runner.next();
    draw(P);
    setInfo(P);
    if (reducedMotion) S.tagT.text("arrows show who talks to whom");
    if (visible && !reducedMotion) animate(P, id);
  }

  buttons(document.querySelector("#multi-controls"), {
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
      if (!reducedMotion) animate(current, runner.next());
    },
    () => {
      visible = false;
      runner.next();
      svg.selectAll(".pk").interrupt("move");
    }
  );
}
