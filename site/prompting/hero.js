// Hero: eight sources pour blocks into one finite context window. Underneath,
// the model's attention over the window sags in the middle and sags further as
// the window fills. When it is nearly full, history and tool results are
// compacted into a summary and the window has room again.
import { d3, svgIn, C, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { PARTS, PART, arrowMarker } from "./parts.js";

// Arrival order and share of the window each block takes (illustrative).
const SEQ = [
  ["sys", 0.09], ["tools", 0.11], ["ex", 0.06], ["user", 0.03], ["docs", 0.13],
  ["hist", 0.05], ["res", 0.12], ["hist", 0.05], ["res", 0.14], ["user", 0.02], ["res", 0.1],
  ["mem", 0.03], ["res", 0.12], ["hist", 0.04], ["res", 0.12], ["user", 0.02], ["res", 0.1],
];
const COMPACT_AT = 0.88;
const SUMMARY = 0.05;

export function mountHero(sel) {
  const W = 1000;
  const H = 400;
  const svg = svgIn(sel, W, H);
  const arrow = arrowMarker(svg, "hero-arrow", C.ink);

  // ---- sources ----
  const srcX = 40;
  const srcW = 186;
  const srcH = 28;
  const srcY = (i) => 46 + i * 40;
  svg.append("text").attr("class", "viz-label").attr("x", srcX).attr("y", 28).text("what competes for it");
  const src = svg
    .append("g")
    .selectAll("g")
    .data(PARTS)
    .join("g")
    .attr("transform", (d, i) => `translate(${srcX},${srcY(i)})`);
  src.append("rect").attr("width", srcW).attr("height", srcH).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  src.append("rect").attr("x", 5).attr("y", 5).attr("width", 18).attr("height", srcH - 10).attr("fill", (d) => d.color).attr("stroke", C.ink).attr("stroke-width", 1.5);
  src.append("text").attr("class", "viz-text").attr("x", 31).attr("y", srcH / 2 + 5).style("font-size", "14px").text((d) => d.label);

  // ---- window ----
  const wx = 300;
  const ww = 490;
  const wy = 130;
  const wh = 84;
  svg.append("text").attr("class", "viz-label").attr("x", wx).attr("y", wy - 14).style("font-size", "14px").text("context window");
  const fullText = svg.append("text").attr("class", "viz-mono").attr("x", wx + ww).attr("y", wy - 14).attr("text-anchor", "end").style("font-size", "14px");
  svg.append("rect").attr("x", wx - 4).attr("y", wy - 4).attr("width", ww + 8).attr("height", wh + 8).attr("fill", "rgba(255,255,255,0.8)").attr("stroke", C.ink).attr("stroke-width", 3);
  const blocksG = svg.append("g");
  const flash = svg
    .append("text")
    .attr("class", "viz-label")
    .attr("x", wx + ww / 2)
    .attr("y", wy + wh + 36)
    .attr("text-anchor", "middle")
    .style("font-size", "15px")
    .style("fill", C.rose)
    .style("opacity", 0)
    .text("compacting: history + tool results → summary");

  // ---- attention over the window ----
  const ay0 = 330; // baseline
  const aMax = 70;
  svg.append("line").attr("x1", wx).attr("x2", wx + ww).attr("y1", ay0).attr("y2", ay0).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("text").attr("class", "viz-label").attr("x", wx).attr("y", ay0 + 24).style("font-size", "13px").text("attention it gets");
  svg.append("text").attr("class", "viz-text").attr("x", wx + ww).attr("y", ay0 + 24).attr("text-anchor", "end").style("font-size", "13px").text("start → middle → end");
  const att = svg.append("path").attr("fill", C.rose).attr("fill-opacity", 0.16).attr("stroke", C.rose).attr("stroke-width", 3);

  // ---- model ----
  const mx = 900;
  const my = wy + wh / 2;
  svg.append("path").attr("d", `M${wx + ww + 10},${my} H${mx - 50}`).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", arrow);
  const model = svg.append("circle").attr("cx", mx).attr("cy", my).attr("r", 40).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 3);
  svg.append("text").attr("class", "viz-label").attr("x", mx).attr("y", my + 64).attr("text-anchor", "middle").style("font-size", "14px").text("model");
  svg.append("text").attr("class", "viz-text").attr("x", mx).attr("y", my + 84).attr("text-anchor", "middle").style("font-size", "13px").text("sees only this");

  // ---- state ----
  let blocks = []; // { key, kind, size, summary? }
  let seq = 0;
  let compactions = 0;
  let key = 0;
  const used = () => d3.sum(blocks, (b) => b.size);

  function layout() {
    let x = 0;
    blocks.forEach((b) => {
      b.x = wx + x * ww;
      b.w = b.size * ww;
      x += b.size;
    });
  }

  function drawAttention(dur) {
    const u = used();
    const depth = 0.25 + 0.6 * u;
    const pts = d3.range(0, 1.0001, 0.02).map((t) => {
      const edge = (2 * t - 1) ** 2;
      const v = 1 - depth * (1 - edge) - 0.06 * (1 - t);
      return [wx + t * Math.max(u, 0.02) * ww, ay0 - v * aMax];
    });
    const area = d3.area().x((d) => d[0]).y0(ay0).y1((d) => d[1]).curve(d3.curveBasis);
    att.transition("att").duration(dur).attr("d", area(pts));
    fullText.text(`${Math.round(u * 100)}% full`).style("fill", u > COMPACT_AT - 0.02 ? C.rose : C.ink);
  }

  function draw(dur = 700, from = null) {
    layout();
    const sel = blocksG.selectAll("g.blk").data(blocks, (d) => d.key);
    const enter = sel.enter().append("g").attr("class", "blk");
    enter.append("rect").attr("stroke", C.ink).attr("stroke-width", 2);
    enter.append("text").attr("class", "viz-text").attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 600);
    enter.each(function (d) {
      const g = d3.select(this);
      const p = PART[d.kind];
      g.select("rect").attr("fill", d.summary ? C.stone : p.color);
      g.select("text").style("fill", d.summary ? C.ink : p.text).text(d.summary ? "summary" : p.short);
      const i = PARTS.indexOf(p);
      const start = from ?? (d.summary ? null : [srcX, srcY(i), srcW, srcH]);
      if (start) {
        g.attr("transform", `translate(${start[0]},${start[1]})`);
        g.select("rect").attr("width", start[2]).attr("height", start[3]);
        g.select("text").attr("x", start[2] / 2).attr("y", start[3] / 2 + 4).style("opacity", 0);
      } else {
        g.attr("transform", `translate(${d.x},${wy})`).style("opacity", 0);
        g.select("rect").attr("width", d.w).attr("height", wh);
      }
    });
    sel.exit().transition("move").duration(dur * 0.8).style("opacity", 0).remove();
    const all = enter.merge(sel);
    all.transition("move").duration(dur).ease(d3.easeCubicInOut).attr("transform", (d) => `translate(${d.x},${wy})`).style("opacity", 1);
    all.select("rect").transition("move").duration(dur).ease(d3.easeCubicInOut).attr("width", (d) => d.w).attr("height", wh);
    all
      .select("text")
      .text((d) => (d.summary ? "summary" : d.w > 84 ? PART[d.kind].short : PART[d.kind].tiny))
      .transition("move")
      .duration(dur)
      .attr("x", (d) => d.w / 2)
      .attr("y", wh / 2 + 4)
      .style("opacity", (d) => (d.w > 44 ? 1 : 0));
    drawAttention(dur);
  }

  function compact() {
    const keep = blocks.filter((b) => b.kind !== "hist" && b.kind !== "res");
    const prior = blocks.find((b) => b.summary);
    const lastKeep = keep.filter((b) => !b.summary);
    // The summary sits after the pinned blocks (system, tools, examples, first request).
    const pinned = lastKeep.slice(0, 4);
    const rest = lastKeep.slice(4);
    blocks = [...pinned, { key: `s${key++}`, kind: "hist", size: SUMMARY + (prior ? 0.01 : 0), summary: true }, ...rest];
    flash.interrupt().style("opacity", 1).transition().delay(1400).duration(500).style("opacity", 0);
    draw(900);
    compactions++;
  }

  function reset() {
    blocks = [];
    seq = 0;
    compactions = 0;
    draw(400);
  }

  function tick() {
    if (used() > COMPACT_AT) {
      if (compactions >= 2) return reset();
      return compact();
    }
    // Hold the final, compacted window for a beat before starting over.
    if (seq >= SEQ.length) return ++seq > SEQ.length + 2 ? reset() : undefined;
    const [kind, size] = SEQ[seq++];
    blocks.push({ key: `b${key++}`, kind, size });
    model.interrupt().transition("pulse").duration(180).attr("r", 44).transition().duration(300).attr("r", 40);
    draw();
  }

  if (reducedMotion) {
    SEQ.slice(0, 10).forEach(([kind, size]) => blocks.push({ key: `b${key++}`, kind, size }));
    draw(0);
    return;
  }
  let timer = null;
  whileVisible(
    svg.node(),
    () => {
      tick();
      timer = d3.interval(tick, 1100);
    },
    () => timer?.stop()
  );
}
