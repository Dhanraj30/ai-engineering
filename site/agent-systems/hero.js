// Hero: an agent drawn as a workflow. An orchestrator (with an explicit state
// machine) wraps the LLM's "decide" step; tool calls go out through an execution
// service; an approval gate pauses the write; a checkpoint store ticks after
// every step. The refund task is illustrative.
import { d3, svgIn, C, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { KIND, arrows, wrap, lines, makeRunner, quiet } from "./util.js";

const W = 1000;
const H = 420;

const FRAME = { x: 240, y: 30, w: 410, h: 270 };
const DECIDE = { x: 445, y: 175, w: 176, h: 62 };
const EXEC = { x: 760, y: 175, w: 136, h: 64 };
const GATE = { x: 760, y: 62, w: 136, h: 44 };
const TOOLS = [
  { id: "get", name: "get_order", kind: "read", y: 110 },
  { id: "diff", name: "date_diff", kind: "capability", y: 175 },
  { id: "refund", name: "issue_refund", kind: "write", y: 240 },
];
const TX = 925;
const TW = 130;

const STATES = [
  { id: "pending", w: 58 },
  { id: "running", w: 58 },
  { id: "waiting_for_approval", w: 140 },
  { id: "completed", w: 70 },
];

const STEPS = [
  { tool: "get", prop: 'get_order("A-1042")', ck: ["1 · get_order", "delivered 12 Mar"] },
  { tool: "diff", prop: 'date_diff("2 Mar", "12 Mar")', ck: ["2 · date_diff", "10 days late"] },
  { approval: true, prop: 'issue_refund("A-1042")', ck: ["3 · approval", "approved"] },
  { tool: "refund", prop: 'issue_refund("A-1042")', ck: ["4 · issue_refund", "R-889 · key saved"] },
];

const GOAL = "Refund order A-1042 if it arrived more than 7 days late.";
const ANSWER = "Refunded A-1042: it was 10 days late.";

export function mountHero(sel) {
  const svg = svgIn(sel, W, H);
  const url = arrows(svg, "as-hero", { ink: C.ink, hl: C.orange }, 7);

  /* ---- request / response cards ---- */
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 52).text("request");
  svg.append("rect").attr("x", 20).attr("y", 62).attr("width", 180).attr("height", 108).attr("rx", 3).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2.5);
  lines(svg.append("text").attr("class", "viz-text").attr("x", 34).attr("y", 92).style("font-size", "15px").style("font-weight", 600), wrap(GOAL, 20), 20);

  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 240).text("response");
  const respRect = svg.append("rect").attr("x", 20).attr("y", 250).attr("width", 180).attr("height", 80).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const respT = svg.append("text").attr("class", "viz-text").attr("x", 34).attr("y", 280).style("font-size", "15px").style("font-weight", 600);

  /* ---- static connectors ---- */
  const conn = svg.append("g");
  const line = (d, marker = true) => conn.append("path").attr("d", d).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", marker ? url("ink") : null);
  line(`M200,116 H${FRAME.x - 3}`);
  line(`M${FRAME.x},289 H203`);
  const toExec = line(`M${FRAME.x + FRAME.w},${EXEC.y} H${EXEC.x - EXEC.w / 2 - 3}`);
  const toGate = line(`M${FRAME.x + FRAME.w},${GATE.y} H${GATE.x - GATE.w / 2 - 3}`);
  const toolLinks = conn
    .selectAll("path.tl")
    .data(TOOLS)
    .join("path")
    .attr("class", "tl")
    .attr("d", (d) => `M${EXEC.x + EXEC.w / 2},${EXEC.y} C${EXEC.x + EXEC.w / 2 + 18},${EXEC.y} ${TX - TW / 2 - 22},${d.y} ${TX - TW / 2 - 3},${d.y}`)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("marker-end", url("ink"));

  /* ---- orchestrator frame ---- */
  svg.append("rect").attr("x", FRAME.x).attr("y", FRAME.y).attr("width", FRAME.w).attr("height", FRAME.h).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 3);
  // The packet travels above the frame but beneath every box, so it vanishes into each one.
  const pkLayer = svg.append("g");
  svg.append("text").attr("class", "viz-label").attr("x", FRAME.x + 14).attr("y", FRAME.y + 22).style("font-size", "13px").text("orchestrator");
  svg.append("text").attr("class", "viz-text").attr("x", FRAME.x + FRAME.w - 14).attr("y", FRAME.y + 22).attr("text-anchor", "end").style("font-size", "11.5px").attr("opacity", 0.7).text("state machine · budgets · retries");

  // state pills
  const pillG = svg.append("g");
  let px = FRAME.x + 14;
  const PILL_Y = 72;
  const pills = STATES.map((s, i) => {
    const g = pillG.append("g").attr("transform", `translate(${px},${PILL_Y})`);
    const r = g.append("rect").attr("width", s.w).attr("height", 24).attr("rx", 12).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("text").attr("class", "viz-mono").attr("x", s.w / 2).attr("y", 16).attr("text-anchor", "middle").style("font-size", "10.5px").style("font-weight", 600).text(s.id);
    const out = { ...s, g, r, x: px };
    px += s.w;
    if (i < STATES.length - 1) {
      pillG.append("path").attr("d", `M${px + 2},${PILL_Y + 12} H${px + 14}`).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("marker-end", url("ink"));
      px += 18;
    }
    return out;
  });

  // the LLM decide step
  const dg = svg.append("g").attr("transform", `translate(${DECIDE.x},${DECIDE.y})`);
  const decideRect = dg.append("rect").attr("x", -DECIDE.w / 2).attr("y", -DECIDE.h / 2).attr("width", DECIDE.w).attr("height", DECIDE.h).attr("rx", 3).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 3);
  dg.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", -4).style("font-size", "15px").text("LLM · decide");
  dg.append("text").attr("class", "viz-text").attr("text-anchor", "middle").attr("y", 16).style("font-size", "12px").text("proposes the next step");
  svg.append("text").attr("class", "viz-label").attr("x", DECIDE.x).attr("y", 232).attr("text-anchor", "middle").style("font-size", "10.5px").attr("opacity", 0.65).text("proposal");
  const propT = svg.append("text").attr("class", "viz-mono").attr("x", DECIDE.x).attr("y", 252).attr("text-anchor", "middle").style("font-size", "14px").style("font-weight", 600);
  svg.append("text").attr("class", "viz-text").attr("x", FRAME.x + 14).attr("y", FRAME.y + FRAME.h - 12).style("font-size", "11px").attr("opacity", 0.65).text("budget: 8 steps · 10 min");

  /* ---- approval gate, execution service, tools ---- */
  const gg = svg.append("g").attr("transform", `translate(${GATE.x},${GATE.y})`);
  const gateRect = gg.append("rect").attr("x", -GATE.w / 2).attr("y", -GATE.h / 2).attr("width", GATE.w).attr("height", GATE.h).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  gg.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", -2).style("font-size", "12px").text("approval gate");
  const gateT = gg.append("text").attr("class", "viz-text").attr("text-anchor", "middle").attr("y", 14).style("font-size", "11.5px").text("writes wait here");

  const eg = svg.append("g").attr("transform", `translate(${EXEC.x},${EXEC.y})`);
  eg.append("rect").attr("x", -EXEC.w / 2).attr("y", -EXEC.h / 2).attr("width", EXEC.w).attr("height", EXEC.h).attr("rx", 3).attr("fill", C.stone).attr("stroke", C.ink).attr("stroke-width", 2.5);
  eg.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", -6).style("font-size", "12.5px").text("execution");
  eg.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 10).style("font-size", "12.5px").text("service");
  eg.append("text").attr("class", "viz-text").attr("text-anchor", "middle").attr("y", 25).style("font-size", "10.5px").text("checks, then runs");

  svg.append("text").attr("class", "viz-label").attr("x", TX - TW / 2).attr("y", 72).text("tools");
  const tools = svg
    .append("g")
    .selectAll("g")
    .data(TOOLS)
    .join("g")
    .attr("transform", (d) => `translate(${TX},${d.y})`);
  tools.append("rect").attr("x", -TW / 2).attr("y", -20).attr("width", TW).attr("height", 40).attr("rx", 3).attr("fill", (d) => KIND[d.kind].fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
  tools.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").attr("y", 5).style("font-size", "13px").style("font-weight", 600).text((d) => d.name);

  /* ---- checkpoint store ---- */
  const ST = { x: 240, y: 340, w: 750, h: 66 };
  conn.append("path").attr("d", `M300,${FRAME.y + FRAME.h} V${ST.y - 3}`).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "5 4").attr("marker-end", url("ink"));
  svg.append("text").attr("class", "viz-text halo").attr("x", 308).attr("y", 324).style("font-size", "11.5px").text("save after every step");
  svg.append("rect").attr("x", ST.x).attr("y", ST.y).attr("width", ST.w).attr("height", ST.h).attr("rx", 3).attr("fill", C.paper).attr("stroke", C.ink).attr("stroke-width", 2.5);
  svg.append("text").attr("class", "viz-label").attr("x", ST.x + 14).attr("y", ST.y + 28).style("font-size", "12.5px").text("checkpoint store");
  svg.append("text").attr("class", "viz-text").attr("x", ST.x + 14).attr("y", ST.y + 46).style("font-size", "11px").attr("opacity", 0.7).text("durable: outlives any worker");
  const SLOT_W = 128;
  const slots = STEPS.map((s, i) => {
    const x = 426 + i * (SLOT_W + 6);
    const g = svg.append("g").attr("transform", `translate(${x},${ST.y + 11})`);
    const r = g.append("rect").attr("width", SLOT_W).attr("height", 44).attr("rx", 2).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-dasharray", "4 3").attr("opacity", 0.4);
    const t1 = g.append("text").attr("class", "viz-mono").attr("x", 8).attr("y", 18).style("font-size", "11px").style("font-weight", 600);
    const t2 = g.append("text").attr("class", "viz-text").attr("x", 8).attr("y", 35).style("font-size", "11px");
    return { g, r, t1, t2, s };
  });

  /* ---- moving packet ---- */
  const packet = pkLayer.append("circle").attr("r", 8).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("opacity", 0);

  /* ---- state helpers ---- */
  function setState(id) {
    pills.forEach((p) => p.r.attr("fill", p.id === id ? C.orange : C.white).attr("stroke-width", p.id === id ? 3 : 2));
  }
  function hlTool(id) {
    tools.select("rect").attr("stroke", (d) => (d.id === id ? C.orange : C.ink)).attr("stroke-width", (d) => (d.id === id ? 5 : 2.5));
    toolLinks.attr("stroke", (d) => (d.id === id ? C.orange : C.ink)).attr("stroke-width", (d) => (d.id === id ? 3.5 : 2)).attr("marker-end", (d) => url(d.id === id ? "hl" : "ink"));
    toExec.attr("stroke", id ? C.orange : C.ink).attr("marker-end", url(id ? "hl" : "ink"));
  }
  function setGate(mode) {
    gateRect.attr("fill", mode === "wait" ? C.banana : mode === "ok" ? C.mint : C.white).attr("stroke", mode === "wait" ? C.orange : C.ink).attr("stroke-width", mode === "wait" ? 4 : 2.5);
    gateT.text(mode === "wait" ? "waiting for a person…" : mode === "ok" ? "✓ approved" : "writes wait here");
    toGate.attr("stroke", mode === "wait" ? C.orange : C.ink).attr("marker-end", url(mode === "wait" ? "hl" : "ink"));
  }
  function fillSlot(i, flash = true) {
    const sl = slots[i];
    sl.r.attr("fill", C.mist).attr("stroke-dasharray", null).attr("opacity", 1).attr("stroke-width", 2);
    sl.t1.text(sl.s.ck[0]);
    sl.t2.text(`✓ ${sl.s.ck[1]}`);
    if (flash && !reducedMotion) sl.r.attr("stroke", C.orange).attr("stroke-width", 4).transition("flash").duration(700).attr("stroke", C.ink).attr("stroke-width", 2);
  }
  function reset() {
    setState("pending");
    hlTool(null);
    setGate(null);
    propT.text("");
    respT.selectAll("tspan").remove();
    respRect.attr("fill", C.white);
    decideRect.attr("stroke", C.ink).attr("stroke-width", 3);
    slots.forEach((sl) => {
      sl.r.interrupt("flash").attr("fill", "none").attr("stroke", C.ink).attr("stroke-dasharray", "4 3").attr("opacity", 0.4).attr("stroke-width", 1.5);
      sl.t1.text("");
      sl.t2.text("");
    });
  }
  function think(on) {
    decideRect.attr("stroke", on ? C.orange : C.ink).attr("stroke-width", on ? 5 : 3);
  }

  /* ---- packet along a polyline ---- */
  function move(points, ms) {
    const segs = [];
    let total = 0;
    for (let i = 1; i < points.length; i++) {
      const len = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      segs.push([points[i - 1], points[i], total, len]);
      total += len;
    }
    packet.attr("opacity", 1);
    return packet
      .transition("pk")
      .duration(ms ?? Math.max(350, total * 1.6))
      .ease(d3.easeCubicInOut)
      .attrTween("transform", () => (t) => {
        const d = t * total;
        const s = segs.find((q) => d <= q[2] + q[3]) ?? segs.at(-1);
        const f = s[3] ? (d - s[2]) / s[3] : 1;
        return `translate(${s[0][0] + (s[1][0] - s[0][0]) * f},${s[0][1] + (s[1][1] - s[0][1]) * f})`;
      })
      .end();
  }
  const D = [DECIDE.x, DECIDE.y];
  const toolPath = (y) => [D, [EXEC.x, EXEC.y], [EXEC.x + EXEC.w / 2, EXEC.y], [TX - TW / 2, y], [TX, y]];

  /* ---- animation ---- */
  const runner = makeRunner();
  async function play(id) {
    reset();
    packet.attr("opacity", 1).attr("transform", "translate(200,116)");
    await move([[200, 116], [FRAME.x + 20, 116], D]);
    runner.check(id);
    for (let k = 0; k < STEPS.length; k++) {
      const st = STEPS[k];
      setState("running");
      think(true);
      propT.text(st.prop);
      await runner.wait(850, id);
      think(false);
      if (st.approval) {
        setState("waiting_for_approval");
        await move([D, [FRAME.x + FRAME.w, GATE.y], [GATE.x, GATE.y]]);
        runner.check(id);
        setGate("wait");
        await runner.wait(1400, id);
        setGate("ok");
        await runner.wait(350, id);
        await move([[GATE.x, GATE.y], [FRAME.x + FRAME.w, GATE.y], D]);
        runner.check(id);
        setState("running");
      } else {
        const tool = TOOLS.find((t) => t.id === st.tool);
        hlTool(tool.id);
        await move(toolPath(tool.y));
        runner.check(id);
        await runner.wait(300, id);
        await move(toolPath(tool.y).reverse());
        runner.check(id);
        hlTool(null);
      }
      fillSlot(k);
      await runner.wait(550, id);
    }
    think(true);
    propT.text("final answer");
    await runner.wait(700, id);
    think(false);
    setState("completed");
    await move([D, [FRAME.x + 20, 289], [110, 289]]);
    runner.check(id);
    packet.attr("opacity", 0);
    respRect.attr("fill", C.banana);
    lines(respT, wrap(ANSWER, 20), 20);
    await runner.wait(3200, id);
  }
  async function loop(id) {
    try {
      for (;;) await play(id);
    } catch (e) {
      quiet(e);
    }
  }

  reset();
  if (reducedMotion) {
    // A still, complete frame: every step checkpointed, the task completed.
    STEPS.forEach((_, i) => fillSlot(i, false));
    setGate("ok");
    setState("completed");
    propT.text("final answer");
    respRect.attr("fill", C.banana);
    lines(respT, wrap(ANSWER, 20), 20);
    return;
  }

  whileVisible(
    svg.node(),
    () => loop(runner.next()),
    () => {
      runner.next();
      packet.interrupt("pk").attr("opacity", 0);
    }
  );
}
