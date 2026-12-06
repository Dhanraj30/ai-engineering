// Function calling in four steps, as a sequence diagram: your code ↔ model ↔ tool.
// The payload panel below shows a simplified, provider-neutral message per step.
import { d3, svgIn, C, buttons, button, reducedMotion } from "../shared/js/viz.js";
import { arrows } from "./util.js";

const LANES = [
  { id: "code", label: "Your code", x: 130, fill: C.peach },
  { id: "model", label: "Model", x: 380, fill: C.magenta },
  { id: "tool", label: "Order API (tool)", x: 620, fill: C.cyan },
];
const LX = Object.fromEntries(LANES.map((l) => [l.id, l.x]));

const MSGS = [
  { step: 0, from: "code", to: "model", y: 104, label: "messages + tool definitions" },
  { step: 1, from: "model", to: "code", y: 150, label: "tool call (name + arguments)" },
  { step: 2, from: "code", to: "tool", y: 196, label: 'get_order("A-1042")' },
  { step: 2, from: "tool", to: "code", y: 232, label: "{ promised, delivered }" },
  { step: 3, from: "code", to: "model", y: 278, label: "result appended to context" },
  { step: 3, from: "model", to: "code", y: 314, label: "final answer (or another call)" },
];

const STEPS = [
  {
    title: "Describe the tools",
    actor: "code",
    text: "Your code sends the conversation plus a definition of every tool: a name, a description and a JSON schema for the parameters.",
    code: `{
  "messages": [
    { "role": "user", "content": "Was order A-1042 late?" }
  ],
  "tools": [{
    "name": "get_order",
    "description": "Look up one order by ID. Returns its promised and delivered dates.",
    "parameters": {
      "type": "object",
      "properties": {
        "order_id": { "type": "string", "description": "Order ID, like A-1042" }
      },
      "required": ["order_id"]
    }
  }]
}`,
  },
  {
    title: "The model replies with a tool call",
    actor: "model",
    text: "Instead of prose, the reply is structured: which tool, with which arguments. Nothing has happened in the world yet.",
    code: `{
  "type": "tool_call",
  "name": "get_order",
  "arguments": { "order_id": "A-1042" }
}`,
  },
  {
    title: "Your code executes it",
    actor: "code",
    text: "Your code checks the arguments, runs the real function and captures the result. The model is not involved: it cannot execute anything itself.",
    code: `# your code, not the model
args = validate(call.arguments)        # schema and permission checks
result = get_order(args["order_id"])
# → {"promised": "2026-03-02", "delivered": "2026-03-12"}`,
  },
  {
    title: "Append the result and continue",
    actor: "model",
    text: "The call and its result are appended to the messages and sent back. The model either calls another tool or, as here, answers in plain text.",
    code: `"messages": [
  { "role": "user", "content": "Was order A-1042 late?" },
  { "role": "assistant", "tool_call": { "name": "get_order", ... } },
  { "role": "tool", "name": "get_order",
    "content": "{\\"promised\\": \\"2026-03-02\\", \\"delivered\\": \\"2026-03-12\\"}" }
]
→ "Yes. It was promised for 2 March and arrived on 12 March, 10 days late."`,
  },
];

export function mountCalling() {
  const W = 760;
  const H = 340;
  const svg = svgIn("#calling-viz", W, H, { label: "Sequence diagram of one function call between your code, the model and a tool" });
  const url = arrows(svg, "ag-call", { ink: C.ink, hl: C.orange }, 6);

  /* ---- lanes ---- */
  svg
    .append("g")
    .selectAll("line")
    .data(LANES)
    .join("line")
    .attr("x1", (d) => d.x)
    .attr("x2", (d) => d.x)
    .attr("y1", 60)
    .attr("y2", H - 10)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("stroke-dasharray", "4 5")
    .attr("opacity", 0.45);
  const heads = svg
    .append("g")
    .selectAll("g")
    .data(LANES)
    .join("g")
    .attr("transform", (d) => `translate(${d.x},38)`);
  heads.append("rect").attr("x", -88).attr("y", -22).attr("width", 176).attr("height", 44).attr("rx", 3).attr("fill", (d) => d.fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
  heads.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 5).style("font-size", "13.5px").text((d) => d.label);

  /* ---- step badges ---- */
  const badgeY = [104, 150, 214, 296];
  const badges = svg
    .append("g")
    .selectAll("g")
    .data(badgeY)
    .join("g")
    .attr("transform", (d) => `translate(22,${d})`);
  badges.append("rect").attr("x", -13).attr("y", -13).attr("width", 26).attr("height", 26).attr("fill", C.ink);
  badges.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 5).style("font-size", "13px").style("fill", C.white).text((d, i) => i + 1);

  /* ---- messages ---- */
  const msgs = svg
    .append("g")
    .selectAll("g")
    .data(MSGS)
    .join("g");
  msgs
    .append("path")
    .attr("d", (d) => {
      const dir = LX[d.to] > LX[d.from] ? 1 : -1;
      return `M${LX[d.from] + dir * 4},${d.y} H${LX[d.to] - dir * 6}`;
    })
    .attr("fill", "none")
    .attr("stroke-width", 2.5);
  msgs
    .append("text")
    .attr("class", (d) => (d.step === 2 && d.from === "code" ? "viz-mono halo" : "viz-text halo"))
    // Labels on code ↔ tool arrows sit right of the model's lifeline, not on it.
    .attr("x", (d) => (d.from === "tool" || d.to === "tool" ? (LX.model + LX.tool) / 2 : (LX[d.from] + LX[d.to]) / 2))
    .attr("y", (d) => d.y - 8)
    .attr("text-anchor", "middle")
    .style("font-size", "12.5px")
    .text((d) => d.label);

  // Sits right of the model's lifeline, below the step-3 arrows, where no labels run.
  const waitNote = svg.append("g").attr("transform", `translate(${LX.model + 116},264)`).style("opacity", 0);
  waitNote.append("rect").attr("x", -112).attr("y", -13).attr("width", 224).attr("height", 26).attr("fill", C.white).attr("stroke", C.rose).attr("stroke-width", 2);
  waitNote.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 4).style("font-size", "10.5px").style("fill", C.rose).text("model waits, runs nothing");

  const packet = svg.append("circle").attr("r", 7).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2).attr("opacity", 0);

  /* ---- payload panel ---- */
  const panel = document.querySelector("#calling-payload");
  panel.innerHTML = `<div class="ag-payload-head"><span class="ag-payload-num"></span><b></b></div><p></p><pre></pre>`;
  const pNum = panel.querySelector(".ag-payload-num");
  const pTitle = panel.querySelector("b");
  const pText = panel.querySelector("p");
  const pCode = panel.querySelector("pre");

  let current = 0;
  let token = 0;
  async function go(step) {
    current = step;
    const my = ++token;
    const s = STEPS[step];
    msgs
      .select("path")
      .attr("stroke", (d) => (d.step === step ? C.orange : C.ink))
      .attr("stroke-width", (d) => (d.step === step ? 4 : 2.5))
      .attr("opacity", (d) => (d.step === step ? 1 : d.step < step ? 0.55 : 0.15))
      .attr("marker-end", (d) => url(d.step === step ? "hl" : "ink"));
    msgs.select("text").attr("opacity", (d) => (d.step === step ? 1 : d.step < step ? 0.6 : 0.25)).style("font-weight", (d) => (d.step === step ? 700 : 400));
    badges.select("rect").attr("fill", (d, i) => (i === step ? C.orange : C.ink));
    heads
      .select("rect")
      .transition("hl")
      .duration(250)
      .attr("stroke", (d) => (d.id === s.actor ? C.orange : C.ink))
      .attr("stroke-width", (d) => (d.id === s.actor ? 5 : 2.5));
    waitNote.transition("show").duration(250).style("opacity", step === 2 ? 1 : 0);
    pNum.textContent = step + 1;
    pTitle.textContent = s.title;
    pText.textContent = s.text;
    pCode.textContent = s.code;
    nextBtn.disabled = step === STEPS.length - 1;

    if (reducedMotion) return;
    const mine = msgs.filter((d) => d.step === step).select("path").nodes();
    for (const el of mine) {
      if (my !== token) return;
      const L = el.getTotalLength();
      try {
        await packet
          .interrupt("move")
          .attr("opacity", 1)
          .transition("move")
          .duration(650)
          .ease(d3.easeCubicInOut)
          .attrTween("transform", () => (t) => {
            const pt = el.getPointAtLength(t * L);
            return `translate(${pt.x},${pt.y})`;
          })
          .end();
      } catch {
        return;
      }
    }
    if (my === token) packet.attr("opacity", 0);
  }

  const controls = document.querySelector("#calling-controls");
  const group = buttons(controls, {
    options: STEPS.map((s, i) => ({ value: i, label: `${i + 1} · ${["Describe", "Call", "Execute", "Continue"][i]}` })),
    value: 0,
    small: true,
    onChange: (v) => go(v),
  });
  const nextBtn = button(controls, "Next →", () => {
    const v = Math.min(current + 1, STEPS.length - 1);
    group.set(v);
    go(v);
  });
  go(0);
}
