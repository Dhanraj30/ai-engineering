// Image → patches → visual tokens (ViT). The image is cut into p×p-pixel
// patches; each patch is flattened (p·p·3 numbers) and linearly projected to one
// embedding. A resolution slider shows the token count growing with the square
// of the side, measured against pages of text (1 token ≈ ¾ word ⇒ ~1,000 tokens
// for a 750-word page, the notes' rule of thumb).
import { d3, svgIn, C, slider, buttons, rng, fmt } from "../shared/js/viz.js";
import { arrows, drawScene, sceneColor } from "./util.js";

const W = 1000;
const H = 470;
const IX = 30;
const IY = 50;
const IS = 380;
const ZX = 470;
const ZY = 50;
const ZS = 150;
const EMB_D = 10;
const PAGE = 1000; // tokens in ~750 words of text
const BAR_MAX = 5500;

export function mountPatches() {
  const controls = document.querySelector("#patch-controls");
  const svg = svgIn("#patch-viz", W, H, { label: "An image cut into patches, each becoming one visual token" });
  const url = arrows(svg, "mm-patch", { ink: C.ink }, 6);

  let res = 224;
  let p = 16;
  let selU = 0.3;
  let selV = 0.53;

  /* ---- the image ---- */
  svg.append("text").attr("class", "viz-label").attr("x", IX).attr("y", IY - 16).style("font-size", "13px").text("the image, cut into patches");
  drawScene(svg, { x: IX, y: IY, size: IS, stroke: 3, clipId: "mm-patch-clip" });
  const grid = svg.append("path").attr("fill", "none").attr("stroke", C.ink);
  const sel = svg.append("rect").attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 3.5);
  const hit = svg.append("rect").attr("class", "mm-hit").attr("x", IX).attr("y", IY).attr("width", IS).attr("height", IS).attr("fill", "transparent");
  const sideT = svg.append("text").attr("class", "viz-mono").attr("x", IX).attr("y", IY + IS + 28).style("font-size", "14px").style("font-weight", 600);

  /* ---- zoom on one patch ---- */
  const zoomLines = svg.append("g").attr("stroke", C.orange).attr("stroke-width", 1.5).attr("stroke-dasharray", "4 3").attr("opacity", 0.8);
  const zl1 = zoomLines.append("line");
  const zl2 = zoomLines.append("line");
  const zoomTitle = svg.append("text").attr("class", "viz-label").attr("x", ZX).attr("y", ZY - 16).style("font-size", "13px");
  const pix = svg.append("g").attr("transform", `translate(${ZX},${ZY})`);
  svg.append("rect").attr("x", ZX).attr("y", ZY).attr("width", ZS).attr("height", ZS).attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 3.5);
  const numsT = svg.append("text").attr("class", "viz-mono").attr("x", ZX).attr("y", ZY + ZS + 24).style("font-size", "13.5px");

  /* ---- projection + embedding ---- */
  const PX = 662;
  const PY = ZY + ZS / 2 - 26;
  svg.append("path").attr("d", `M${ZX + ZS + 4},${ZY + ZS / 2} H${PX - 4}`).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", url("ink"));
  svg.append("rect").attr("x", PX).attr("y", PY).attr("width", 118).attr("height", 52).attr("rx", 3).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2.5);
  svg.append("text").attr("class", "viz-label").attr("x", PX + 59).attr("y", PY + 22).attr("text-anchor", "middle").style("font-size", "11.5px").text("linear");
  svg.append("text").attr("class", "viz-label").attr("x", PX + 59).attr("y", PY + 38).attr("text-anchor", "middle").style("font-size", "11.5px").text("projection");
  const EX = 830;
  const CELL = 14;
  const EY = ZY + ZS / 2 - (EMB_D * CELL) / 2;
  svg.append("path").attr("d", `M${PX + 122},${ZY + ZS / 2} H${EX - 4}`).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", url("ink"));
  svg.append("text").attr("class", "viz-label").attr("x", EX - 10).attr("y", ZY - 16).style("font-size", "13px").text("embedding");
  const emb = svg
    .append("g")
    .selectAll("rect")
    .data(d3.range(EMB_D))
    .join("rect")
    .attr("x", EX)
    .attr("y", (i) => EY + i * CELL)
    .attr("width", 28)
    .attr("height", CELL)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5);
  svg.append("text").attr("class", "viz-text").attr("x", EX + 38).attr("y", EY + 30).style("font-size", "13px").text("d numbers");
  svg.append("text").attr("class", "viz-text").attr("x", EX + 38).attr("y", EY + 48).style("font-size", "13px").text("(hundreds");
  svg.append("text").attr("class", "viz-text").attr("x", EX + 38).attr("y", EY + 64).style("font-size", "13px").text("in practice)");
  svg.append("text").attr("class", "viz-text").attr("x", EX - 10).attr("y", ZY + ZS + 24).style("font-size", "13.5px").text("+ position embedding");
  svg.append("text").attr("class", "viz-label").attr("x", EX - 10).attr("y", ZY + ZS + 44).style("font-size", "12px").text("= one visual token");

  // A fixed random projection of simple patch statistics, so the embedding
  // really changes with the patch (values are illustrative).
  const r = rng(5);
  const Wp = d3.range(EMB_D).map(() => d3.range(9).map(() => (r() - 0.5) * 3));

  /* ---- token count vs pages of text ---- */
  const BX = 470;
  const BW = 490;
  const BY = 340;
  const bx = d3.scaleLinear().domain([0, BAR_MAX]).range([BX, BX + BW]);
  svg.append("text").attr("class", "viz-label").attr("x", BX).attr("y", 268).style("font-size", "13px").text("visual tokens for this one image");
  const bigT = svg.append("text").attr("class", "viz-mono").attr("x", BX).attr("y", 312).style("font-size", "30px").style("font-weight", 600);
  const pagesT = svg.append("text").attr("class", "viz-text").attr("x", BX + 150).attr("y", 309).style("font-size", "15px");
  svg.append("rect").attr("x", BX).attr("y", BY).attr("width", BW).attr("height", 28).attr("fill", C.paper).attr("stroke", C.ink).attr("stroke-width", 2);
  const bar = svg.append("rect").attr("x", BX).attr("y", BY).attr("height", 28).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 2);
  const ticks = svg
    .append("g")
    .selectAll("g")
    .data(d3.range(1, 6))
    .join("g")
    .attr("transform", (k) => `translate(${bx(k * PAGE)},0)`);
  ticks.append("line").attr("y1", BY - 4).attr("y2", BY + 34).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-dasharray", "3 3");
  ticks
    .append("text")
    .attr("class", "viz-text")
    .attr("y", BY + 50)
    .attr("text-anchor", "middle")
    .style("font-size", "12.5px")
    .text((k) => (k === 1 ? "1 page" : `${k} pages`));
  svg.append("text").attr("class", "viz-text").attr("x", BX).attr("y", BY + 76).style("font-size", "12.5px").attr("opacity", 0.75).text("one page of text ≈ 750 words ≈ 1,000 tokens (1 token ≈ ¾ word)");
  const vitT = svg.append("text").attr("class", "viz-label").attr("x", BX).attr("y", BY + 104).style("font-size", "11.5px").style("fill", C.aqua);

  function selectAt(event) {
    const [mx, my] = d3.pointer(event, svg.node());
    selU = Math.min(0.999, Math.max(0, (mx - IX) / IS));
    selV = Math.min(0.999, Math.max(0, (my - IY) / IS));
    draw();
  }
  hit.on("click", selectAt);

  function draw() {
    const n = Math.max(1, Math.floor(res / p));
    const exact = res % p === 0;
    const N = n * n;
    const cs = IS / n;

    // grid
    let d = "";
    for (let i = 1; i < n; i++) d += `M${IX + i * cs},${IY}V${IY + IS}M${IX},${IY + i * cs}H${IX + IS}`;
    grid.attr("d", d).attr("stroke-width", n > 40 ? 0.6 : n > 20 ? 1 : 1.5).attr("opacity", n > 40 ? 0.5 : 0.7);
    sideT.text(`${fmt.num(res)} ÷ ${p} ${exact ? "=" : "≈"} ${n} patches a side → ${n} × ${n} = ${fmt.num(N)}`);

    // selected patch
    const col = Math.min(n - 1, Math.floor(selU * n));
    const row = Math.min(n - 1, Math.floor(selV * n));
    const sx = IX + col * cs;
    const sy = IY + row * cs;
    sel.attr("x", sx).attr("y", sy).attr("width", cs).attr("height", cs);
    zl1.attr("x1", sx + cs).attr("y1", sy).attr("x2", ZX).attr("y2", ZY);
    zl2.attr("x1", sx + cs).attr("y1", sy + cs).attr("x2", ZX).attr("y2", ZY + ZS);
    zoomTitle.text(`one patch: ${p} × ${p} pixels`);
    numsT.text(`${p} × ${p} × 3 colours = ${fmt.num(p * p * 3)} numbers`);

    // pixels of that patch, sampled from the scene at this resolution
    const side = n * p;
    const cells = [];
    for (let j = 0; j < p; j++)
      for (let i = 0; i < p; i++) {
        const u = (col * p + i + 0.5) / side;
        const v = (row * p + j + 0.5) / side;
        cells.push({ i, j, c: sceneColor(u, v) });
      }
    const ps = ZS / p;
    pix
      .selectAll("rect")
      .data(cells)
      .join("rect")
      .attr("x", (c) => c.i * ps)
      .attr("y", (c) => c.j * ps)
      .attr("width", ps + 0.3)
      .attr("height", ps + 0.3)
      .attr("fill", (c) => c.c);

    // a cheap, deterministic "embedding" of the patch
    const rgb = cells.map((c) => d3.rgb(c.c));
    const stat = (f) => d3.mean(rgb, f) / 255;
    const half = (pred) => {
      const sub = cells.filter(pred).map((c) => d3.rgb(c.c));
      return (d3.mean(sub, (q) => q.r + q.g + q.b) ?? 0) / 765;
    };
    const feats = [stat((q) => q.r), stat((q) => q.g), stat((q) => q.b), half((c) => c.j < p / 2), half((c) => c.j >= p / 2), half((c) => c.i < p / 2), half((c) => c.i >= p / 2), d3.deviation(rgb, (q) => q.r + q.g + q.b) / 400 || 0, 1];
    const vals = Wp.map((w) => Math.tanh(d3.sum(w, (wk, k) => wk * feats[k])));
    emb.attr("fill", (i) => d3.interpolateRgb(C.white, C.aqua)((vals[i] + 1) / 2));

    // token count
    bigT.text(fmt.num(N));
    const pages = N / PAGE;
    pagesT.attr("x", BX + 22 + String(fmt.num(N)).length * 18).text(`≈ ${pages < 0.1 ? pages.toFixed(2) : pages.toFixed(1)} page${pages >= 0.95 && pages < 1.05 ? "" : "s"} of text`);
    bar.transition("grow").duration(400).attr("width", Math.max(1, bx(Math.min(N, BAR_MAX)) - BX));
    vitT.text(res === 224 && p === 16 ? "ViT's setting: 224 px with 16-px patches → 196 tokens" : "");
  }

  slider(controls, {
    label: "Image side (pixels)",
    min: 112,
    max: 1024,
    step: 16,
    value: res,
    format: (v) => `${v} × ${v}`,
    onInput: (v) => {
      res = v;
      draw();
    },
  });
  buttons(controls, {
    label: "Patch size",
    options: [
      { label: "32 px", value: 32 },
      { label: "16 px", value: 16 },
      { label: "14 px", value: 14 },
    ],
    value: p,
    onChange: (v) => {
      p = v;
      draw();
    },
  });
  draw();
}
