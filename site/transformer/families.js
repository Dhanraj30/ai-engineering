// Three transformer families. Encoder-only: bidirectional attention, a vector
// per token. Decoder-only: causal attention, the next token. Encoder–decoder:
// the decoder's queries cross-attend to the encoder's keys and values
// (translation). Attention weights are illustrative.
import { d3, svgIn, C, buttons } from "../shared/js/viz.js";
import { arrowMarker, chip, vecCells, softmaxRow } from "./util.js";

const MODES = {
  enc: {
    toks: ["the", "dog", "[MASK]", "the", "man"],
    focus: 2,
    causal: false,
    box: "encoder × N",
    band: "self-attention · both directions",
    info: [
      ["attention", "bidirectional: every token sees every token"],
      ["trained to", "fill in masked tokens"],
      ["good at", "classification, embeddings, retrieval"],
      ["examples", "BERT and its descendants"],
    ],
    legend: ["Self-attention: Q, K and V all come from the same sequence."],
  },
  dec: {
    toks: ["the", "dog", "bites", "the"],
    focus: 3,
    causal: true,
    box: "decoder × N",
    band: "masked self-attention · looks back only",
    info: [
      ["attention", "causal: each token sees only earlier ones"],
      ["trained to", "predict the next token"],
      ["good at", "generation: chat, code, agents"],
      ["examples", "GPT, Llama, Mistral, Gemini"],
    ],
    legend: ["Self-attention: Q, K and V all come from the same sequence, masked so nothing looks ahead."],
  },
  encdec: {
    src: ["the", "dog", "bites"],
    toks: ["<s>", "le", "chien"],
    out: ["le", "chien", "mord"],
    focus: 2,
    info: [
      ["attention", "encoder: both ways · decoder: causal + cross"],
      ["trained to", "map one sequence to another"],
      ["good at", "translation, summarisation"],
      ["examples", "T5, the original 2017 Transformer"],
    ],
    legend: [
      "Self-attention: Q, K and V from the same sequence (inside the encoder, inside the decoder).",
      "Cross-attention: Q from the decoder; K and V from the encoder's outputs.",
    ],
  },
};
const CROSS = [
  [0.72, 0.18, 0.1],
  [0.14, 0.76, 0.1],
  [0.08, 0.2, 0.72],
];

function selfWeights(mode, f) {
  const m = MODES[mode];
  const n = m.toks.length;
  const special = {
    enc: { 2: [0.5, 3, 1, 0.5, 2.6] },
    dec: { 3: [0.6, 2.6, 2.4, 1.2] },
    encdec: { 0: [1], 1: [1.6, 1], 2: [0.4, 2.2, 1] },
  }[mode][f];
  const s = d3.range(n).map((j) => {
    if (m.causal !== false && mode !== "enc" && j > f) return -Infinity;
    if (special) return special[j] ?? -Infinity;
    return j === f ? 1 : Math.abs(j - f) === 1 ? 2 : 0.3;
  });
  return softmaxRow(s);
}

export function mountFamilies() {
  const W = 1100;
  const H = 480;
  const svg = svgIn("#families-viz", W, H, { label: "Encoder-only, decoder-only and encoder–decoder transformers" });
  const controls = document.querySelector("#families-controls");
  const arrow = arrowMarker(svg, "fam-arrow", C.ink, 6);
  const defs = svg.select("defs");
  const pat = defs.append("pattern").attr("id", "fam-hatch").attr("patternUnits", "userSpaceOnUse").attr("width", 6).attr("height", 6).attr("patternTransform", "rotate(45)");
  pat.append("rect").attr("width", 6).attr("height", 6).attr("fill", C.paper);
  pat.append("line").attr("y2", 6).attr("stroke", C.stone).attr("stroke-width", 3);

  const scene = svg.append("g");
  const side = svg.append("g");
  const legend = svg.append("g");

  let mode = "dec";
  let focus = MODES.dec.focus;

  function arc(x1, x2, y, color, w) {
    if (x1 === x2)
      return scene
        .append("path")
        .attr("d", `M${x1 - 9},${y} C${x1 - 18},${y - 30} ${x1 + 18},${y - 30} ${x1 + 9},${y}`)
        .attr("fill", "none")
        .attr("stroke", color)
        .attr("stroke-width", 1.5 + w * 12)
        .attr("stroke-linecap", "round")
        .attr("stroke-opacity", 0.85);
    const h = 2 * (14 + Math.abs(x2 - x1) * 0.2);
    return scene
      .append("path")
      .attr("d", `M${x1},${y} Q${(x1 + x2) / 2},${y - h} ${x2},${y}`)
      .attr("fill", "none")
      .attr("stroke", color)
      .attr("stroke-width", 1.5 + w * 12)
      .attr("stroke-linecap", "round")
      .attr("stroke-opacity", 0.85);
  }

  function stackBox(x, w, title, band, bandY = 190) {
    scene.append("rect").attr("x", x).attr("y", 150).attr("width", w).attr("height", 245).attr("fill", C.white).attr("fill-opacity", 0.7).attr("stroke", C.ink).attr("stroke-width", 3);
    scene.append("text").attr("class", "viz-label").attr("x", x + 14).attr("y", 172).text(title);
    if (band) scene.append("text").attr("class", "viz-text").attr("x", x + 14).attr("y", bandY).style("font-size", "12px").text(band);
  }

  function tokenRow(toks, xs, y, onPick, causalFrom = null) {
    toks.forEach((t, k) => {
      const future = causalFrom !== null && k > causalFrom;
      const c = chip(scene, t, { x: xs[k], y, w: 80, h: 30, size: 13, fill: k === focus && onPick ? C.orange : future ? C.paper : C.peach });
      if (future) c.style("opacity", 0.45);
      if (onPick)
        c.style("cursor", "pointer").on("mouseenter click", () => {
          if (focus !== k) {
            focus = k;
            render();
          }
        });
    });
  }

  function single() {
    const m = MODES[mode];
    const n = m.toks.length;
    const xs = d3.range(n).map((k) => 140 + k * 110);
    stackBox(60, 600, m.box, m.band);
    const w = selfWeights(mode, focus);
    w.forEach((wj, j) => {
      if (wj > 0.02) arc(xs[focus], xs[j], 342, C.rose, wj);
    });
    tokenRow(m.toks, xs, 362, true, m.causal ? focus : null);
    if (mode === "enc") {
      scene.append("text").attr("class", "viz-label").attr("x", 60).attr("y", 36).text("output: a vector for every token");
      xs.forEach((x, k) => {
        vecCells(scene, d3.range(5).map((d) => Math.sin(k * 1.9 + d * 1.3)), { x: x - 25, y: 104, size: 10 });
        scene.append("path").attr("d", `M${x},148 V122`).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("marker-end", arrow);
      });
      chip(scene, "bites", { x: xs[2], y: 76, w: 70, h: 26, fill: C.banana, size: 13 });
      scene.append("text").attr("class", "viz-text").attr("x", xs[2] + 44).attr("y", 80).style("font-size", "12px").text("← the masked word, from both sides");
    } else {
      scene.append("text").attr("class", "viz-label").attr("x", 60).attr("y", 36).text("output: the next token");
      const lx = xs[n - 1];
      scene.append("path").attr("d", `M${lx},148 V112`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow);
      chip(scene, "man", { x: lx, y: 92, w: 70, h: 28, fill: C.banana, size: 14 });
      scene.append("text").attr("class", "viz-text").attr("x", lx + 46).attr("y", 97).style("font-size", "12px").text("← then append it and go again");
      if (focus < n - 1)
        scene
          .append("text")
          .attr("class", "viz-text")
          .attr("x", 60)
          .attr("y", 132)
          .style("font-size", "12px")
          .text(`“${m.toks[focus]}” can't see the greyed tokens after it.`);
    }
  }

  function encdec() {
    const m = MODES.encdec;
    const ex = [85, 165, 245];
    const dx = [455, 545, 635];
    const kvY = (j) => 200 + j * 28; // encoder outputs, stacked in the gap between the stacks
    stackBox(30, 270, "encoder × N", "self-attention · both directions", 190);
    stackBox(400, 290, "decoder × N", null);
    scene.append("rect").attr("x", 412).attr("y", 184).attr("width", 266).attr("height", 76).attr("fill", C.rose).attr("fill-opacity", 0.1).attr("stroke", C.rose).attr("stroke-width", 1.5);
    scene.append("text").attr("class", "viz-label").attr("x", 666).attr("y", 202).attr("text-anchor", "end").style("font-size", "11px").style("fill", C.rose).text("cross-attention");
    scene.append("text").attr("class", "viz-text").attr("x", 414).attr("y", 284).style("font-size", "12px").text("masked self-attention");
    scene.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 36).text("translation: English → French");
    scene.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 56).style("font-size", "12px").text("The encoder reads the whole source at once;");
    scene.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 72).style("font-size", "12px").text("the decoder writes the French one word at a time.");

    // encoder: faint bidirectional arcs over the source
    [
      [0, 1],
      [1, 2],
      [0, 2],
    ].forEach(([a, b]) => arc(ex[a], ex[b], 342, C.rose, 0.05).attr("stroke-opacity", 0.35));
    tokenRow(m.src, ex, 362, null);

    // encoder outputs leave through the right wall and become K and V
    scene.append("text").attr("class", "viz-label").attr("x", 350).attr("y", 182).attr("text-anchor", "middle").style("font-size", "11px").text("K, V");
    m.src.forEach((t, j) => {
      scene.append("text").attr("class", "viz-mono").attr("x", 284).attr("y", kvY(j) + 9).attr("text-anchor", "end").style("font-size", "11px").text(t);
      scene.append("path").attr("d", `M288,${kvY(j) + 5} H318`).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("marker-end", arrow);
      vecCells(scene, d3.range(5).map((d) => Math.cos(j * 2.1 + d * 1.1)), { x: 324, y: kvY(j), size: 10 });
    });

    // decoder self-attention (causal)
    const w = selfWeights("encdec", focus);
    w.forEach((wj, j) => {
      if (wj > 0.02) arc(dx[focus], dx[j], 342, C.rose, wj);
    });
    tokenRow(m.toks, dx, 362, true, focus);

    // cross-attention: the decoder's query reads the encoder's keys and values
    const qx = dx[focus];
    const qy = 236;
    CROSS[focus].forEach((wj, j) => {
      scene
        .append("path")
        .attr("d", `M376,${kvY(j) + 5} C${Math.min(qx - 40, 430)},${kvY(j) + 5} ${qx - 50},${qy} ${qx - 9},${qy}`)
        .attr("fill", "none")
        .attr("stroke", C.rose)
        .attr("stroke-width", 1.5 + wj * 12)
        .attr("stroke-linecap", "round")
        .attr("stroke-opacity", 0.8);
      scene
        .append("text")
        .attr("class", "viz-mono")
        .attr("x", 349)
        .attr("y", kvY(j) - 3)
        .attr("text-anchor", "middle")
        .style("font-size", "10px")
        .text(`${Math.round(wj * 100)}%`);
    });
    scene.append("circle").attr("cx", qx).attr("cy", qy).attr("r", 7).attr("fill", C.peach).attr("stroke", C.coral).attr("stroke-width", 3);
    scene.append("text").attr("class", "viz-mono halo").attr("x", qx + 12).attr("y", qy + 4).style("font-size", "12px").text("Q");

    // decoder outputs
    scene.append("text").attr("class", "viz-label").attr("x", 400).attr("y", 36).text("decoder output: the next word");
    dx.forEach((x, k) => {
      const c = chip(scene, m.out[k], { x, y: 76, w: 70, h: 26, fill: k === focus ? C.banana : C.white, size: 13 });
      if (k !== focus) c.style("opacity", 0.5);
      scene.append("path").attr("d", `M${x},148 V94`).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-opacity", k === focus ? 1 : 0.35).attr("marker-end", arrow);
    });
  }

  function grid(x, y, rows, cols, allowed, title, cs, focusRow) {
    side.append("text").attr("class", "viz-label").attr("x", x).attr("y", y - 10).style("font-size", "10px").text(title);
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < cols; j++)
        side
          .append("rect")
          .attr("x", x + j * cs)
          .attr("y", y + i * cs)
          .attr("width", cs)
          .attr("height", cs)
          .attr("fill", allowed(i, j) ? C.salmon : "url(#fam-hatch)")
          .attr("stroke", C.ink)
          .attr("stroke-width", 1);
    if (focusRow !== null)
      side
        .append("rect")
        .attr("x", x)
        .attr("y", y + focusRow * cs)
        .attr("width", cols * cs)
        .attr("height", cs)
        .attr("fill", "none")
        .attr("stroke", C.orange)
        .attr("stroke-width", 3);
  }

  function render() {
    scene.selectAll("*").remove();
    side.selectAll("*").remove();
    legend.selectAll("*").remove();
    const m = MODES[mode];
    if (mode === "encdec") encdec();
    else single();

    side.append("text").attr("class", "viz-label").attr("x", 720).attr("y", 36).text("who can see whom");
    if (mode === "encdec") {
      grid(720, 62, 3, 3, () => true, "encoder self", 22, null);
      grid(830, 62, 3, 3, (i, j) => j <= i, "decoder self", 22, focus);
      grid(940, 62, 3, 3, () => true, "cross (dec → enc)", 22, focus);
    } else {
      const n = m.toks.length;
      grid(720, 62, n, n, (i, j) => !m.causal || j <= i, mode === "enc" ? "rows: queries · columns: keys" : "rows: queries · columns: keys (causal)", 22, focus);
    }
    m.info.forEach(([k, v], i) => {
      side.append("text").attr("class", "viz-label").attr("x", 720).attr("y", 214 + i * 46).style("font-size", "11px").text(k);
      side.append("text").attr("class", "viz-text").attr("x", 720).attr("y", 232 + i * 46).style("font-size", "13px").text(v);
    });
    m.legend.forEach((l, i) =>
      legend
        .append("text")
        .attr("class", "viz-text")
        .attr("x", 40)
        .attr("y", 432 + i * 20)
        .style("font-size", "13px")
        .style("font-weight", l.startsWith("Cross") ? 700 : 400)
        .text(l)
    );
  }

  buttons(controls, {
    label: "Family",
    options: [
      { label: "Encoder-only", value: "enc" },
      { label: "Decoder-only", value: "dec" },
      { label: "Encoder–decoder", value: "encdec" },
    ],
    value: mode,
    onChange: (v) => {
      mode = v;
      focus = MODES[v].focus;
      render();
    },
  });
  render();
}
