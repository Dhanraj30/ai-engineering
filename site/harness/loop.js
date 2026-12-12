// Guides and sensors: the same 24 illustrative tasks under four harnesses.
// Guides lower the chance of a mistake; sensors catch most mistakes and send them
// back to the agent. Each mode uses the same random draws (seeded), so the
// difference between modes is the harness, not luck. All numbers are illustrative.
import { d3, svgIn, C, buttons, rng, reducedMotion } from "../shared/js/viz.js";
import { KIND, arrows } from "./util.js";

const W = 1000;
const H = 340;
const N = 24;
const COLS = 8;
const CELL = 60;
const GAP = 10;
const GX = 425;
const GY = 50;

const P_MISTAKE = { off: 0.55, on: 0.2 };
const P_CATCH = 0.85;

const TYPES = [
  { what: "logged with print() instead of the logger", sensor: "the linter" },
  { what: "imported the database layer from UI code", sensor: "a structural test" },
  { what: "re-implemented a helper that already exists", sensor: "a review agent" },
  { what: "wrote a test that asserts almost nothing", sensor: "mutation testing" },
];

const MODES = [
  { value: "none", label: "No harness", guides: false, sensors: false },
  { value: "guides", label: "Guides only", guides: true, sensors: false },
  { value: "sensors", label: "Sensors only", guides: false, sensors: true },
  { value: "both", label: "Both", guides: true, sensors: true },
];

const VERDICT = {
  none: "Nothing steers the agent and nothing checks it. About half the tasks go wrong, and every mistake lands on the human reviewer, who sees the same four mistakes over and over.",
  guides: "Clear instructions up front cut the mistakes sharply. But nothing checks the result, so every mistake that still happens goes straight to the reviewer, and the agent never learns whether the rules worked.",
  sensors: "The checks catch most mistakes and the agent fixes them before anyone sees them. But nothing tells it the rules in advance, so it makes the same mistakes again and again, paying for a round trip each time.",
  both: "Fewer mistakes, and most of those are caught and fixed by the agent itself. The reviewer sees one. This is what Böckeler means by needing both: guides make it right first time more often, sensors catch what slips through.",
};

// One set of draws per task, shared by every mode.
const rand = rng(1);
const TASKS = d3.range(N).map((i) => ({ i, u1: rand(), u2: rand(), t: Math.floor(rand() * TYPES.length) }));

function outcomes(mode) {
  const seen = new Set();
  return TASKS.map((k) => {
    const mistake = k.u1 < (mode.guides ? P_MISTAKE.on : P_MISTAKE.off);
    if (!mistake) return { ...k, state: "right", repeat: false };
    const repeat = seen.has(k.t);
    seen.add(k.t);
    const caught = mode.sensors && k.u2 < P_CATCH;
    return { ...k, state: caught ? "fixed" : "escaped", repeat };
  });
}

const FILL = { right: C.mint, fixed: C.banana, escaped: C.rose };
const MARK = { right: "✓", fixed: "!", escaped: "✕" };

export function mountLoop() {
  const svg = svgIn("#loop-viz", W, H, { label: "Twenty-four tasks under four harness set-ups, with a guide and sensor loop diagram" });
  const counts = document.querySelector("#loop-counts");
  const url = arrows(svg, "hx-loop", { ink: C.ink, hl: C.orange }, 7);

  /* ---------- loop diagram ---------- */
  const dia = svg.append("g");
  dia.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 30).style("font-size", "12px").text("the loop");

  const box = (x, y, w, h, fill, title, sub) => {
    const g = dia.append("g");
    g.append("rect").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("text").attr("class", "viz-label").attr("x", x + w / 2).attr("y", y + 20).attr("text-anchor", "middle").style("font-size", "12.5px").text(title);
    g.append("text").attr("class", "viz-text").attr("x", x + w / 2).attr("y", y + 37).attr("text-anchor", "middle").style("font-size", "11.5px").text(sub);
    return g;
  };

  const gGuide = box(26, 52, 130, 46, KIND.guide.fill, "guides", "before it acts");
  const agent = dia.append("g");
  agent.append("circle").attr("cx", 268).attr("cy", 75).attr("r", 38).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2.5);
  agent.append("text").attr("class", "viz-label").attr("x", 268).attr("y", 80).attr("text-anchor", "middle").style("font-size", "12.5px").text("agent");
  const gSensor = box(203, 162, 130, 46, KIND.sensor.fill, "sensors", "after it acts");
  box(203, 270, 130, 46, C.white, "human review", "what got through");

  const aGuide = dia.append("g");
  aGuide.append("path").attr("d", "M158,75 H224").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", url("ink"));
  aGuide.append("text").attr("class", "viz-text").attr("x", 190).attr("y", 66).attr("text-anchor", "middle").style("font-size", "12px").style("font-style", "italic").text("steer");

  const aSensor = dia.append("g");
  aSensor.append("path").attr("d", "M255,112 V158").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", url("ink"));
  aSensor.append("text").attr("class", "viz-text").attr("x", 247).attr("y", 140).attr("text-anchor", "end").style("font-size", "12px").style("font-style", "italic").text("check");
  aSensor.append("path").attr("d", "M335,185 C380,185 372,82 310,80").attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 2.5).attr("marker-end", url("hl"));
  aSensor.append("text").attr("class", "viz-text halo").attr("x", 372).attr("y", 140).style("font-size", "12px").style("font-style", "italic").text("fix");
  aSensor.append("path").attr("d", "M268,210 V266").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", url("ink"));
  aSensor.append("text").attr("class", "viz-text").attr("x", 276).attr("y", 244).style("font-size", "12px").style("font-style", "italic").text("passes");

  const bypass = dia.append("g");
  bypass.append("path").attr("d", "M300,100 C330,130 186,150 184,190 C182,230 220,250 228,266").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("stroke-dasharray", "6 5").attr("marker-end", url("ink"));
  bypass.append("text").attr("class", "viz-text halo").attr("x", 176).attr("y", 214).attr("text-anchor", "end").style("font-size", "12px").style("font-style", "italic").text("straight through");

  /* ---------- task grid ---------- */
  svg.append("text").attr("class", "viz-label").attr("x", GX).attr("y", 30).style("font-size", "12px").text("24 tasks, one cell each");
  const cells = svg
    .append("g")
    .selectAll("g")
    .data(TASKS)
    .join("g")
    .attr("transform", (d) => `translate(${GX + (d.i % COLS) * (CELL + GAP)},${GY + Math.floor(d.i / COLS) * (CELL + GAP)})`);
  cells.append("rect").attr("class", "cell").attr("width", CELL).attr("height", CELL).attr("stroke", C.ink).attr("stroke-width", 2).attr("fill", C.white);
  cells.append("text").attr("class", "viz-mono").attr("x", 5).attr("y", 13).style("font-size", "10.5px").attr("opacity", 0.7).text((d) => d.i + 1);
  cells.append("text").attr("class", "mark viz-label").attr("x", CELL / 2).attr("y", CELL / 2 + 9).attr("text-anchor", "middle").style("font-size", "22px");
  cells.append("text").attr("class", "rep viz-label").attr("x", CELL - 5).attr("y", CELL - 6).attr("text-anchor", "end").style("font-size", "15px");
  cells.append("title");

  /* ---------- legend ---------- */
  const leg = svg.append("g").attr("transform", `translate(${GX},${GY + 3 * CELL + 2 * GAP + 32})`);
  const item = (x, y, fill, mark, text) => {
    leg.append("rect").attr("x", x).attr("y", y - 13).attr("width", 18).attr("height", 18).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
    leg.append("text").attr("class", "viz-label").attr("x", x + 9).attr("y", y + 1).attr("text-anchor", "middle").style("font-size", "11px").text(mark);
    leg.append("text").attr("class", "viz-text").attr("x", x + 26).attr("y", y).style("font-size", "12.5px").text(text);
  };
  item(0, 0, C.mint, "✓", "right first time");
  item(250, 0, C.banana, "!", "mistake caught by a sensor, fixed");
  item(0, 26, C.rose, "✕", "mistake reached the reviewer");
  item(250, 26, C.white, "↻", "same mistake as an earlier task");

  function render(value) {
    const mode = MODES.find((m) => m.value === value);
    const res = outcomes(mode);
    const T = reducedMotion ? 0 : 320;
    cells.data(res);
    cells
      .select(".cell")
      .transition("mode")
      .delay((d) => (reducedMotion ? 0 : d.i * 22))
      .duration(T)
      .attr("fill", (d) => FILL[d.state]);
    cells
      .select(".mark")
      .text((d) => MARK[d.state])
      .style("fill", (d) => (d.state === "escaped" ? C.white : C.ink));
    cells
      .select(".rep")
      .text((d) => (d.repeat ? "↻" : ""))
      .style("fill", (d) => (d.state === "escaped" ? C.white : C.ink));
    cells.select("title").text((d) => {
      const t = TYPES[d.t];
      if (d.state === "right") return `Task ${d.i + 1}: right first time`;
      if (d.state === "fixed") return `Task ${d.i + 1}: ${t.what}; ${t.sensor} caught it and the agent fixed it${d.repeat ? " (a repeat)" : ""}`;
      return `Task ${d.i + 1}: ${t.what}; nobody caught it before review${d.repeat ? " (a repeat)" : ""}`;
    });

    gGuide.attr("opacity", mode.guides ? 1 : 0.22);
    aGuide.attr("opacity", mode.guides ? 1 : 0.15);
    gSensor.attr("opacity", mode.sensors ? 1 : 0.22);
    aSensor.attr("opacity", mode.sensors ? 1 : 0.12);
    bypass.attr("opacity", mode.sensors ? 0 : 1);

    const n = (s) => res.filter((d) => d.state === s).length;
    const reps = res.filter((d) => d.repeat).length;
    counts.innerHTML = `
      <div class="hx-counts">
        <div><span class="hx-count-sw" style="background:${C.mint}"></span><b>${n("right")}</b> right first time</div>
        <div><span class="hx-count-sw" style="background:${C.banana}"></span><b>${n("fixed")}</b> caught and fixed by the agent</div>
        <div><span class="hx-count-sw" style="background:${C.rose}"></span><b>${n("escaped")}</b> reached the reviewer</div>
        <div><span class="hx-count-sw hx-count-sw--rep">↻</span><b>${reps}</b> repeats of an earlier mistake</div>
      </div>
      <p class="hx-counts-note">${VERDICT[value]}</p>`;
  }

  buttons(document.querySelector("#loop-controls"), {
    options: MODES.map(({ value, label }) => ({ value, label })),
    value: "none",
    onChange: render,
  });
  render("none");
}
