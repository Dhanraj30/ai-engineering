// The context budget: eight things compete for one window. Presets show a
// chatbot, a RAG app and a coding agent forty steps in; two buttons apply
// compaction and tool-result clearing. Token counts and bands are illustrative.
import { d3, svgIn, C, slider, buttons, button, reducedMotion } from "../shared/js/viz.js";
import { PARTS, ktok } from "./parts.js";

const MAX = { sys: 20000, tools: 40000, ex: 20000, docs: 200000, hist: 200000, res: 200000, mem: 20000, user: 10000 };
const STEP = { sys: 500, tools: 1000, ex: 500, docs: 1000, hist: 1000, res: 1000, mem: 500, user: 100 };
const PRESETS = {
  chat: { sys: 1500, tools: 0, ex: 1000, docs: 0, hist: 2000, res: 0, mem: 0, user: 200 },
  rag: { sys: 2000, tools: 500, ex: 1500, docs: 12000, hist: 3000, res: 0, mem: 0, user: 300 },
  agent: { sys: 4000, tools: 14000, ex: 0, docs: 0, hist: 52000, res: 105000, mem: 1000, user: 300 },
};
const WINDOWS = [8000, 128000, 200000, 1000000];
// Illustrative warning bands, as fractions of the window.
const BANDS = [
  [0, 0.5, "room to spare", "rgba(56, 239, 125, 0.16)"],
  [0.5, 0.8, "attention spread thinner", "rgba(255, 223, 80, 0.3)"],
  [0.8, 1, "near the limit: compact", "rgba(255, 80, 83, 0.18)"],
];

export function mountBudget() {
  const frame = document.querySelector("#budget-viz");
  const W = 1100;
  const H = 236;
  const svg = svgIn(frame, W, H, { label: "A stacked bar showing how the context window is shared between eight kinds of content" });
  const bx0 = 30;
  const bx1 = W - 30;
  const by = 84;
  const bh = 70;

  const defs = svg.append("defs");
  const hatch = defs.append("pattern").attr("id", "budget-over").attr("patternUnits", "userSpaceOnUse").attr("width", 8).attr("height", 8).attr("patternTransform", "rotate(45)");
  hatch.append("rect").attr("width", 8).attr("height", 8).attr("fill", "rgba(255,80,83,0.25)");
  hatch.append("line").attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 8).attr("stroke", C.red).attr("stroke-width", 3);

  const title = svg.append("text").attr("class", "viz-label").attr("x", bx0).attr("y", 26).style("font-size", "14px");
  const usedT = svg.append("text").attr("class", "viz-mono").attr("x", bx1).attr("y", 26).attr("text-anchor", "end").style("font-size", "15px").style("font-weight", 600);
  const bandG = svg.append("g");
  const bands = bandG.selectAll("g").data(BANDS).join("g");
  bands.append("rect").attr("class", "bg").attr("y", by).attr("height", bh).attr("fill", (d) => d[3]);
  bands.append("rect").attr("class", "cap").attr("y", by - 22).attr("height", 18).attr("fill", (d) => d[3]).attr("stroke", C.ink).attr("stroke-width", 1);
  bands.append("text").attr("class", "viz-text").attr("y", by - 9).style("font-size", "11px").style("font-weight", 600).text((d) => d[2]);
  const segG = svg.append("g");
  const over = svg.append("rect").attr("y", by).attr("height", bh).attr("fill", "url(#budget-over)").attr("stroke", C.red).attr("stroke-width", 2);
  svg.append("rect").attr("x", bx0).attr("y", by).attr("height", bh).attr("class", "frame-rect").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2);
  const limit = svg.append("line").attr("y1", by - 26).attr("y2", by + bh + 8).attr("stroke", C.ink).attr("stroke-width", 4);
  const limitT = svg.append("text").attr("class", "viz-label").attr("y", by + bh + 24).attr("text-anchor", "end").style("font-size", "11px");
  const shareT = svg.append("text").attr("class", "viz-text").attr("x", bx0).attr("y", by + bh + 50).style("font-size", "15px");
  const noteT = svg.append("text").attr("class", "viz-text").attr("x", bx0).attr("y", by + bh + 72).style("font-size", "14px").style("font-style", "italic");

  let state = { win: 200000, ...PRESETS.chat };
  const goal = { ...state }; // where the current animation is heading
  const total = (s = state) => d3.sum(PARTS, (p) => s[p.id]);

  function draw() {
    const t = total();
    const span = Math.max(state.win, t);
    const x = d3.scaleLinear().domain([0, span]).range([bx0, bx1]);
    let acc = 0;
    const segs = PARTS.map((p) => {
      const s = { p, x0: x(acc), v: state[p.id] };
      acc += state[p.id];
      s.x1 = x(acc);
      return s;
    });
    const g = segG
      .selectAll("g")
      .data(segs, (d) => d.p.id)
      .join((e) => {
        const n = e.append("g");
        n.append("rect").attr("y", by).attr("height", bh).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("fill", (d) => d.p.color);
        n.append("text").attr("class", "lab viz-text").attr("y", by + 30).attr("text-anchor", "middle").style("font-size", "13px").style("font-weight", 700).style("fill", (d) => d.p.text);
        n.append("text").attr("class", "val viz-mono").attr("y", by + 50).attr("text-anchor", "middle").style("font-size", "12px").style("fill", (d) => d.p.text);
        return n;
      });
    g.select("rect").attr("x", (d) => d.x0).attr("width", (d) => Math.max(0, d.x1 - d.x0)).attr("stroke-width", (d) => (d.v > 0 ? 1.5 : 0));
    g.select(".lab")
      .attr("x", (d) => (d.x0 + d.x1) / 2)
      .text((d) => (d.x1 - d.x0 > 96 ? d.p.short : d.x1 - d.x0 > 50 ? d.p.tiny : ""));
    g.select(".val")
      .attr("x", (d) => (d.x0 + d.x1) / 2)
      .text((d) => (d.x1 - d.x0 > 44 ? ktok(d.v) : ""));

    bands.select(".bg").attr("x", (d) => x(d[0] * state.win)).attr("width", (d) => x(d[1] * state.win) - x(d[0] * state.win));
    bands.select(".cap").attr("x", (d) => x(d[0] * state.win)).attr("width", (d) => x(d[1] * state.win) - x(d[0] * state.win));
    bands
      .select("text")
      .attr("x", (d) => x(d[0] * state.win) + 6)
      .style("opacity", (d) => (x(d[1] * state.win) - x(d[0] * state.win) > 150 ? 1 : 0));
    svg.select(".frame-rect").attr("width", x(state.win) - bx0);
    limit.attr("x1", x(state.win)).attr("x2", x(state.win));
    limitT.attr("x", x(state.win) - 4).text(`limit · ${ktok(state.win)}`);
    over.attr("x", x(state.win)).attr("width", Math.max(0, x(t) - x(state.win))).style("opacity", t > state.win ? 1 : 0);

    const pct = t / state.win;
    title.text(`${ktok(state.win)}-token context window`);
    usedT.text(`${ktok(t)} used · ${Math.round(pct * 100)}%`).style("fill", pct > 1 ? C.red : pct > 0.8 ? C.rose : C.ink);
    const mine = state.sys + state.ex + state.user;
    noteT.text(t <= state.win && state.win >= 1e6 && pct < 0.3 ? "A million-token window looks empty, but every token in it still competes for attention." : "");
    if (t > state.win) shareT.html(`<tspan style="font-weight:700;fill:${C.red}">Over the window by ${ktok(t - state.win)}.</tspan> It won't fit: something has to be cut, summarised or fetched later.`);
    else if (t === 0) shareT.text("An empty window. Drag a slider.");
    else
      shareT.html(
        `The prompt you wrote (system prompt, examples, request) is <tspan style="font-weight:700">${d3.format(".1%")(mine / t)}</tspan> of what the model reads.`
      );
  }

  // ---- controls ----
  const sliders = {};
  const sCtr = document.querySelector("#budget-sliders");
  PARTS.forEach((p) => {
    sliders[p.id] = slider(sCtr, {
      label: `<i class="budget-sw" style="background:${p.color}"></i>${p.label}`,
      min: 0,
      max: MAX[p.id],
      step: STEP[p.id],
      value: state[p.id],
      format: ktok,
      onInput: (v) => {
        presetG.set(null);
        svg.interrupt("budget");
        Object.assign(goal, state);
        state[p.id] = goal[p.id] = v;
        draw();
      },
    });
  });

  // Animate every value towards `goal`. A second call mid-flight merges its
  // targets into the same goal instead of abandoning the first one.
  function animateTo(next) {
    Object.assign(goal, next);
    const from = { ...state };
    const to = { ...goal };
    const keys = Object.keys(to);
    svg.interrupt("budget");
    const apply = (k) => {
      keys.forEach((key) => {
        state[key] = Math.round(from[key] + (to[key] - from[key]) * k);
        sliders[key]?.set(state[key]);
      });
      draw();
    };
    if (reducedMotion) return apply(1);
    svg
      .transition("budget")
      .duration(700)
      .ease(d3.easeCubicInOut)
      .tween("values", () => apply);
  }

  const top = document.querySelector("#budget-top");
  const presetG = buttons(top, {
    label: "Preset",
    options: [
      { label: "Chatbot", value: "chat" },
      { label: "RAG app", value: "rag" },
      { label: "Coding agent, 40 steps in", value: "agent" },
    ],
    value: "chat",
    onChange: (v) => animateTo(PRESETS[v]),
  });
  const winG = buttons(top, {
    label: "Window size",
    options: WINDOWS.map((w) => ({ label: ktok(w), value: w })),
    value: state.win,
    onChange: (v) => animateTo({ win: v }),
  });

  const acts = document.querySelector("#budget-actions");
  button(acts, "Compact history", () => {
    presetG.set(null);
    // Summarise the history and continue from the summary.
    animateTo({ hist: Math.min(goal.hist, Math.max(500, Math.round((goal.hist * 0.06) / 500) * 500)) });
  });
  button(acts, "Clear old tool results", () => {
    presetG.set(null);
    // Keep "auth.py edited", drop the full file.
    animateTo({ res: Math.round((goal.res * 0.1) / 1000) * 1000 });
  });
  button(acts, "Reset", () => {
    presetG.set("chat");
    winG.set(200000);
    animateTo({ win: 200000, ...PRESETS.chat });
  });

  draw();
}
