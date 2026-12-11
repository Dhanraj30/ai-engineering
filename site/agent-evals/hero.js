// Hero: one task, five trials. Each trial's trajectory fans out differently,
// step by step, and ends in a pass or fail mark; a tally reads pass@5 and pass^5.
import { d3, svgIn, C, rng, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { KIND, badge, makeRunner, quiet } from "./util.js";

const W = 1000;
const H = 400;
const ROOT = [250, 200];
const DX = 72;
const LANES = [72, 136, 200, 264, 328];
const VX = 800;
const STEP_MS = 360;

// Trajectory templates (kinds per step). `bad` marks a step that dooms the run.
const PASSES = [
  ["read", "write", "reply"],
  ["read", "read", "write", "reply"],
  ["read", "error", "read", "write", "reply"],
];
const FAILS = [
  { steps: ["read", "read", "read", "read", "read", "read", "error"], why: "loop: hit max steps" },
  { steps: ["read", "write", "reply"], bad: 1, why: "wrong amount" },
  { steps: ["read", "reply"], why: "claims done, no refund" },
];

export function mountHero(sel) {
  const svg = svgIn(sel, W, H);
  const rand = rng(7);
  const runner = makeRunner();

  // ---- task card + tally (left column) ----
  svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 96).text("one task");
  svg.append("rect").attr("x", 35).attr("y", 109).attr("width", 180).attr("height", 86).attr("fill", C.ink);
  svg.append("rect").attr("x", 30).attr("y", 104).attr("width", 180).attr("height", 86).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2.5);
  svg.append("text").attr("class", "viz-mono").attr("x", 42).attr("y", 128).style("font-size", "12px").style("font-weight", 600).text("refund B-2207");
  svg.append("text").attr("class", "viz-text").attr("x", 42).attr("y", 152).style("font-size", "12px").text("end state: one refund");
  svg.append("text").attr("class", "viz-text").attr("x", 42).attr("y", 170).style("font-size", "12px").text("of £64 on B-2207");
  svg.append("path").attr("d", `M210,150 C232,150 228,${ROOT[1]} ${ROOT[0]},${ROOT[1]}`).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
  svg.append("circle").attr("cx", ROOT[0]).attr("cy", ROOT[1]).attr("r", 7).attr("fill", C.ink);

  svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 248).text("this round");
  const tallyT = svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 274).style("font-size", "14px");
  const atG = svg.append("g").attr("transform", "translate(30,300)");
  const hatG = svg.append("g").attr("transform", "translate(30,334)");
  atG.append("text").attr("class", "viz-mono").attr("x", 0).attr("y", 5).style("font-size", "13px").style("font-weight", 600).text("pass@5");
  hatG.append("text").attr("class", "viz-mono").attr("x", 0).attr("y", 5).style("font-size", "13px").style("font-weight", 600).text("pass^5");
  const atNote = atG.append("text").attr("class", "viz-text").attr("x", 88).attr("y", 5).style("font-size", "11.5px");
  const hatNote = hatG.append("text").attr("class", "viz-text").attr("x", 88).attr("y", 5).style("font-size", "11.5px");
  const atB = atG.append("g").attr("transform", "translate(66,0)");
  const hatB = hatG.append("g").attr("transform", "translate(66,0)");

  // ---- column headings + legend ----
  svg.append("text").attr("class", "viz-label").attr("x", ROOT[0]).attr("y", 30).text("five trials of the same task");
  svg.append("text").attr("class", "viz-label").attr("x", VX).attr("y", 30).attr("text-anchor", "middle").text("graded");
  const lg = svg.append("g").attr("transform", "translate(256,384)");
  Object.values(KIND).forEach((k, i) => {
    lg.append("rect").attr("x", i * 118).attr("y", -10).attr("width", 13).attr("height", 13).attr("fill", k.fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
    lg.append("text").attr("class", "viz-text").attr("x", i * 118 + 19).attr("y", 1).style("font-size", "11.5px").text(k.label);
  });

  const paths = svg.append("g");
  const verdicts = svg.append("g");

  function plan() {
    return LANES.map((ly) => {
      const ok = rand() < 0.62;
      const t = ok ? { steps: PASSES[Math.floor(rand() * PASSES.length)] } : FAILS[Math.floor(rand() * FAILS.length)];
      const b = rand() < 0.5 ? 1 : 2;
      const pts = t.steps.map((kind, i) => {
        const s = i + 1;
        const f = Math.min(1, s / b);
        const jit = s > b ? (rand() - 0.5) * 10 : 0;
        return { x: ROOT[0] + DX * s, y: ROOT[1] + (ly - ROOT[1]) * f + jit, kind, bad: t.bad === i };
      });
      return { ok, ly, pts, why: t.why ?? `${t.steps.length} steps` };
    });
  }

  function node(g, p) {
    const n = g.append("g").attr("transform", `translate(${p.x},${p.y})`);
    n.append("rect")
      .attr("x", -9)
      .attr("y", -9)
      .attr("width", 18)
      .attr("height", 18)
      .attr("fill", KIND[p.kind].fill)
      .attr("stroke", p.bad ? C.rose : C.ink)
      .attr("stroke-width", p.bad ? 3.5 : 2);
    if (p.kind === "error") n.append("path").attr("d", "M-4,-4L4,4M4,-4L-4,4").attr("stroke", C.white).attr("stroke-width", 2.2);
    return n;
  }

  function verdict(tr, i) {
    const last = tr.pts[tr.pts.length - 1];
    const g = verdicts.append("g");
    g.append("line").attr("x1", last.x + 10).attr("y1", last.y).attr("x2", VX - 15).attr("y2", tr.ly).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-dasharray", "3 4");
    badge(g, VX, tr.ly, tr.ok, 13);
    g.append("text").attr("class", "viz-label").attr("x", VX + 24).attr("y", tr.ly - 2).style("font-size", "11px").text(`trial ${i + 1}`);
    g.append("text").attr("class", "viz-text").attr("x", VX + 24).attr("y", tr.ly + 13).style("font-size", "11px").style("fill", tr.ok ? C.ink : C.rose).text(tr.why);
    return g;
  }

  function tally(trials) {
    const n = trials.filter((t) => t.ok).length;
    tallyT.text(trials.length ? `${n} of 5 trials pass` : "running…");
    atB.selectAll("*").remove();
    hatB.selectAll("*").remove();
    if (!trials.length) {
      atNote.text("");
      hatNote.text("");
      return;
    }
    badge(atB, 0, 0, n > 0, 10);
    badge(hatB, 0, 0, n === 5, 10);
    atNote.text("one pass is enough");
    hatNote.text("all five must pass");
  }

  function drawStill(trials) {
    trials.forEach((tr, i) => {
      const g = paths.append("g");
      let prev = { x: ROOT[0], y: ROOT[1] };
      tr.pts.forEach((p) => {
        g.append("line").attr("x1", prev.x).attr("y1", prev.y).attr("x2", p.x).attr("y2", p.y).attr("stroke", C.ink).attr("stroke-width", 2.2).attr("opacity", 0.75);
        prev = p;
      });
      tr.pts.forEach((p) => node(g, p));
      verdict(tr, i);
    });
    tally(trials);
  }

  async function round(id) {
    const trials = plan();
    tally([]);
    const groups = trials.map(() => paths.append("g"));
    const prev = trials.map(() => ({ x: ROOT[0], y: ROOT[1] }));
    const maxLen = d3.max(trials, (t) => t.pts.length);
    for (let s = 0; s < maxLen; s++) {
      trials.forEach((tr, i) => {
        const p = tr.pts[s];
        if (!p) return;
        const a = prev[i];
        groups[i]
          .insert("line", ":first-child")
          .attr("x1", a.x)
          .attr("y1", a.y)
          .attr("x2", a.x)
          .attr("y2", a.y)
          .attr("stroke", C.ink)
          .attr("stroke-width", 2.2)
          .attr("opacity", 0.75)
          .transition("grow")
          .duration(STEP_MS * 0.7)
          .attr("x2", p.x)
          .attr("y2", p.y);
        const n = node(groups[i], p).style("opacity", 0);
        n.transition("pop").delay(STEP_MS * 0.55).duration(200).style("opacity", 1);
        prev[i] = p;
        if (s === tr.pts.length - 1) {
          const v = verdict(tr, i).style("opacity", 0);
          v.transition("pop").delay(STEP_MS).duration(300).style("opacity", 1);
        }
      });
      await runner.wait(STEP_MS, id);
    }
    await runner.wait(STEP_MS + 200, id);
    tally(trials);
    await runner.wait(2600, id);
    paths.transition("fade").duration(350).style("opacity", 0);
    verdicts.transition("fade").duration(350).style("opacity", 0);
    await runner.wait(400, id);
    paths.selectAll("*").remove();
    verdicts.selectAll("*").remove();
    paths.style("opacity", 1);
    verdicts.style("opacity", 1);
  }

  async function loop(id) {
    try {
      for (;;) {
        runner.check(id);
        await round(id);
      }
    } catch (e) {
      quiet(e);
    }
  }

  if (reducedMotion) {
    // A still, meaningful frame: a mixed round (some pass, some fail).
    let trials = plan();
    for (let t = 0; t < 20 && !(trials.filter((x) => x.ok).length === 3); t++) trials = plan();
    drawStill(trials);
    return;
  }

  whileVisible(
    svg.node(),
    () => {
      paths.selectAll("*").interrupt();
      paths.selectAll("*").remove();
      verdicts.selectAll("*").remove();
      paths.interrupt("fade").style("opacity", 1);
      verdicts.interrupt("fade").style("opacity", 1);
      loop(runner.next());
    },
    () => runner.next()
  );
}
