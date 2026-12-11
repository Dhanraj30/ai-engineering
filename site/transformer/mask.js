// The causal mask. Three matrices: raw scores, scores + mask (−∞ above the
// diagonal), softmax weights (masked cells become exactly 0). Switching the
// mask off shows what training would teach: each row reads the very token it
// is supposed to predict. Scores are illustrative.
import { d3, svgIn, C, buttons } from "../shared/js/viz.js";
import { arrowMarker, chip, num, softmaxRow, setLines } from "./util.js";

const TOK = ["The", "dog", "bites", "the", "man"];
const TGT = ["dog", "bites", "the", "man", "."];
const N = TOK.length;

function rawScores(cheat) {
  return d3.range(N).map((i) =>
    d3.range(N).map((j) => {
      let s = 0.6 * Math.sin(i * 1.3 + j * 0.7) + (j === i ? 0.6 : 0) + (j === i - 1 ? 1.1 : 0);
      if (cheat && j === i + 1) s += 3.6; // what training without a mask would learn: look at the answer
      return +s.toFixed(1);
    })
  );
}

export function mountMask() {
  const W = 1100;
  const H = 460;
  const svg = svgIn("#mask-viz", W, H, { label: "Causal mask: scores, masked scores and softmax weights" });
  const controls = document.querySelector("#mask-controls");
  const arrow = arrowMarker(svg, "mask-arrow", C.ink, 6);

  const defs = svg.select("defs");
  const pat = defs.append("pattern").attr("id", "mask-hatch").attr("patternUnits", "userSpaceOnUse").attr("width", 6).attr("height", 6).attr("patternTransform", "rotate(45)");
  pat.append("rect").attr("width", 6).attr("height", 6).attr("fill", C.paper);
  pat.append("line").attr("y2", 6).attr("stroke", C.stone).attr("stroke-width", 3);

  const cs = 42;
  const y0 = 100;
  const mx = [110, 440, 770];
  const titles = mx.map((x) =>
    svg
      .append("text")
      .attr("class", "viz-label")
      .attr("x", x + (N * cs) / 2)
      .attr("y", 50)
      .attr("text-anchor", "middle")
  );
  const subtitles = mx.map((x) =>
    svg
      .append("text")
      .attr("class", "viz-text")
      .attr("x", x + (N * cs) / 2)
      .attr("y", 68)
      .attr("text-anchor", "middle")
      .style("font-size", "12px")
  );
  mx.forEach((x) =>
    TOK.forEach((t, j) =>
      svg
        .append("text")
        .attr("class", "viz-mono")
        .attr("x", x + j * cs + cs / 2)
        .attr("y", y0 - 8)
        .attr("text-anchor", "middle")
        .style("font-size", "11px")
        .text(t)
    )
  );
  TOK.forEach((t, i) =>
    svg
      .append("text")
      .attr("class", "viz-mono")
      .attr("x", mx[0] - 8)
      .attr("y", y0 + i * cs + cs / 2 + 4)
      .attr("text-anchor", "end")
      .style("font-size", "12px")
      .text(t)
  );
  svg.append("text").attr("class", "viz-label").attr("x", 18).attr("y", y0 - 8).style("font-size", "10px").text("query ↓  key →");

  [
    [mx[0] + N * cs + 10, mx[1] - 12, "+ mask"],
    [mx[1] + N * cs + 10, mx[2] - 12, "softmax"],
  ].forEach(([a, b, l]) => {
    svg.append("path").attr("d", `M${a},${y0 + 105} H${b}`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow);
    svg.append("text").attr("class", "viz-label").attr("x", (a + b) / 2).attr("y", y0 + 96).attr("text-anchor", "middle").style("font-size", "11px").text(l);
  });

  const cells = d3.range(N * N).map((k) => ({ i: Math.floor(k / N), j: k % N }));
  const mats = mx.map((x) => {
    const g = svg.append("g").attr("transform", `translate(${x},${y0})`);
    const rects = g
      .selectAll("rect")
      .data(cells)
      .join("rect")
      .attr("x", (d) => d.j * cs)
      .attr("y", (d) => d.i * cs)
      .attr("width", cs)
      .attr("height", cs)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1);
    const texts = g
      .selectAll("text")
      .data(cells)
      .join("text")
      .attr("class", "viz-mono")
      .attr("x", (d) => d.j * cs + cs / 2)
      .attr("y", (d) => d.i * cs + cs / 2 + 4)
      .attr("text-anchor", "middle")
      .style("font-size", "12px");
    const rowBox = g.append("rect").attr("width", N * cs).attr("height", cs).attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 3.5);
    const leak = g.append("g");
    g.selectAll("rect.hit")
      .data(d3.range(N))
      .join("rect")
      .attr("class", "hit")
      .attr("y", (i) => i * cs)
      .attr("width", N * cs)
      .attr("height", cs)
      .attr("fill", "transparent")
      .style("cursor", "pointer")
      .on("mouseenter click", (e, i) => {
        row = i;
        render();
      });
    return { rects, texts, rowBox, leak };
  });

  /* ---- targets column ---- */
  const tx = 1042;
  svg.append("text").attr("class", "viz-label").attr("x", tx).attr("y", y0 - 8).attr("text-anchor", "middle").style("font-size", "11px").text("target");
  const tChips = TGT.map((t, i) => chip(svg, t, { x: tx, y: y0 + i * cs + cs / 2, w: 62, h: 30, fill: C.banana, size: 13 }));

  const explain = svg.append("text").attr("class", "viz-text").attr("x", 110).attr("y", 350).style("font-size", "14px");
  const badge = svg.append("g").attr("transform", "translate(110,404)");
  const badgeR = badge.append("rect").attr("width", 880).attr("height", 38).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const badgeT = badge.append("text").attr("class", "viz-label").attr("x", 440).attr("y", 24).attr("text-anchor", "middle");

  let masked = true;
  let row = 2;
  const heat = d3.interpolateRgb(C.white, C.rose);
  const scoreFill = d3.scaleDiverging(d3.interpolateRgbBasis([C.cyan, C.white, C.peach])).domain([-2, 0, 2]).clamp(true);

  function render() {
    const S = rawScores(!masked);
    const blocked = (d) => masked && d.j > d.i;
    const Wt = S.map((r, i) => softmaxRow(r.map((s, j) => (masked && j > i ? -Infinity : s))));

    titles[0].text("1 · scores");
    subtitles[0].text("QKᵀ / √d_k");
    titles[1].text(masked ? "2 · add the mask" : "2 · no mask");
    subtitles[1].text(masked ? "−∞ wherever key comes after query" : "every key is allowed");
    titles[2].text("3 · softmax");
    subtitles[2].text("each row sums to 1");

    mats[0].rects.attr("fill", (d) => scoreFill(S[d.i][d.j]));
    mats[0].texts.text((d) => num(S[d.i][d.j], 1));
    mats[1].rects.attr("fill", (d) => (blocked(d) ? "url(#mask-hatch)" : scoreFill(S[d.i][d.j])));
    mats[1].texts.text((d) => (blocked(d) ? "−∞" : num(S[d.i][d.j], 1))).style("font-weight", (d) => (blocked(d) ? 700 : 400));
    mats[2].rects.attr("fill", (d) => (blocked(d) ? "url(#mask-hatch)" : heat(Wt[d.i][d.j])));
    mats[2].texts.text((d) => (blocked(d) ? "0" : Wt[d.i][d.j] < 0.005 ? "0" : `.${String(Math.round(Wt[d.i][d.j] * 100)).padStart(2, "0")}`.replace(".100", "1")));

    mats.forEach((m) => m.rowBox.attr("y", row * cs));
    // Leaks: with the mask off, row i can read column i + 1, its own answer.
    mats[2].leak
      .selectAll("rect")
      .data(masked ? [] : d3.range(N - 1))
      .join("rect")
      .attr("x", (i) => (i + 1) * cs + 2)
      .attr("y", (i) => i * cs + 2)
      .attr("width", cs - 4)
      .attr("height", cs - 4)
      .attr("fill", "none")
      .attr("stroke", C.red)
      .attr("stroke-width", 4);
    tChips.forEach((c, i) => {
      const leaking = !masked && i < N - 1;
      c.select("rect").attr("fill", leaking ? C.salmon : C.banana).attr("stroke", leaking ? C.red : C.ink).attr("stroke-width", leaking ? 3 : 2);
    });

    const seen = TOK.slice(0, row + 1).map((t) => `“${t}”`);
    const list = seen.length > 1 ? `${seen.slice(0, -1).join(", ")} and ${seen[seen.length - 1]}` : seen[0];
    let text;
    if (masked) text = `Row “${TOK[row]}” (position ${row + 1}) may look at ${list}. Its training target, “${TGT[row]}”, stays out of sight. Hover any row.`;
    else if (row < N - 1)
      text = `Row “${TOK[row]}” can now see “${TGT[row]}”, the very token it is trained to predict, and puts ${Math.round(Wt[row][row + 1] * 100)}% of its attention there. Copying is easier than predicting.`;
    else text = `Row “man” predicts “.”, which is not in the input, but every other row can simply read its answer.`;
    setLines(explain, text, 125, 19);

    badgeR.attr("fill", masked ? C.mint : C.salmon);
    badgeT.text(
      masked
        ? "Training is honest: every position must predict a token it cannot see"
        : "Training loss collapses by copying; at generation time the future is not there to copy"
    );
  }

  buttons(controls, {
    label: "Causal mask during training",
    options: [
      { label: "On", value: true },
      { label: "Off: see what leaks", value: false },
    ],
    value: true,
    onChange: (v) => {
      masked = v;
      render();
    },
  });
  render();
}
