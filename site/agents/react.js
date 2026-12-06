// Scrollytelling: one illustrative support task through the ReAct loop. Top: the
// loop and the tools; bottom: the context window, which grows with every step.
import { d3, svgIn, C } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";
import { KIND, arrows } from "./util.js";

const ROLE = {
  user: { label: "user", fill: C.white },
  tools: { label: "tool list", fill: C.stone },
  thought: { label: "thought", fill: C.peach, node: "think" },
  call: { label: "tool call", fill: C.magenta, node: "act" },
  result: { label: "result", fill: C.banana, node: "observe" },
  answer: { label: "answer", fill: C.orange, node: "answer" },
};

const ROWS = [
  { role: "user", text: "Order A-1042 arrived late. If it was over 7 days late, refund it." },
  { role: "tools", text: "get_order · date_diff · issue_refund (descriptions + schemas)" },
  { role: "thought", text: "I need the promised and delivered dates." },
  { role: "call", tool: "get_order", text: 'get_order(order_id="A-1042")' },
  { role: "result", tool: "get_order", text: '{"promised": "2026-03-02", "delivered": "2026-03-12"}' },
  { role: "thought", text: "How many days late is that? Use the date tool." },
  { role: "call", tool: "date_diff", text: 'date_diff(start="2026-03-02", end="2026-03-12")' },
  { role: "result", tool: "date_diff", text: '{"days": 10}' },
  { role: "thought", text: "10 > 7, so the refund policy applies." },
  { role: "call", tool: "issue_refund", text: 'issue_refund(order_id="A-1042")  · approved' },
  { role: "result", tool: "issue_refund", text: '{"refund_id": "R-889", "status": "issued"}' },
  { role: "answer", text: "Refunded A-1042: it arrived 10 days late. Ref R-889." },
];

// How many context rows are visible after each scrolly step.
const STEP_ROWS = [2, 3, 4, 5, 8, 11, 12];

const LOOP_Y = 108;
const NODES = [
  { id: "answer", label: "Answer", x: 65, w: 90, fill: C.white },
  { id: "think", label: "Think", x: 210, w: 130, fill: C.peach },
  { id: "act", label: "Act", x: 400, w: 130, fill: C.magenta },
  { id: "observe", label: "Observe", x: 590, w: 130, fill: C.banana },
];
const TOOLS = [
  { id: "get_order", kind: "read", x: 270 },
  { id: "date_diff", kind: "capability", x: 400 },
  { id: "issue_refund", kind: "write", x: 530 },
];
const TOOL_Y = 190;
const ROW0 = 280;
const ROW_H = 29;
const ROW_STEP = 33;

export function mountReact() {
  const W = 700;
  const H = 690;
  const svg = svgIn("#react-viz", W, H, { label: "The ReAct loop working through a refund task, with the context window growing below" });
  const url = arrows(svg, "ag-react", { ink: C.ink, hl: C.orange }, 6);
  const NX = Object.fromEntries(NODES.map((n) => [n.id, n]));

  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 24).text("the loop");
  svg.append("text").attr("class", "viz-text").attr("x", W - 16).attr("y", 24).attr("text-anchor", "end").style("font-size", "11px").attr("opacity", 0.6).text("illustrative task");

  /* ---- loop edges ---- */
  const edges = svg.append("g");
  const edge = (id, d, label, lx, ly) => {
    const p = edges.append("path").attr("class", `e-${id}`).attr("d", d).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", url("ink"));
    if (label) edges.append("text").attr("class", "viz-text halo").attr("x", lx).attr("y", ly).attr("text-anchor", "middle").style("font-size", "11.5px").text(label);
    return p;
  };
  edge("ta", `M275,${LOOP_Y} H333`);
  edge("ao", `M465,${LOOP_Y} H523`);
  edge("ot", `M590,${LOOP_Y - 24} C590,30 210,30 210,${LOOP_Y - 26}`, "next thought", 400, 36);
  const doneEdge = edge("done", `M145,${LOOP_Y} H112`, "done", 128, LOOP_Y - 30);

  /* ---- tool links + tools ---- */
  const links = svg
    .append("g")
    .selectAll("path")
    .data(TOOLS)
    .join("path")
    .attr("d", (d) => `M400,${LOOP_Y + 23} C400,${LOOP_Y + 50} ${d.x},${TOOL_Y - 45} ${d.x},${TOOL_Y - 19}`)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5)
    .attr("opacity", 0.25);
  const tools = svg
    .append("g")
    .selectAll("g")
    .data(TOOLS)
    .join("g")
    .attr("transform", (d) => `translate(${d.x},${TOOL_Y})`);
  tools.append("rect").attr("x", -60).attr("y", -18).attr("width", 120).attr("height", 36).attr("rx", 3).attr("fill", (d) => KIND[d.kind].fill).attr("stroke", C.ink).attr("stroke-width", 2);
  tools.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").attr("y", 5).style("font-size", "13px").style("font-weight", 600).text((d) => d.id);
  tools.append("text").attr("class", "viz-text").attr("text-anchor", "middle").attr("y", 34).style("font-size", "11px").attr("opacity", 0.75).text((d) => KIND[d.kind].label);
  svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", TOOL_Y + 5).style("font-size", "11.5px").attr("opacity", 0.75).text("your code");
  svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", TOOL_Y + 20).style("font-size", "11.5px").attr("opacity", 0.75).text("runs these");

  const gate = svg.append("g").attr("transform", `translate(${645},${TOOL_Y})`).style("opacity", 0);
  gate.append("rect").attr("x", -44).attr("y", -18).attr("width", 88).attr("height", 36).attr("rx", 3).attr("fill", C.white).attr("stroke", C.rose).attr("stroke-width", 2.5).attr("stroke-dasharray", "5 3");
  gate.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", -2).style("font-size", "10px").style("fill", C.rose).text("human");
  gate.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 11).style("font-size", "10px").style("fill", C.rose).text("approval ✓");

  /* ---- loop nodes ---- */
  const nodes = svg
    .append("g")
    .selectAll("g")
    .data(NODES)
    .join("g")
    .attr("transform", (d) => `translate(${d.x},${LOOP_Y})`);
  nodes.append("rect").attr("x", (d) => -d.w / 2).attr("y", -23).attr("width", (d) => d.w).attr("height", 46).attr("rx", 3).attr("fill", (d) => d.fill).attr("stroke", C.ink).attr("stroke-width", 3);
  nodes.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 5).style("font-size", "14px").text((d) => d.label);

  /* ---- context window ---- */
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", ROW0 - 18).text("context window");
  const countT = svg.append("text").attr("class", "viz-mono").attr("x", W - 16).attr("y", ROW0 - 18).attr("text-anchor", "end").style("font-size", "12px");
  svg.append("rect").attr("x", 12).attr("y", ROW0 - 8).attr("width", W - 24).attr("height", ROWS.length * ROW_STEP + 12).attr("fill", "rgba(255,255,255,0.7)").attr("stroke", C.ink).attr("stroke-width", 2);
  const rows = svg
    .append("g")
    .selectAll("g")
    .data(ROWS)
    .join("g")
    .attr("transform", (d, i) => `translate(22,${ROW0 + i * ROW_STEP})`)
    .style("opacity", 0);
  rows.append("rect").attr("class", "bar").attr("x", -6).attr("y", 0).attr("width", 4).attr("height", ROW_H).attr("fill", C.orange).attr("opacity", 0);
  rows.append("rect").attr("width", 92).attr("height", ROW_H).attr("rx", 2).attr("fill", (d) => ROLE[d.role].fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
  rows.append("text").attr("class", "viz-label").attr("x", 46).attr("y", 19).attr("text-anchor", "middle").style("font-size", "10.5px").text((d) => ROLE[d.role].label);
  rows.append("text").attr("class", "viz-mono").attr("x", 104).attr("y", 19).style("font-size", "12.5px").text((d) => d.text);

  /* ---------------- state ---------------- */
  function focus(nodeId, toolId, { gateOn = false, done = false } = {}) {
    nodes.select("rect").transition("hl").duration(300).attr("stroke", (d) => (d.id === nodeId ? C.orange : C.ink)).attr("stroke-width", (d) => (d.id === nodeId ? 5.5 : 3));
    nodes.filter((d) => d.id === "answer").select("rect").transition("fill").duration(300).attr("fill", done ? C.orange : C.white);
    tools.select("rect").transition("hl").duration(300).attr("stroke", (d) => (d.id === toolId ? C.orange : C.ink)).attr("stroke-width", (d) => (d.id === toolId ? 4.5 : 2));
    links.transition("hl").duration(300).attr("stroke", (d) => (d.id === toolId ? C.orange : C.ink)).attr("stroke-width", (d) => (d.id === toolId ? 4 : 1.5)).attr("opacity", (d) => (d.id === toolId ? 1 : 0.25));
    gate.transition("show").duration(300).style("opacity", gateOn ? 1 : 0);
    doneEdge.attr("stroke", done ? C.orange : C.ink).attr("stroke-width", done ? 4 : 2.5).attr("marker-end", url(done ? "hl" : "ink"));
  }

  function showRows(n, fresh) {
    rows
      .transition("rows")
      .duration(400)
      .style("opacity", (d, i) => (i >= n ? 0 : fresh.has(i) ? 1 : 0.55));
    rows.select(".bar").attr("opacity", (d, i) => (fresh.has(i) && i < n ? 1 : 0));
    countT.text(`${n} messages`);
  }

  function rowFocus(i) {
    const r = ROWS[i];
    const node = ROLE[r.role].node ?? null;
    focus(node, r.tool ?? null, { gateOn: r.tool === "issue_refund", done: r.role === "answer" });
  }

  let timers = [];
  const clear = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };

  function go(step, dir) {
    clear();
    const n = STEP_ROWS[step];
    const prev = step > 0 ? STEP_ROWS[step - 1] : 0;
    const fresh = new Set(d3.range(prev, n));
    if (step === 0) {
      showRows(n, fresh);
      focus(null, null);
      tools.select("rect").transition("hl").duration(300).attr("stroke-width", 3);
      return;
    }
    if (dir === "down" && n - prev > 1) {
      // Replay the sub-steps one at a time: think, act, observe.
      d3.range(prev, n).forEach((i, k) =>
        timers.push(
          setTimeout(() => {
            showRows(i + 1, new Set(d3.range(prev, i + 1)));
            rowFocus(i);
          }, k * 700)
        )
      );
    } else {
      showRows(n, fresh);
      rowFocus(n - 1);
    }
  }

  scrolly(document.querySelector("#react-scrolly"), { onStep: go });
}
