// Five ways to spread a model over four GPUs. Each GPU box shows a toy model
// (rows = 4 layers, columns = quarters of each layer's weights, or the 4
// experts of an MoE layer); colour marks what that GPU holds. The strip on top
// is the input and the lines show where it goes.
import { d3, svgIn, C, buttons } from "../shared/js/viz.js";
import { arrowMarker } from "./util.js";

const GPU = [C.magenta, C.sky, C.orange, C.mint];
const ROUTE = [0, 2, 1, 3, 1, 0, 3, 2, 2, 0, 1, 3, 0, 2, 3, 1]; // expert chosen per token (illustrative)

const MODES = {
  data: {
    label: "Replica / data",
    title: "replica (data) parallelism",
    split: "the whole model is copied; requests are spread across the copies",
    when: "When: to scale throughput.",
    comm: "no traffic between GPUs: each copy serves its own requests",
    key: "rows = layers · columns = quarters of each layer's weights",
    owns: () => true,
    holds: (g) => `full model · request ${g + 1}`,
  },
  tensor: {
    label: "Tensor",
    title: "tensor parallelism",
    split: "every weight matrix is cut into slices; each GPU holds one slice of every layer",
    when: "When: the model does not fit on one GPU; lowers latency; needs a fast interconnect.",
    comm: "partial results are combined after every layer: lots of fast GPU-to-GPU traffic",
    key: "rows = layers · columns = quarters of each layer's weights",
    owns: (g, l, c) => c === g,
    holds: (g) => `slice ${g + 1} of every layer`,
  },
  pipeline: {
    label: "Pipeline",
    title: "pipeline parallelism",
    split: "consecutive layers live on different GPUs",
    when: "When: very large models; adds pipeline bubbles (GPUs idle while they wait for the previous stage).",
    comm: "activations hand off from one stage to the next",
    key: "rows = layers · columns = quarters of each layer's weights",
    owns: (g, l) => l === g,
    holds: (g) => `layer ${g + 1} only`,
  },
  context: {
    label: "Context",
    title: "context (sequence) parallelism",
    split: "one long sequence is split into chunks across GPUs",
    when: "When: very long contexts.",
    comm: "attention still needs every chunk, so GPUs exchange data",
    key: "rows = layers · columns = quarters of each layer's weights",
    owns: () => true,
    holds: (g) => `full model · tokens ${g * 4 + 1}–${g * 4 + 4}`,
  },
  expert: {
    label: "Expert",
    title: "expert parallelism",
    split: "the experts of each MoE layer are placed on different GPUs",
    when: "When: mixture-of-experts (MoE) models.",
    comm: "each token is sent to the GPU that holds its chosen expert",
    key: "rows = MoE layers · columns = the 4 experts in each layer",
    owns: (g, l, c) => c === g,
    holds: (g) => `expert ${g + 1} of every layer`,
  },
};

export function mountParallel() {
  const W = 1000;
  const H = 470;
  const svg = svgIn("#parallel-viz", W, H, { label: "Five ways to split a model across four GPUs" });
  const arrow = arrowMarker(svg, "pp-arrow", C.ink, 6);
  let mode = "data";

  const title = svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 30).style("font-size", "14px");
  const split = svg.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 50).style("font-size", "13.5px");

  /* ---- input strip ---- */
  const tokX = (i, gapped) => 262 + i * 30 + (gapped ? Math.floor(i / 4) * 14 - 21 : 0);
  const ty = 80;
  svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", ty + 15).text("input");
  const inputNote = svg.append("text").attr("class", "viz-text").attr("x", 30).attr("y", ty + 32).style("font-size", "12px");
  const toks = svg
    .append("g")
    .selectAll("rect")
    .data(d3.range(16))
    .join("rect")
    .attr("y", ty)
    .attr("width", 24)
    .attr("height", 22)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5);
  const groupLab = svg
    .append("g")
    .selectAll("text")
    .data(d3.range(4))
    .join("text")
    .attr("class", "viz-mono")
    .attr("y", ty - 6)
    .attr("text-anchor", "middle")
    .style("font-size", "11px");
  const routeG = svg.append("g");

  /* ---- GPU boxes ---- */
  const bw = 214;
  const by = 172;
  const bh = 186;
  const boxX = (g) => 30 + g * 242;
  const cellW = 38;
  const cellH = 24;
  const boxes = d3.range(4).map((g) => {
    const G = svg.append("g").attr("transform", `translate(${boxX(g)},${by})`);
    G.append("rect").attr("width", bw).attr("height", bh).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
    G.append("rect").attr("width", bw).attr("height", 26).attr("fill", GPU[g]).attr("stroke", C.ink).attr("stroke-width", 2.5);
    G.append("text")
      .attr("class", "viz-label")
      .attr("x", 10)
      .attr("y", 18)
      .style("fill", g === 1 ? C.white : C.ink)
      .text(`GPU ${g + 1}`);
    const cells = G.append("g")
      .attr("transform", "translate(40,38)")
      .selectAll("g")
      .data(d3.range(16).map((k) => ({ l: Math.floor(k / 4), c: k % 4 })))
      .join("g")
      .attr("transform", (d) => `translate(${d.c * (cellW + 4)},${d.l * (cellH + 4)})`);
    cells.append("rect").attr("width", cellW).attr("height", cellH).attr("stroke-width", 1.5);
    const ct = cells
      .append("text")
      .attr("class", "viz-mono")
      .attr("x", cellW / 2)
      .attr("y", cellH / 2 + 4)
      .attr("text-anchor", "middle")
      .style("font-size", "11px");
    G.selectAll("text.l")
      .data(d3.range(4))
      .join("text")
      .attr("class", "l viz-mono")
      .attr("x", 12)
      .attr("y", (l) => 38 + l * (cellH + 4) + cellH / 2 + 4)
      .style("font-size", "11px")
      .text((l) => `L${l + 1}`);
    const holds = G.append("text").attr("class", "viz-text").attr("x", bw / 2).attr("y", bh - 20).attr("text-anchor", "middle").style("font-size", "12.5px").style("font-weight", 700);
    return { G, cells, ct, holds };
  });
  const keyT = svg.append("text").attr("class", "viz-text").attr("x", W - 30).attr("y", 30).attr("text-anchor", "end").style("font-size", "12px").style("font-style", "italic");

  /* ---- communication ---- */
  const commG = svg.append("g");
  const commT = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", by + bh + 52).attr("text-anchor", "middle").style("font-size", "13.5px");
  const whenT = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", by + bh + 80).attr("text-anchor", "middle").style("font-size", "13.5px").style("font-weight", 700);

  function draw(dur = 500) {
    const M = MODES[mode];
    title.text(M.title);
    split.text(M.split);
    keyT.text(`inside each GPU: ${M.key}`);

    // input strip
    const gapped = mode === "data";
    const tokFill = (i) => {
      if (mode === "data" || mode === "context") return GPU[Math.floor(i / 4)];
      if (mode === "expert") return GPU[ROUTE[i]];
      return C.peach;
    };
    toks
      .transition()
      .duration(dur)
      .attr("x", (i) => tokX(i, gapped))
      .attr("fill", tokFill);
    groupLab
      .text((g) => (mode === "data" ? `request ${g + 1}` : mode === "context" ? `chunk ${g + 1}` : ""))
      .transition()
      .duration(dur)
      .attr("x", (g) => (tokX(g * 4, gapped) + tokX(g * 4 + 3, gapped) + 24) / 2);
    inputNote.text(
      { data: "4 separate requests", tensor: "one request", pipeline: "one request", context: "one long sequence", expert: "tokens, routed one by one" }[mode]
    );

    // routing lines from the input to the GPUs
    const top = ty + 24;
    const bot = by - 26;
    const gx = (g) => boxX(g) + bw / 2;
    let routes = [];
    if (mode === "data" || mode === "context")
      routes = d3.range(4).map((g) => ({ x1: (tokX(g * 4, gapped) + tokX(g * 4 + 3, gapped) + 24) / 2, x2: gx(g), c: GPU[g] }));
    else if (mode === "tensor") routes = d3.range(4).map((g) => ({ x1: 500, x2: gx(g), c: C.ink }));
    else if (mode === "pipeline") routes = [{ x1: 500, x2: gx(0), c: C.ink }];
    else routes = d3.range(16).map((i) => ({ x1: tokX(i, false) + 12, x2: gx(ROUTE[i]) - 30 + i * 4, c: GPU[ROUTE[i]] }));
    routeG
      .selectAll("path")
      .data(routes)
      .join("path")
      .attr("fill", "none")
      .attr("stroke-width", mode === "expert" ? 1.6 : 2.5)
      .attr("marker-end", mode === "expert" ? null : arrow)
      .attr("stroke", (d) => d.c)
      .attr("d", (d) => `M${d.x1},${top} C${d.x1},${(top + bot) / 2} ${d.x2},${(top + bot) / 2} ${d.x2},${bot}`)
      .style("opacity", 0)
      .transition()
      .duration(dur)
      .style("opacity", mode === "expert" ? 0.75 : 1);

    // what each GPU holds
    boxes.forEach((b, g) => {
      b.cells
        .select("rect")
        .attr("stroke-dasharray", (d) => (M.owns(g, d.l, d.c) ? null : "3 3"))
        .attr("stroke", (d) => (M.owns(g, d.l, d.c) ? C.ink : C.stone))
        .transition()
        .duration(dur)
        .attr("fill", (d) => (M.owns(g, d.l, d.c) ? GPU[g] : C.white));
      b.ct.text((d) => (mode === "expert" ? `E${d.c + 1}` : "")).style("fill", (d) => (g === 1 && M.owns(g, d.l, d.c) ? C.white : C.ink)).style("opacity", (d) => (M.owns(g, d.l, d.c) ? 1 : 0.45));
      b.holds.text(M.holds(g));
    });

    // communication between GPUs
    commG.selectAll("*").remove();
    const cy = by + bh + 22;
    const link = (x1, x2, both) => {
      commG
        .append("path")
        .attr("d", `M${x1},${cy} H${x2}`)
        .attr("stroke", C.ink)
        .attr("stroke-width", 2.5)
        .attr("fill", "none")
        .attr("marker-end", arrow)
        .attr("marker-start", both ? arrow : null);
    };
    if (mode === "pipeline") {
      d3.range(3).forEach((g) =>
        commG
          .append("path")
          .attr("d", `M${boxX(g) + bw + 3},${by + bh / 2} H${boxX(g + 1) - 3}`)
          .attr("stroke", C.ink)
          .attr("stroke-width", 3)
          .attr("marker-end", arrow)
      );
    } else if (mode === "tensor") {
      link(gx(0), gx(3), true);
      d3.range(4).forEach((g) => commG.append("line").attr("x1", gx(g)).attr("x2", gx(g)).attr("y1", by + bh).attr("y2", cy).attr("stroke", C.ink).attr("stroke-width", 2.5));
    } else if (mode === "context") {
      commG
        .append("path")
        .attr("d", `M${gx(0)},${by + bh} V${cy} H${gx(3)} V${by + bh + 2}`)
        .attr("fill", "none")
        .attr("stroke", C.ink)
        .attr("stroke-width", 2.5)
        .attr("stroke-dasharray", "6 4")
        .attr("marker-end", arrow);
      [1, 2].forEach((g) => commG.append("line").attr("x1", gx(g)).attr("x2", gx(g)).attr("y1", by + bh).attr("y2", cy).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("stroke-dasharray", "6 4"));
    }
    commG.style("opacity", 0).transition().duration(dur).style("opacity", 1);
    commT.text(M.comm);
    whenT.text(M.when);
  }

  buttons(document.querySelector("#parallel-controls"), {
    label: "Strategy",
    value: mode,
    small: true,
    options: Object.entries(MODES).map(([value, m]) => ({ value, label: m.label })),
    onChange: (v) => ((mode = v), draw()),
  });
  draw(0);
}
