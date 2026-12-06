// Scrollytelling: a coding agent's context window goes from warehouse to desk.
// Every piece of content is one item with a position per step; scrolling
// moves items between the desk (the window) and the space outside it.
// The usage meter is illustrative.
import { d3, svgIn, C, reducedMotion } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";
import { PART, arrowMarker } from "./parts.js";

const W = 700;
const H = 640;
const DX = 16; // desk
const DY = 48;
const DW = 430;
const DH = 548;
const X0 = DX + 12; // inner content
const IW = DW - 24;
const OX = 462; // outside
const OW = 226;
const GAP = 8;

const RULES = [
  "IF user says “test” THEN run every test …",
  "NEVER touch /vendor UNLESS asked, BUT IF urgent …",
  "ALWAYS reply in JSON, EXCEPT when …",
  "IF error has “timeout” THEN retry, ELSE IF …",
  "Be helpful. Be careful. Be thorough. Be brief.",
];
const TAGS = ["## Tools", "## Output format", "## When unsure"];
const TOOLS = ["search_docs", "find_docs", "query_kb", "read_file", "edit_file", "run_tests"];
const REFS = ["src/auth.py", "tests/test_login.py", "docs/auth.md"];
const RAW = [
  ["pytest log (raw)", 40],
  ["grep output (raw)", 26],
  ["auth.py (full file)", 32],
];
const NOTE = ["✓ bug: expiry check off by one", "✓ fix goes in auth.py", "☐ run the full test suite"];
const NFILES = 32;
const NHIST = 6;
// Share of the window in use at each step (illustrative).
const METER = [0.96, 0.9, 0.86, 0.47, 0.22, 0.22, 0.25, 0.21, 0.21];
const RAW_METER = 0.33;
const FOCUS = [[], ["sys"], ["tool0"], ["ref0", "ref1", "ref2", "open"], ["summary"], ["note"], ["sub0", "sub1", "agent0", "agent1"], ["new0", "new1"], []];

// ---- item catalogue ----
const white = C.white;
const ITEMS = [
  { id: "sys", text: "", fill: PART.sys.color, tc: white, top: true },
  ...RULES.map((t, i) => ({ id: `rule${i}`, text: t, kind: "text", tc: white, size: 11, mono: true })),
  ...TAGS.map((t, i) => ({ id: `tag${i}`, text: t, fill: white, mono: true, size: 11 })),
  ...TOOLS.map((t, i) => ({ id: `tool${i}`, text: t, fill: PART.tools.color, mono: true })),
  { id: "repoLabel", kind: "text", text: "the whole repository, loaded up front", size: 12, bold: true },
  ...d3.range(NFILES).map((i) => ({ id: `f${i}`, fill: PART.docs.color, sw: 1.2 })),
  ...REFS.map((t, i) => ({ id: `ref${i}`, text: t, fill: white, mono: true, dash: true, size: 11 })),
  { id: "open", text: "auth.py, lines 40–80 · opened with read_file", fill: PART.docs.color },
  ...d3.range(NHIST).map((i) => ({ id: `h${i}`, text: `turn ${i + 1}`, fill: PART.hist.color, tc: white, size: 10 })),
  { id: "summary", text: "summary · decided: fix the expiry check · open: flaky test", fill: C.stone },
  ...RAW.map(([t], i) => ({ id: `raw${i}`, text: t, fill: PART.res.color })),
  { id: "new0", text: "", fill: PART.res.color },
  { id: "new1", text: "", fill: PART.res.color },
  { id: "sub0", text: "logs sub-agent: 1.5k summary", fill: C.mist },
  { id: "sub1", text: "docs sub-agent: 1k summary", fill: C.mist },
  { id: "task", text: "task: fix the failing login test", fill: PART.user.color, bold: true },
  // outside the window
  { id: "cabinet", text: "the repo, on disk", fill: white, top: true },
  { id: "note", text: "progress.md", fill: white, top: true, left: PART.mem.color },
  ...NOTE.map((t, i) => ({ id: `nl${i}`, text: t, kind: "text", size: 11 })),
  { id: "agent0", text: "sub-agent · searches logs", fill: white, top: true },
  { id: "agent1", text: "sub-agent · reads auth docs", fill: white, top: true },
  ...[0, 1].flatMap((a) => [
    { id: `a${a}l0`, kind: "text", text: "its own clean context:", size: 11 },
    { id: `a${a}l1`, kind: "text", text: "reads a lot, returns a little", size: 11 },
  ]),
];

function layout(step, phase) {
  const L = {};
  const put = (id, x, y, w, h, extra = {}) => (L[id] = { x, y, w, h, o: 1, ...extra });
  const hide = (id, x, y, w, h) => put(id, x, y, w, h, { o: 0 });
  const row = (ids, y, h, show = true, x = X0, w = IW, gap = 6) => {
    const cw = (w - gap * (ids.length - 1)) / ids.length;
    ids.forEach((id, i) => (show ? put : hide)(id, x + i * (cw + gap), y, cw, h));
  };
  let y = DY + 12;

  // system prompt: rules pile -> principles + structure
  const sysH = step === 0 ? 96 : 62;
  put("sys", X0, y, IW, sysH, { t: step === 0 ? "system prompt: a pile of if-else rules" : "system prompt: principles + structure" });
  RULES.forEach((_, i) => put(`rule${i}`, X0 + 10, y + 32 + i * 13, 0, 0, { o: step === 0 ? 1 : 0 }));
  row(TAGS.map((_, i) => `tag${i}`), y + 28, 24, step > 0, X0 + 10, IW - 20, 8);
  y += sysH + GAP;

  // tools: six overlapping -> four distinct
  if (step < 2) {
    row(["tool0", "tool1", "tool2"], y, 24);
    row(["tool3", "tool4", "tool5"], y + 30, 24);
    y += 54 + GAP;
  } else {
    row(["tool0", "tool3", "tool4", "tool5"], y, 24);
    put("tool1", L.tool0.x, y, L.tool0.w, 24, { o: 0 });
    put("tool2", L.tool0.x, y, L.tool0.w, 24, { o: 0 });
    y += 24 + GAP;
  }

  // repository: everything up front -> references + one opened file
  const fw = (IW - 7 * 4) / 8;
  const cab = { x: OX + 12, y: DY + 34, w: OW - 24 };
  const cfw = (cab.w - 7 * 4) / 8;
  if (step < 3) {
    put("repoLabel", X0, y + 12, 0, 0);
    d3.range(NFILES).forEach((i) => put(`f${i}`, X0 + (i % 8) * (fw + 4), y + 20 + Math.floor(i / 8) * 22, fw, 18));
    REFS.forEach((_, i) => hide(`ref${i}`, X0 + i * 136, y + 20, 130, 24));
    hide("open", X0, y + 50, IW, 30);
    y += 106 + GAP;
  } else {
    put("repoLabel", X0, y + 12, 0, 0, { o: 0 });
    d3.range(NFILES).forEach((i) => put(`f${i}`, cab.x + (i % 8) * (cfw + 4), cab.y + 4 + Math.floor(i / 8) * 16, cfw, 12));
    row(REFS.map((_, i) => `ref${i}`), y, 24);
    put("open", X0, y + 30, IW, 30);
    y += 60 + GAP;
  }

  // history: every past turn -> one summary
  if (step < 4) {
    d3.range(NHIST).forEach((i) => put(`h${i}`, X0, y + i * 15, IW, 12));
    hide("summary", X0, y, IW, 30);
    y += NHIST * 15 - 3 + GAP;
  } else {
    put("summary", X0, y, IW, 30);
    d3.range(NHIST).forEach((i) => put(`h${i}`, X0, y + 9, IW, 12, { o: 0 }));
    y += 30 + GAP;
  }

  // raw tool outputs: dropped at compaction
  let ry = y;
  RAW.forEach(([, h], i) => {
    if (step < 4) put(`raw${i}`, X0, ry, IW, h);
    else put(`raw${i}`, X0 + 60, ry, IW, h, { o: 0 });
    ry += h + 6;
  });
  if (step < 4) y = ry - 6 + GAP;

  // sub-agent summaries arrive from outside
  const agentY = [DY + 286, DY + 376];
  if (step >= 6) {
    row(["sub0", "sub1"], y, 24);
    y += 24 + GAP;
  } else {
    put("sub0", OX + 12, agentY[0] + 40, OW - 24, 24, { o: 0 });
    put("sub1", OX + 12, agentY[1] + 40, OW - 24, 24, { o: 0 });
  }

  // new tool outputs pile up, then get cleared to one-line stubs
  if (step >= 7) {
    if (phase === "raw") {
      put("new0", X0, y, IW, 36, { t: "test run log (raw)" });
      put("new1", X0, y + 42, IW, 26, { t: "git diff (raw)" });
      y += 68 + GAP;
    } else {
      row(["new0", "new1"], y, 24);
      L.new0.t = "✓ auth.py edited";
      L.new1.t = "✓ test_login passes";
      y += 24 + GAP;
    }
  } else {
    hide("new0", X0, y, IW, 36);
    hide("new1", X0, y + 42, IW, 26);
  }

  put("task", X0, y, IW, 28);

  // ---- outside the window ----
  put("cabinet", OX + 6, DY + 10, OW - 12, 96, { o: step >= 3 ? 1 : 0 });
  put("note", OX + 6, DY + 132, OW - 12, 92, { o: step >= 5 ? 1 : 0 });
  NOTE.forEach((_, i) => put(`nl${i}`, OX + 18, DY + 170 + i * 17, 0, 0, { o: step >= 5 ? 1 : 0 }));
  put("agent0", OX + 6, agentY[0], OW - 12, 74, { o: step >= 6 ? 1 : 0 });
  put("agent1", OX + 6, agentY[1], OW - 12, 74, { o: step >= 6 ? 1 : 0 });
  [0, 1].forEach((a) => [0, 1].forEach((k) => put(`a${a}l${k}`, OX + 16, agentY[a] + 40 + k * 16, 0, 0, { o: step >= 6 ? 1 : 0 })));

  FOCUS[step].forEach((id) => L[id] && (L[id].f = true));
  return L;
}

export function mountDesk() {
  const svg = svgIn("#desk-viz", W, H, { label: "A coding agent's context window, cleared step by step from a warehouse into a desk" });
  const arrowIn = arrowMarker(svg, "desk-arrow", C.ink);

  // frames
  svg.append("text").attr("class", "viz-label").attr("x", DX).attr("y", DY - 12).style("font-size", "13px").text("context window · the desk");
  svg.append("rect").attr("x", DX).attr("y", DY).attr("width", DW).attr("height", DH).attr("fill", "rgba(255,255,255,0.88)").attr("stroke", C.ink).attr("stroke-width", 3);
  svg.append("text").attr("class", "viz-label").attr("x", OX).attr("y", DY - 12).style("font-size", "13px").text("outside the window");
  svg.append("rect").attr("x", OX).attr("y", DY).attr("width", OW).attr("height", DH).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "7 6");

  // links from outside into the desk
  const links = svg.append("g");
  const link = (y, label) => {
    const g = links.append("g").style("opacity", 0);
    g.append("path").attr("d", `M${OX + 4},${y} H${DX + DW + 4}`).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "4 3").attr("marker-end", arrowIn);
    g.append("text").attr("class", "viz-text halo").attr("x", OX + OW - 10).attr("y", y + 4).attr("text-anchor", "end").style("font-size", "11px").text(label);
    return g;
  };
  const linkRepo = link(DY + 120, "grep / read_file when needed");
  const linkNote = link(DY + 252, "read back later");
  const linkAgents = link(DY + 468, "only the summaries come back");

  // items
  const itemsG = svg.append("g");
  const g = itemsG
    .selectAll("g")
    .data(ITEMS, (d) => d.id)
    .join("g")
    .attr("class", (d) => `desk-${d.id}`);
  g.filter((d) => d.kind !== "text")
    .append("rect")
    .attr("fill", (d) => d.fill)
    .attr("stroke", C.ink)
    .attr("stroke-width", (d) => d.sw ?? 2)
    .attr("stroke-dasharray", (d) => (d.dash ? "4 3" : null));
  g.filter((d) => d.left).append("rect").attr("class", "left").attr("width", 8).attr("fill", (d) => d.left);
  g.filter((d) => d.text !== undefined)
    .append("text")
    .attr("class", (d) => (d.mono ? "viz-mono" : "viz-text"))
    .style("font-size", (d) => `${d.size ?? 12}px`)
    .style("font-weight", (d) => (d.bold || d.top ? 700 : d.mono ? 600 : 500))
    .style("fill", (d) => d.tc ?? C.ink)
    .text((d) => d.text);

  // meter
  svg.append("rect").attr("x", DX).attr("y", DY + DH + 14).attr("width", DW).attr("height", 18).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  const meter = svg.append("rect").attr("x", DX).attr("y", DY + DH + 14).attr("height", 18).attr("stroke", C.ink).attr("stroke-width", 2);
  const meterT = svg.append("text").attr("class", "viz-mono").attr("x", OX).attr("y", DY + DH + 28).style("font-size", "12px").style("font-weight", 600);

  function render(step, phase, dur = 750) {
    const L = layout(step, phase);
    const t = (sel) => (dur ? sel.transition("desk").duration(dur).ease(d3.easeCubicInOut) : sel);
    g.each(function (d) {
      const s = L[d.id];
      if (!s) return;
      const node = d3.select(this);
      t(node).attr("transform", `translate(${s.x},${s.y})`).style("opacity", s.o);
      if (d.kind === "text") {
        node.select("text").attr("x", 0).attr("y", 0);
        return;
      }
      const r = node.select("rect:not(.left)");
      t(r).attr("width", s.w).attr("height", s.h);
      r.attr("stroke", s.f ? C.orange : C.ink).attr("stroke-width", s.f ? 4 : d.sw ?? 2);
      t(node.select("rect.left")).attr("height", s.h);
      const tx = node.select("text");
      if (s.t) tx.text(s.t);
      // big boxes label top-left, chips centre their label
      if (d.top) tx.attr("x", d.left ? 16 : 8).attr("y", 18).attr("text-anchor", "start");
      else t(tx).attr("x", s.w / 2).attr("y", s.h / 2 + 4).attr("text-anchor", "middle");
    });
    t(linkRepo).style("opacity", step >= 3 ? 1 : 0);
    t(linkNote).style("opacity", step >= 5 ? 1 : 0);
    t(linkAgents).style("opacity", step >= 6 ? 1 : 0);
    const m = phase === "raw" ? RAW_METER : METER[step];
    t(meter).attr("width", DW * m).attr("fill", m > 0.8 ? C.red : m > 0.5 ? C.banana : C.mint);
    meterT.text(`${Math.round(m * 100)}% used (illustrative)`);
  }

  // the repo label and file squares are drawn as text/boxes inside the cabinet too
  svg.select(".desk-cabinet").raise();
  d3.range(NFILES).forEach((i) => svg.select(`.desk-f${i}`).raise());

  let timer = null;
  function go(step, dir) {
    clearTimeout(timer);
    if (step === 7 && dir === "down" && !reducedMotion) {
      render(step, "raw");
      timer = setTimeout(() => render(step, "stub"), 1500);
    } else render(step, "stub", reducedMotion ? 0 : 750);
  }
  render(0, "stub", 0);
  scrolly(document.querySelector("#desk-scrolly"), { onStep: go });
}
