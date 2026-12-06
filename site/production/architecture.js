// Scrollytelling centerpiece: ONE architecture diagram that grows step by step,
// from query → model → response to a full production system with context,
// guardrails, router + gateway, caches and agent patterns.
import { d3, svgIn, C, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";

const W = 720;
const H = 700;
const MX = 340; // main column
const MW = 230;
const BH = 42;
const CX = 100; // context column (left)
const CW = 150;
const RX = 610; // failure column (right)
const RW = 150;
const BYPASS_X = 490;

const NODES = [
  { id: "ctx", container: true, label: "Context" },
  { id: "user", label: "User query", fill: C.peach },
  { id: "gateway", label: "Gateway", sub: "auth · limits · cost · fallbacks", fill: C.stone },
  { id: "inguard", label: "Input guardrails", sub: "PII · injection · scope", fill: C.cyan },
  { id: "cache", label: "Cache", sub: "exact · semantic", fill: C.mint },
  { id: "router", label: "Router", sub: "intent · difficulty · language", fill: C.pink },
  { id: "small", label: "Small model", sub: "easy queries", fill: C.magenta },
  { id: "model", label: "Model API", fill: C.magenta },
  { id: "outguard", label: "Output guardrails", sub: "format · faithfulness · toxicity", fill: C.cyan },
  { id: "response", label: "Response", fill: C.banana },
  { id: "rag", label: "Retrieval (RAG)", fill: C.peach },
  { id: "tools", label: "Tools", sub: "search · SQL · APIs", fill: C.peach },
  { id: "memory", label: "Memory", fill: C.peach },
  { id: "retry", label: "Retry", sub: "maybe in parallel", fill: C.white },
  { id: "fallback", label: "Fallback", sub: "safer response", fill: C.white },
  { id: "human", label: "Human", sub: "hand-off", fill: C.white },
  { id: "approval", label: "Human approval", sub: "irreversible actions", fill: C.orange },
  { id: "write", label: "Write actions", sub: "send email · update records", fill: C.salmon },
];

const NEW = [[], ["ctx", "rag", "tools", "memory"], ["inguard", "outguard"], ["retry", "fallback", "human"], ["gateway", "router", "small", "model"], ["cache"], ["approval", "write"]];
const TITLES = ["The simplest app", "Enhance context", "Guardrails", "When a check fails", "Router + gateway", "Caches", "Agent patterns"];
const STEP_NUM = ["0", "1", "2", "2b", "3", "4", "5"];

const box = (x, y, w = MW, h = BH) => ({ x, y, w, h });

function layout(i) {
  const L = {};
  if (i === 0) {
    L.user = box(360, 120, 240, 52);
    L.model = box(360, 330, 260, 90);
    L.response = box(360, 540, 240, 52);
    return L;
  }
  const ctx = (cy) => {
    L.ctx = box(CX, cy, CW + 26, 226);
    L.rag = box(CX, cy - 60, CW, 44);
    L.tools = box(CX, cy, CW, 44);
    L.memory = box(CX, cy + 60, CW, 44);
  };
  const fails = (ys) => ["retry", "fallback", "human"].forEach((id, k) => (L[id] = box(RX, ys[k], RW, 44)));
  if (i === 1) {
    L.user = box(MX, 100);
    L.model = box(MX, 330, MW, 80);
    L.response = box(MX, 560);
    ctx(330);
  } else if (i <= 3) {
    L.user = box(MX, 60);
    L.inguard = box(MX, 165);
    L.model = box(MX, 330, MW, 80);
    L.outguard = box(MX, 495);
    L.response = box(MX, 600);
    ctx(330);
    if (i === 3) fails([435, 495, 555]);
  } else if (i === 4) {
    L.user = box(MX, 44);
    L.gateway = box(MX, 112);
    L.inguard = box(MX, 180);
    L.router = box(MX, 254);
    L.small = box(MX - 66, 340, 126, 60);
    L.model = box(MX + 66, 340, 126, 60);
    L.outguard = box(MX, 432);
    L.response = box(MX, 520);
    ctx(340);
    fails([380, 432, 484]);
  } else {
    L.user = box(MX, 40);
    L.gateway = box(MX, 106);
    L.inguard = box(MX, 172);
    L.cache = box(MX, 238);
    L.router = box(MX, 304);
    L.small = box(MX - 66, 386, 126, 60);
    L.model = box(MX + 66, 386, 126, 60);
    L.outguard = box(MX, 478);
    L.response = box(MX, 556);
    ctx(386);
    fails([426, 478, 530]);
    if (i === 6) {
      L.approval = box(CX, 562, CW + 10, 46);
      L.write = box(CX, 642, CW + 30, 50);
    }
  }
  return L;
}

// Port geometry: every edge is a 4-point polyline so D3 can interpolate it between layouts.
const PORT = {
  v: (a, b) => {
    const y1 = a.y + a.h / 2;
    const y2 = b.y - b.h / 2;
    const ym = (y1 + y2) / 2;
    return [[a.x, y1], [a.x, ym], [b.x, ym], [b.x, y2]];
  },
  h: (a, b) => {
    const x1 = a.x + a.w / 2;
    const x2 = b.x - b.w / 2;
    const xm = (x1 + x2) / 2;
    return [[x1, a.y], [xm, a.y], [xm, b.y], [x2, b.y]];
  },
  bypass: (a, b) => [[a.x + a.w / 2, a.y], [BYPASS_X, a.y], [BYPASS_X, b.y], [b.x + b.w / 2 + 2, b.y]],
};

const EDGES = [
  ["user", "model", "v", 0, 1],
  ["model", "response", "v", 0, 1],
  ["ctx", "model", "h", 1, 3],
  ["user", "inguard", "v", 2, 3],
  ["inguard", "model", "v", 2, 3],
  ["model", "outguard", "v", 2, 6],
  ["outguard", "response", "v", 2, 6],
  ["outguard", "retry", "h", 3, 6, "fail"],
  ["outguard", "fallback", "h", 3, 6, "fail"],
  ["outguard", "human", "h", 3, 6, "fail"],
  ["user", "gateway", "v", 4, 6],
  ["gateway", "inguard", "v", 4, 6],
  ["inguard", "router", "v", 4, 4],
  ["inguard", "cache", "v", 5, 6],
  ["cache", "router", "v", 5, 6],
  ["router", "small", "v", 4, 6],
  ["router", "model", "v", 4, 6],
  ["small", "outguard", "v", 4, 6],
  ["ctx", "small", "h", 4, 6],
  ["cache", "user", "bypass", 5, 6, "hit"],
  ["ctx", "approval", "v", 6, 6],
  ["approval", "write", "v", 6, 6],
].map(([from, to, type, s0, s1, kind]) => ({ id: `${from}-${to}`, from, to, type, s0, s1, kind }));

const LABELS = [
  { text: "on failure", steps: [3, 6], pos: (L) => [RX, L.retry.y - 34, 0] },
  { text: "hit: skip the rest", steps: [5, 6], pos: (L) => [BYPASS_X + 12, (L.user.y + L.cache.y) / 2, 90] },
  { text: "agent loop", steps: [6, 6], pos: (L) => [L.model.x + L.model.w / 2 + 50, L.model.y - 30, 0] },
];

export function mountArchitecture() {
  const svg = svgIn("#arch-viz", W, H, { label: "A production GenAI architecture growing one component at a time" });
  const defs = svg.append("defs");
  const marker = (id, color) =>
    defs
      .append("marker")
      .attr("id", id)
      .attr("viewBox", "0 0 10 10")
      .attr("refX", 8)
      .attr("refY", 5)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto-start-reverse")
      .append("path")
      .attr("d", "M0,0L10,5L0,10z")
      .attr("fill", color);
  marker("pa-arch-arrow", C.ink);
  marker("pa-arch-arrow-rose", C.rose);
  marker("pa-arch-arrow-good", C.good);
  defs
    .append("marker")
    .attr("id", "pa-arch-arrow-loop")
    .attr("viewBox", "0 0 10 10")
    .attr("refX", 8)
    .attr("refY", 5)
    .attr("markerWidth", 4)
    .attr("markerHeight", 4)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,0L10,5L0,10z")
    .attr("fill", C.orange);

  const edgeG = svg.append("g");
  const nodeG = svg.append("g");
  const labelG = svg.append("g");

  /* ---- edges ---- */
  const edges = edgeG
    .selectAll("path")
    .data(EDGES)
    .join("path")
    .attr("fill", "none")
    .attr("stroke", (d) => (d.kind === "fail" ? C.rose : d.kind === "hit" ? C.good : C.ink))
    .attr("stroke-width", (d) => (d.kind === "hit" ? 2.5 : 2))
    .attr("stroke-dasharray", "7 5")
    .attr("marker-end", (d) => `url(#${d.kind === "fail" ? "pa-arch-arrow-rose" : d.kind === "hit" ? "pa-arch-arrow-good" : "pa-arch-arrow"})`)
    .style("opacity", 0);

  // agent self-loop on the strong model
  const loopPath = edgeG
    .append("path")
    .attr("fill", "none")
    .attr("stroke", C.orange)
    .attr("stroke-width", 3)
    .attr("marker-end", "url(#pa-arch-arrow-loop)")
    .style("opacity", 0);

  /* ---- nodes ---- */
  const nodes = nodeG
    .selectAll("g.node")
    .data(NODES)
    .join("g")
    .attr("class", "node")
    .style("opacity", 0);
  nodes
    .append("rect")
    .attr("rx", 3)
    .attr("fill", (d) => (d.container ? "rgba(251, 216, 191, 0.22)" : d.fill))
    .attr("stroke", C.ink)
    .attr("stroke-width", (d) => (d.container ? 2 : 2.5))
    .attr("stroke-dasharray", (d) => (d.container ? "5 4" : null));
  nodes
    .append("text")
    .attr("class", "lab viz-label")
    .attr("text-anchor", (d) => (d.container ? "start" : "middle"))
    .style("font-size", (d) => (d.container ? "11px" : d.id === "small" ? "11.5px" : "12.5px"))
    .text((d) => d.label);
  nodes
    .filter((d) => d.sub)
    .append("text")
    .attr("class", "sub viz-text")
    .attr("text-anchor", "middle")
    .style("font-size", "11.5px")
    .text((d) => d.sub);

  /* ---- floating labels ---- */
  const labels = labelG
    .selectAll("text")
    .data(LABELS)
    .join("text")
    .attr("class", "viz-label halo")
    .style("font-size", "11px")
    .attr("text-anchor", "middle")
    .style("fill", (d) => (d.text === "on failure" ? C.rose : d.text.startsWith("hit") ? C.good : C.ink))
    .text((d) => d.text)
    .style("opacity", 0);

  const stepBadge = svg.append("text").attr("class", "viz-label").attr("x", W - 14).attr("y", H - 14).attr("text-anchor", "end").style("font-size", "12px").attr("opacity", 0.55);

  const DUR = reducedMotion ? 0 : 700;

  function placeNode(sel, b, d) {
    sel.attr("transform", `translate(${b.x},${b.y})`);
    sel.select("rect").attr("x", -b.w / 2).attr("y", -b.h / 2).attr("width", b.w).attr("height", b.h);
    if (d.container) sel.select(".lab").attr("x", -b.w / 2 + 10).attr("y", -b.h / 2 + 17);
    else {
      sel.select(".lab").attr("x", 0).attr("y", d.sub ? -3 : 5);
      sel.select(".sub").attr("x", 0).attr("y", 13);
    }
  }

  function go(step) {
    const L = layout(step);
    const fresh = new Set(NEW[step]);

    // the single model becomes the "strong" one once a router exists
    const modelNode = NODES.find((n) => n.id === "model");
    modelNode.sub = step >= 4 ? "hard queries" : null;
    nodes
      .filter((d) => d.id === "model")
      .each(function () {
        const g = d3.select(this);
        g.select(".lab").text(step >= 4 ? "Strong model" : "Model API").style("font-size", step >= 4 ? "11.5px" : "12.5px");
        if (step >= 4 && g.select(".sub").empty()) g.append("text").attr("class", "sub viz-text").attr("text-anchor", "middle").style("font-size", "11.5px");
        g.select(".sub").text(step >= 4 ? "hard queries" : "");
      });

    nodes.each(function (d) {
      const g = d3.select(this);
      const b = L[d.id];
      if (!b) {
        d._vis = false;
        g.style("pointer-events", "none").transition("fade").duration(DUR * 0.4).style("opacity", 0);
        return;
      }
      if (!d._vis) {
        placeNode(g, b, d);
        g.style("opacity", 0).transition("fade").delay(DUR * 0.55).duration(DUR * 0.6).style("opacity", 1);
      } else {
        g.transition("fade").duration(DUR * 0.4).style("opacity", 1);
        const t = g.transition("move").duration(DUR).ease(d3.easeCubicInOut);
        t.attr("transform", `translate(${b.x},${b.y})`);
        g.select("rect").transition("move").duration(DUR).ease(d3.easeCubicInOut).attr("x", -b.w / 2).attr("y", -b.h / 2).attr("width", b.w).attr("height", b.h);
        if (d.container) g.select(".lab").transition("move").duration(DUR).attr("x", -b.w / 2 + 10).attr("y", -b.h / 2 + 17);
        else g.select(".lab").transition("move").duration(DUR).attr("y", d.sub || (d.id === "model" && step >= 4) ? -3 : 5);
        g.select(".sub").attr("y", 13);
      }
      d._vis = true;
      const isNew = step > 0 && fresh.has(d.id);
      g.select("rect")
        .transition("hl")
        .duration(400)
        .attr("stroke", isNew ? C.orange : C.ink)
        .attr("stroke-width", isNew ? 4.5 : d.container ? 2 : 2.5);
    });

    edges.each(function (e) {
      const p = d3.select(this);
      const on = step >= e.s0 && step <= e.s1 && L[e.from] && L[e.to];
      if (!on) {
        e._vis = false;
        p.transition("fade").duration(DUR * 0.3).style("opacity", 0);
        return;
      }
      const d = "M" + PORT[e.type](L[e.from], L[e.to]).join("L");
      if (!e._vis) {
        p.attr("d", d).style("opacity", 0).transition("fade").delay(DUR * 0.8).duration(DUR * 0.5).style("opacity", 1);
      } else {
        p.transition("move").duration(DUR).ease(d3.easeCubicInOut).attr("d", d);
        p.transition("fade").duration(DUR * 0.3).style("opacity", 1);
      }
      // tool calls go both ways once the model acts as an agent
      if (e.id === "ctx-small") p.attr("marker-start", step >= 6 ? "url(#pa-arch-arrow)" : null);
      e._vis = true;
    });

    if (step >= 6) {
      const m = L.model;
      const x0 = m.x + m.w / 2;
      loopPath
        .attr("d", `M${x0},${m.y - 16} C${x0 + 64},${m.y - 50} ${x0 + 64},${m.y + 50} ${x0 + 8},${m.y + 14}`)
        .transition("fade")
        .delay(DUR * 0.8)
        .duration(DUR * 0.5)
        .style("opacity", 1);
    } else loopPath.transition("fade").duration(DUR * 0.3).style("opacity", 0);

    labels.each(function (l) {
      const t = d3.select(this);
      const on = step >= l.steps[0] && step <= l.steps[1];
      if (!on) return void t.transition("fade").duration(DUR * 0.3).style("opacity", 0);
      const [x, y, r] = l.pos(L);
      t.attr("transform", `translate(${x},${y}) rotate(${r})`).transition("fade").delay(DUR * 0.8).duration(DUR * 0.5).style("opacity", 1);
    });

    stepBadge.text(`Step ${STEP_NUM[step]} · ${TITLES[step]}`);
  }

  // Dashes drift along every edge so the direction of flow reads at a glance.
  if (!reducedMotion) {
    let timer = null;
    let off = 0;
    whileVisible(
      svg.node(),
      () => {
        timer = d3.interval(() => {
          off -= 0.8;
          edges.attr("stroke-dashoffset", off);
        }, 40);
      },
      () => timer?.stop()
    );
  }

  scrolly(document.querySelector("#arch-scrolly"), { onStep: go });
}
