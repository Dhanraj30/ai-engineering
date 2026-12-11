// Hero: one agent run drawn as a trace (a tree of spans on a time axis). The
// spans record themselves, then a magnifier scans down them and finds the one
// that went wrong. Loops while visible; reduced motion shows the found state.
// Spans and timings are illustrative.
import { d3, svgIn, C, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { SPAN, makeRunner, quiet, magnifier } from "./util.js";

const W = 1000;
const H = 420;
const TOP = 62;
const ROW = 40;
const NAME_X = 70;
const X0 = 330;
const X1 = 965;

const SPANS = [
  { name: "agent.run", sub: "support-agent", kind: "root", s: 0, e: 6400 },
  { name: "input check", kind: "guard", s: 30, e: 230 },
  { name: "model call", sub: "plan", kind: "llm", s: 250, e: 1500 },
  { name: "tool: lookup_order", kind: "tool", s: 1520, e: 1900 },
  { name: "model call", sub: "decide", kind: "llm", s: 1920, e: 3000 },
  { name: "tool: issue_refund", kind: "tool", s: 3020, e: 3650, bad: true },
  { name: "model call", sub: "reply", kind: "llm", s: 3670, e: 6100 },
  { name: "output check", kind: "guard", s: 6120, e: 6400 },
];
const BAD = SPANS.findIndex((d) => d.bad);

export function mountHero(sel) {
  const svg = svgIn(sel, W, H);
  const x = d3.scaleLinear().domain([0, 6400]).range([X0, X1]);
  const rowY = (i) => TOP + i * ROW;

  /* ---- header ---- */
  svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 30).style("font-size", "13px").text("trace · one support conversation");
  const status = svg.append("text").attr("class", "viz-label").attr("x", X1).attr("y", 30).attr("text-anchor", "end").style("font-size", "13px");

  /* ---- time axis ---- */
  const axisY = rowY(SPANS.length) + 6;
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${axisY})`)
    .call(
      d3
        .axisBottom(x)
        .tickValues([0, 1000, 2000, 3000, 4000, 5000, 6000])
        .tickFormat((v) => `${v / 1000} s`)
        .tickSizeOuter(0)
    );

  /* ---- tree lines ---- */
  const tree = svg.append("g").attr("stroke", C.ink).attr("stroke-width", 2).attr("fill", "none").attr("opacity", 0.45);
  tree.append("path").attr("d", `M44,${rowY(0) + ROW / 2 + 8} V${rowY(SPANS.length - 1) + ROW / 2}`);
  SPANS.slice(1).forEach((d, i) => tree.append("path").attr("d", `M44,${rowY(i + 1) + ROW / 2} H62`));

  /* ---- rows ---- */
  const rows = svg
    .append("g")
    .selectAll("g")
    .data(SPANS)
    .join("g")
    .attr("transform", (d, i) => `translate(0,${rowY(i)})`);
  rows
    .append("rect")
    .attr("x", 20)
    .attr("width", X1 - 10)
    .attr("height", ROW)
    .attr("fill", C.ink)
    .attr("opacity", (d, i) => (i % 2 ? 0.035 : 0));
  rows
    .append("circle")
    .attr("cx", (d, i) => (i ? 62 : 44))
    .attr("cy", ROW / 2)
    .attr("r", (d, i) => (i ? 4 : 6))
    .attr("fill", (d) => SPAN[d.kind].fill)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5);
  const names = rows
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", (d, i) => (i ? NAME_X + 4 : 56))
    .attr("y", ROW / 2 + 5)
    .style("font-size", "15px")
    .style("font-weight", (d, i) => (i ? 400 : 600));
  names.append("tspan").text((d) => d.name);
  names
    .append("tspan")
    .attr("dx", 8)
    .attr("opacity", 0.55)
    .style("font-size", "13px")
    .text((d) => d.sub ?? "");
  const bars = rows
    .append("rect")
    .attr("class", "bar")
    .attr("x", (d) => x(d.s))
    .attr("y", 8)
    .attr("height", ROW - 16)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("fill", (d) => SPAN[d.kind].fill);

  /* ---- the finding ---- */
  const note = svg.append("g").attr("transform", `translate(${x(SPANS[BAD].s) - 40},${rowY(BAD)})`);
  note
    .append("text")
    .attr("class", "viz-text halo")
    .attr("text-anchor", "end")
    .attr("y", 16)
    .style("font-size", "14px")
    .style("font-weight", 700)
    .style("fill", C.rose)
    .text("✕ refund failed: HTTP 409");
  note
    .append("text")
    .attr("class", "viz-text halo")
    .attr("text-anchor", "end")
    .attr("y", 34)
    .style("font-size", "13px")
    .text("…but the reply said “refund issued”");

  /* ---- now line + magnifier ---- */
  const now = svg
    .append("line")
    .attr("y1", TOP - 6)
    .attr("y2", axisY)
    .attr("stroke", C.orange)
    .attr("stroke-width", 2.5)
    .attr("stroke-dasharray", "5 4");
  const mag = svg.append("g").attr("pointer-events", "none");
  const lens = magnifier(mag, 28);
  const magAt = (i) => {
    const d = SPANS[i];
    return [x((d.s + d.e) / 2), rowY(i) + ROW / 2];
  };

  function finalFrame() {
    bars.attr("width", (d) => x(d.e) - x(d.s)).attr("fill", (d) => (d.bad ? C.red : SPAN[d.kind].fill));
    names.style("fill", (d) => (d.bad ? C.rose : C.ink));
    note.attr("opacity", 1);
    now.attr("opacity", 0);
    mag.attr("opacity", 1).attr("transform", `translate(${magAt(BAD)})`);
    lens.attr("stroke", C.orange);
    status.text("status: ok · 6.4 s").style("fill", C.ink);
  }

  if (reducedMotion) {
    finalFrame();
    return;
  }

  const runner = makeRunner();
  async function play(id) {
    // 1. reset
    bars.interrupt("grow").attr("width", 0).attr("fill", (d) => SPAN[d.kind].fill);
    names.style("fill", C.ink);
    note.attr("opacity", 0);
    mag.interrupt("scan").attr("opacity", 0).attr("transform", `translate(${X1 - 20},${TOP - 20})`);
    lens.attr("stroke", C.ink);
    status.text("recording…").style("fill", C.ink);
    now.attr("opacity", 1).attr("x1", X0).attr("x2", X0);

    // 2. the run records itself span by span
    now.transition("grow").duration(4200).ease(d3.easeLinear).attr("x1", X1).attr("x2", X1);
    bars
      .transition("grow")
      .delay((d) => (d.s / 6400) * 4200)
      .duration((d) => Math.max(120, ((d.e - d.s) / 6400) * 4200))
      .ease(d3.easeLinear)
      .attr("width", (d) => x(d.e) - x(d.s));
    await runner.wait(4400, id);
    now.attr("opacity", 0);
    status.text("status: ok · 6.4 s");
    await runner.wait(900, id);

    // 3. magnifier scans down the spans
    mag.attr("opacity", 1);
    for (let i = 1; i <= BAD; i++) {
      runner.check(id);
      await mag.transition("scan").duration(520).ease(d3.easeCubicInOut).attr("transform", `translate(${magAt(i)})`).end();
      await runner.wait(i === BAD ? 200 : 330, id);
    }

    // 4. found it
    lens.attr("stroke", C.orange);
    bars.filter((d) => d.bad).transition("grow").duration(400).attr("fill", C.red);
    names.filter((d) => d.bad).style("fill", C.rose);
    note.transition("grow").duration(400).attr("opacity", 1);
    await runner.wait(3600, id);
  }

  async function loop(id) {
    try {
      for (;;) await play(id);
    } catch (e) {
      quiet(e);
    }
  }

  finalFrame();
  whileVisible(
    svg.node(),
    () => loop(runner.next()),
    () => {
      runner.next();
      mag.interrupt("scan");
      bars.interrupt("grow");
      now.interrupt("grow");
      finalFrame();
    }
  );
}
