// Prefix caching: three requests to the same assistant. The cache matches from
// the first token up to the first difference, so where the variable part sits
// decides how much of the prompt is reused. Token counts are illustrative.
import { d3, svgIn, C, buttons } from "../shared/js/viz.js";

const STATIC = [
  { key: "sys", name: "system prompt", n: 1200 },
  { key: "tools", name: "tools", n: 800 },
  { key: "doc", name: "shared document", n: 2500 },
];
const QUESTIONS = [
  { text: "“what is your refund policy?”", n: 42 },
  { text: "“change my address”", n: 30 },
  { text: "“cancel my order”", n: 55 },
];

function layout(order) {
  return QUESTIONS.map((q, r) => {
    const qSeg = { key: "q", name: "user question", n: q.n, text: q.text, variable: true };
    const segs = order === "static" ? [...STATIC, qSeg] : [qSeg, ...STATIC];
    let at = 0;
    segs.forEach((s) => {
      s.x0 = at;
      at += s.n;
    });
    // longest prefix shared with an earlier request: every token up to the first difference
    let match = 0;
    if (r > 0) {
      for (const s of segs) {
        if (s.variable) break;
        match += s.n;
      }
    }
    return { r, segs: segs.map((s) => ({ ...s })), total: at, match };
  });
}

export function mountPrefix() {
  const W = 1000;
  const H = 440;
  const svg = svgIn("#prefix-viz", W, H, { label: "Prefix caching across three requests with two prompt layouts" });
  let order = "static";

  const bx0 = 170;
  const bx1 = 820;
  const maxTok = d3.max(QUESTIONS, (q) => q.n) + d3.sum(STATIC, (s) => s.n);
  const x = d3.scaleLinear().domain([0, maxTok]).range([bx0, bx1]);
  const rowY = [108, 196, 284];
  const bh = 38;

  // legend
  const lg = svg.append("g").attr("transform", "translate(20,28)");
  [
    [C.magenta, "computed in prefill"],
    [C.cyan, "read from the cache"],
  ].forEach(([f, t], i) => {
    lg.append("rect").attr("x", i * 190).attr("y", -11).attr("width", 14).attr("height", 14).attr("fill", f).attr("stroke", C.ink);
    lg.append("text").attr("class", "viz-text").attr("x", i * 190 + 20).attr("y", 1).style("font-size", "12.5px").text(t);
  });
  lg.append("line").attr("x1", 390).attr("x2", 390).attr("y1", -12).attr("y2", 4).attr("stroke", C.rose).attr("stroke-width", 3).attr("stroke-dasharray", "4 3");
  lg.append("text").attr("class", "viz-text").attr("x", 400).attr("y", 1).style("font-size", "12.5px").text("first difference from the cached prompt");
  const orderT = svg.append("text").attr("class", "viz-label").attr("x", W - 20).attr("y", 29).attr("text-anchor", "end");

  svg.append("text").attr("class", "viz-label").attr("x", bx1 + 26).attr("y", rowY[0] - 26).style("font-size", "11px").text("prefill work");

  const rows = rowY.map((y, r) => {
    const g = svg.append("g").attr("transform", `translate(0,${y})`);
    g.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 16).text(`request ${r + 1}`);
    g.append("text")
      .attr("class", "viz-text")
      .attr("x", 20)
      .attr("y", 34)
      .style("font-size", "12px")
      .text(r === 0 ? "cache is empty" : "after earlier requests");
    const segG = g.append("g");
    const qLab = g.append("text").attr("class", "viz-mono").attr("y", -9).style("font-size", "12px");
    const qTick = g.append("line").attr("y1", -5).attr("y2", 0).attr("stroke", C.ink).attr("stroke-width", 1.5);
    const diff = g.append("line").attr("y1", -12).attr("y2", bh + 10).attr("stroke", C.rose).attr("stroke-width", 3).attr("stroke-dasharray", "4 3");
    const work = g.append("text").attr("x", bx1 + 26).attr("y", 20).style("font", "900 20px var(--font-heavy)").style("fill", C.ink);
    const workSub = g.append("text").attr("class", "viz-text").attr("x", bx1 + 26).attr("y", 38).style("font-size", "12px");
    return { g, segG, qLab, qTick, diff, work, workSub };
  });

  // totals
  const ty = 380;
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", ty - 14).text("all three");
  const totC = svg.append("rect").attr("x", bx0).attr("y", ty - 30).attr("height", 22).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const totK = svg.append("rect").attr("y", ty - 30).attr("height", 22).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const totT = svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", ty + 22).style("font-size", "14px");
  const totT2 = svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", ty + 44).style("font-size", "13px").style("font-style", "italic");

  function draw(dur = 700) {
    const L = layout(order);
    orderT.text(order === "static" ? "layout: static first, question last" : "layout: question first");
    L.forEach((row, r) => {
      const R = rows[r];
      const segs = R.segG
        .selectAll("g")
        .data(row.segs, (s) => s.key)
        .join((enter) => {
          const g = enter.append("g");
          g.append("rect").attr("y", 0).attr("height", bh).attr("stroke", C.ink).attr("stroke-width", 2);
          g.append("text").attr("class", "name viz-label on-light").attr("y", 16).style("font-size", "11px");
          g.append("text").attr("class", "count viz-mono on-light").attr("y", 31).style("font-size", "11.5px");
          return g;
        });
      const cached = (s) => s.x0 + s.n <= row.match;
      segs
        .select("rect")
        .transition()
        .duration(dur)
        .attr("x", (s) => x(s.x0))
        .attr("width", (s) => Math.max(6, x(s.x0 + s.n) - x(s.x0)))
        .attr("fill", (s) => (cached(s) ? C.cyan : C.magenta));
      segs
        .select(".name")
        .text((s) => (s.variable ? "" : s.name))
        .transition()
        .duration(dur)
        .attr("x", (s) => x(s.x0) + 8);
      segs
        .select(".count")
        .text((s) => (s.variable ? "" : `${d3.format(",")(s.n)} tokens`))
        .transition()
        .duration(dur)
        .attr("x", (s) => x(s.x0) + 8);
      const q = row.segs.find((s) => s.variable);
      const qx = x(q.x0) + 3;
      R.qTick.transition().duration(dur).attr("x1", qx).attr("x2", qx);
      R.qLab
        .text(`${q.text} · ${q.n} tokens`)
        .attr("text-anchor", order === "static" ? "end" : "start")
        .transition()
        .duration(dur)
        .attr("x", order === "static" ? qx - 10 : qx - 3); // end before the first-difference marker

      // first-difference marker sweeps along the matched prefix
      R.diff
        .style("opacity", r === 0 ? 0 : 1)
        .interrupt()
        .attr("x1", x(0))
        .attr("x2", x(0))
        .transition()
        .duration(r === 0 ? 0 : Math.max(150, (dur * row.match) / 4500))
        .ease(d3.easeLinear)
        .attr("x1", x(row.match))
        .attr("x2", x(row.match));

      const computed = row.total - row.match;
      R.work.text(`${d3.format(",")(computed)}`).style("fill", computed < 1000 ? C.good : C.ink);
      R.workSub.text(row.match ? `tokens; ${d3.format(",")(row.match)} reused` : "tokens; nothing reused");
    });

    const all = d3.sum(L, (r) => r.total);
    const reused = d3.sum(L, (r) => r.match);
    const tx = d3.scaleLinear().domain([0, all]).range([bx0, bx1]);
    totC.transition().duration(dur).attr("width", tx(all - reused) - bx0);
    totK
      .transition()
      .duration(dur)
      .attr("x", tx(all - reused))
      .attr("width", tx(all) - tx(all - reused));
    totT.text(`${d3.format(",")(all - reused)} of ${d3.format(",")(all)} input tokens prefilled · ${Math.round((reused / all) * 100)}% served from the cache`);
    totT2.text(
      order === "static"
        ? "Shared prefix first: later requests skip almost all of their prefill, so TTFT and cost drop."
        : "The question is the first difference, so nothing after it can be reused."
    );
  }

  buttons(document.querySelector("#prefix-controls"), {
    label: "Prompt layout",
    value: order,
    options: [
      { value: "static", label: "Static first, question last" },
      { value: "question", label: "Question first" },
    ],
    onChange: (v) => ((order = v), draw()),
  });
  draw(0);
}
