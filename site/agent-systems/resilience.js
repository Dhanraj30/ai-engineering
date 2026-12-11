// Orchestration under failure: an agent needs one stock check from a tool that
// is already failing. Without guards the model just calls it again, forever.
// With guards: retries with exponential backoff + jitter, a circuit breaker
// (closed → open → half-open), a fallback, and per-task budgets. The run is
// simulated up front (pure function of the controls) and a playhead sweeps it.
import { d3, svgIn, C, buttons, button, slider, whileVisible, reducedMotion, rng } from "../shared/js/viz.js";
import { arrows } from "./util.js";

const W = 900;
const H = 430;
const WINDOW = 25; // seconds shown
const THINK = 1.2; // one model call
const CALL = 0.3; // one tool call
const MAX_IT = 8;
const MAX_TOK = 25000;
const DEADLINE = 20;
const ATTEMPTS = 3;
const COOL = 6;
const tok = (i) => 1500 + 400 * (i - 1); // the transcript grows every pass

/** Simulate one run. Returns events on a shared time axis. */
export function simulate({ guards, outage, n }) {
  const recover = outage === "short" ? 9 : Infinity;
  const healthy = (t) => t >= recover;
  const rand = rng(7);
  const iters = [];
  const calls = [];
  const waits = [];
  const fallbacks = [];
  const breaker = []; // {t0, t1, state}
  let bState = "closed";
  let bSince = 0;
  let fails = 0;
  let openUntil = 0;
  const setB = (s, t) => {
    if (s === bState) return;
    breaker.push({ t0: bSince, t1: t, state: bState });
    bState = s;
    bSince = t;
  };
  let t = 0;
  let tokens = 0;
  let lastOk = false;
  let end = null;

  for (let i = 1; ; i++) {
    if (guards) {
      if (i > MAX_IT) {
        end = { t, reason: "iterations" };
        break;
      }
      if (tokens + tok(i) > MAX_TOK) {
        end = { t, reason: "tokens" };
        break;
      }
      if (t + THINK > DEADLINE) {
        end = { t, reason: "deadline" };
        break;
      }
    } else if (t >= WINDOW) {
      end = { t: WINDOW, reason: "window" };
      break;
    }
    tokens += tok(i);
    iters.push({ i, t0: t, t1: t + THINK, tokens, final: lastOk });
    t += THINK;
    if (lastOk) {
      end = { t, reason: "success" };
      break;
    }
    if (!guards) {
      const ok = healthy(t);
      calls.push({ t, kind: ok ? "ok" : "fail" });
      t += CALL;
      lastOk = ok;
      continue;
    }
    // guarded call: breaker + retries with backoff and jitter
    for (let a = 1; a <= ATTEMPTS; a++) {
      if (bState === "open" && t >= openUntil) setB("half", openUntil);
      if (bState === "open") {
        calls.push({ t, kind: "short" });
        fallbacks.push(t);
        break;
      }
      const trial = bState === "half";
      if (healthy(t)) {
        calls.push({ t, kind: trial ? "trial-ok" : "ok" });
        t += CALL;
        fails = 0;
        if (trial) setB("closed", t);
        lastOk = true;
        break;
      }
      calls.push({ t, kind: trial ? "trial-fail" : "fail" });
      t += CALL;
      fails++;
      if (trial || fails >= n) {
        setB("open", t);
        openUntil = t + COOL;
        fallbacks.push(t);
        break;
      }
      if (a === ATTEMPTS) {
        fallbacks.push(t);
        break;
      }
      const base = 2 ** (a - 1);
      const d = base * (0.5 + 0.5 * rand()); // "equal jitter"
      waits.push({ t0: t, t1: t + d, d });
      t += d;
    }
  }
  breaker.push({ t0: bSince, t1: Math.max(end.t, bSince), state: bState });
  return { iters, calls, waits, fallbacks, breaker, end, recover, tokens };
}

export function mountResilience() {
  const svg = svgIn("#resil-viz", W, H, { label: "Retries, a circuit breaker, a fallback and budgets stop a loop on a failing tool" });
  const url = arrows(svg, "as-res", { ink: C.ink, hl: C.orange, bad: C.red }, 6);
  const logEl = document.querySelector("#resil-log");
  const X0 = 112;
  const X1 = 876;
  const x = d3.scaleLinear().domain([0, WINDOW]).range([X0, X1]);
  const ROW = { health: 250, calls: 292, breaker: 334, model: 374 };

  let opts = { guards: false, outage: "long", n: 3 };
  let sim = simulate(opts);
  let now = 0;

  /* ---------- schematic ---------- */
  const sch = svg.append("g");
  const edge = (d) => sch.append("path").attr("d", d).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", url("ink"));
  const eAgent = edge("M136,92 H172");
  const eOrch = edge("M326,92 H380");
  const eTool = edge("M462,92 H514");
  const eFall = edge("M420,104 V154");
  const box = (cx, cy, w, h, fill, t1, t2, mono = false) => {
    const g = sch.append("g").attr("transform", `translate(${cx},${cy})`);
    const r = g.append("rect").attr("x", -w / 2).attr("y", -h / 2).attr("width", w).attr("height", h).attr("rx", 3).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("text").attr("class", mono ? "viz-mono" : "viz-label").attr("text-anchor", "middle").attr("y", t2 ? -3 : 5).style("font-size", mono ? "13px" : "12px").style("font-weight", mono ? 600 : null).text(t1);
    const sub = g.append("text").attr("class", "viz-text").attr("text-anchor", "middle").attr("y", 14).style("font-size", "11px").text(t2 ?? "");
    return { g, r, sub };
  };
  const agent = box(80, 92, 112, 50, C.magenta, "Agent", "the LLM decides");
  const orch = box(250, 92, 152, 50, C.white, "Orchestrator", "retry policy");
  const tool = box(580, 92, 130, 50, C.cyan, "check_stock", " ", true);
  const fall = box(420, 176, 168, 40, C.white, "Fallback", "cached stock, marked stale");
  sch.append("text").attr("class", "viz-label").attr("x", 420).attr("y", 46).attr("text-anchor", "middle").style("font-size", "11px").text("circuit breaker");
  sch.append("circle").attr("cx", 393).attr("cy", 92).attr("r", 5).attr("fill", C.ink);
  sch.append("circle").attr("cx", 447).attr("cy", 92).attr("r", 5).attr("fill", C.ink);
  const lever = sch.append("line").attr("x1", 393).attr("y1", 92).attr("x2", 447).attr("y2", 92).attr("stroke", C.ink).attr("stroke-width", 4).attr("stroke-linecap", "round");
  const bText = sch.append("text").attr("class", "viz-label").attr("x", 432).attr("y", 132).style("font-size", "10.5px");
  const bCount = sch.append("text").attr("class", "viz-text").attr("x", 432).attr("y", 147).style("font-size", "11px");

  /* ---------- budgets ---------- */
  const MX = 680;
  const MW = 196;
  sch.append("text").attr("class", "viz-label").attr("x", MX).attr("y", 30).text("budgets");
  const budgetNote = sch.append("text").attr("class", "viz-text").attr("x", MX + MW).attr("y", 30).attr("text-anchor", "end").style("font-size", "11px").attr("opacity", 0.7);
  const meters = [
    { id: "it", label: "iterations", cap: MAX_IT, fmt: (v) => `${v}` },
    { id: "tok", label: "tokens", cap: MAX_TOK, fmt: (v) => `${(v / 1000).toFixed(1)}k` },
    { id: "time", label: "time", cap: DEADLINE, fmt: (v) => `${v.toFixed(1)} s` },
  ].map((m, i) => {
    const y = 56 + i * 44;
    const g = sch.append("g").attr("transform", `translate(${MX},${y})`);
    g.append("text").attr("class", "viz-label").attr("y", 0).style("font-size", "10.5px").text(m.label);
    const val = g.append("text").attr("class", "viz-mono").attr("x", MW).attr("y", 0).attr("text-anchor", "end").style("font-size", "11px");
    g.append("rect").attr("y", 7).attr("width", MW).attr("height", 13).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
    const bar = g.append("rect").attr("x", 1).attr("y", 8).attr("height", 11).attr("width", 0).attr("fill", C.orange);
    return { ...m, val, bar };
  });

  /* ---------- timeline ---------- */
  const tl = svg.append("g");
  const ROWS = [
    ["health", "tool health"],
    ["calls", "tool calls"],
    ["breaker", "breaker"],
    ["model", "model calls"],
  ];
  ROWS.forEach(([k, l]) => tl.append("text").attr("class", "viz-label").attr("x", 20).attr("y", ROW[k] + 4).style("font-size", "10.5px").text(l));
  tl.append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${ROW.model + 22})`)
    .call(d3.axisBottom(x).tickValues(d3.range(0, WINDOW + 1, 5)).tickFormat((d) => `${d} s`).tickSizeOuter(0));
  // legend
  const lg = tl.append("g").attr("transform", "translate(112,214)");
  const L = [
    ["sq", C.mint, "ok", 0],
    ["sq", C.red, "failed", 50],
    ["dia", C.cyan, "short-circuited → fallback", 122],
    ["arc", null, "backoff wait", 312],
    ["band", C.banana, "half-open", 410],
  ];
  for (const [shape, fill, label, dx] of L) {
    const g = lg.append("g").attr("transform", `translate(${dx},0)`);
    if (shape === "sq") g.append("rect").attr("x", 0).attr("y", -9).attr("width", 10).attr("height", 10).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 1.2);
    if (shape === "dia") g.append("path").attr("d", "M5,-10 L10,-4 L5,2 L0,-4 Z").attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 1.2);
    if (shape === "arc") g.append("path").attr("d", "M0,0 Q6,-10 12,0").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.3).attr("stroke-dasharray", "2 2");
    if (shape === "band") g.append("rect").attr("x", 0).attr("y", -9).attr("width", 14).attr("height", 10).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 1);
    g.append("text").attr("class", "viz-text").attr("x", shape === "band" || shape === "arc" ? 18 : 15).attr("y", 0).style("font-size", "11px").text(label);
  }
  const dyn = tl.append("g");
  const fog = tl.append("rect").attr("y", 232).attr("height", 160).attr("fill", C.white).attr("opacity", 0.82);
  const playhead = tl.append("line").attr("y1", 232).attr("y2", ROW.model + 22).attr("stroke", C.orange).attr("stroke-width", 2.5);
  const endMark = tl.append("g").attr("opacity", 0);
  const endLine = endMark.append("line").attr("y1", 238).attr("y2", ROW.model + 22).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "4 3");
  const endText = endMark.append("text").attr("class", "viz-label halo").attr("y", 234).style("font-size", "10.5px");

  function drawTimeline() {
    dyn.selectAll("*").remove();
    // health band
    const rec = Math.min(sim.recover, WINDOW);
    dyn.append("rect").attr("x", x(0)).attr("y", ROW.health - 9).attr("width", x(rec) - x(0)).attr("height", 18).attr("fill", C.red);
    dyn.append("text").attr("class", "viz-label").attr("x", x(0) + 8).attr("y", ROW.health + 4).style("font-size", "10px").style("fill", C.white).text("failing");
    if (rec < WINDOW) {
      dyn.append("rect").attr("x", x(rec)).attr("y", ROW.health - 9).attr("width", x(WINDOW) - x(rec)).attr("height", 18).attr("fill", C.mint);
      dyn.append("text").attr("class", "viz-label").attr("x", x(rec) + 8).attr("y", ROW.health + 4).style("font-size", "10px").text("recovered");
    }
    // breaker band
    if (opts.guards) {
      for (const b of sim.breaker) {
        if (b.t1 <= b.t0) continue;
        dyn.append("rect").attr("x", x(b.t0)).attr("y", ROW.breaker - 9).attr("width", Math.max(2, x(b.t1) - x(b.t0))).attr("height", 18).attr("fill", b.state === "open" ? C.red : b.state === "half" ? C.banana : C.white).attr("stroke", C.ink).attr("stroke-width", 1);
        if (x(b.t1) - x(b.t0) > 44) dyn.append("text").attr("class", "viz-label").attr("x", x(b.t0) + 6).attr("y", ROW.breaker + 4).style("font-size", "9.5px").style("fill", b.state === "open" ? C.white : C.ink).text(b.state === "half" ? "half-open" : b.state);
      }
    } else {
      dyn.append("text").attr("class", "viz-text").attr("x", x(0) + 4).attr("y", ROW.breaker + 4).style("font-size", "11.5px").attr("opacity", 0.7).text("no breaker: every call goes to the tool");
    }
    // backoff waits
    for (const w of sim.waits) {
      dyn.append("path").attr("d", `M${x(w.t0)},${ROW.calls - 12} Q${(x(w.t0) + x(w.t1)) / 2},${ROW.calls - 24} ${x(w.t1)},${ROW.calls - 12}`).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-dasharray", "3 3");
      dyn.append("text").attr("class", "viz-mono halo").attr("x", (x(w.t0) + x(w.t1)) / 2).attr("y", ROW.calls - 24).attr("text-anchor", "middle").style("font-size", "9.5px").text(`${w.d.toFixed(1)}s`);
    }
    // calls
    for (const c of sim.calls) {
      const g = dyn.append("g").attr("transform", `translate(${x(c.t)},${ROW.calls})`);
      if (c.kind === "short") {
        g.append("path").attr("d", "M0,-7 L7,0 L0,7 L-7,0 Z").attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 1.5);
      } else {
        const ok = c.kind.endsWith("ok");
        g.append("rect").attr("x", -6).attr("y", -6).attr("width", 12).attr("height", 12).attr("fill", ok ? C.mint : C.red).attr("stroke", c.kind.startsWith("trial") ? C.orange : C.ink).attr("stroke-width", c.kind.startsWith("trial") ? 3 : 1.5);
        if (c.kind.startsWith("trial")) g.append("text").attr("class", "viz-label halo").attr("y", 22).attr("text-anchor", "middle").style("font-size", "9px").text("trial");
      }
    }
    // model iterations
    for (const it of sim.iters) {
      const w = x(it.t1) - x(it.t0) - 2;
      dyn.append("rect").attr("x", x(it.t0) + 1).attr("y", ROW.model - 9).attr("width", w).attr("height", 18).attr("fill", it.final ? C.banana : C.magenta).attr("stroke", C.ink).attr("stroke-width", 1.2);
      dyn.append("text").attr("class", "viz-label").attr("x", x(it.t0) + 1 + w / 2).attr("y", ROW.model + 4).attr("text-anchor", "middle").style("font-size", "9.5px").text(it.i);
    }
    // end marker
    const e = sim.end;
    const ex = x(Math.min(e.t, WINDOW));
    endLine.attr("x1", ex).attr("x2", ex);
    const txt = { success: "✓ answered", iterations: "■ stopped: max iterations", tokens: "■ stopped: token budget", deadline: "■ stopped: deadline", window: "still looping →" }[e.reason];
    const right = ex > X1 - 170;
    endText.attr("x", right ? ex - 6 : ex + 6).attr("text-anchor", right ? "end" : "start").text(txt).style("fill", e.reason === "window" ? C.rose : C.ink);
  }

  /* ---------- state at time t ---------- */
  function at(t) {
    const started = sim.iters.filter((k) => k.t0 <= t);
    const tokens = started.length ? started.at(-1).tokens : 0;
    const b = opts.guards ? sim.breaker.find((k) => t >= k.t0 && t < k.t1) ?? sim.breaker.at(-1) : null;
    const recent = sim.calls.filter((c) => c.t <= t && t - c.t < 0.45).at(-1);
    let fails = 0;
    if (opts.guards) for (const c of sim.calls.filter((k) => k.t <= t)) fails = c.kind === "fail" || c.kind === "trial-fail" ? fails + 1 : c.kind === "ok" || c.kind === "trial-ok" ? 0 : fails;
    return { its: started.length, tokens, time: Math.min(t, sim.end.t), b, recent, fails, healthy: t >= sim.recover, thinking: sim.iters.some((k) => t >= k.t0 && t < k.t1) };
  }

  function paint(t) {
    now = t;
    const s = at(t);
    const tEnd = Math.min(sim.end.t, WINDOW);
    fog.attr("x", x(Math.min(t, WINDOW))).attr("width", Math.max(0, X1 + 4 - x(Math.min(t, WINDOW))));
    playhead.attr("x1", x(Math.min(t, WINDOW))).attr("x2", x(Math.min(t, WINDOW))).attr("opacity", t >= tEnd ? 0 : 1);
    endMark.attr("opacity", t >= tEnd ? 1 : 0);

    // schematic
    const st = s.b?.state ?? "none";
    lever
      .attr("x2", st === "open" ? 437 : 447)
      .attr("y2", st === "open" ? 70 : 92)
      .attr("stroke-dasharray", st === "half" ? "6 4" : null)
      .attr("stroke", st === "open" ? C.red : C.ink);
    bText.text(opts.guards ? (st === "half" ? "half-open: one trial" : st === "open" ? "open: fail fast" : "closed") : "no breaker");
    bCount.text(opts.guards ? `failures ${Math.min(s.fails, opts.n)}/${opts.n}` : "");
    tool.sub.text(s.healthy ? "● healthy" : "● failing").style("fill", s.healthy ? C.good : C.rose).style("font-weight", 700);
    const r = s.recent;
    const toTool = r && r.kind !== "short";
    const toFall = r && (r.kind === "short" || ((r.kind === "fail" || r.kind === "trial-fail") && sim.fallbacks.some((f) => Math.abs(f - r.t - CALL) < 0.01)));
    const hl = (el, on, bad = false) => el.attr("stroke", on ? (bad ? C.red : C.orange) : C.ink).attr("stroke-width", on ? 4 : 2.5).attr("marker-end", url(on ? (bad ? "bad" : "hl") : "ink"));
    hl(eAgent, !!r || s.thinking);
    hl(eOrch, !!r);
    hl(eTool, toTool, r && !r.kind.endsWith("ok"));
    hl(eFall, toFall);
    fall.r.attr("fill", toFall ? C.cyan : C.white);
    agent.r.attr("stroke", s.thinking ? C.orange : C.ink).attr("stroke-width", s.thinking ? 4.5 : 2.5);
    orch.sub.text(opts.guards ? `retry ×${ATTEMPTS} · backoff + jitter` : "no retry policy");

    // budgets
    budgetNote.text(opts.guards ? "per task" : "none set");
    const vals = { it: s.its, tok: s.tokens, time: s.time };
    meters.forEach((m) => {
      const v = vals[m.id];
      const frac = v / m.cap;
      m.val.text(opts.guards ? `${m.fmt(v)} / ${m.fmt(m.cap)}` : `${m.fmt(v)} · no cap`).style("fill", !opts.guards && frac > 1 ? C.rose : C.ink).style("font-weight", !opts.guards && frac > 1 ? 700 : 400);
      m.bar.attr("width", (MW - 2) * Math.min(1, frac)).attr("fill", frac >= 1 ? C.red : frac > 0.75 ? C.coral : C.orange);
    });
  }

  function summary() {
    const e = sim.end;
    const fails = sim.calls.filter((c) => c.kind.includes("fail")).length;
    const hits = sim.calls.filter((c) => c.kind !== "short").length;
    const k = `${sim.iters.length} model calls, ${(sim.tokens / 1000).toFixed(1)}k tokens`;
    if (!opts.guards && e.reason === "window")
      return [`<b>✕ Still looping at ${WINDOW} s.</b> ${k} so far and ${fails} failed calls hammering a broken service. Nothing in the system will ever say stop. Turn the guards on.`, "bad"];
    if (!opts.guards)
      return [`<b>Answered at ${e.t.toFixed(1)} s</b>, but only because the tool came back: ${k}, ${fails} failed calls sent straight at a struggling service. On a longer outage this loop never ends.`, "warn"];
    const late = opts.outage === "short" && e.reason !== "success" ? " The tool was back at 9 s, but the breaker was still waiting out its cool-down when the budget ran out: tune the cool-down and the budgets together." : "";
    if (e.reason === "success")
      return [`<b>✓ Answered at ${e.t.toFixed(1)} s.</b> ${k}. Only ${hits} calls reached the tool: the breaker failed the rest fast while it was open, and the half-open trial call noticed the recovery.`, "ok"];
    return [`<b>✓ Stopped cleanly at ${e.t.toFixed(1)} s</b> (${{ iterations: "max iterations", tokens: "token budget", deadline: "deadline" }[e.reason]}). ${k}; only ${hits} calls reached the broken tool. The agent answers with the cached stock level, flagged as stale, and hands the case to a person.${late}`, late ? "warn" : "ok"];
  }
  function log(done) {
    if (!done) {
      logEl.className = "as-log";
      logEl.innerHTML = opts.guards ? "<b>Guards on.</b> Watch the backoff waits, then the breaker opening." : "<b>Guards off.</b> The tool errors; the model reads the error and calls it again.";
      return;
    }
    const [html, tone] = summary();
    logEl.className = `as-log is-${tone}`;
    logEl.innerHTML = html;
  }

  /* ---------- playback ---------- */
  const SPEED = 3; // simulated seconds per real second
  let timer = null;
  let visible = false;
  function stop() {
    timer?.stop();
    timer = null;
  }
  function play() {
    stop();
    const tEnd = Math.min(sim.end.t, WINDOW);
    if (reducedMotion) {
      paint(tEnd);
      log(true);
      return;
    }
    const t0 = now >= tEnd ? 0 : now;
    log(false);
    timer = d3.timer((ms) => {
      const t = t0 + (ms / 1000) * SPEED;
      if (t >= tEnd) {
        paint(tEnd);
        log(true);
        stop();
      } else paint(t);
    });
  }
  function restart() {
    sim = simulate(opts);
    drawTimeline();
    now = 0;
    paint(0);
    if (visible || reducedMotion) play();
  }

  /* ---------- controls ---------- */
  const controls = document.querySelector("#resil-controls");
  buttons(controls, {
    options: [
      { value: false, label: "Off" },
      { value: true, label: "On" },
    ],
    value: false,
    small: true,
    label: "Guards",
    onChange: (v) => {
      opts = { ...opts, guards: v };
      restart();
    },
  });
  buttons(controls, {
    options: [
      { value: "short", label: "Short: back at 9 s" },
      { value: "long", label: "Long: never back" },
    ],
    value: "long",
    small: true,
    label: "Outage",
    onChange: (v) => {
      opts = { ...opts, outage: v };
      restart();
    },
  });
  slider(controls, {
    label: "Breaker opens after",
    min: 2,
    max: 5,
    value: 3,
    format: (v) => `${v} failures`,
    onInput: (v) => {
      opts = { ...opts, n: v };
      restart();
    },
  });
  button(controls, "Replay", () => {
    now = 0;
    paint(0);
    play();
  }, { small: true });

  drawTimeline();
  paint(0);
  if (reducedMotion) {
    play();
    return;
  }
  log(false);
  whileVisible(
    svg.node(),
    () => {
      visible = true;
      play();
    },
    () => {
      visible = false;
      stop();
    }
  );
}
