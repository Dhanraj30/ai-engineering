// Self-supervision: every position in ordinary text is a free (context -> next token) example.
import { d3, svgIn, C, visibleInterval } from "../shared/js/viz.js";

const WORDS = ["Models", "learn", "by", "predicting", "the", "next", "word", "in", "ordinary", "text", "."];

export function mountSelfSup(sel) {
  const W = 760;
  const H = 170;
  const svg = svgIn(sel, W, H, { label: "Sliding window turning text into training examples" });
  const cw = (t) => Math.max(22, t.length * 9 + 16);
  const gap = 6;
  const total = WORDS.reduce((s, w) => s + cw(w), 0) + gap * (WORDS.length - 1);
  let x = (W - total) / 2;
  const data = WORDS.map((w, i) => {
    const d = { w, i, x, width: cw(w) };
    x += d.width + gap;
    return d;
  });

  const g = svg.append("g").attr("transform", "translate(0,62)");
  const chips = g.selectAll("g").data(data).join("g").attr("transform", (d) => `translate(${d.x},0)`);
  chips.append("rect").attr("y", -18).attr("height", 36).attr("width", (d) => d.width).attr("rx", 3).attr("stroke", C.ink).attr("stroke-width", 2).attr("fill", C.white);
  chips.append("text").attr("class", "viz-mono").attr("x", (d) => d.width / 2).attr("y", 5).attr("text-anchor", "middle").style("font-size", "14px").text((d) => d.w);

  const bracket = g.append("path").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2);
  const bracketT = g.append("text").attr("class", "viz-label").attr("y", -30);
  const arrow = g.append("text").attr("class", "viz-label").attr("y", 44).attr("text-anchor", "middle").text("label ↑");

  const exT = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 140).attr("text-anchor", "middle").style("font-size", "15px");
  const countT = svg.append("text").attr("class", "viz-label").attr("x", 16).attr("y", 22);

  let i = 0;
  function frame() {
    i = (i % (WORDS.length - 1)) + 1; // label position 1..n-1
    const ctxEnd = data[i - 1];
    chips
      .select("rect")
      .transition()
      .duration(300)
      .attr("fill", (d) => (d.i < i ? C.peach : d.i === i ? C.banana : C.white))
      .attr("opacity", (d) => (d.i > i ? 0.45 : 1));
    const x0 = data[0].x;
    const x1 = ctxEnd.x + ctxEnd.width;
    bracket.transition().duration(300).attr("d", `M${x0},-24 V-28 H${x1} V-24`);
    bracketT.transition().duration(300).attr("x", x0).text("context");
    arrow.transition().duration(300).attr("x", data[i].x + data[i].width / 2);
    exT.html(
      `Example ${i}: <tspan font-weight="700">“${WORDS.slice(0, i).join(" ")}”</tspan> → predict <tspan font-weight="700" fill="${C.rose}">“${WORDS[i]}”</tspan>`
    );
    countT.text(`${WORDS.length - 1} training examples, zero human labels`);
  }
  visibleInterval(svg.node(), frame, 1400);
  void d3;
}
