// Two serving-level figures.
//  - mountBatching: one hand-built trace of twelve requests through a 4-slot GPU
//    under static, dynamic and continuous batching (a Gantt of the slots, each
//    request's queue wait and service, and the summary numbers).
//  - mountDisagg: three users streaming when a long prefill arrives, on one
//    shared pool versus separate prefill and decode pools.
import { d3, svgIn, C, buttons, button, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { hatchPattern, arrowMarker } from "./util.js";

/* ================= Static vs dynamic vs continuous ================= */
// Hand-built trace: [name, arrival step, output length in decode steps].
const TRACE = [
  ["A", 0, 8],
  ["B", 1, 3],
  ["C", 2, 12],
  ["D", 7, 4],
  ["E", 8, 6],
  ["F", 9, 2],
  ["G", 10, 9],
  ["H", 11, 3],
  ["I", 13, 5],
  ["J", 14, 7],
  ["K", 15, 2],
  ["L", 16, 4],
].map(([name, arrive, len], i) => ({ i, name, arrive, len }));
const SLOTS = 4;
const WINDOW = 2; // dynamic batching: fire after this many steps even if not full

const RCOL = [C.magenta, C.sky, C.orange, C.violet, C.mint, C.coral, C.cyan, C.banana, C.pink, C.aqua, C.salmon, C.mist];
const DARKR = new Set([C.sky, C.violet, C.aqua]);

// Each policy returns, per request: { start, end, slot, held } (held = when its slot is released).
function runStatic() {
  const out = [];
  let free = 0;
  for (let i = 0; i < TRACE.length; i += SLOTS) {
    const b = TRACE.slice(i, i + SLOTS);
    const start = Math.max(free, b[b.length - 1].arrive);
    const end = start + d3.max(b, (r) => r.len);
    b.forEach((r, s) => (out[r.i] = { start, end: start + r.len, slot: s, held: end }));
    free = end;
  }
  return out;
}
function runDynamic() {
  const out = [];
  let free = 0;
  let i = 0;
  while (i < TRACE.length) {
    const oldest = TRACE[i].arrive;
    const fourth = TRACE[i + SLOTS - 1]?.arrive ?? Infinity;
    const start = Math.max(free, Math.min(oldest + WINDOW, fourth));
    const b = TRACE.slice(i, i + SLOTS).filter((r) => r.arrive <= start);
    const end = start + d3.max(b, (r) => r.len);
    b.forEach((r, s) => (out[r.i] = { start, end: start + r.len, slot: s, held: end }));
    free = end;
    i += b.length;
  }
  return out;
}
function runContinuous() {
  const out = [];
  const slots = new Array(SLOTS).fill(-1); // step at which the slot frees
  const queue = [...TRACE];
  for (let t = 0; queue.length; t++) {
    for (let s = 0; s < SLOTS; s++) {
      if (slots[s] <= t && queue.length && queue[0].arrive <= t) {
        const r = queue.shift();
        slots[s] = t + r.len;
        out[r.i] = { start: t, end: t + r.len, slot: s, held: t + r.len };
      }
    }
  }
  return out;
}
const POLICIES = {
  static: { label: "Static", run: runStatic(), note: "wait for 4 requests, run them until all finish" },
  dynamic: { label: "Dynamic", run: runDynamic(), note: `fire when 4 are waiting or the oldest has waited ${WINDOW} steps; run until all finish` },
  continuous: { label: "Continuous", run: runContinuous(), note: "at every decode step, finished sequences leave and waiting ones join" },
};
function stats(run) {
  const wait = d3.mean(TRACE, (r) => run[r.i].start - r.arrive);
  const lat = d3.mean(TRACE, (r) => run[r.i].end - r.arrive);
  const done = d3.max(run, (d) => d.end);
  const idle = d3.sum(run, (d) => d.held - d.end);
  return { wait, lat, done, idle };
}
Object.values(POLICIES).forEach((p) => (p.stats = stats(p.run)));

export function mountBatching() {
  const W = 1100;
  const H = 600;
  const svg = svgIn("#batching-viz", W, H, { label: "Twelve requests through a four-slot GPU under static, dynamic and continuous batching" });
  const idleHatch = hatchPattern(svg, "bt-hatch", { bg: C.white, line: C.stone, width: 3 });
  const x = d3.scaleLinear().domain([0, 36]).range([110, 1070]);
  let policy = "static";

  /* ---- GPU slots ---- */
  const gy = 50;
  const rowH = 24;
  const rowP = 30;
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 26).text("GPU · 4 slots");
  const note = svg.append("text").attr("class", "viz-text").attr("x", 1070).attr("y", 26).attr("text-anchor", "end").style("font-size", "13px").style("font-style", "italic");
  d3.range(SLOTS).forEach((s) => {
    svg.append("text").attr("class", "viz-mono").attr("x", 96).attr("y", gy + s * rowP + rowH / 2 + 4).attr("text-anchor", "end").style("font-size", "12px").text(`slot ${s + 1}`);
    svg.append("rect").attr("x", x(0)).attr("y", gy + s * rowP).attr("width", x(36) - x(0)).attr("height", rowH).attr("fill", C.paper).attr("stroke", C.stone);
  });
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${gy + SLOTS * rowP})`).call(d3.axisBottom(x).ticks(12));
  const idleG = svg.append("g");
  const slotG = svg.append("g");

  /* ---- per-request rows ---- */
  const ry = 232;
  const rp = 19;
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", ry - 16).text("each request: queue wait, then service");
  const reqG = svg
    .append("g")
    .selectAll("g")
    .data(TRACE)
    .join("g")
    .attr("transform", (r) => `translate(0,${ry + r.i * rp})`);
  reqG
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", 96)
    .attr("y", 10)
    .attr("text-anchor", "end")
    .style("font-size", "12px")
    .text((r) => r.name);
  reqG
    .append("path")
    .attr("d", (r) => `M${x(r.arrive)},-1 l-5,-6 h10 z`)
    .attr("fill", C.ink);
  const waitL = reqG.append("line").attr("x1", (r) => x(r.arrive)).attr("y1", 6).attr("y2", 6).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "4 3");
  const svcR = reqG.append("rect").attr("y", 0).attr("height", 12).attr("fill", (r) => RCOL[r.i]).attr("stroke", C.ink).attr("stroke-width", 1.2);
  const latT = reqG.append("text").attr("class", "viz-mono").attr("y", 10).style("font-size", "11px");
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${ry + TRACE.length * rp})`).call(d3.axisBottom(x).ticks(12));
  svg.append("text").attr("class", "viz-label").attr("x", 1070).attr("y", ry + TRACE.length * rp + 36).attr("text-anchor", "end").text("time (decode steps)");
  // legend
  const lg = svg.append("g").attr("transform", `translate(420,${ry - 26})`);
  lg.append("path").attr("d", "M5,10 l-5,-6 h10 z").attr("fill", C.ink);
  lg.append("text").attr("class", "viz-text").attr("x", 16).attr("y", 10).style("font-size", "12px").text("arrives");
  lg.append("line").attr("x1", 80).attr("x2", 110).attr("y1", 6).attr("y2", 6).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "4 3");
  lg.append("text").attr("class", "viz-text").attr("x", 116).attr("y", 10).style("font-size", "12px").text("waiting in the queue");
  lg.append("rect").attr("x", 250).attr("y", 0).attr("width", 26).attr("height", 12).attr("fill", C.magenta).attr("stroke", C.ink);
  lg.append("text").attr("class", "viz-text").attr("x", 282).attr("y", 10).style("font-size", "12px").text("generating");
  lg.append("rect").attr("x", 364).attr("y", 0).attr("width", 26).attr("height", 12).attr("fill", idleHatch).attr("stroke", C.ink);
  lg.append("text").attr("class", "viz-text").attr("x", 396).attr("y", 10).style("font-size", "12px").text("slot held, doing nothing");

  /* ---- summary: every policy side by side ---- */
  const my = 518;
  const METRICS = [
    { k: "wait", label: "mean queue wait", f: (v) => `${v.toFixed(1)} steps` },
    { k: "lat", label: "mean latency", f: (v) => `${v.toFixed(1)} steps` },
    { k: "done", label: "all done at", f: (v) => `step ${v}` },
    { k: "idle", label: "idle slot-steps", f: (v) => `${v}` },
  ];
  const mGroups = METRICS.map((m, gi) => {
    const g = svg.append("g").attr("transform", `translate(${20 + gi * 270},${my})`);
    g.append("text").attr("class", "viz-label").attr("y", 0).style("font-size", "11px").text(m.label);
    const max = d3.max(Object.values(POLICIES), (p) => p.stats[m.k]) || 1;
    const rows = Object.entries(POLICIES).map(([key, p], j) => {
      const yy = 12 + j * 22;
      g.append("text").attr("class", "viz-text").attr("x", 0).attr("y", yy + 12).style("font-size", "12px").text(p.label.toLowerCase());
      const bar = g.append("rect").attr("x", 80).attr("y", yy + 2).attr("height", 13).attr("width", Math.max(2, (p.stats[m.k] / max) * 100)).attr("stroke", C.ink).attr("stroke-width", 1.2);
      const val = g.append("text").attr("class", "viz-mono").attr("x", 86 + Math.max(2, (p.stats[m.k] / max) * 100)).attr("y", yy + 13).style("font-size", "11.5px").text(m.f(p.stats[m.k]));
      return { key, bar, val };
    });
    return rows;
  });

  function draw(dur = 700) {
    const run = POLICIES[policy].run;
    note.text(POLICIES[policy].note);
    const bars = slotG
      .selectAll("g")
      .data(TRACE, (r) => r.name)
      .join((enter) => {
        const g = enter.append("g").attr("transform", (r) => `translate(${x(run[r.i].start)},${gy + run[r.i].slot * rowP})`);
        g.append("rect").attr("height", rowH).attr("fill", (r) => RCOL[r.i]).attr("stroke", C.ink).attr("stroke-width", 1.5);
        g.append("text")
          .attr("class", "viz-label")
          .attr("x", 6)
          .attr("y", rowH / 2 + 4)
          .style("font-size", "11px")
          .style("fill", (r) => (DARKR.has(RCOL[r.i]) ? C.white : C.ink))
          .text((r) => r.name);
        return g;
      });
    bars
      .transition()
      .duration(dur)
      .attr("transform", (r) => `translate(${x(run[r.i].start)},${gy + run[r.i].slot * rowP})`);
    bars
      .select("rect")
      .transition()
      .duration(dur)
      .attr("width", (r) => x(run[r.i].end) - x(run[r.i].start));
    idleG
      .selectAll("rect")
      .data(TRACE, (r) => r.name)
      .join("rect")
      .attr("height", rowH)
      .attr("fill", idleHatch)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", "3 2")
      .transition()
      .duration(dur)
      .attr("x", (r) => x(run[r.i].end))
      .attr("y", (r) => gy + run[r.i].slot * rowP)
      .attr("width", (r) => x(run[r.i].held) - x(run[r.i].end))
      .style("opacity", (r) => (run[r.i].held > run[r.i].end ? 1 : 0));

    waitL.transition().duration(dur).attr("x2", (r) => x(run[r.i].start));
    svcR
      .transition()
      .duration(dur)
      .attr("x", (r) => x(run[r.i].start))
      .attr("width", (r) => x(run[r.i].end) - x(run[r.i].start));
    latT
      .transition()
      .duration(dur)
      .attr("x", (r) => x(run[r.i].end) + 6)
      .text((r) => `${run[r.i].end - r.arrive}`);

    mGroups.forEach((rows) =>
      rows.forEach(({ key, bar, val }) => {
        bar.attr("fill", key === policy ? C.orange : C.stone);
        val.style("font-weight", key === policy ? 700 : 400);
      })
    );
  }

  buttons(document.querySelector("#batching-controls"), {
    label: "Batching policy",
    value: policy,
    options: Object.entries(POLICIES).map(([value, p]) => ({ value, label: p.label })),
    onChange: (v) => ((policy = v), draw()),
  });
  draw(0);
}

/* ================= Prefill–decode disaggregation ================= */
const TPOT = 0.05; // s between tokens (illustrative)
const ARRIVE = 0.5; // the long prompt arrives
const PREFILL = 0.6; // and takes this long to prefill (illustrative)
const HANDOFF = 0.05; // KV-cache transfer between pools (illustrative)
const T_END = 2.0;

function schedule(mode) {
  const pEnd = ARRIVE + PREFILL;
  const users = [0.0, 0.017, 0.034].map((off) => {
    const ticks = [];
    for (let t = off + TPOT; t <= T_END; t += TPOT) {
      if (mode === "shared" && t > ARRIVE && t < pEnd) continue; // frozen behind the prefill
      ticks.push(t);
    }
    return ticks;
  });
  const first = mode === "shared" ? pEnd : pEnd + HANDOFF;
  const newTicks = d3.range(first, T_END + 1e-9, TPOT);
  return { users, newTicks, pEnd, first };
}

export function mountDisagg() {
  const W = 1000;
  const H = 440;
  const svg = svgIn("#disagg-viz", W, H, { label: "Decode streams on a shared pool versus separate prefill and decode pools" });
  const arrow = arrowMarker(svg, "dg-arrow", C.ink, 6);
  const x = d3.scaleLinear().domain([0, T_END]).range([190, 970]);
  let mode = "shared";

  const LANES = ["user 1", "user 2", "user 3", "new request"];
  const LAYOUT = {
    shared: {
      boxA: [20, 54, 960, 196],
      boxB: [20, 54, 960, 196],
      labA: "one GPU pool: prefill and decode share it",
      labB: "",
      lanes: [86, 122, 158, 210],
      pre: 210,
      axis: 262,
    },
    separate: {
      boxA: [20, 34, 960, 56],
      boxB: [20, 106, 960, 162],
      labA: "prefill pool",
      labB: "decode pool",
      lanes: [140, 172, 204, 242],
      pre: 66,
      axis: 282,
    },
  };

  const boxA = svg.append("rect").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
  const boxB = svg.append("rect").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
  const labA = svg.append("text").attr("class", "viz-label").style("font-size", "11px");
  const labB = svg.append("text").attr("class", "viz-label").style("font-size", "11px");
  const stall = svg.append("rect").attr("fill", C.rose).attr("opacity", 0);
  const stallT = svg.append("text").attr("class", "viz-label halo").attr("text-anchor", "middle").style("fill", C.rose).style("font-size", "11px");
  const laneT = LANES.map(() => svg.append("text").attr("class", "viz-mono").attr("x", 176).attr("text-anchor", "end").style("font-size", "12px"));
  const laneL = LANES.map(() => svg.append("line").attr("x1", x(0)).attr("x2", x(T_END)).attr("stroke", C.stone).attr("stroke-width", 1.5));
  const preR = svg.append("rect").attr("height", 22).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2);
  const preT = svg.append("text").attr("class", "viz-label").attr("text-anchor", "middle").style("font-size", "11px").text("prefill: long prompt");
  const preLane = svg.append("text").attr("class", "viz-mono").attr("x", 176).attr("text-anchor", "end").style("font-size", "12px");
  const hand = svg.append("path").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "5 4").attr("marker-end", arrow);
  const handT = svg.append("text").attr("class", "viz-text halo").style("font-size", "12px").style("font-weight", 700).text("→ KV cache handed to the decode pool");
  const tickG = svg.append("g");
  const axisG = svg.append("g").attr("class", "axis");
  const cursor = svg.append("line").attr("stroke", C.orange).attr("stroke-width", 2.5).style("opacity", 0);
  const readA = svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 362).style("font-size", "14px");
  const readB = svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 390).style("font-size", "14px");
  const readC = svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 418).style("font-size", "13px").style("font-style", "italic");

  const MS = 2200; // animation ms per simulated second
  function draw(animate) {
    const L = LAYOUT[mode];
    const s = schedule(mode);
    const dur = animate && !reducedMotion ? 600 : 0;
    const setBox = (r, b) => r.transition().duration(dur).attr("x", b[0]).attr("y", b[1]).attr("width", b[2]).attr("height", b[3]);
    setBox(boxA, L.boxA);
    setBox(boxB, L.boxB);
    boxB.transition("o").duration(dur).style("opacity", mode === "shared" ? 0 : 1);
    labA.transition().duration(dur).attr("x", L.boxA[0] + 10).attr("y", L.boxA[1] + 17);
    labA.text(L.labA);
    labB.transition().duration(dur).attr("x", L.boxB[0] + 10).attr("y", L.boxB[1] + 17);
    labB.text(L.labB);

    LANES.forEach((n, i) => {
      laneT[i].text(n).transition().duration(dur).attr("y", L.lanes[i] + 4);
      laneL[i].transition().duration(dur).attr("y1", L.lanes[i]).attr("y2", L.lanes[i]);
    });
    preLane.text(mode === "shared" ? "" : "new request").transition().duration(dur).attr("y", L.pre + 4);
    preR.transition().duration(dur).attr("x", x(ARRIVE)).attr("width", x(ARRIVE + PREFILL) - x(ARRIVE)).attr("y", L.pre - 11);
    preT.transition().duration(dur).attr("x", x(ARRIVE + PREFILL / 2)).attr("y", L.pre + 4);
    hand
      .transition()
      .duration(dur)
      .style("opacity", mode === "separate" ? 1 : 0)
      .attr("d", `M${x(s.pEnd)},${L.pre + 12} C${x(s.pEnd) + 20},${L.pre + 60} ${x(s.first) - 10},${L.lanes[3] - 60} ${x(s.first)},${L.lanes[3] - 12}`);
    handT
      .transition()
      .duration(dur)
      .style("opacity", mode === "separate" ? 1 : 0)
      .attr("x", x(s.pEnd) + 14)
      .attr("y", L.pre + 5);

    // stall band over users 1–3 while the prefill runs
    stall
      .transition()
      .duration(dur)
      .attr("x", x(ARRIVE))
      .attr("width", x(s.pEnd + TPOT) - x(ARRIVE))
      .attr("y", L.lanes[0] - 14)
      .attr("height", L.lanes[2] - L.lanes[0] + 28)
      .attr("opacity", mode === "shared" ? 0.14 : 0);
    stallT
      .raise() // above the lane lines and token marks it sits on
      .text(mode === "shared" ? "decode frozen during the prefill" : "")
      .transition()
      .duration(dur)
      .attr("x", x(ARRIVE + PREFILL / 2))
      .attr("y", L.lanes[1] + 4);

    const ticks = [...s.users.flatMap((u, i) => u.map((t) => ({ t, lane: i }))), ...s.newTicks.map((t) => ({ t, lane: 3 }))];
    const sel = tickG
      .selectAll("rect")
      .data(ticks)
      .join("rect")
      .attr("x", (d) => x(d.t) - 4)
      .attr("y", (d) => L.lanes[d.lane] - 9)
      .attr("width", 8)
      .attr("height", 18)
      .attr("fill", C.banana)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.2);
    axisG
      .attr("transform", `translate(0,${L.axis})`)
      .call(
        d3
          .axisBottom(x)
          .ticks(10)
          .tickFormat((v) => `${Math.round(v * 1000)} ms`)
      );
    cursor.attr("y1", 30).attr("y2", L.axis);

    if (animate && !reducedMotion) {
      sel.interrupt("in").style("opacity", 0).transition("in").delay((d) => d.t * MS).duration(120).style("opacity", 1);
      cursor
        .interrupt()
        .attr("x1", x(0))
        .attr("x2", x(0))
        .style("opacity", 1)
        .transition()
        .duration(T_END * MS)
        .ease(d3.easeLinear)
        .attr("x1", x(T_END))
        .attr("x2", x(T_END))
        .transition()
        .duration(300)
        .style("opacity", 0);
    } else {
      sel.interrupt("in").style("opacity", 1);
      cursor.interrupt().style("opacity", 0);
    }

    const gapMax = d3.max(s.users, (u) => d3.max(d3.pairs(u), ([a, b]) => b - a));
    const ms = (v) => `${Math.round(v * 1000)} ms`;
    readA.html(
      `Users 1–3, longest wait between two tokens: <tspan font-weight="700" fill="${mode === "shared" ? C.rose : C.good}">${ms(gapMax)}</tspan>`
    );
    readB.html(`New request, first token after its arrival (TTFT): <tspan font-weight="700">${ms(s.first - ARRIVE)}</tspan>${mode === "separate" ? " (prefill + KV handoff)" : ""}`);
    readC.text(
      mode === "shared"
        ? "One pool: a long prefill stalls every ongoing decode."
        : "Separate pools: decodes never wait for prefills; the KV cache moves between pools."
    );
  }

  const ctr = document.querySelector("#disagg-controls");
  buttons(ctr, {
    label: "Serving layout",
    value: mode,
    options: [
      { value: "shared", label: "One shared pool" },
      { value: "separate", label: "Separate prefill / decode pools" },
    ],
    onChange: (v) => ((mode = v), draw(true)),
  });
  button(ctr, "Replay", () => draw(true));
  draw(false);
  let played = false;
  whileVisible(
    svg.node(),
    () => {
      if (!played) draw(true);
      played = true;
    },
    () => {}
  );
}
