// From model evals to agent evals: a single-turn eval above an agent task.
// Three views: the flow, what can go wrong (red markers), what to record (blue markers).
import { svgIn, C, buttons } from "../shared/js/viz.js";
import { arrows } from "./util.js";

const W = 1100;
const H = 500;

// Markers: [x, y] in the diagram, numbered in list order.
const WRONG = {
  single: [
    { at: [725, 58], t: "Wrong or unfaithful answer." },
    { at: [725, 106], t: "Wrong format: invalid JSON, too long, wrong language." },
  ],
  agent: [
    { at: [614, 222], t: "Wrong tool, or the right tool with wrong arguments." },
    { at: [272, 300], t: "Loops and runaway cost: the same call again and again." },
    { at: [783, 318], t: "A side effect on the wrong record, or one that cannot be undone." },
    { at: [748, 330], t: "Reply claims success when the end state says otherwise." },
    { at: [1074, 222], t: "State left over from an earlier trial changes the result." },
    { at: [224, 222], t: "Passes on one run, fails on the next: one run proves little." },
    { at: [720, 276], t: "A tool error or timeout mid-run that the agent mishandles." },
  ],
};
const RECORD = {
  single: [
    { at: [252, 58], t: "The input." },
    { at: [725, 58], t: "The output." },
    { at: [955, 58], t: "The score, plus model and prompt version. One row per example." },
  ],
  agent: [
    { at: [370, 222], t: "Every model turn, in order." },
    { at: [614, 276], t: "Every tool call with its arguments and its result." },
    { at: [720, 222], t: "Tokens, latency and cost for every step." },
    { at: [748, 330], t: "The final reply." },
    { at: [1074, 222], t: "The environment's end state (or a diff from the start)." },
    { at: [224, 222], t: "Task id, trial number, seed, and the model and harness versions." },
    { at: [1074, 392], t: "Every grader's verdict and its reason." },
  ],
};
const FLOW = {
  single: "One call. Everything you need to grade it is in the output, so one row per example is enough.",
  agent:
    "Many model calls with tool results in between, side effects on an environment, and a reply at the end. You grade the end state and check the path, and you run it more than once.",
};

export function mountShift() {
  const svg = svgIn("#shift-viz", W, H, { label: "A single-turn eval compared with an agent task" });
  const arrow = arrows(svg, "sh", { ink: C.ink, dash: C.aqua });
  const info = document.querySelector("#shift-info");

  const box = (x, y, w, h, fill, opts = {}) => {
    if (opts.shadow) svg.append("rect").attr("x", x + 5).attr("y", y + 5).attr("width", w).attr("height", h).attr("fill", C.ink);
    return svg.append("rect").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", opts.sw ?? 2.5);
  };
  const label = (x, y, t, size = 11, anchor = "start") =>
    svg.append("text").attr("class", "viz-label").attr("x", x).attr("y", y).attr("text-anchor", anchor).style("font-size", `${size}px`).text(t);
  const text = (x, y, t, size = 12.5, cls = "viz-text") => svg.append("text").attr("class", cls).attr("x", x).attr("y", y).style("font-size", `${size}px`).text(t);
  const link = (x1, y1, x2, y2, kind = "ink") =>
    svg
      .append("line")
      .attr("x1", x1)
      .attr("y1", y1)
      .attr("x2", x2)
      .attr("y2", y2)
      .attr("stroke", kind === "dash" ? C.aqua : C.ink)
      .attr("stroke-width", 2.2)
      .attr("stroke-dasharray", kind === "dash" ? "6 5" : null)
      .attr("marker-end", arrow(kind));

  /* ---------- single-turn lane ---------- */
  label(30, 30, "single-turn eval", 12.5);
  box(30, 46, 230, 72, C.peach, { shadow: true });
  label(44, 68, "input");
  text(44, 94, "“Summarise this email.”");
  link(260, 82, 306, 82);
  box(310, 56, 120, 52, C.magenta, { shadow: true });
  label(370, 87, "model", 12, "middle").style("fill", C.ink);
  link(430, 82, 476, 82);
  box(480, 46, 250, 72, C.banana, { shadow: true });
  label(494, 68, "output");
  text(494, 94, "“The customer wants a refund…”");
  link(730, 82, 776, 82);
  box(780, 46, 180, 72, C.white, { shadow: true });
  label(794, 68, "grader");
  text(794, 94, "score: 4 / 5", 12.5, "viz-mono");

  svg.append("line").attr("x1", 20).attr("x2", W - 20).attr("y1", 150).attr("y2", 150).attr("stroke", C.stone).attr("stroke-width", 2).attr("stroke-dasharray", "8 6");

  /* ---------- agent lane ---------- */
  label(30, 186, "agent task", 12.5);
  box(30, 206, 194, 96, C.peach, { shadow: true });
  label(44, 228, "task");
  text(44, 252, "“Order B-2207 arrived");
  text(44, 270, "broken. Refund it?”");
  text(44, 292, "+ starting state", 11.5).style("opacity", 0.75);
  link(224, 254, 266, 254);

  // the loop region
  svg.append("rect").attr("x", 268).attr("y", 200).attr("width", 488).attr("height", 200).attr("fill", "rgba(244,110,187,0.06)").attr("stroke", C.magenta).attr("stroke-width", 2.5).attr("stroke-dasharray", "7 5");
  label(280, 418, "agent loop: model + harness, turn after turn", 10.5).style("fill", C.ink);
  const TURN_Y = [222, 276, 330];
  const CALLS = [
    ['lookup_order("B-2207")', "{total: 64.00}"],
    ['issue_refund("B-2207", 64)', "{ok, id: R-881}"],
  ];
  TURN_Y.forEach((y, i) => {
    box(300, y, 70, 36, C.magenta, { sw: 2 });
    label(335, y + 23, `turn ${i + 1}`, 10, "middle");
    link(370, y + 18, 388, y + 18);
    if (i < 2) {
      box(392, y, 222, 36, C.white, { sw: 2 });
      text(402, y + 23, CALLS[i][0], 11.5, "viz-mono");
      text(624, y + 23, CALLS[i][1], 11.5, "viz-mono").style("opacity", 0.8);
    } else {
      box(392, y, 356, 36, C.banana, { sw: 2 });
      text(402, y + 23, "reply: “Refunded £64; it lands in 3–5 days.”", 12);
    }
  });
  // loop-back arrow
  svg.append("path").attr("d", "M300,348 C276,348 276,240 296,240").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow("ink"));

  // environment
  box(812, 200, 262, 136, C.white, { shadow: true });
  svg.append("rect").attr("x", 812).attr("y", 200).attr("width", 262).attr("height", 26).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 2.5);
  label(824, 218, "environment (database)");
  text(824, 250, "orders:  B-2207 · delivered · £64", 11.5, "viz-mono");
  text(824, 276, "refunds before:  0 rows", 11.5, "viz-mono");
  text(824, 302, "refunds after:   1 row", 11.5, "viz-mono").style("font-weight", 700);
  text(824, 322, "(B-2207, £64.00, R-881)", 11.5, "viz-mono").style("opacity", 0.8);
  // tool calls touch the environment
  link(758, 240, 808, 240, "dash");
  link(758, 294, 808, 294, "dash");
  text(783, 232, "reads", 10.5).attr("text-anchor", "middle").style("fill", C.aqua).style("font-weight", 700);
  text(783, 286, "writes", 10.5).attr("text-anchor", "middle").style("fill", C.aqua).style("font-weight", 700);

  // graders
  box(812, 362, 262, 108, C.white, { shadow: true });
  label(824, 384, "graders");
  text(824, 406, "state check on the refunds table", 12);
  text(824, 426, "policy rules on the transcript", 12);
  text(824, 446, "judge on the reply (rubric)", 12);
  link(943, 336, 943, 358);
  link(748, 386, 808, 404);

  /* ---------- markers ---------- */
  const mk = svg.append("g");

  function show(mode) {
    const sets = mode === "wrong" ? WRONG : mode === "record" ? RECORD : null;
    const all = sets ? [...sets.single.map((d) => ({ ...d })), ...sets.agent.map((d) => ({ ...d }))] : [];
    all.forEach((d, i) => (d.n = i + 1));
    const col = mode === "wrong" ? C.rose : C.aqua;
    mk.selectAll("g.mk")
      .data(all, (d) => `${mode}-${d.n}`)
      .join(
        (e) => {
          const g = e.append("g").attr("class", "mk").style("opacity", 0);
          g.append("circle").attr("r", 12).attr("stroke", C.ink).attr("stroke-width", 2);
          g.append("text").attr("text-anchor", "middle").attr("y", 4.5).style("font", "900 12.5px var(--font-heavy)").attr("fill", C.white);
          return g;
        },
        (u) => u,
        (x) => x.interrupt("mk").transition("mk").duration(200).style("opacity", 0).remove()
      )
      .attr("transform", (d) => `translate(${d.at})`)
      .call((g) => g.select("circle").attr("fill", col))
      .call((g) => g.select("text").text((d) => d.n))
      .transition("mk")
      .delay((d, i) => i * 60)
      .duration(300)
      .style("opacity", 1);

    if (!sets) {
      info.innerHTML = `<div><h4>Single-turn eval</h4><p>${FLOW.single}</p></div><div><h4>Agent task</h4><p>${FLOW.agent}</p></div>`;
      return;
    }
    const cls = mode === "wrong" ? "is-bad" : "is-rec";
    const head = mode === "wrong" ? "can go wrong" : "to record";
    const li = (arr) => arr.map((d) => `<li>${d.t}</li>`).join("");
    info.innerHTML = `<div class="${cls}"><h4>Single-turn: ${head}</h4><ol>${li(sets.single)}</ol></div>
      <div class="${cls}"><h4>Agent: ${head}</h4><ol start="${sets.single.length + 1}">${li(sets.agent)}</ol></div>`;
  }

  buttons(document.querySelector("#shift-controls"), {
    options: [
      { label: "The flow", value: "flow" },
      { label: "What can go wrong", value: "wrong" },
      { label: "What to record", value: "record" },
    ],
    value: "flow",
    onChange: show,
  });
  show("flow");
}
