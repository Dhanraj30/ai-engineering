// Hero: twelve steps from beginner to capstone. A marker climbs one project at
// a time; each step it lands on fills with its level colour and the caption
// names the project, until a flag goes up on the capstone.
import { d3, svgIn, C, whileVisible, reducedMotion, sleep } from "../shared/js/viz.js";
import { PROJECTS, LEVELS, levelOf } from "./data.js";

const W = 1000;
const H = 400;
const GROUND = 344;
const X0 = 64;
const SW = 72; // step width
const RISE = 22;
const BASE = 30;
const M = 24; // marker size

const stepX = (i) => X0 + i * SW;
const stepTop = (i) => GROUND - (BASE + i * RISE);
const spot = (i) => (i < 0 ? { x: 30, y: GROUND - M / 2 } : { x: stepX(i) + SW / 2, y: stepTop(i) - M / 2 - 1.5 });

export function mountHero(sel) {
  const svg = svgIn(sel, W, H);

  // ---- level bands under the ground ----
  const bands = svg.append("g");
  let start = 0;
  for (const L of LEVELS) {
    const count = PROJECTS.filter((p) => p.level === L.id).length;
    const x1 = stepX(start);
    const x2 = stepX(start + count);
    bands.append("rect").attr("x", x1).attr("y", GROUND + 8).attr("width", x2 - x1 - 4).attr("height", 7).attr("fill", L.hex).attr("stroke", C.ink).attr("stroke-width", 1.5);
    const last = L.id === "Capstone";
    bands
      .append("text")
      .attr("class", "viz-label")
      .attr("x", last ? x2 - 4 : (x1 + x2 - 4) / 2)
      .attr("y", GROUND + 34)
      .attr("text-anchor", last ? "end" : "middle")
      .text(L.id);
    start += count;
  }

  // ---- ground ----
  svg.append("line").attr("x1", 14).attr("x2", W - 40).attr("y1", GROUND).attr("y2", GROUND).attr("stroke", C.ink).attr("stroke-width", 3);

  // ---- steps ----
  const steps = svg
    .append("g")
    .selectAll("g")
    .data(PROJECTS)
    .join("g")
    .attr("transform", (d, i) => `translate(${stepX(i)},${stepTop(i)})`);
  const faces = steps
    .append("rect")
    .attr("width", SW)
    .attr("height", (d, i) => BASE + i * RISE)
    .attr("fill", C.white)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2.5);
  steps
    .append("text")
    .attr("x", SW / 2)
    .attr("y", 21)
    .attr("text-anchor", "middle")
    .style("font-family", "var(--font-heavy)")
    .style("font-weight", 900)
    .style("font-size", "15px")
    .attr("fill", C.ink)
    .text((d) => String(d.n).padStart(2, "0"));

  // ---- flag on the capstone ----
  const top = spot(11);
  const flag = svg.append("g").attr("transform", `translate(${top.x + 20},${stepTop(11)})`);
  const flagInner = flag.append("g").attr("transform", "scale(1,0)");
  flagInner.append("line").attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", -56).attr("stroke", C.ink).attr("stroke-width", 3);
  flagInner.append("path").attr("d", "M0,-56 L34,-46 L0,-36 Z").attr("fill", C.coral).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("stroke-linejoin", "round");

  // ---- caption ----
  const cap = svg.append("g").attr("transform", "translate(36,40)");
  const capSwatch = cap.append("rect").attr("x", 0).attr("y", -11).attr("width", 13).attr("height", 13).attr("stroke", C.ink).attr("stroke-width", 2).attr("fill", C.white);
  const capKicker = cap.append("text").attr("class", "viz-label").attr("x", 21).attr("y", 0).style("font-size", "13px");
  const capTitle = cap
    .append("text")
    .attr("x", 0)
    .attr("y", 34)
    .style("font-family", "var(--font-heavy)")
    .style("font-weight", 900)
    .style("font-size", "26px")
    .attr("fill", C.ink);
  const capSkills = cap.append("text").attr("class", "viz-text").attr("x", 0).attr("y", 60).style("font-size", "15px");

  function caption(i) {
    if (i < 0) {
      capSwatch.attr("fill", C.white);
      capKicker.text("12 projects · 4 levels");
      capTitle.text("Beginner → capstone");
      capSkills.text("Build them in order. Each one reuses the last.");
      return;
    }
    const p = PROJECTS[i];
    capSwatch.attr("fill", levelOf(p.level).hex);
    capKicker.text(`Project ${String(p.n).padStart(2, "0")} · ${p.level}`);
    capTitle.text(p.name);
    capSkills.text(p.skills.join(" · "));
  }

  // ---- marker ----
  const marker = svg.append("g").attr("transform", `translate(${spot(-1).x},${spot(-1).y})`);
  marker.append("rect").attr("x", -M / 2).attr("y", -M / 2).attr("width", M).attr("height", M).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5);

  const fillStep = (i, on, delay = 0) =>
    faces
      .filter((d, k) => k === i)
      .transition("fill")
      .delay(delay)
      .duration(350)
      .attr("fill", on ? levelOf(PROJECTS[i].level).hex : C.white);

  function hop(from, to, ms = 620) {
    const a = spot(from);
    const b = spot(to);
    const lift = 34;
    return marker
      .transition("hop")
      .duration(ms)
      .ease(d3.easeSinInOut)
      .attrTween("transform", () => (t) => {
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * lift;
        return `translate(${x},${y})`;
      })
      .end()
      .catch(() => {});
  }

  if (reducedMotion) {
    PROJECTS.forEach((p, i) => faces.filter((d, k) => k === i).attr("fill", levelOf(p.level).hex));
    marker.attr("transform", `translate(${top.x},${top.y})`);
    flagInner.attr("transform", "scale(1,1)");
    caption(-1);
    return;
  }

  let running = false;
  let run = 0;

  function reset() {
    faces.interrupt("fill").attr("fill", C.white);
    marker.interrupt("hop").attr("opacity", 1).attr("transform", `translate(${spot(-1).x},${spot(-1).y})`);
    flagInner.interrupt().attr("transform", "scale(1,0)");
    caption(-1);
  }

  async function play(id) {
    const alive = () => running && id === run;
    reset();
    while (alive()) {
      await sleep(1400);
      for (let i = 0; i < PROJECTS.length; i++) {
        if (!alive()) return;
        await hop(i - 1, i);
        if (!alive()) return;
        fillStep(i, true);
        caption(i);
        await sleep(i === PROJECTS.length - 1 ? 300 : 1000);
      }
      if (!alive()) return;
      flagInner.transition().duration(500).ease(d3.easeBackOut).attr("transform", "scale(1,1)");
      await sleep(3000);
      if (!alive()) return;
      // back to the start: steps empty from the top down, the marker slides home
      PROJECTS.forEach((p, i) => fillStep(i, false, (PROJECTS.length - 1 - i) * 50));
      flagInner.transition().duration(300).attr("transform", "scale(1,0)");
      marker.transition("hop").duration(400).attr("opacity", 0);
      await sleep(900);
      if (!alive()) return;
      marker.attr("transform", `translate(${spot(-1).x},${spot(-1).y})`).transition("hop").duration(300).attr("opacity", 1);
      caption(-1);
    }
  }

  whileVisible(
    svg.node(),
    () => {
      running = true;
      run++;
      play(run);
    },
    () => {
      running = false;
      run++;
      reset();
    }
  );
}
