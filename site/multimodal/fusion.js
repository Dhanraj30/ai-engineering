// Fusion, two ways. (a) LLaVA-style: a projector maps image features into the
// LLM's token space and they are concatenated with text tokens, so Q, K and V
// all come from one mixed sequence. (b) Flamingo-style: frozen LM layers
// interleaved with gated cross-attention layers, where text supplies Q and image
// features supply K and V. A slider adds images: (a) the sequence grows, (b) it
// does not. 196 tokens per image is the ViT arithmetic from the patch figure.
import { d3, svgIn, C, slider, fmt } from "../shared/js/viz.js";
import { MOD, arrows, drawScene } from "./util.js";

const W = 1100;
const H = 548;
const PW = 530;
const ROW_Y = 300;
const ROW_H = 26;
const SQ = 20;
const SQ_GAP = 4;
const CHIP = 40;
const CHIP_GAP = 4;
const TEXT = ["What", "is", "in", "this", "?"];
const PER_IMAGE = 196;
const SQ_PER_IMAGE = 2;

export function mountFusion() {
  const controls = document.querySelector("#fusion-controls");
  const svg = svgIn("#fusion-viz", W, H, { label: "Two ways to fuse image and text: projection and concatenation versus cross-attention" });
  const url = arrows(svg, "mm-fus", { ink: C.ink, hl: C.orange }, 6);
  let N = 1;

  svg.append("line").attr("x1", W / 2).attr("x2", W / 2).attr("y1", 16).attr("y2", H - 16).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "2 6").attr("opacity", 0.4);

  const A = svg.append("g").attr("transform", "translate(15,0)");
  const B = svg.append("g").attr("transform", `translate(${W / 2 + 15},0)`);

  function header(g, title, sub) {
    g.append("text").attr("class", "viz-label").attr("x", 10).attr("y", 30).style("font-size", "14px").text(title);
    g.append("text").attr("class", "viz-text").attr("x", 10).attr("y", 50).style("font-size", "13px").attr("opacity", 0.75).text(sub);
  }

  // shared input row: image → vision encoder → adapter box; text prompt
  function inputs(g, adapter, adapterNote, clipId) {
    const y = 392;
    drawScene(g, { x: 10, y: y - 6, size: 52, stroke: 2, clipId });
    g.append("path").attr("d", `M66,${y + 20} H84`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", url("ink"));
    g.append("rect").attr("x", 88).attr("y", y).attr("width", 126).attr("height", 40).attr("rx", 3).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("text").attr("class", "viz-label").attr("x", 151).attr("y", y + 24).attr("text-anchor", "middle").style("font-size", "11px").text("vision encoder");
    g.append("path").attr("d", `M216,${y + 20} H236`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", url("ink"));
    g.append("rect").attr("x", 240).attr("y", y).attr("width", 138).attr("height", 40).attr("rx", 3).attr("fill", C.white).attr("stroke", C.orange).attr("stroke-width", 3);
    g.append("text").attr("class", "viz-label").attr("x", 309).attr("y", y + 24).attr("text-anchor", "middle").style("font-size", "11px").text(adapter);
    g.append("text").attr("class", "viz-text").attr("x", 309).attr("y", y + 58).attr("text-anchor", "middle").style("font-size", "12px").attr("opacity", 0.75).text(adapterNote);
  }

  /* ================= (a) project + concatenate ================= */
  header(A, "(a) Project and concatenate", "LLaVA-style: image tokens join the text in one sequence");
  A.append("rect").attr("x", 10).attr("y", 66).attr("width", PW - 20).attr("height", 222).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  A.append("text").attr("class", "viz-label").attr("x", 24).attr("y", 88).style("font-size", "12px").text("LLM · self-attention over the whole sequence");
  A.append("g")
    .selectAll("rect")
    .data(d3.range(2))
    .join("rect")
    .attr("x", 24)
    .attr("y", (i) => 100 + i * 22)
    .attr("width", PW - 48)
    .attr("height", 16)
    .attr("rx", 2)
    .attr("fill", C.magenta)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5);
  A.append("text").attr("class", "viz-text").attr("x", 24).attr("y", 164).style("font-size", "13px").html('<tspan style="fill:#ff9900;font-weight:700">Q</tspan>: the newest token · <tspan style="font-weight:700">K, V</tspan>: every token, image and text alike');
  const arcsA = A.append("g");
  const qA = A.append("text").attr("class", "viz-label halo").style("font-size", "13px").style("fill", C.orange).text("Q");
  const rowA = A.append("g");
  const segImgA = A.append("text").attr("class", "viz-text").attr("y", ROW_Y + ROW_H + 18).attr("text-anchor", "middle").style("font-size", "12px").text("image tokens");
  const segTxtA = A.append("text").attr("class", "viz-text").attr("y", ROW_Y + ROW_H + 18).attr("text-anchor", "middle").style("font-size", "12px").text("text tokens");
  inputs(A, "projector (MLP)", "trainable", "mm-fus-a");
  const upImgA = A.append("path").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", url("ink"));
  const readA1 = A.append("text").attr("class", "viz-mono").attr("x", 10).attr("y", 500).style("font-size", "14px").style("font-weight", 600);
  const readA2 = A.append("text").attr("class", "viz-text").attr("x", 10).attr("y", 524).style("font-size", "13.5px");

  /* ================= (b) cross-attention ================= */
  header(B, "(b) Cross-attention", "Flamingo-style: text queries look up image keys and values");
  const BW = 380;
  B.append("rect").attr("x", 10).attr("y", 66).attr("width", BW).attr("height", 206).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  B.append("text").attr("class", "viz-label").attr("x", 24).attr("y", 88).style("font-size", "12px").text("language model");
  const LAYERS = [
    { kind: "x", label: "gated cross-attention" },
    { kind: "lm", label: "LM layer · frozen" },
    { kind: "x", label: "gated cross-attention" },
    { kind: "lm", label: "LM layer · frozen" },
  ];
  const layerY = (i) => 98 + i * 42;
  const lb = B.append("g")
    .selectAll("g")
    .data(LAYERS)
    .join("g")
    .attr("transform", (d, i) => `translate(24,${layerY(i)})`);
  lb.append("rect")
    .attr("width", BW - 28)
    .attr("height", 32)
    .attr("rx", 2)
    .attr("fill", (d) => (d.kind === "x" ? C.white : C.stone))
    .attr("stroke", (d) => (d.kind === "x" ? C.orange : C.ink))
    .attr("stroke-width", (d) => (d.kind === "x" ? 3 : 1.5));
  lb.append("text")
    .attr("class", "viz-label")
    .attr("x", 12)
    .attr("y", 21)
    .style("font-size", "11px")
    .text((d) => d.label);
  lb.filter((d) => d.kind === "x")
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", BW - 40)
    .attr("y", 21)
    .attr("text-anchor", "end")
    .style("font-size", "11.5px")
    .text("tanh gate, starts at 0");

  // the image-feature bank (K, V)
  const bankX = 430;
  ["image", "features"].forEach((l, i) => B.append("text").attr("class", "viz-label").attr("x", bankX + 22).attr("y", 80 + i * 14).attr("text-anchor", "middle").style("font-size", "11px").text(l));
  B.append("text").attr("class", "viz-label").attr("x", bankX + 22).attr("y", 112).attr("text-anchor", "middle").style("font-size", "12px").style("fill", C.aqua).text("→ K, V");
  const bank = B.append("g");
  const kvArrows = B.append("g")
    .selectAll("path")
    .data(LAYERS.map((d, i) => ({ ...d, i })).filter((d) => d.kind === "x"))
    .join("path")
    .attr("fill", "none")
    .attr("stroke", C.aqua)
    .attr("stroke-width", 2.5)
    .attr("marker-end", url("ink"));

  // text-only sequence, Q upward
  const rowB = B.append("g");
  const bTokX = (i) => 120 + i * (CHIP + CHIP_GAP);
  rowB
    .selectAll("g")
    .data(TEXT)
    .join("g")
    .attr("transform", (t, i) => `translate(${bTokX(i)},${ROW_Y})`)
    .call((g) => {
      g.append("rect").attr("width", CHIP).attr("height", ROW_H).attr("rx", 2).attr("fill", MOD.text.fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
      g.append("text").attr("class", "viz-mono").attr("x", CHIP / 2).attr("y", 17).attr("text-anchor", "middle").style("font-size", "12px").text((t) => t);
    });
  const qx = bTokX(2) + CHIP / 2;
  B.append("path").attr("d", `M${qx},${ROW_Y - 3} V${276}`).attr("stroke", C.orange).attr("stroke-width", 3).attr("marker-end", url("hl"));
  B.append("text").attr("class", "viz-label halo").attr("x", qx + 14).attr("y", 292).style("font-size", "12px").style("fill", C.orange).text("Q from the text");
  B.append("text").attr("class", "viz-text").attr("x", bTokX(0) + (TEXT.length * (CHIP + CHIP_GAP)) / 2).attr("y", ROW_Y + ROW_H + 18).attr("text-anchor", "middle").style("font-size", "12px").text("text tokens: the only sequence the LM sees");
  inputs(B, "resampler", "squeezes features", "mm-fus-b");
  const upBank = B.append("path").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", url("ink"));
  const readB1 = B.append("text").attr("class", "viz-mono").attr("x", 10).attr("y", 500).style("font-size", "14px").style("font-weight", 600);
  const readB2 = B.append("text").attr("class", "viz-text").attr("x", 10).attr("y", 524).style("font-size", "13.5px");

  function draw() {
    /* ---- (a) the mixed sequence ---- */
    const items = [];
    for (let k = 0; k < N; k++) for (let j = 0; j < SQ_PER_IMAGE; j++) items.push({ key: `i${k}-${j}`, kind: "image", w: SQ });
    TEXT.forEach((t, i) => items.push({ key: `t${i}`, kind: "text", w: CHIP, t }));
    let x = 20;
    items.forEach((d, i) => {
      if (i && d.kind !== items[i - 1].kind) x += 8;
      d.x = x;
      x += d.w + (d.kind === "image" ? SQ_GAP : CHIP_GAP);
    });
    const last = items.at(-1);
    const qX = last.x + last.w / 2;

    const g = rowA
      .selectAll("g")
      .data(items, (d) => d.key)
      .join((enter) => {
        const e = enter.append("g").attr("transform", (d) => `translate(${d.x},${ROW_Y})`).style("opacity", 0);
        e.append("rect")
          .attr("width", (d) => d.w)
          .attr("height", ROW_H)
          .attr("rx", 2)
          .attr("fill", (d) => MOD[d.kind].fill)
          .attr("stroke", (d) => (d === last ? C.orange : C.ink))
          .attr("stroke-width", (d) => (d === last ? 3 : 1.5));
        e.filter((d) => d.kind === "text")
          .append("text")
          .attr("class", "viz-mono")
          .attr("x", CHIP / 2)
          .attr("y", 17)
          .attr("text-anchor", "middle")
          .style("font-size", "12px")
          .text((d) => d.t);
        return e;
      });
    g.transition("shift").duration(450).attr("transform", (d) => `translate(${d.x},${ROW_Y})`).style("opacity", 1);

    // attention from the last token (Q) to every token (K, V); image tokens weigh more
    const others = items.filter((d) => d !== last);
    arcsA
      .selectAll("path")
      .data(others, (d) => d.key)
      .join("path")
      .attr("fill", "none")
      .attr("stroke", C.orange)
      .attr("opacity", 0.85)
      .attr("stroke-width", (d) => (d.kind === "image" ? 2.6 : 1.2))
      .attr("d", (d) => {
        const cx = d.x + d.w / 2;
        const lift = Math.min(118, Math.abs(qX - cx) * 0.42 + 18);
        return `M${qX},${ROW_Y - 2} Q${(qX + cx) / 2},${ROW_Y - 2 - lift * 2} ${cx},${ROW_Y - 2}`;
      });
    qA.attr("x", qX + 26).attr("y", ROW_Y + 18);

    const x1 = last.x + last.w;
    const imgMid = (items[0].x + items[N * SQ_PER_IMAGE - 1].x + SQ) / 2;
    const txtMid = (items[N * SQ_PER_IMAGE].x + x1) / 2;
    segImgA.transition("shift").duration(450).attr("x", Math.max(44, imgMid));
    segTxtA.transition("shift").duration(450).attr("x", txtMid);
    upImgA.attr("d", `M309,390 C309,${ROW_Y + 80} ${imgMid},${ROW_Y + 70} ${imgMid},${ROW_Y + ROW_H + 28}`);

    const total = TEXT.length + N * PER_IMAGE;
    readA1.text(`sequence: 5 + ${N} × ${PER_IMAGE} = ${fmt.num(total)} tokens`);
    readA2.text(N === 1 ? "Each image you add makes this sequence longer." : `${N} images: context, compute and KV cache all grow with them.`);

    /* ---- (b) the bank of image features ---- */
    const bankTop = 178 - (N * 26) / 2;
    const bankItems = [];
    for (let k = 0; k < N; k++) for (let j = 0; j < SQ_PER_IMAGE; j++) bankItems.push({ key: `b${k}-${j}`, k, j });
    bank
      .selectAll("rect")
      .data(bankItems, (d) => d.key)
      .join((enter) => enter.append("rect").attr("width", SQ).attr("height", SQ).attr("rx", 2).attr("fill", MOD.image.fill).attr("stroke", C.ink).attr("stroke-width", 1.5).style("opacity", 0))
      .transition("shift")
      .duration(450)
      .attr("x", (d) => bankX + d.j * (SQ + SQ_GAP))
      .attr("y", (d) => bankTop + d.k * 26)
      .style("opacity", 1);
    kvArrows.attr("d", (d) => {
      const y = layerY(d.i) + 16;
      return `M${bankX - 6},${178} C${bankX - 24},${178} ${BW + 30},${y} ${BW + 4},${y}`;
    });
    upBank.attr("d", `M380,412 C440,412 ${bankX + 22},350 ${bankX + 22},${bankTop + N * 26 + 6}`);
    readB1.text(`sequence: 5 tokens, whatever the number of images`);
    readB2.text(`${N} image${N > 1 ? "s" : ""} enter${N > 1 ? "" : "s"} only as keys and values in the cross-attention layers.`);
  }

  slider(controls, {
    label: "Images in the prompt",
    min: 1,
    max: 4,
    step: 1,
    value: N,
    onInput: (v) => {
      N = v;
      draw();
    },
  });
  draw();
}
