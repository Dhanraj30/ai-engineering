// Multi-head attention. Up to four heads, each with its own (illustrative)
// pattern, run side by side on the same causal sentence; their outputs are
// concatenated and mixed by W_O. Changing the head count re-splits a fixed
// model width: more heads means narrower heads, not more parameters.
import { d3, svgIn, C, buttons } from "../shared/js/viz.js";
import { arrowMarker, softmaxRow } from "./util.js";

const TOK = ["The", "dog", "that", "chased", "the", "cats", "was", "tired"];
const N = TOK.length;
const D_MODEL = 512;
const REF = { 1: 0, 2: 1, 3: 1, 4: 3, 5: 3, 6: 1, 7: 1 };

const causalRow = (i, f) => softmaxRow(d3.range(N).map((j) => (j > i ? -Infinity : f(i, j))));
const HEADS = {
  prev: { name: "previous token", color: C.magenta, row: (i) => causalRow(i, (i, j) => (j === i - 1 ? 4 : j === i ? 1 : 0)) },
  start: { name: "sentence start", color: C.sky, row: (i) => causalRow(i, (i, j) => (j === 0 ? 4 : j === i ? 0.8 : 0)) },
  ref: { name: "long-range reference", color: C.violet, row: (i) => causalRow(i, (i, j) => (REF[i] === j ? 4.5 : j === i ? 0.8 : 0)) },
  local: { name: "local window", color: C.aqua, row: (i) => causalRow(i, (i, j) => (i - j <= 3 ? 1.5 - 0.2 * (i - j) : 0)) },
};
HEADS.blend = {
  name: "one head does everything",
  color: C.coral,
  row: (i) => {
    const rows = ["prev", "start", "ref", "local"].map((k) => HEADS[k].row(i));
    return d3.range(N).map((j) => d3.mean(rows, (r) => r[j]));
  },
};
const LAYOUT = { 1: ["blend"], 2: ["prev", "ref"], 4: ["prev", "start", "ref", "local"], 8: ["prev", "start", "ref", "local"] };
const NOTE = {
  1: "One head must fold every relationship into a single weighting per token, so the pattern smears.",
  2: "Two heads: two relationships at once, each in a 256-wide slice.",
  4: "Four heads, four patterns. “was” finds its subject “dog”, not the nearer “cats”.",
  8: "Eight heads of 64: more patterns, each in a narrower slice. Whether that helps is measured, not assumed.",
};

export function mountHeads() {
  const W = 1100;
  const H = 562;
  const svg = svgIn("#heads-viz", W, H, { label: "Multi-head attention: several heads attend in parallel, then concatenate" });
  const controls = document.querySelector("#heads-controls");
  const arrow = arrowMarker(svg, "heads-arrow", C.ink, 6);

  let q = 6;
  let h = 4;

  const slots = [
    [20, 24],
    [560, 24],
    [20, 196],
    [560, 196],
  ].map(([px, py], s) => {
    const g = svg.append("g").attr("transform", `translate(${px},${py})`);
    g.append("rect").attr("width", 520).attr("height", 158).attr("fill", C.white).attr("fill-opacity", 0.6).attr("stroke", C.ink).attr("stroke-width", 2);
    const sw = g.append("rect").attr("x", 14).attr("y", 12).attr("width", 14).attr("height", 14).attr("stroke", C.ink).attr("stroke-width", 1.5);
    const title = g.append("text").attr("class", "viz-label").attr("x", 36).attr("y", 24);
    const arcs = g.append("g");
    const tx = (k) => 40 + k * 63;
    const ty = 132;
    const toks = g
      .selectAll("g.tok")
      .data(TOK)
      .join("g")
      .attr("class", "tok")
      .attr("transform", (t, k) => `translate(${tx(k)},${ty})`)
      .style("cursor", "pointer")
      .on("mouseenter click", (e, t) => {
        q = TOK.indexOf(t);
        render();
      });
    toks.append("rect").attr("x", -28).attr("y", -12).attr("width", 56).attr("height", 24).attr("rx", 2).attr("stroke", C.ink).attr("stroke-width", 1.5);
    toks.append("text").attr("class", "viz-mono").attr("y", 4).attr("text-anchor", "middle").style("font-size", "12px").text((t) => t);
    const empty = g.append("text").attr("class", "viz-text").attr("x", 260).attr("y", 84).attr("text-anchor", "middle").style("font-size", "13px");
    return { g, sw, title, arcs, toks, tx, ty, empty, s };
  });

  /* ---- concat → W_O → output ---- */
  const cy = 404;
  const cxL = 20;
  const cwid = 600;
  svg.append("text").attr("class", "viz-label").attr("x", cxL).attr("y", cy - 12).text("head outputs, concatenated");
  const concat = svg.append("g").attr("transform", `translate(${cxL},${cy})`);
  svg.append("path").attr("d", `M${cxL + cwid + 6},${cy + 20} H${cxL + cwid + 30}`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow);
  svg.append("rect").attr("x", 654).attr("y", cy).attr("width", 96).attr("height", 40).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const wo = svg.append("text").attr("class", "viz-label").attr("x", 702).attr("y", cy + 25).attr("text-anchor", "middle").style("text-transform", "none");
  wo.append("tspan").text("× W");
  wo.append("tspan").attr("dy", 4).style("font-size", "10px").text("O");
  svg.append("path").attr("d", `M756,${cy + 20} H780`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow);
  svg.append("rect").attr("x", 786).attr("y", cy).attr("width", 294).attr("height", 40).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2.5);
  svg.append("text").attr("class", "viz-label").attr("x", 933).attr("y", cy + 25).attr("text-anchor", "middle").text(`output · ${D_MODEL} wide`);
  svg.append("text").attr("class", "viz-label").attr("x", 786).attr("y", cy - 12).text("mixed back into one vector");

  const l1 = svg.append("text").attr("class", "viz-mono").attr("x", cxL).attr("y", 482).style("font-size", "14px");
  const l2 = svg.append("text").attr("class", "viz-text").attr("x", cxL).attr("y", 512).style("font-size", "13.5px");
  const l3 = svg.append("text").attr("class", "viz-text").attr("x", cxL).attr("y", 540).style("font-size", "13.5px").style("font-weight", 600);
  l2.text(`The query, key, value and output projections stay ${D_MODEL} × ${D_MODEL} whatever the head count: more heads splits the same width, it adds no parameters.`);

  function arcPath(s, i, j) {
    const x1 = s.tx(i);
    const x2 = s.tx(j);
    const y = s.ty - 14;
    if (i === j) return `M${x1 - 8},${y} C${x1 - 16},${y - 26} ${x1 + 16},${y - 26} ${x1 + 8},${y}`;
    const hgt = 2 * (12 + Math.abs(x2 - x1) * 0.14);
    return `M${x1},${y} Q${(x1 + x2) / 2},${y - hgt} ${x2},${y}`;
  }

  function render() {
    const heads = LAYOUT[h];
    slots.forEach((s) => {
      const key = heads[s.s];
      s.g.style("opacity", key ? 1 : 0.35);
      if (!key) {
        s.sw.attr("fill", C.stone);
        s.title.text(`no head ${s.s + 1}`);
        s.empty.text(`this model has only ${h} head${h > 1 ? "s" : ""}`);
        s.arcs.selectAll("path").remove();
        s.toks.select("rect").attr("fill", C.white).attr("opacity", 0.5);
        return;
      }
      const head = HEADS[key];
      const w = head.row(q);
      s.empty.text("");
      s.sw.attr("fill", head.color);
      s.title.text(`head ${s.s + 1} · ${head.name}`);
      s.arcs
        .selectAll("path")
        .data(d3.range(N).filter((j) => j <= q && w[j] > 0.03))
        .join("path")
        .attr("d", (j) => arcPath(s, q, j))
        .attr("fill", "none")
        .attr("stroke", head.color)
        .attr("stroke-linecap", "round")
        .attr("stroke-opacity", 0.85)
        .attr("stroke-width", (j) => 1.5 + w[j] * 12);
      s.toks
        .select("rect")
        .attr("opacity", (t, k) => (k > q ? 0.35 : 1))
        .attr("fill", (t, k) => (k === q ? C.orange : k > q ? C.paper : d3.interpolateRgb(C.white, head.color)(Math.min(0.55, w[k] * 0.8))));
      s.toks.select("text").attr("opacity", (t, k) => (k > q ? 0.4 : 1));
    });

    const sliceW = cwid / h;
    const slices = concat
      .selectAll("g")
      .data(d3.range(h))
      .join((en) => {
        const g = en.append("g");
        g.append("rect");
        g.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").style("font-size", "11px");
        return g;
      });
    slices
      .select("rect")
      .attr("x", (k) => k * sliceW)
      .attr("width", sliceW)
      .attr("height", 40)
      .attr("fill", (k) => (heads[k] ? HEADS[heads[k]].color : C.stone))
      .attr("fill-opacity", 0.7)
      .attr("stroke", C.ink)
      .attr("stroke-width", 2);
    slices
      .select("text")
      .attr("x", (k) => k * sliceW + sliceW / 2)
      .attr("y", 25)
      .text((k) => (sliceW >= 140 ? `head ${k + 1} · ${D_MODEL / h} dims` : `${D_MODEL / h}`));
    l1.text(`d_model = ${D_MODEL} (illustrative) ÷ ${h} head${h > 1 ? "s" : ""} = ${D_MODEL / h} dimensions per head${h === 8 ? "  (heads 5–8 not drawn)" : ""}`);
    l3.text(NOTE[h]);
  }

  buttons(controls, {
    label: "Number of heads (same model width)",
    options: [1, 2, 4, 8].map((v) => ({ label: `${v}`, value: v })),
    value: h,
    onChange: (v) => {
      h = v;
      render();
    },
  });
  render();
}
