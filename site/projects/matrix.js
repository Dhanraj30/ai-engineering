// Skills × projects: which skills each project's build steps call for, grouped
// by the article that teaches them. Done projects light up in mint, so the
// matrix doubles as a map of what you have covered so far.
import { svgIn, C, buttons } from "../shared/js/viz.js";
import { tooltip, ROOT } from "../shared/js/site.js";
import { PROJECTS, SKILLS, LEVELS, levelOf, articleOf } from "./data.js";
import { store } from "./store.js";

const W = 1040;
const HEAD = 132;
const ROW = 26;
const GAP = 10;
const GROUP_X = 12;
const SKILL_X = 140;
const CX0 = 420;
const CW = 44;
const COUNT_X = 962;
const BOX = 18;

const colX = (j) => CX0 + j * CW + CW / 2;

export function mountMatrix(frameSel, controlsSel, summarySel, { onOpen } = {}) {
  // ---- row layout: groups of skills, in article order ----
  const groups = [];
  for (const s of SKILLS) {
    let g = groups.at(-1);
    if (!g || g.a !== s.a) groups.push((g = { a: s.a, rows: [] }));
    g.rows.push(s);
  }
  let y = HEAD + 8;
  groups.forEach((g, gi) => {
    g.y0 = y;
    g.rows.forEach((s) => {
      s.y = y + ROW / 2;
      y += ROW;
    });
    g.y1 = y;
    if (gi < groups.length - 1) y += GAP;
  });
  const H = y + 16;

  const svg = svgIn(frameSel, W, H, { label: "Matrix of skills (rows, grouped by article) against the twelve projects (columns)" });
  const state = { level: "all", hoverRow: null, hoverCol: null };

  // ---- group backgrounds and labels ----
  const gG = svg.append("g");
  groups.forEach((g, gi) => {
    gG.append("rect")
      .attr("x", 0)
      .attr("y", g.y0 - 2)
      .attr("width", W)
      .attr("height", g.y1 - g.y0 + 4)
      .attr("fill", gi % 2 ? C.white : C.paper)
      .attr("opacity", 0.85);
    const a = gG.append("a").attr("href", `${ROOT}${g.a}/`).attr("class", "mx-group-link");
    a.append("text")
      .attr("class", "viz-label")
      .attr("x", GROUP_X)
      .attr("y", (g.y0 + g.y1) / 2 + 4)
      .text(articleOf(g.a).short);
  });

  // ---- highlight bands (drawn under the cells) ----
  const colBands = svg
    .append("g")
    .selectAll("rect")
    .data(PROJECTS)
    .join("rect")
    .attr("x", (d, j) => CX0 + j * CW + 2)
    .attr("y", HEAD - 46)
    .attr("width", CW - 4)
    .attr("height", H - HEAD + 46 - 10)
    .attr("fill", C.mint)
    .attr("opacity", 0);
  const rowBand = svg.append("rect").attr("x", SKILL_X - 20).attr("width", W - SKILL_X + 20).attr("height", ROW).attr("fill", C.banana).attr("opacity", 0);
  const colHover = svg.append("rect").attr("y", HEAD - 46).attr("width", CW - 4).attr("height", H - HEAD + 46 - 10).attr("fill", C.banana).attr("opacity", 0);

  // ---- column headers ----
  const heads = svg
    .append("g")
    .selectAll("g")
    .data(PROJECTS)
    .join("g")
    .attr("class", "mx-head")
    .attr("transform", (d, j) => `translate(${colX(j)},0)`)
    .style("cursor", "pointer")
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", (d) => `Open project ${d.n}, ${d.short}`);
  heads
    .append("text")
    .attr("class", "viz-text")
    .attr("transform", `translate(-2,${HEAD - 50}) rotate(-50)`)
    .style("font-size", "13px")
    .style("font-weight", 600)
    .text((d) => d.short);
  heads
    .append("rect")
    .attr("x", -13)
    .attr("y", HEAD - 42)
    .attr("width", 26)
    .attr("height", 24)
    .attr("fill", (d) => levelOf(d.level).hex)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2);
  const headNum = heads
    .append("text")
    .attr("y", HEAD - 25)
    .attr("text-anchor", "middle")
    .style("font-family", "var(--font-heavy)")
    .style("font-weight", 900)
    .style("font-size", "12px")
    .attr("fill", C.ink)
    .text((d) => String(d.n).padStart(2, "0"));
  svg.append("text").attr("class", "viz-label").attr("x", COUNT_X).attr("y", HEAD - 26).text("Projects");
  svg.append("text").attr("class", "viz-label").attr("x", SKILL_X).attr("y", HEAD - 26).text("Skill");

  // ---- rows ----
  const rows = svg
    .append("g")
    .selectAll("g")
    .data(SKILLS)
    .join("g")
    .attr("transform", (d) => `translate(0,${d.y})`);
  const tick = rows
    .append("path")
    .attr("d", `M${SKILL_X - 18},0 l4,4 l8,-9`)
    .attr("fill", "none")
    .attr("stroke", C.good)
    .attr("stroke-width", 3)
    .attr("stroke-linecap", "square")
    .attr("opacity", 0);
  const label = rows
    .append("text")
    .attr("class", "viz-text")
    .attr("x", SKILL_X)
    .attr("y", 5)
    .style("font-size", "14px")
    .text((d) => d.label);
  rows
    .append("rect")
    .attr("x", COUNT_X)
    .attr("y", -5)
    .attr("width", (d) => d.p.length * 4.6)
    .attr("height", 10)
    .attr("fill", C.stone)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1);
  rows
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", (d) => COUNT_X + d.p.length * 4.6 + 6)
    .attr("y", 4.5)
    .style("font-size", "12px")
    .text((d) => d.p.length);

  // ---- cells ----
  const cells = [];
  SKILLS.forEach((s, i) =>
    PROJECTS.forEach((p, j) => cells.push({ s, i, p, j, on: s.p.includes(p.n) }))
  );
  const cellG = svg
    .append("g")
    .selectAll("g")
    .data(cells)
    .join("g")
    .attr("transform", (d) => `translate(${colX(d.j)},${d.s.y})`);
  cellG.filter((d) => !d.on).append("circle").attr("r", 1.8).attr("fill", C.ink).attr("opacity", 0.25);
  const boxes = cellG
    .filter((d) => d.on)
    .append("rect")
    .attr("x", -BOX / 2)
    .attr("y", -BOX / 2)
    .attr("width", BOX)
    .attr("height", BOX)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2);
  cellG
    .append("rect")
    .attr("x", -CW / 2)
    .attr("y", -ROW / 2)
    .attr("width", CW)
    .attr("height", ROW)
    .attr("fill", "transparent")
    .style("cursor", (d) => (d.on ? "pointer" : "default"))
    .on("pointerenter", (e, d) => {
      state.hoverRow = d.i;
      state.hoverCol = d.j;
      paintHover();
      if (d.on) tooltip.show(`<b>Project ${d.p.n} · ${d.p.short}</b><br>${d.s.label}`, e);
      else tooltip.hide();
    })
    .on("pointermove", (e) => tooltip.move(e))
    .on("pointerleave", () => {
      state.hoverRow = state.hoverCol = null;
      paintHover();
      tooltip.hide();
    })
    .on("click", (e, d) => d.on && onOpen?.(d.p.n));

  heads
    .on("pointerenter", (e, d) => {
      state.hoverCol = d.n - 1;
      paintHover();
    })
    .on("pointerleave", () => {
      state.hoverCol = null;
      paintHover();
    })
    .on("click", (e, d) => onOpen?.(d.n))
    .on("keydown", (e, d) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onOpen?.(d.n);
      }
    });

  function paintHover() {
    rowBand
      .attr("y", state.hoverRow == null ? 0 : SKILLS[state.hoverRow].y - ROW / 2)
      .attr("opacity", state.hoverRow == null ? 0 : 0.35);
    colHover.attr("x", state.hoverCol == null ? 0 : CX0 + state.hoverCol * CW + 2).attr("opacity", state.hoverCol == null ? 0 : 0.3);
  }

  // ---- controls + summary ----
  const controls = document.querySelector(controlsSel);
  const summary = document.querySelector(summarySel);
  buttons(controls, {
    label: "Highlight",
    small: true,
    value: "all",
    options: [{ label: "All", value: "all" }, ...LEVELS.map((l) => ({ label: l.id, value: l.id }))],
    onChange: (v) => ((state.level = v), render()),
  });

  function render() {
    const inLevel = (p) => state.level === "all" || p.level === state.level;
    const done = (n) => store.isDone(n);
    colBands.attr("opacity", (d) => (done(d.n) ? 0.18 : 0));
    heads.attr("opacity", (d) => (inLevel(d) ? 1 : 0.25));
    headNum.text((d) => (done(d.n) ? "✓" : String(d.n).padStart(2, "0")));
    boxes
      .attr("fill", (d) => (done(d.p.n) ? C.mint : C.ink))
      .attr("opacity", (d) => (inLevel(d.p) ? 1 : 0.12));
    const covered = (s) => s.p.some(done);
    tick.attr("opacity", (d) => (covered(d) ? 1 : 0));
    label.style("font-weight", (d) => (covered(d) ? 700 : null));

    const nDone = store.count();
    const nCovered = SKILLS.filter(covered).length;
    const levelSkills = SKILLS.filter((s) => s.p.some((n) => inLevel(PROJECTS[n - 1]))).length;
    const many = PROJECTS.filter(inLevel).length > 1;
    const lv =
      state.level === "all"
        ? ""
        : ` The ${state.level.toLowerCase()} project${many ? "s touch" : " touches"} <b>${levelSkills}</b> of them.`;
    summary.innerHTML = nDone
      ? `Your <b>${nDone}</b> finished project${nDone > 1 ? "s cover" : " covers"} <b>${nCovered}</b> of ${SKILLS.length} skills.${lv}`
      : `${SKILLS.length} skills across twelve projects. Tick projects as done and the skills you have covered turn green.${lv}`;
  }
  store.subscribe(render);
  render();
}
