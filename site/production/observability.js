// Monitoring vs observability. Top: one monitoring tile per metric family (tells you
// SOMETHING is wrong). Bottom: a trace of one request as spans (tells you WHY).
// All timings and values are illustrative.
import { d3, svgIn, C, buttons, rng } from "../shared/js/viz.js";
import { tooltip } from "../shared/js/site.js";

const FAMILIES = [
  { id: "quality", name: "Quality", head: "parse failures · guardrail trips", metrics: ["format/parse failure rate", "guardrail trigger rates", "judge-scored faithfulness/relevance (sample)", "refusal rate", "task success"] },
  { id: "users", name: "User signals", head: "thumbs · regenerations", metrics: ["thumbs up/down", "regenerations", "edits", "abandonment", "escalations to humans"] },
  { id: "latency", name: "Latency", head: "p95 total latency", metrics: ["TTFT", "TPOT", "total latency", "per step: retrieval, rerank, generation, tools"] },
  { id: "cost", name: "Cost", head: "cost / request · cache hits", metrics: ["tokens in/out", "cost per request, user, feature", "cache hit rates"] },
  { id: "reliability", name: "Reliability", head: "errors · timeouts", metrics: ["error rates", "provider timeouts", "rate-limit hits", "fallback frequency"] },
];

const KIND_FILL = { root: C.stone, gateway: C.stone, guard: C.cyan, cache: C.mint, retrieval: C.mint, gen: C.magenta, tool: C.peach };

function trace(incident) {
  const s = [
    { name: "request", kind: "root", depth: 0, s: 0, e: 2450, info: ["trace_id: 7f3a…", "feature: order-help · user: u_17", "model + version pinned · prompt template v14", "total: tokens in/out, latency and cost recorded"] },
    { name: "gateway", kind: "gateway", depth: 1, s: 0, e: 20, info: ["auth ✓ · team: support", "rate limit ✓ · quota ✓", "provider: A"] },
    { name: "input guardrails", kind: "guard", depth: 1, s: 20, e: 110, info: ["PII: 1 email masked", "injection classifier: pass", "topic filter: in scope"] },
    { name: "cache lookup", kind: "cache", depth: 1, s: 110, e: 125, info: ["exact: miss", "semantic: best match below τ → miss"] },
    { name: "retrieval", kind: "retrieval", depth: 1, s: 125, e: 345, info: ["top-k = 20", "retrieved chunk IDs: kb_88#3, kb_12#7, kb_90#1, …"] },
    { name: "rerank", kind: "retrieval", depth: 1, s: 345, e: 495, info: ["20 chunks in → 5 kept", "cross-encoder scores logged"] },
    { name: "generation #1", kind: "gen", depth: 1, s: 495, e: 1190, info: ["full prompt logged (template v14)", "TTFT and TPOT recorded", "output: tool call get_order(order_id=81)"] },
    { name: "tool: get_order", kind: "tool", depth: 1, s: 1190, e: 1560, info: ["args: {order_id: 81}", "result: 200 OK · status: shipped"] },
    { name: "generation #2", kind: "gen", depth: 1, s: 1560, e: 2330, info: ["prompt + tool result logged", "output logged with tokens and cost"] },
    { name: "output guardrails", kind: "guard", depth: 1, s: 2330, e: 2450, info: ["schema ✓ · faithfulness ✓", "PII un-masked for the user only"] },
  ];
  if (!incident) return s;
  const shift = 4000;
  const out = s.map((x) => ({ ...x }));
  const tool = out.find((x) => x.kind === "tool");
  tool.name = "tool: get_order";
  tool.e = tool.s + 4000;
  tool.bad = true;
  tool.info = ["args: {order_id: 81}", "✕ timed out after 4,000 ms", "the order service, not the model, is the problem"];
  out.splice(out.indexOf(tool) + 1, 0, { name: "tool: get_order (retry)", kind: "tool", depth: 1, s: tool.e, e: tool.e + 370, info: ["retry after timeout", "result: 200 OK · status: shipped"] });
  for (const x of out) if (x.s >= 1560 && x !== tool && !x.name.includes("retry")) (x.s += shift), (x.e += shift);
  out[0].e = 2450 + shift;
  return out;
}

export function mountObservability() {
  const W = 900;
  const H = 470;
  const svg = svgIn("#obs-viz", W, H, { label: "Monitoring tiles and a request trace" });
  const detail = document.querySelector("#obs-detail");
  detail.className = "obs-detail";

  /* ---- monitoring tiles ---- */
  svg.append("text").attr("class", "viz-label").attr("x", 16).attr("y", 22).text("monitoring · is something wrong?");
  const TW = 164;
  const TH = 88;
  const tiles = svg
    .append("g")
    .selectAll("g")
    .data(FAMILIES)
    .join("g")
    .attr("transform", (d, i) => `translate(${16 + i * 176},32)`)
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", (d) => `Show ${d.name} metrics`)
    .style("cursor", "pointer");
  tiles.append("rect").attr("class", "tile").attr("width", TW).attr("height", TH).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  tiles.append("text").attr("class", "viz-label").attr("x", 10).attr("y", 20).style("font-size", "11.5px").text((d) => d.name);
  tiles.append("circle").attr("class", "light").attr("cx", TW - 14).attr("cy", 16).attr("r", 6).attr("stroke", C.ink).attr("stroke-width", 1.5);
  tiles.append("text").attr("class", "viz-text").attr("x", 10).attr("y", 37).style("font-size", "10.5px").text((d) => d.head);
  const spark = tiles.append("path").attr("fill", "none").attr("stroke-width", 2);
  const sx = d3.scaleLinear().domain([0, 23]).range([10, TW - 10]);
  const sy = d3.scaleLinear().domain([0, 1]).range([TH - 8, 46]);

  /* ---- trace ---- */
  svg.append("text").attr("class", "viz-label").attr("x", 16).attr("y", 150).text("observability · a trace of one request");
  const traceT = svg.append("text").attr("class", "viz-text").attr("x", 884).attr("y", 150).attr("text-anchor", "end").style("font-size", "12px");
  const x = d3.scaleLinear().range([240, 880]);
  const ROW = 24;
  const Y0 = 166;
  const axisG = svg.append("g").attr("class", "axis");
  const spansG = svg.append("g");

  let incident = false;
  let selected = null;

  function showSpan(sp) {
    selected = sp.name;
    detail.innerHTML = `<div class="obs-head"><span class="obs-kicker">span</span><b>${sp.name}</b><span class="obs-dur">${d3.format(",")(sp.e - sp.s)} ms</span></div>
      <ul>${sp.info.map((t) => `<li${t.startsWith("✕") ? ' class="bad"' : ""}>${t}</li>`).join("")}</ul>`;
    spansG.selectAll("rect.bar").attr("stroke", (d) => (d.name === selected ? C.orange : C.ink)).attr("stroke-width", (d) => (d.name === selected ? 3.5 : 1.5));
    tiles.select("rect.tile").attr("stroke", C.ink).attr("stroke-width", 2);
  }

  function showFamily(f) {
    selected = null;
    detail.innerHTML = `<div class="obs-head"><span class="obs-kicker">metric family</span><b>${f.name}</b></div>
      <ul class="obs-chips">${f.metrics.map((m) => `<li>${m}</li>`).join("")}</ul>`;
    tiles.select("rect.tile").attr("stroke", (d) => (d === f ? C.orange : C.ink)).attr("stroke-width", (d) => (d === f ? 3.5 : 2));
    spansG.selectAll("rect.bar").attr("stroke", C.ink).attr("stroke-width", 1.5);
  }

  tiles.on("click", (e, f) => showFamily(f)).on("keydown", (e, f) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      showFamily(f);
    }
  });

  function draw() {
    // tiles: red where the incident shows up
    const bad = incident ? { latency: "red", reliability: "amber" } : {};
    tiles.select(".light").attr("fill", (d) => (bad[d.id] === "red" ? C.red : bad[d.id] === "amber" ? C.orange : C.mint));
    tiles.select("rect.tile").attr("fill", (d) => (bad[d.id] === "red" ? "#ffe3e0" : C.white));
    spark
      .attr("stroke", (d) => (bad[d.id] ? C.rose : C.ink))
      .attr("d", (d, i) => {
        const r = rng(11 + i);
        const pts = d3.range(24).map((k) => {
          let v = 0.25 + r() * 0.25;
          if (bad[d.id] && k >= 18) v = bad[d.id] === "red" ? 0.75 + r() * 0.2 : 0.5 + r() * 0.2;
          return [sx(k), sy(v)];
        });
        return d3.line().curve(d3.curveMonotoneX)(pts);
      });

    // trace
    const spans = trace(incident);
    x.domain([0, spans[0].e]);
    traceT.text(`total ${d3.format(",")(spans[0].e)} ms${incident ? " · p95 alert fired" : " · within SLO"}`).style("fill", incident ? C.rose : C.ink).style("font-weight", incident ? 700 : 400);
    axisG
      .attr("transform", `translate(0,${Y0 + spans.length * ROW + 4})`)
      .call(d3.axisBottom(x).ticks(6).tickFormat((v) => `${d3.format(",")(v)} ms`));

    const rows = spansG
      .selectAll("g.row")
      .data(spans, (d) => d.name)
      .join((enter) => {
        const g = enter.append("g").attr("class", "row").style("cursor", "pointer");
        g.append("rect").attr("class", "zebra").attr("x", 10).attr("width", 875).attr("height", ROW).attr("fill", C.ink).attr("opacity", 0);
        g.append("text").attr("class", "name viz-text").attr("y", ROW / 2 + 4).style("font-size", "12.5px");
        g.append("rect").attr("class", "bar").attr("y", 4).attr("height", ROW - 8).attr("stroke", C.ink).attr("stroke-width", 1.5);
        g.append("text").attr("class", "dur viz-mono").attr("y", ROW / 2 + 4).style("font-size", "10.5px");
        g.attr("transform", (d, i) => `translate(0,${Y0 + i * ROW})`).style("opacity", 0);
        return g;
      });
    rows.transition("move").duration(450).attr("transform", (d, i) => `translate(0,${Y0 + i * ROW})`).style("opacity", 1);
    rows.select(".zebra").attr("opacity", (d, i) => (i % 2 ? 0.035 : 0));
    rows.select(".name").attr("x", (d) => 16 + d.depth * 14).text((d) => d.name).style("font-weight", (d) => (d.depth === 0 || d.bad ? 700 : 400)).style("fill", (d) => (d.bad ? C.rose : C.ink));
    rows
      .select(".bar")
      .attr("fill", (d) => (d.bad ? C.red : KIND_FILL[d.kind]))
      .transition("move")
      .duration(450)
      .attr("x", (d) => x(d.s))
      .attr("width", (d) => Math.max(3, x(d.e) - x(d.s)));
    rows
      .select(".dur")
      .text((d) => `${d3.format(",")(d.e - d.s)} ms`)
      .transition("move")
      .duration(450)
      .attr("x", (d) => {
        const end = x(d.e);
        return end > 800 ? x(d.s) - 6 : end + 6;
      })
      .attr("text-anchor", (d) => (x(d.e) > 800 ? "end" : "start"));
    rows
      .on("click", (e, d) => showSpan(d))
      .on("mouseenter", (e, d) => tooltip.show(`<b>${d.name}</b> · ${d3.format(",")(d.e - d.s)} ms<br>${d.info[0]}`, e))
      .on("mousemove", (e) => tooltip.move(e))
      .on("mouseleave", () => tooltip.hide());

    const pick = incident ? spans.find((d) => d.bad) : spans[0];
    showSpan(pick);
  }

  buttons(document.querySelector("#obs-controls"), {
    small: true,
    label: "Scenario",
    value: false,
    options: [
      { label: "Healthy request", value: false },
      { label: "Incident: p95 latency alert", value: true },
    ],
    onChange: (v) => {
      incident = v;
      draw();
    },
  });
  draw();
}
