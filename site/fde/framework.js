// The 11-step GenAI system-design answer framework as a checklist that draws
// a whiteboard as you cover each step.
import { svgIn, C, button, reducedMotion } from "../shared/js/viz.js";
import { arrowMarker, esc } from "./util.js";

const STEPS = [
  { t: "Requirements", q: "Users, use case, inputs/outputs, volume (QPS), latency SLO, cost ceiling, accuracy bar, what a wrong answer costs" },
  { t: "Success metrics", q: "Offline (eval metrics) and online (business/user) metrics" },
  { t: "High-level architecture", q: "Clients → gateway → router → pipelines (RAG/agent) → models → guardrails → response" },
  { t: "Data", q: "Sources, ingestion, chunking, indexing, freshness, permissions, PII" },
  { t: "Model choice", q: "API vs open; size; routing small/large; finetuning needed?" },
  { t: "Prompt & context", q: "System prompt, retrieved context, tool definitions, output schema" },
  { t: "Guardrails & human-in-the-loop", q: "Input/output checks, approvals for actions, escalation paths" },
  { t: "Evaluation", q: "Eval set, component-level metrics, judge validation, regression gating" },
  { t: "Serving & scale", q: "Batching, caching, streaming, rate limits, fallbacks, cost per request" },
  { t: "Monitoring & feedback", q: "Traces, dashboards, drift, user feedback loop into the eval set" },
  { t: "Risks & trade-offs", q: "What you'd do with more time; alternatives considered" },
];

export function mountFramework() {
  const root = document.querySelector("#fw");
  root.innerHTML = `<div class="fw-board viz-frame"></div><ol class="fw-list"></ol>`;
  const list = root.querySelector(".fw-list");
  const on = STEPS.map(() => false);

  list.innerHTML = STEPS.map(
    (s, i) => `<li><label class="check fw-item"><input type="checkbox" data-i="${i}"/><span class="box"></span>
      <span class="fw-text"><b><span class="fw-n">${i + 1}</span>${esc(s.t)}</b><small>${esc(s.q)}</small></span></label></li>`
  ).join("");
  const inputs = [...list.querySelectorAll("input")];
  inputs.forEach((inp) =>
    inp.addEventListener("change", () => {
      on[+inp.dataset.i] = inp.checked;
      render();
    })
  );

  /* ---------- whiteboard ---------- */
  const W = 680;
  const H = 540;
  const svg = svgIn(root.querySelector(".fw-board"), W, H, { label: "A system-design whiteboard that fills in step by step" });
  const arrow = arrowMarker(svg, "fw-arrow", C.ink, 6);
  const G = STEPS.map(() => svg.append("g").style("opacity", 0));
  const empty = svg.append("text").attr("class", "viz-label").attr("x", W / 2).attr("y", H / 2).attr("text-anchor", "middle").style("font-size", "15px").style("opacity", 0.4).text("tick a step to start drawing");

  const sticky = (g, { x, y, w, h, fill, rot, title, lines, hot = -1 }) => {
    const s = g.append("g").attr("transform", `translate(${x},${y}) rotate(${rot})`);
    s.append("rect").attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2);
    s.append("text").attr("class", "viz-label").attr("x", 12).attr("y", 22).text(title);
    lines.forEach((l, i) =>
      s
        .append("text")
        .attr("class", "viz-text")
        .attr("x", 12)
        .attr("y", 46 + i * 18)
        .style("font-size", "12.5px")
        .style("font-weight", i === hot ? 700 : 400)
        .style("fill", i === hot ? C.rose : C.ink)
        .text(l)
    );
  };
  const rect = (g, x, y, w, h, fill = C.white) => g.append("rect").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2);
  const label = (g, x, y, t, { cls = "viz-label", size = 11.5, anchor = "middle", fill = null, weight = null } = {}) => {
    const el = g.append("text").attr("class", cls).attr("x", x).attr("y", y).attr("text-anchor", anchor).style("font-size", `${size}px`).text(t);
    if (fill) el.style("fill", fill);
    if (weight) el.style("font-weight", weight);
    return el;
  };
  const line = (g, d, { dashed = false, head = true } = {}) =>
    g
      .append("path")
      .attr("d", d)
      .attr("fill", "none")
      .attr("stroke", C.ink)
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", dashed ? "6 5" : null)
      .attr("marker-end", head ? arrow : null);

  // 1 requirements, 2 metrics, 11 risks: sticky notes
  sticky(G[0], { x: 16, y: 18, w: 210, h: 118, fill: C.banana, rot: -1.5, title: "requirements", lines: ["users · use case · I/O", "QPS · latency SLO", "cost ceiling · accuracy bar", "cost of a wrong answer"], hot: 3 });
  sticky(G[1], { x: 240, y: 20, w: 190, h: 100, fill: C.peach, rot: 1.2, title: "success metrics", lines: ["offline: eval metrics", "online: business / user"] });
  sticky(G[10], { x: 448, y: 16, w: 214, h: 100, fill: C.pink, rot: -1, title: "risks & trade-offs", lines: ["with more time I'd…", "alternatives considered"] });

  // 3 architecture
  const FLOW = ["clients", "gateway", "router", "pipelines", "models", "guardrails", "response"];
  const bx = (i) => 17 + i * 94;
  const by = 220;
  const flowRects = FLOW.map((t, i) => {
    const r = rect(G[2], bx(i), by, 82, 50, i === 6 ? C.banana : C.white);
    label(G[2], bx(i) + 41, by + (i === 3 ? 22 : 30), t, { size: 10.5 });
    if (i === 3) label(G[2], bx(i) + 41, by + 38, "RAG / agent", { cls: "viz-text", size: 10.5 });
    if (i < 6) line(G[2], `M${bx(i) + 82},${by + 25} H${bx(i + 1) - 2}`);
    return r;
  });

  // 4 data
  const cx = 328;
  G[3].append("path").attr("d", `M${cx - 50},312 V378 A50,12 0 0 0 ${cx + 50},378 V312`).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 2);
  G[3].append("ellipse").attr("cx", cx).attr("cy", 312).attr("rx", 50).attr("ry", 12).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 2);
  label(G[3], cx, 343, "data");
  label(G[3], cx, 360, "chunk · index", { cls: "viz-text", size: 10.5 });
  label(G[3], cx, 374, "ACL · PII", { cls: "viz-text", size: 10.5 });
  line(G[3], `M${cx + 4},299 L${bx(3) + 41},${by + 52}`);

  // 5 model choice
  rect(G[4], bx(4), 300, 82, 26, C.magenta);
  label(G[4], bx(4) + 41, 317, "small");
  rect(G[4], bx(4), 334, 82, 26, C.magenta);
  label(G[4], bx(4) + 41, 351, "large");
  label(G[4], bx(4) + 41, 378, "API or open?", { cls: "viz-text", size: 10.5 });
  label(G[4], bx(4) + 41, 392, "finetune?", { cls: "viz-text", size: 10.5 });
  line(G[4], `M${bx(4) + 41},${by + 50} V298`, { head: false });

  // 6 prompt & context
  rect(G[5], 296, 148, 236, 48, C.peach);
  label(G[5], 414, 167, "prompt & context");
  label(G[5], 414, 185, "system · retrieved · tools · schema", { cls: "viz-text", size: 10.5 });
  line(G[5], `M${bx(3) + 41},196 V${by - 2}`);
  line(G[5], `M${bx(4) + 41},196 V${by - 2}`);

  // 7 guardrails & HITL
  const gx = bx(5) + 41;
  rect(G[6], bx(5), by, 82, 50, C.salmon);
  label(G[6], gx, by + 30, "guardrails", { size: 10.5 });
  G[6].append("circle").attr("cx", gx).attr("cy", 312).attr("r", 10).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  G[6].append("path").attr("d", `M${gx - 16},350 C${gx - 16},328 ${gx + 16},328 ${gx + 16},350 Z`).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  line(G[6], `M${gx},${by + 50} V298`, { dashed: true });
  label(G[6], gx, 372, "approvals", { cls: "viz-text", size: 11 });
  label(G[6], gx, 388, "escalation", { cls: "viz-text", size: 11 });

  // 8 evaluation
  rect(G[7], 17, 430, 286, 78, C.mist);
  label(G[7], 30, 454, "evaluation", { anchor: "start" });
  label(G[7], 30, 474, "eval set · component-level metrics", { cls: "viz-text", size: 12, anchor: "start" });
  label(G[7], 30, 492, "judge validation · regression gate", { cls: "viz-text", size: 12, anchor: "start" });

  // 9 serving & scale
  rect(G[8], 17, 300, 230, 96, C.white);
  label(G[8], 30, 322, "serving & scale", { anchor: "start" });
  ["batching · caching · streaming", "rate limits · fallbacks", "cost per request"].forEach((t, i) => label(G[8], 30, 342 + i * 17, t, { cls: "viz-text", size: 12, anchor: "start" }));
  line(G[8], `M${bx(1) + 41},${by + 50} V298`, { head: false });

  // 10 monitoring
  line(G[9], `M${bx(6) + 41},${by + 52} V470 H307`, { dashed: true });
  label(G[9], 470, 462, "monitoring & feedback");
  label(G[9], 470, 492, "traces · dashboards · drift · user feedback", { cls: "viz-text", size: 12 });

  const status = document.createElement("p");
  status.className = "fw-status";

  function render() {
    inputs.forEach((inp, i) => {
      inp.checked = on[i];
      inp.closest(".check").classList.toggle("is-on", on[i]);
    });
    // pieces that hang off the architecture need the architecture drawn
    const HUNG = [3, 4, 5, 6, 8, 9];
    const need = (i) => on[i] && (!HUNG.includes(i) || on[2]);
    G.forEach((g, i) =>
      g
        .interrupt("vis")
        .transition("vis")
        .duration(reducedMotion ? 0 : 450)
        .style("opacity", need(i) ? 1 : on[i] ? 0.35 : 0)
    );
    flowRects[5].attr("fill", on[6] ? C.salmon : C.white);
    flowRects[4].attr("fill", on[4] ? C.magenta : C.white);
    flowRects[3].attr("fill", on[3] ? C.cyan : C.white);
    empty.style("opacity", on.some(Boolean) ? 0 : 0.4);
    const n = on.filter(Boolean).length;
    const missing = STEPS.map((s, i) => (on[i] ? null : s.t)).filter(Boolean);
    const hint = HUNG.some((i) => on[i]) && !on[2] ? " Draw the architecture (step 3) to hang the other pieces on." : "";
    status.innerHTML =
      n === STEPS.length
        ? "<b>11 / 11.</b> That is a complete answer."
        : `<b>${n} / 11 covered.</b> ${n ? `Still missing: ${missing.slice(0, 3).join(", ")}${missing.length > 3 ? "…" : "."}` : ""}${hint}`;
  }

  const ctr = document.querySelector("#fw-controls");
  let walk = [];
  button(ctr, "Walk through in order", () => {
    walk.forEach(clearTimeout);
    on.fill(false);
    render();
    walk = STEPS.map((s, i) =>
      setTimeout(() => {
        on[i] = true;
        render();
      }, 300 + i * (reducedMotion ? 0 : 550))
    );
  });
  button(ctr, "Clear", () => {
    walk.forEach(clearTimeout);
    on.fill(false);
    render();
  });
  ctr.append(status);
  render();
}
