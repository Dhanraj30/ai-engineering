// The adaptation ladder: four rungs, each changing something different about the
// system and each costing more than the one below. The gate between rungs is
// the eval set. Meters are ordinal (1–4 of 4), deliberately not to scale.
import { svgIn, C, buttons } from "../shared/js/viz.js";

const RUNGS = [
  {
    name: "Prompting",
    chip: "chip--in",
    color: C.peach,
    change: "the instructions",
    desc: "Write and refine the prompt: the task description, examples and output format. No weights change, and every edit is cheap to try and easy to undo.",
    adds: "A prompt to version and an eval set to run it against.",
  },
  {
    name: "Context / RAG",
    chip: "chip--sky",
    color: C.cyan,
    change: "what the model sees",
    desc: "Fetch relevant information at query time and put it in the prompt, so the model answers from your up-to-date data instead of only its training memory.",
    adds: "A retrieval step on every request, and an index to build and keep fresh.",
  },
  {
    name: "Tools / agents",
    chip: "chip--hidden",
    color: C.magenta,
    change: "what the model can do",
    desc: "Let the model call tools (search, code, APIs) and take several steps towards a goal.",
    adds: "More model calls per task, more ways to fail, and the security questions at the end of this article.",
  },
  {
    name: "Finetuning",
    chip: "chip--out",
    color: C.banana,
    change: "the weights",
    desc: "Train the model further on your own examples, so the behaviour lives in the weights rather than in the prompt.",
    adds: "Training data, training runs, and a model to re-evaluate whenever anything upstream changes.",
  },
];
const METERS = ["Cost", "Latency", "Maintenance"];

export function mountLadder() {
  const root = document.querySelector("#ladder-viz");
  root.classList.add("ladder");
  root.innerHTML = `<div class="ladder-art"></div><div class="ladder-card" aria-live="polite"></div>`;
  const card = root.querySelector(".ladder-card");

  const W = 400;
  const H = 470;
  const svg = svgIn(root.querySelector(".ladder-art"), W, H, {
    label: "A ladder of four rungs: prompting, context or RAG, tools or agents, finetuning. An eval gate sits between each pair of rungs.",
  });
  const railL = 70;
  const railR = 260;
  const y = (i) => 410 - i * 108; // rung centre, bottom = 0
  const plankH = 46;

  // "costs more" arrow up the left side
  svg.append("defs").append("marker").attr("id", "ladder-up").attr("viewBox", "0 0 10 10").attr("refX", 5).attr("refY", 5).attr("markerWidth", 7).attr("markerHeight", 7).attr("orient", "auto").append("path").attr("d", "M0,0L10,5L0,10z").attr("fill", C.ink);
  svg.append("path").attr("d", `M28,${y(0) + 20} V${y(3) - 30}`).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", "url(#ladder-up)");
  svg
    .append("text")
    .attr("class", "viz-label")
    .attr("transform", `translate(18,${(y(0) + y(3)) / 2}) rotate(-90)`)
    .attr("text-anchor", "middle")
    .style("font-size", "12px")
    .text("more cost · latency · upkeep");

  // rails
  [railL, railR].forEach((x) => svg.append("line").attr("x1", x).attr("x2", x).attr("y1", y(3) - 50).attr("y2", y(0) + 50).attr("stroke", C.ink).attr("stroke-width", 6).attr("stroke-linecap", "square"));

  // eval gates between rungs
  const gates = svg
    .append("g")
    .selectAll("g")
    .data([0, 1, 2])
    .join("g")
    .attr("transform", (i) => `translate(${(railL + railR) / 2},${(y(i) + y(i + 1)) / 2})`);
  gates.append("line").attr("x1", -(railR - railL) / 2).attr("x2", (railR - railL) / 2).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-dasharray", "5 4");
  gates.append("rect").attr("class", "gate-box").attr("x", -64).attr("y", -12).attr("width", 128).attr("height", 24).attr("stroke", C.ink).attr("stroke-width", 1.5);
  gates.append("text").attr("class", "gate-text viz-label").attr("text-anchor", "middle").attr("y", 4).style("font-size", "11px");

  // rungs
  const rungs = svg
    .append("g")
    .selectAll("g")
    .data(RUNGS)
    .join("g")
    .attr("class", "ladder-rung")
    .attr("transform", (d, i) => `translate(0,${y(i)})`)
    .style("cursor", "pointer")
    .on("click", (e, d) => select(RUNGS.indexOf(d), true));
  rungs.append("rect").attr("class", "plank").attr("x", railL - 10).attr("y", -plankH / 2).attr("width", railR - railL + 20).attr("height", plankH).attr("fill", (d) => d.color).attr("stroke", C.ink);
  rungs.append("text").attr("class", "viz-label").attr("x", (railL + railR) / 2).attr("y", 5).attr("text-anchor", "middle").style("font-size", "14px").text((d) => d.name);
  rungs.append("text").attr("class", "viz-text").attr("x", railR + 20).attr("y", -4).style("font-size", "12px").style("opacity", 0.7).text("changes");
  rungs.append("text").attr("class", "viz-text").attr("x", railR + 20).attr("y", 13).style("font-size", "13px").style("font-weight", 700).text((d) => d.change.replace("what the model ", "what it "));

  let current = 0;
  function select(i, fromSvg = false) {
    current = i;
    if (fromSvg) group.set(i);
    rungs.style("opacity", (d, j) => (j <= i ? 1 : 0.55));
    rungs.select(".plank").attr("stroke", (d, j) => (j === i ? C.orange : C.ink)).attr("stroke-width", (d, j) => (j === i ? 5 : 2.5));
    gates.select(".gate-box").attr("fill", (g) => (g < i ? C.ink : C.white));
    gates
      .select(".gate-text")
      .style("fill", (g) => (g < i ? C.white : C.ink))
      .text((g) => (g < i ? "eval: climb ↑" : "eval gate"));
    gates.style("opacity", (g) => (g <= i ? 1 : 0.55));

    const r = RUNGS[i];
    const pips = (n) => Array.from({ length: 4 }, (_, k) => `<i class="${k < n ? "on" : ""}"></i>`).join("");
    card.innerHTML = `
      <p class="ladder-step">Rung ${i + 1} of 4</p>
      <h3><span class="chip ${r.chip}">${r.name}</span></h3>
      <p class="ladder-change">You change <b>${r.change}</b>.</p>
      <p>${r.desc}</p>
      <p class="ladder-adds"><b>New things to run and maintain:</b> ${r.adds}</p>
      <div class="ladder-meters">${METERS.map((m) => `<div class="ladder-meter"><span>${m}</span><span class="pips" aria-label="${i + 1} of 4">${pips(i + 1)}</span></div>`).join("")}</div>
      <p class="ladder-gate">${
        i === 0
          ? "Start here. If your eval set says the prompt is good enough, stop climbing."
          : `You are here because the eval set showed rung ${i} wasn't enough on its own. The rungs below still apply: a finetuned agent still needs a good prompt.`
      }</p>`;
  }

  const group = buttons(document.querySelector("#ladder-controls"), {
    options: RUNGS.map((r, i) => ({ label: `${i + 1} · ${r.name}`, value: i })),
    value: 0,
    onChange: (v) => select(v),
  });
  select(current);
}
