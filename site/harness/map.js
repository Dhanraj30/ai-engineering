// A map, not a manual: what loads into the context window before the agent starts
// a task, with one giant AGENTS.md versus a short map plus docs loaded on demand.
// Window size, token counts and relevance shares are illustrative.
import { svgIn, C, buttons, reducedMotion } from "../shared/js/viz.js";
import { esc } from "./util.js";

const W = 1000;
const H = 418;
const BX0 = 20;
const BX1 = 980;
const WINDOW = 100; // thousand tokens
const BUILDER = 10;
const px = (k) => (k / WINDOW) * (BX1 - BX0);
const ROW0 = 192;
const ROW = 27;
const MINI_X = 720;
const MINI_K = 40; // px per thousand tokens in the row bars

const ALL = "always, at the start";
const BIG = [
  { id: "b1", name: "AGENTS.md § overview, setup", k: 2, when: ALL, rel: { ui: 1, mig: 1, api: 1 } },
  { id: "b2", name: "AGENTS.md § UI conventions", k: 4, when: ALL, rel: { ui: 1 } },
  { id: "b3", name: "AGENTS.md § database, migrations", k: 5, when: ALL, rel: { mig: 1 } },
  { id: "b4", name: "AGENTS.md § API and docs style", k: 3, when: ALL, rel: { api: 1 } },
  { id: "b5", name: "AGENTS.md § testing", k: 3, when: ALL, rel: { ui: 1, mig: 1 } },
  { id: "b6", name: "AGENTS.md § security rules", k: 2, when: ALL, rel: { api: 1 } },
  { id: "b7", name: "AGENTS.md § deploys, on-call", k: 3, when: ALL, rel: {} },
  { id: "b8", name: "AGENTS.md § decisions from 2024", k: 4, when: ALL, rel: {}, stale: true },
];
const MAP_ALWAYS = { id: "m0", name: "AGENTS.md (the map)", k: 1.5, when: ALL, r: 0.6 };
const MAP = {
  ui: [
    { id: "m1", name: "docs/frontend.md", k: 3, when: "by the model, via the map", r: 0.9 },
    { id: "m2", name: "rules for app/ui/", k: 0.5, when: "by the software, path match", r: 1 },
    { id: "m3", name: "skill: how-to-test", k: 1.5, when: "by the model, on demand", r: 1 },
  ],
  mig: [
    { id: "m4", name: "docs/database.md", k: 3.5, when: "by the model, via the map", r: 0.9 },
    { id: "m5", name: "rules for migrations/", k: 0.6, when: "by the software, path match", r: 1 },
    { id: "m6", name: "skill: write-a-migration", k: 1.2, when: "by the model, on demand", r: 1 },
  ],
  api: [
    { id: "m7", name: "docs/api-style.md", k: 2, when: "by the model, via the map", r: 0.9 },
    { id: "m8", name: "docs/generated/api-reference.md", k: 4, when: "by the model, via the map", r: 0.75 },
  ],
};

const TASKS = [
  { value: "ui", label: "Fix a UI bug" },
  { value: "mig", label: "Add a database migration" },
  { value: "api", label: "Update the API docs" },
];
const MODES = [
  { value: "big", label: "One big AGENTS.md" },
  { value: "map", label: "Map + docs on demand" },
];

function docsFor(mode, task) {
  if (mode === "big") return BIG.map((d) => ({ ...d, r: d.stale ? 0 : d.rel[task] ?? 0 }));
  return [MAP_ALWAYS, ...MAP[task]];
}

const fmtK = (k) => (k ? `${k.toFixed(1)}k` : "0");

export function mountMap() {
  const svg = svgIn("#map-viz", W, H, { label: "A context window filled by guidance documents for one task" });
  const stats = document.querySelector("#map-stats");
  let mode = "big";
  let task = "ui";

  svg.append("text").attr("class", "viz-label").attr("x", BX0).attr("y", 26).style("font-size", "12px").text("context window when the task starts · illustrative 100k tokens");

  /* ---- the window bar ---- */
  svg.append("rect").attr("x", BX0).attr("y", 40).attr("width", BX1 - BX0).attr("height", 46).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  svg.append("rect").attr("x", BX0).attr("y", 40).attr("width", px(BUILDER)).attr("height", 46).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2);
  const segG = svg.append("g");
  const freeLabel = svg.append("text").attr("class", "viz-text").attr("y", 68).attr("text-anchor", "middle").style("font-size", "13px").style("font-style", "italic");

  /* ---- labels under the bar ---- */
  svg.append("text").attr("class", "viz-text").attr("x", BX0).attr("y", 104).style("font-size", "12px").text(`▲ system prompt + tools (builder harness): ${BUILDER}k`);
  const guideLabel = svg.append("text").attr("class", "viz-text").attr("y", 123).style("font-size", "12px").style("font-weight", 600);

  /* ---- legend ---- */
  const leg = svg.append("g").attr("transform", "translate(20,152)");
  [
    [C.mint, "guidance relevant to this task"],
    [C.salmon, "loaded, but not relevant to this task"],
    [C.rose, "out of date"],
  ].forEach(([fill, text], i) => {
    const x = [0, 260, 560][i];
    leg.append("rect").attr("x", x).attr("y", -11).attr("width", 14).attr("height", 14).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
    leg.append("text").attr("class", "viz-text").attr("x", x + 22).attr("y", 0).style("font-size", "12.5px").text(text);
  });

  /* ---- list header ---- */
  const hy = ROW0 - 12;
  [
    [BX0, "what loaded", "start"],
    [330, "loaded when", "start"],
    [690, "tokens", "end"],
    [MINI_X, "share that is relevant", "start"],
  ].forEach(([x, t, a]) => svg.append("text").attr("class", "viz-label").attr("x", x).attr("y", hy).attr("text-anchor", a).style("font-size", "10.5px").attr("opacity", 0.75).text(t));
  const rowsG = svg.append("g");
  const away = svg.append("text").attr("class", "viz-text").attr("x", BX0).style("font-size", "12.5px").style("font-style", "italic");

  function render() {
    const docs = docsFor(mode, task);
    const T = reducedMotion ? 0 : 500;
    let x = BX0 + px(BUILDER);
    const segs = [];
    for (const d of docs) {
      const w = px(d.k);
      const rel = d.k * d.r;
      segs.push({ ...d, x, w, relW: px(rel) });
      x += w;
    }
    const total = docs.reduce((a, d) => a + d.k, 0);
    const relevant = docs.reduce((a, d) => a + d.k * d.r, 0);
    const stale = docs.filter((d) => d.stale).reduce((a, d) => a + d.k, 0);

    /* bar segments: relevant part then the rest */
    const seg = segG
      .selectAll("g.seg")
      .data(segs, (d) => d.id)
      .join(
        (enter) => {
          const g = enter.append("g").attr("class", "seg").attr("opacity", 0);
          g.append("rect").attr("class", "rest").attr("y", 40).attr("height", 46).attr("stroke", C.ink).attr("stroke-width", 1.5);
          g.append("rect").attr("class", "rel").attr("y", 40).attr("height", 46).attr("fill", C.mint);
          g.selectAll("rect").attr("x", (d) => d.x).attr("width", 0);
          return g;
        },
        (update) => update,
        (exit) => exit.transition("map").duration(T * 0.6).attr("opacity", 0).remove()
      );
    seg.transition("map").duration(T).attr("opacity", 1);
    seg
      .select(".rest")
      .attr("fill", (d) => (d.stale ? C.rose : C.salmon))
      .transition("map")
      .duration(T)
      .attr("x", (d) => d.x)
      .attr("width", (d) => d.w);
    seg
      .select(".rel")
      .transition("map")
      .duration(T)
      .attr("x", (d) => d.x + 0.75)
      .attr("width", (d) => Math.max(0, d.relW - 1.5));

    const gx0 = BX0 + px(BUILDER);
    const gx1 = x;
    guideLabel.attr("x", gx0 + 4).text(`▲ guidance: ${fmtK(total)} tokens`);
    freeLabel.attr("x", (gx1 + BX1) / 2).text(`free for code, tool output and reasoning: ${fmtK(WINDOW - BUILDER - total)}`);

    /* rows */
    const rows = rowsG
      .selectAll("g.row")
      .data(segs, (d) => d.id)
      .join(
        (enter) => {
          const g = enter.append("g").attr("class", "row").attr("opacity", 0);
          g.append("rect").attr("class", "zebra").attr("x", BX0 - 6).attr("y", -18).attr("width", BX1 - BX0 + 12).attr("height", ROW).attr("fill", C.ink);
          g.append("text").attr("class", "name viz-mono").attr("x", BX0).style("font-size", "12.5px");
          g.append("text").attr("class", "when viz-text").attr("x", 330).style("font-size", "12.5px");
          g.append("text").attr("class", "tok viz-mono").attr("x", 690).attr("text-anchor", "end").style("font-size", "12.5px");
          g.append("rect").attr("class", "mrest").attr("x", MINI_X).attr("y", -13).attr("height", 16).attr("stroke", C.ink).attr("stroke-width", 1.2);
          g.append("rect").attr("class", "mrel").attr("x", MINI_X).attr("y", -13).attr("height", 16).attr("fill", C.mint).attr("stroke", C.ink).attr("stroke-width", 1.2);
          g.append("text").attr("class", "pct viz-mono").attr("y", 0).style("font-size", "11.5px");
          g.attr("transform", (d, i) => `translate(0,${ROW0 + 12 + i * ROW})`);
          return g;
        },
        (update) => update,
        (exit) => exit.transition("map").duration(T * 0.5).attr("opacity", 0).remove()
      );
    rows.transition("map").duration(T).attr("opacity", 1).attr("transform", (d, i) => `translate(0,${ROW0 + 12 + i * ROW})`);
    rows.select(".zebra").attr("opacity", (d, i) => (i % 2 ? 0.04 : 0));
    rows.select(".name").text((d) => d.name).style("fill", (d) => (d.stale ? C.rose : C.ink)).style("font-weight", (d) => (d.stale ? 600 : 400));
    rows.select(".when").text((d) => (mode === "big" ? "always (it is all one file)" : d.when));
    rows.select(".tok").text((d) => fmtK(d.k));
    rows
      .select(".mrest")
      .attr("width", (d) => d.k * MINI_K)
      .attr("fill", (d) => (d.stale ? C.rose : C.salmon));
    rows
      .select(".mrel")
      .attr("width", (d) => d.k * d.r * MINI_K)
      .attr("opacity", (d) => (d.r > 0 ? 1 : 0));
    rows
      .select(".pct")
      .attr("x", (d) => MINI_X + d.k * MINI_K + 8)
      .text((d) => (d.stale ? "out of date" : `${Math.round(d.r * 100)}%`));

    // In map mode, show what the map points to but did not load.
    const others = mode === "map" ? Object.entries(MAP).filter(([k]) => k !== task).flatMap(([, list]) => list.filter((d) => d.name.startsWith("docs/") || d.name.startsWith("skill")).map((d) => d.name)) : [];
    away
      .attr("y", ROW0 + 12 + segs.length * ROW + 14)
      .text(others.length ? `not loaded, one link away: ${others.slice(0, 4).join(" · ")} …` : "");

    const pct = Math.round((100 * relevant) / total);
    const note =
      mode === "big"
        ? `Every task pays for every section, and most of it is about something else. When everything is marked important, nothing stands out: one of the four reasons OpenAI gave up on a single big file.${stale ? " One section has also gone stale, and nothing checks it." : ""}`
        : "A short map loads every time; the rest arrives when a path matches or the model asks for it. Less is loaded, more of it matters, and the window keeps its room for the work.";
    stats.innerHTML = `
      <div class="hx-counts">
        <div><b>${fmtK(total)}</b> tokens of guidance loaded</div>
        <div><span class="hx-count-sw" style="background:${C.mint}"></span><b>${pct}%</b> of it relevant to this task</div>
        <div><span class="hx-count-sw" style="background:${C.rose}"></span><b>${fmtK(stale)}</b> out of date</div>
      </div>
      <p class="hx-counts-note">${esc(note)}</p>`;
  }

  const controls = document.querySelector("#map-controls");
  buttons(controls, { label: "Guidance", options: MODES, value: mode, onChange: (v) => ((mode = v), render()) });
  buttons(controls, { label: "Task", options: TASKS, value: task, onChange: (v) => ((task = v), render()) });
  render();
}
