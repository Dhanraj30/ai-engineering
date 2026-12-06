// Clickable three-layer AI engineering stack: what lives in each layer and who works there.
import { d3, svgIn, C, buttons } from "../shared/js/viz.js";
import { slabGeom } from "./iso.js";

const LAYERS = [
  {
    key: "app",
    name: "Application development",
    short: "Application",
    fill: C.banana,
    lives: ["Prompts", "Context construction (RAG)", "Agents", "Evaluation", "UI/UX", "Guardrails", "User feedback"],
    who: ["AI engineers", "FDEs"],
    note: "Where most AI engineering happens: adapting a model you didn't train to a task you care about.",
  },
  {
    key: "model",
    name: "Model development",
    short: "Model",
    fill: C.magenta,
    lives: ["Modeling and training", "Finetuning", "Dataset engineering", "Inference optimization"],
    who: ["ML engineers", "Researchers"],
    note: "Changing the model itself: its weights, its training data, or how efficiently it runs.",
  },
  {
    key: "infra",
    name: "Infrastructure",
    short: "Infrastructure",
    fill: C.peach,
    lives: ["Model serving", "Compute (GPUs)", "Data storage", "Monitoring"],
    who: ["Platform engineers", "Infra engineers"],
    note: "The machinery underneath: hardware, serving, storage and the dashboards that watch them.",
  },
];

const ROLES = [
  { label: "AI engineer", layer: 0, who: "AI engineers" },
  { label: "FDE", layer: 0, who: "FDEs" },
  { label: "ML engineer", layer: 1, who: "ML engineers" },
  { label: "Researcher", layer: 1, who: "Researchers" },
  { label: "Platform / infra", layer: 2, who: "Platform engineers" },
];

export function mountStack() {
  const root = document.querySelector("#stack-viz");
  root.innerHTML = `<div class="stk"><div class="stk-svg"></div><div class="stk-panel" aria-live="polite"></div></div>`;
  const panel = root.querySelector(".stk-panel");
  const W = 560;
  const H = 430;
  const svg = svgIn(root.querySelector(".stk-svg"), W, H, { label: "The three layers of the AI engineering stack. Click a layer." });
  const CX = 270;
  const A = 215;
  const B = 58;
  const T = 22;
  const CYS = [108, 218, 328];
  LAYERS.forEach((l, i) => (l.g = slabGeom(CX, CYS[i], A, B, T)));

  const slabs = svg
    .selectAll("g.slab")
    .data([...LAYERS].reverse())
    .join("g")
    .attr("class", "slab")
    .style("cursor", "pointer")
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", (d) => `${d.name} layer`)
    .on("click", (e, d) => select(LAYERS.indexOf(d)))
    .on("keydown", (e, d) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        select(LAYERS.indexOf(d));
      }
    });
  slabs.append("path").attr("d", (d) => d.g.side).attr("fill", C.ink);
  slabs.append("path").attr("class", "top").attr("d", (d) => d.g.top).attr("fill", (d) => d.fill).attr("stroke", C.ink).attr("stroke-width", 3).attr("stroke-linejoin", "round");
  slabs.append("text").attr("class", "viz-label").attr("x", CX).attr("y", (d) => d.g.R[1] + 6).attr("text-anchor", "middle").style("font-size", "17px").text((d) => d.short);
  slabs.append("text").attr("class", "viz-mono").attr("x", CX).attr("y", (d) => d.g.R[1] + 26).attr("text-anchor", "middle").style("font-size", "11px").attr("opacity", 0.75).text((d) => `${d.lives.length} components`);

  // "you are here" marker for the application layer
  const here = svg.append("g").attr("transform", `translate(${CX},22)`);
  here.append("text").attr("class", "viz-label").attr("text-anchor", "middle").style("font-size", "11px").text("▼ most AI engineering happens here");

  let sel = 0;
  let roleWho = null;

  function select(i, who = null) {
    sel = i;
    roleWho = who;
    roleBtns.set(who ? ROLES.find((r) => r.who === who)?.label : null);
    slabs
      .transition("sel")
      .duration(350)
      .ease(d3.easeCubicOut)
      .attr("transform", (d) => (LAYERS.indexOf(d) === i ? "translate(-14,-8)" : "translate(0,0)"))
      .style("opacity", (d) => (LAYERS.indexOf(d) === i ? 1 : 0.55));
    slabs.select(".top").attr("stroke-width", (d) => (LAYERS.indexOf(d) === i ? 4 : 3));
    const L = LAYERS[i];
    panel.innerHTML = `
      <div class="stk-head"><span class="stk-swatch" style="background:${L.fill}"></span><h3>${L.name}</h3></div>
      <p class="stk-note">${L.note}</p>
      <div class="stk-sec">What lives here</div>
      <div class="stk-chips">${L.lives.map((x) => `<span class="stk-chip">${x}</span>`).join("")}</div>
      <div class="stk-sec">Who works here</div>
      <div class="stk-chips">${L.who.map((x) => `<span class="stk-chip stk-who${x === roleWho ? " is-hl" : ""}">${x}</span>`).join("")}</div>`;
    panel.classList.remove("is-in");
    void panel.offsetWidth;
    panel.classList.add("is-in");
  }

  const roleBtns = buttons(document.querySelector("#stack-controls"), {
    label: "Or pick a role",
    options: ROLES.map((r) => ({ label: r.label, value: r.label })),
    value: null,
    small: true,
    onChange: (v) => {
      const r = ROLES.find((x) => x.label === v);
      select(r.layer, r.who);
    },
  });

  select(0);
}
