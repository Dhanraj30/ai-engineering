// Video frame budget. Clip length × frames sampled per second × tokens per
// frame must fit a context window. A naive system keeps frames in time order
// until the window is full and drops the rest. Six short events show what each
// sampling strategy misses. Every number here is illustrative.
import { d3, svgIn, C, slider, buttons, fmt } from "../shared/js/viz.js";
import { MOD, hatch } from "./util.js";

const W = 1000;
const H = 420;
const X0 = 60;
const X1 = 940;
const CONTEXT = 128000;
const RATES = [
  { fps: 1 / 20, label: "1 every 20 s" },
  { fps: 1 / 10, label: "1 every 10 s" },
  { fps: 1 / 5, label: "1 every 5 s" },
  { fps: 1 / 2, label: "1 every 2 s" },
  { fps: 1, label: "1 per second" },
  { fps: 2, label: "2 per second" },
];
const EVENTS = [
  { f: 0.07, d: 3, name: "chart on screen" },
  { f: 0.24, d: 6, name: "product demo" },
  { f: 0.41, d: 2, name: "error message" },
  { f: 0.57, d: 4, name: "whiteboard" },
  { f: 0.74, d: 2.5, name: "show of hands" },
  { f: 0.9, d: 5, name: "final slide" },
];

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function mountVideo() {
  const controls = document.querySelector("#video-controls");
  const actions = document.querySelector("#video-actions");
  const svg = svgIn("#video-viz", W, H, { label: "A video frame budget: sampled frames against a context window" });
  const hatchUrl = hatch(svg, "mm-vid-hatch", { bg: C.white, line: C.rose, width: 2 });

  let minutes = 10;
  let rateIdx = 2;
  let perFrame = 256;
  let scene = false;

  /* ---- filmstrip ---- */
  const SY = 52;
  const SH = 56;
  svg.append("text").attr("class", "viz-label").attr("x", X0).attr("y", 30).style("font-size", "13px").text("the clip, and the frames the model gets");
  svg.append("rect").attr("x", X0).attr("y", SY).attr("width", X1 - X0).attr("height", SH).attr("fill", C.ink);
  svg
    .append("g")
    .selectAll("rect")
    .data(d3.range(0, X1 - X0 - 6, 14))
    .join("rect")
    .attr("x", (d) => X0 + 4 + d)
    .attr("y", (d, i) => SY + 3)
    .attr("width", 7)
    .attr("height", 5)
    .attr("rx", 1)
    .attr("fill", C.paper)
    .attr("opacity", 0.8)
    .clone()
    .attr("y", SY + SH - 8);
  svg.append("rect").attr("x", X0).attr("y", SY + 11).attr("width", X1 - X0).attr("height", SH - 22).attr("fill", C.stone);
  const dropRect = svg.append("rect").attr("y", SY + 11).attr("height", SH - 22).attr("fill", hatchUrl);
  const frames = svg.append("g");
  const dropLabel = svg.append("text").attr("class", "viz-label halo").attr("y", SY + SH / 2 + 4).attr("text-anchor", "middle").style("font-size", "11.5px").style("fill", C.rose);
  const axisG = svg.append("g").attr("class", "axis").attr("transform", `translate(0,${SY + SH + 2})`);

  /* ---- events ---- */
  const EY = SY + SH + 40;
  const evG = svg
    .append("g")
    .selectAll("g")
    .data(EVENTS)
    .join("g");
  evG.append("rect").attr("y", EY).attr("height", 14).attr("rx", 2).attr("stroke", C.ink).attr("stroke-width", 1.5);
  evG.append("text").attr("class", "viz-text").attr("y", EY + 32).attr("text-anchor", "middle").style("font-size", "12.5px").style("font-weight", 600);

  /* ---- budget bar ---- */
  const BY = 236;
  const bx = d3.scaleLinear().domain([0, CONTEXT * 1.45]).range([X0, X1]);
  svg.append("text").attr("class", "viz-label").attr("x", X0).attr("y", BY - 12).style("font-size", "13px").text("tokens needed vs the context window");
  svg.append("rect").attr("x", X0).attr("y", BY).attr("width", X1 - X0).attr("height", 30).attr("fill", C.paper).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const barFit = svg.append("rect").attr("x", X0).attr("y", BY).attr("height", 30).attr("fill", MOD.video.fill).attr("stroke", C.ink).attr("stroke-width", 2);
  const barOver = svg.append("rect").attr("x", bx(CONTEXT)).attr("y", BY).attr("height", 30).attr("fill", hatchUrl).attr("stroke", C.rose).attr("stroke-width", 2);
  const cut = svg.append("path").attr("fill", C.white).attr("stroke", C.rose).attr("stroke-width", 2);
  svg.append("line").attr("x1", bx(CONTEXT)).attr("x2", bx(CONTEXT)).attr("y1", BY - 8).attr("y2", BY + 38).attr("stroke", C.ink).attr("stroke-width", 3);
  svg.append("text").attr("class", "viz-mono").attr("x", bx(CONTEXT)).attr("y", BY + 54).attr("text-anchor", "middle").style("font-size", "12.5px").text("context window: 128,000 tokens");
  const overT = svg.append("text").attr("class", "viz-mono halo").attr("x", X1).attr("y", BY - 12).attr("text-anchor", "end").style("font-size", "13px").style("font-weight", 600).style("fill", C.rose);

  /* ---- readouts ---- */
  const R1 = svg.append("text").attr("class", "viz-mono").attr("x", X0).attr("y", 330).style("font-size", "14.5px").style("font-weight", 600);
  const R2 = svg.append("text").attr("class", "viz-text").attr("x", X0).attr("y", 356).style("font-size", "14.5px");
  const R3 = svg.append("text").attr("class", "viz-text").attr("x", X0).attr("y", 382).style("font-size", "14.5px");
  const R4 = svg.append("text").attr("class", "viz-text").attr("x", X0).attr("y", 406).style("font-size", "13.5px").style("font-style", "italic");

  function draw() {
    const dur = minutes * 60;
    const fps = RATES[rateIdx].fps;
    const x = d3.scaleLinear().domain([0, dur]).range([X0, X1]);
    const ev = EVENTS.map((e) => ({ ...e, s: e.f * dur, e: e.f * dur + e.d }));

    // frames: uniform, plus one at each scene change when switched on
    const list = d3.range(Math.max(1, Math.floor(dur * fps))).map((k) => ({ t: (k + 0.5) / fps, kind: "uniform" }));
    if (scene) ev.forEach((e) => list.push({ t: e.s + 0.4, kind: "scene" }));
    list.sort((a, b) => a.t - b.t);
    const budgetFrames = Math.floor(CONTEXT / perFrame);
    list.forEach((f, i) => (f.kept = i < budgetFrames));
    const kept = list.filter((f) => f.kept);
    const n = list.length;
    const need = n * perFrame;
    const dropFrom = n > budgetFrames ? list[budgetFrames].t : null;

    // axis
    const step = dur <= 120 ? 15 : dur <= 600 ? 60 : dur <= 1800 ? 300 : 600;
    axisG.call(d3.axisBottom(x).tickValues(d3.range(0, dur + 1, step)).tickFormat(mmss).tickSizeOuter(0)).selectAll("text").style("font-size", "12px");

    // frame marks: rectangles when few, one line per pixel when many
    const marks = [];
    if (n <= 90) list.forEach((f) => marks.push({ x: x(f.t), kind: f.kind, kept: f.kept, w: 6 }));
    else {
      const seen = new Map();
      list.forEach((f) => {
        const px = Math.round(x(f.t));
        const k = `${px}-${f.kept}`;
        if (!seen.has(k) || f.kind === "scene") seen.set(k, { x: px, kind: f.kind, kept: f.kept, w: 1.2 });
      });
      marks.push(...seen.values());
    }
    frames
      .selectAll("rect")
      .data(marks)
      .join("rect")
      .attr("x", (m) => m.x - m.w / 2)
      .attr("y", SY + 13)
      .attr("width", (m) => (m.kind === "scene" ? Math.max(m.w, 4) : m.w))
      .attr("height", SH - 26)
      .attr("fill", (m) => (!m.kept ? C.rose : m.kind === "scene" ? C.orange : MOD.video.fill))
      .attr("stroke", (m) => (m.w > 2 ? C.ink : "none"))
      .attr("stroke-width", 1)
      .attr("opacity", (m) => (m.kept ? 1 : 0.35));
    if (dropFrom !== null) {
      dropRect.attr("x", x(dropFrom)).attr("width", X1 - x(dropFrom)).attr("opacity", 0.85);
      const long = X1 - x(dropFrom) > 230;
      const half = long ? 88 : 34;
      dropLabel.attr("x", Math.min((x(dropFrom) + X1) / 2, X1 - half)).text(long ? "dropped: context full" : "dropped");
    } else {
      dropRect.attr("width", 0).attr("opacity", 0);
      dropLabel.text("");
    }

    // events: seen if a kept frame lands inside them
    ev.forEach((e) => (e.seen = kept.some((f) => f.t >= e.s && f.t <= e.e)));
    evG.data(ev);
    evG.select("rect")
      .attr("x", (e) => x(e.s) - 1)
      .attr("width", (e) => Math.max(8, x(e.e) - x(e.s)))
      .attr("fill", (e) => (e.seen ? C.mint : C.salmon));
    evG.select("text")
      .attr("x", (e) => x(e.s) + 3)
      .text((e) => `${e.seen ? "✓" : "✗"} ${e.name}`);
    evG.each(function (e) {
      d3.select(this).select("rect").attr("stroke-dasharray", e.seen ? null : "3 2");
    });

    // budget bar
    const fitTok = Math.min(need, CONTEXT);
    barFit.transition("bar").duration(350).attr("width", Math.max(1, bx(fitTok) - X0));
    const overW = need > CONTEXT ? Math.min(bx(need), X1) - bx(CONTEXT) : 0;
    barOver.transition("bar").duration(350).attr("width", Math.max(0, overW)).attr("opacity", overW > 0 ? 1 : 0);
    if (bx(need) > X1) {
      cut.attr("d", `M${X1 - 22},${BY - 4} l6,8 l-6,8 l6,8 l-6,8 l6,6 h8 l-6,-6 l6,-8 l-6,-8 l6,-8 l-6,-8z`).attr("opacity", 1);
      overT.text(`needs ${(need / CONTEXT).toFixed(1)}× the window`);
    } else {
      cut.attr("opacity", 0);
      overT.text("");
    }

    const seenN = ev.filter((e) => e.seen).length;
    const sceneN = scene ? EVENTS.length : 0;
    R1.text(`${fmt.num(n)} frames${sceneN ? ` (${fmt.num(n - sceneN)} uniform + ${sceneN} at scene changes)` : ""} × ${fmt.num(perFrame)} tokens = ${fmt.num(need)} tokens`);
    if (need <= CONTEXT) R2.text(`Fits: ${need / CONTEXT < 0.01 ? "under 1" : Math.round((need / CONTEXT) * 100)}% of the window, with room left for the question, a transcript and the answer.`);
    else R2.text(`Over budget: only the first ${fmt.num(budgetFrames)} frames fit, so everything after ${mmss(dropFrom)} is dropped.`);
    R3.text(`Events the model can see: ${seenN} of ${EVENTS.length}.`);
    let hint;
    if (need > CONTEXT) hint = "Fix: sample fewer frames, spend fewer tokens per frame, or split the clip into chunks and summarise each.";
    else if (seenN < EVENTS.length) hint = scene ? "Some events still fall outside the kept frames." : "Short events fall between uniform samples: sample more densely, or add a frame at each scene change.";
    else hint = need > CONTEXT * 0.8 ? "Everything is seen, but the window is nearly full." : "Every event is seen, and the frames fit.";
    R4.text(hint);
  }

  slider(controls, {
    label: "Clip length",
    min: 1,
    max: 60,
    value: minutes,
    format: (v) => `${v} min`,
    onInput: (v) => {
      minutes = v;
      draw();
    },
  });
  slider(controls, {
    label: "Frames sampled",
    min: 0,
    max: RATES.length - 1,
    value: rateIdx,
    format: (v) => RATES[v].label,
    onInput: (v) => {
      rateIdx = v;
      draw();
    },
  });
  buttons(actions, {
    label: "Tokens per frame",
    small: true,
    options: [64, 256, 1024].map((v) => ({ label: fmt.num(v), value: v })),
    value: perFrame,
    onChange: (v) => {
      perFrame = v;
      draw();
    },
  });
  buttons(actions, {
    label: "Sampling",
    small: true,
    options: [
      { label: "uniform", value: false },
      { label: "uniform + scene changes", value: true },
    ],
    value: scene,
    onChange: (v) => {
      scene = v;
      draw();
    },
  });
  draw();
}
