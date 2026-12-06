import { d3, svgIn, C, buttons, slider, softmax, rng } from "../shared/js/viz.js";

const TOKS = ["The", "animal", "didn", "'t", "cross", "the", "street", "because", "it", "was", "too", "tired"];
const N = TOKS.length;

// Raw attention scores per head: score(i = query, j = key). Hand-built to
// mirror patterns documented in real models; softmax turns them into weights.
const HEADS = {
  coref: {
    label: "Coreference",
    note: "Links a pronoun to the noun it refers to: “it” → “animal”.",
    score(i, j) {
      let s = i === j ? 1.2 : 0;
      if (i === 8) s += { 1: 4.2, 6: 2.1, 0: 0.4 }[j] ?? 0;
      if (i === 9) s += { 8: 2.6, 1: 2.2 }[j] ?? 0;
      if (i === 11) s += { 1: 3.2, 8: 2.6 }[j] ?? 0;
      if (i === 10) s += { 11: 2.5, 9: 1.2 }[j] ?? 0;
      return s;
    },
  },
  prev: {
    label: "Previous token",
    note: "Each token mostly looks one step back, a pattern found in almost every model.",
    score(i, j) {
      if (j === i - 1) return 4.2;
      if (j === i) return 1.4;
      if (j === i + 1) return 0.8;
      return 0;
    },
  },
  syntax: {
    label: "Syntax",
    note: "Verbs find their subjects and objects; with the mask off, “the” can look ahead to its noun.",
    score(i, j) {
      const m = {
        2: { 1: 3.2 },
        3: { 2: 3.4 },
        4: { 1: 3.6, 2: 2.0 },
        5: { 6: 3.2, 4: 1.0 },
        6: { 4: 2.8, 5: 1.6 },
        7: { 4: 2.0, 11: 2.6 },
        8: { 9: 2.2 },
        9: { 8: 3.6 },
        10: { 11: 3.0 },
        11: { 9: 2.6, 8: 2.0 },
        0: { 1: 3.0 },
        1: { 4: 2.4 },
      };
      return (i === j ? 1.2 : 0) + (m[i]?.[j] ?? 0);
    },
  },
  sink: {
    label: "First-token sink",
    note: "Many heads park unused attention on the first token when nothing else is relevant.",
    score(i, j) {
      return (j === 0 ? 3.6 : 0) + (i === j ? 1 : 0);
    },
  },
};

function weights(head, causal) {
  return d3.range(N).map((i) => {
    const allowed = d3.range(N).filter((j) => !causal || j <= i);
    const p = softmax(allowed.map((j) => HEADS[head].score(i, j)));
    const row = new Array(N).fill(0);
    allowed.forEach((j, k) => (row[j] = p[k]));
    return row;
  });
}

export function mountAttention() {
  const W = 1100;
  const H = 400;
  const svg = svgIn("#attn-viz", W, H, { label: "Interactive attention patterns" });

  let head = "coref";
  let causal = true;
  let sel = 8;
  let A = weights(head, causal);

  /* ---- left: query/key rows ---- */
  const lx = d3.scalePoint().domain(d3.range(N)).range([60, 660]).padding(0.1);
  const qY = 78;
  const kY = 300;
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 34).text("query (hover a word)");
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 350).text("keys it attends to");

  const linesG = svg.append("g");
  const qG = svg
    .append("g")
    .selectAll("g")
    .data(d3.range(N))
    .join("g")
    .attr("transform", (i) => `translate(${lx(i)},${qY})`)
    .style("cursor", "pointer")
    .on("mouseenter click", (e, i) => select(i));
  qG.append("rect").attr("x", -26).attr("y", -15).attr("width", 52).attr("height", 30).attr("rx", 3).attr("stroke", C.ink).attr("stroke-width", 2);
  qG.append("text").attr("class", "viz-text").attr("text-anchor", "middle").attr("y", 5).style("font-size", "12px").style("font-weight", 600).text((i) => TOKS[i]);

  const kG = svg
    .append("g")
    .selectAll("g")
    .data(d3.range(N))
    .join("g")
    .attr("transform", (i) => `translate(${lx(i)},${kY})`);
  kG.append("rect").attr("x", -26).attr("y", -15).attr("width", 52).attr("height", 30).attr("rx", 3).attr("stroke", C.ink).attr("stroke-width", 2);
  kG.append("text").attr("class", "viz-text").attr("text-anchor", "middle").attr("y", 5).style("font-size", "12px").text((i) => TOKS[i]);
  const kW = kG.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").attr("y", 32).style("font-size", "10px");

  const noteT = svg.append("text").attr("class", "viz-text").attr("x", 360).attr("y", 385).attr("text-anchor", "middle").style("font-size", "13px");

  /* ---- right: heatmap ---- */
  const cell = 22;
  const hx = 790;
  const hy = 92;
  svg.append("text").attr("class", "viz-label").attr("x", hx - 70).attr("y", 24).text("attention matrix");
  const heat = d3.scaleSequential(d3.interpolateRgb(C.white, C.rose)).domain([0, 1]);
  const rowsG = svg.append("g").attr("transform", `translate(${hx},${hy})`);
  const cells = rowsG
    .selectAll("rect.cell")
    .data(d3.range(N * N))
    .join("rect")
    .attr("class", "cell")
    .attr("x", (k) => (k % N) * cell)
    .attr("y", (k) => Math.floor(k / N) * cell)
    .attr("width", cell)
    .attr("height", cell)
    .attr("stroke", C.stone)
    .attr("stroke-width", 0.5)
    .on("mouseenter", (e, k) => select(Math.floor(k / N)));
  const rowHL = rowsG.append("rect").attr("x", -2).attr("width", N * cell + 4).attr("height", cell).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
  rowsG
    .selectAll("text.r")
    .data(TOKS)
    .join("text")
    .attr("class", "r viz-text")
    .attr("x", -6)
    .attr("y", (d, i) => i * cell + cell / 2 + 4)
    .attr("text-anchor", "end")
    .style("font-size", "11px")
    .text((d) => d);
  rowsG
    .selectAll("text.c")
    .data(TOKS)
    .join("text")
    .attr("class", "c viz-text")
    .attr("transform", (d, i) => `translate(${i * cell + cell / 2 + 4},-6) rotate(-55)`)
    .style("font-size", "11px")
    .text((d) => d);
  svg.append("text").attr("class", "viz-text muted").attr("x", hx + (N * cell) / 2).attr("y", hy + N * cell + 22).attr("text-anchor", "middle").style("font-size", "11px").text("rows = query · columns = key");

  function draw() {
    const row = A[sel];
    const lines = linesG.selectAll("path").data(d3.range(N));
    lines
      .join("path")
      .attr("fill", "none")
      .attr("stroke", C.rose)
      .attr("stroke-linecap", "round")
      .transition()
      .duration(350)
      .attr("d", (j) => `M${lx(sel)},${qY + 16} C${lx(sel)},${(qY + kY) / 2} ${lx(j)},${(qY + kY) / 2} ${lx(j)},${kY - 16}`)
      .attr("stroke-width", (j) => (row[j] > 0.005 ? 1 + row[j] * 18 : 0))
      .attr("opacity", (j) => (row[j] > 0.005 ? 0.25 + row[j] * 0.75 : 0));

    qG.select("rect").attr("fill", (i) => (i === sel ? C.peach : C.white)).attr("stroke-width", (i) => (i === sel ? 3 : 2));
    kG.select("rect")
      .transition()
      .duration(350)
      .attr("fill", (j) => heat(row[j]))
      .attr("stroke-dasharray", (j) => (causal && j > sel ? "4 3" : null))
      .attr("opacity", (j) => (causal && j > sel ? 0.4 : 1));
    kW.text((j) => (row[j] >= 0.01 ? row[j].toFixed(2) : causal && j > sel ? "masked" : ""));

    cells
      .transition()
      .duration(350)
      .attr("fill", (k) => {
        const i = Math.floor(k / N);
        const j = k % N;
        return causal && j > i ? "#eef0f0" : heat(A[i][j]);
      });
    rowHL.transition().duration(200).attr("y", sel * cell);
    noteT.text(HEADS[head].note);
  }

  function select(i) {
    sel = i;
    draw();
  }

  const ctr = document.querySelector("#attn-controls");
  buttons(ctr, {
    label: "Head",
    small: true,
    value: head,
    options: Object.entries(HEADS).map(([value, h]) => ({ value, label: h.label })),
    onChange: (v) => {
      head = v;
      A = weights(head, causal);
      draw();
    },
  });
  buttons(ctr, {
    label: "Mask",
    small: true,
    value: true,
    options: [
      { value: true, label: "Causal (GPT-style)" },
      { value: false, label: "Off (BERT-style)" },
    ],
    onChange: (v) => {
      causal = v;
      A = weights(head, causal);
      draw();
    },
  });
  draw();
}

/* ---------------- Why divide by sqrt(d_k) ---------------- */
export function mountScaleDemo() {
  const W = 760;
  const H = 280;
  const svg = svgIn("#scale-viz", W, H, { label: "Softmax with and without scaling by root d_k" });
  const DIMS = [4, 8, 16, 32, 64, 128, 256, 512, 1024];
  const K = 8;
  const rand = rng(7);
  const gauss = () => {
    const u = 1 - rand();
    const v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const q = d3.range(1024).map(gauss);
  const keys = d3.range(K).map(() => d3.range(1024).map(gauss));

  const panels = [
    { x: 40, title: "softmax(q·k)", scaled: false },
    { x: 410, title: "softmax(q·k / √dₖ)", scaled: true },
  ];
  const pw = 310;
  const ph = 170;
  const y = d3.scaleLinear().domain([0, 1]).range([ph, 0]);
  const x = d3.scaleBand().domain(d3.range(K)).range([0, pw]).padding(0.18);

  const pg = svg
    .selectAll("g.panel")
    .data(panels)
    .join("g")
    .attr("class", "panel")
    .attr("transform", (d) => `translate(${d.x},50)`);
  pg.append("text").attr("class", "viz-label").attr("y", -22).text((d) => d.title);
  pg.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(4).tickFormat(d3.format(".0%")));
  pg.append("line").attr("x1", 0).attr("x2", pw).attr("y1", ph).attr("y2", ph).attr("stroke", C.ink).attr("stroke-width", 2);
  pg.append("text").attr("class", "viz-text max").attr("x", pw).attr("y", -22).attr("text-anchor", "end").style("font-size", "12px");
  pg.selectAll("rect")
    .data(d3.range(K))
    .join("rect")
    .attr("x", (k) => x(k))
    .attr("width", x.bandwidth())
    .attr("y", ph)
    .attr("height", 0)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5);
  pg.selectAll("text.k")
    .data(d3.range(K))
    .join("text")
    .attr("class", "k viz-mono")
    .attr("x", (k) => x(k) + x.bandwidth() / 2)
    .attr("y", ph + 16)
    .attr("text-anchor", "middle")
    .style("font-size", "10px")
    .text((k) => `k${k + 1}`);

  function draw(di) {
    const d = DIMS[di];
    const dots = keys.map((k) => d3.sum(d3.range(d), (i) => q[i] * k[i]));
    pg.each(function (p) {
      const w = softmax(p.scaled ? dots.map((v) => v / Math.sqrt(d)) : dots);
      const g = d3.select(this);
      g.selectAll("rect")
        .data(w)
        .transition()
        .duration(400)
        .attr("y", (v) => y(v))
        .attr("height", (v) => ph - y(v))
        .attr("fill", (v) => (v === Math.max(...w) ? C.magenta : C.peach));
      g.select(".max").text(`max weight ${(Math.max(...w) * 100).toFixed(0)}%`);
    });
  }

  slider(document.querySelector("#scale-controls"), {
    label: "Key dimension dₖ",
    min: 0,
    max: DIMS.length - 1,
    value: 2,
    format: (i) => DIMS[i],
    onInput: draw,
  });
  draw(2);
}
