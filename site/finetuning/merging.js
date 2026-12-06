// Dark scrollytelling: model merging. A 2-D sketch of weight space for task
// vectors, soups, task arithmetic and SLERP; per-parameter bars for TIES and
// DARE; then stacking, adapter concatenation and where merging is used.
// All values are illustrative.
import { d3, svgIn, C, rng, reducedMotion } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";
import { arrowMarker, lines } from "./util.js";

const INK = C.paper; // strokes on the dark background

export function mountMerging() {
  const W = 700;
  const H = 640;
  const svg = svgIn("#ft-merge", W, H, { label: "Model merging methods, illustrated" });
  const mk = {
    paper: arrowMarker(svg, "ft-mg-paper", INK),
    math: arrowMarker(svg, "ft-mg-math", C.magenta),
    code: arrowMarker(svg, "ft-mg-code", C.cyan),
    tox: arrowMarker(svg, "ft-mg-tox", C.red),
    ban: arrowMarker(svg, "ft-mg-ban", C.banana),
  };
  const D = reducedMotion ? 0 : 1;
  let token = 0;
  const later = (ms, fn) => {
    const my = token;
    setTimeout(() => my === token && fn(), ms * D);
  };

  const title = svg.append("text").attr("class", "viz-mono").attr("x", W / 2).attr("y", 40).attr("text-anchor", "middle").style("font-size", "17px").style("font-weight", 600).style("fill", C.banana);

  /* ============ weight space ============ */
  const space = svg.append("g");
  space.append("rect").attr("x", 30).attr("y", 72).attr("width", 640).attr("height", 500).attr("fill", "none").attr("stroke", INK).attr("stroke-opacity", 0.3).attr("stroke-dasharray", "4 6");
  space.append("text").attr("class", "viz-label").attr("x", 42).attr("y", 94).style("font-size", "11px").attr("opacity", 0.7).text("weight space (a 2-D sketch)");
  const P = {
    base: [230, 440],
    math: [450, 370],
    code: [280, 230],
    soup: [365, 300],
    both: [500, 160],
    tox: [80, 330],
    detox: [380, 550],
  };
  const seg = (g, a, b, col, marker, dash) =>
    g
      .append("line")
      .attr("x1", a[0])
      .attr("y1", a[1])
      .attr("x2", a[0] + (b[0] - a[0]) * 0.94)
      .attr("y2", a[1] + (b[1] - a[1]) * 0.94)
      .attr("stroke", col)
      .attr("stroke-width", 3.5)
      .attr("stroke-dasharray", dash)
      .attr("marker-end", marker);
  const point = (g, p, fill, r = 9) => g.append("circle").attr("cx", p[0]).attr("cy", p[1]).attr("r", r).attr("fill", fill).attr("stroke", C.inkDark).attr("stroke-width", 2.5);
  const label = (g, p, text, dx, dy, anchor = "start", col = INK) =>
    g
      .append("text")
      .attr("class", "viz-label")
      .attr("x", p[0] + dx)
      .attr("y", p[1] + dy)
      .attr("text-anchor", anchor)
      .style("fill", col)
      .style("text-transform", /[τθ]/.test(text) ? "none" : null)
      .style("font-size", /[τθ]/.test(text) ? "13.5px" : null)
      .text(text);

  const L = {}; // layers inside weight space
  L.tv = space.append("g");
  seg(L.tv, P.base, P.math, C.magenta, mk.math);
  seg(L.tv, P.base, P.code, C.cyan, mk.code);
  label(L.tv, [(P.base[0] + P.math[0]) / 2, (P.base[1] + P.math[1]) / 2], "τ math", 6, 26, "start", C.magenta);
  label(L.tv, [(P.base[0] + P.code[0]) / 2, (P.base[1] + P.code[1]) / 2], "τ code", -12, 0, "end", C.cyan);
  point(L.tv, P.math, C.magenta);
  point(L.tv, P.code, C.cyan);
  label(L.tv, P.math, "θ math", 16, 5);
  label(L.tv, P.code, "θ code", 16, -4);

  L.soup = space.append("g");
  L.soup.append("line").attr("x1", P.math[0]).attr("y1", P.math[1]).attr("x2", P.code[0]).attr("y2", P.code[1]).attr("stroke", INK).attr("stroke-width", 2).attr("stroke-dasharray", "6 5");
  point(L.soup, P.soup, C.banana, 11);
  label(L.soup, P.soup, "soup = average", 18, 5, "start", C.banana);

  L.ta = space.append("g");
  seg(L.ta, P.math, P.both, C.cyan, mk.code, "8 6");
  L.ta.append("line").attr("x1", P.code[0]).attr("y1", P.code[1]).attr("x2", P.both[0]).attr("y2", P.both[1]).attr("stroke", C.magenta).attr("stroke-width", 2).attr("stroke-dasharray", "3 5").attr("opacity", 0.7);
  point(L.ta, P.both, C.banana, 12);
  lines(label(L.ta, P.both, "", -18, -24, "end", C.banana).style("text-transform", "none").style("font-size", "13.5px"), ["θ base + τ math + τ code", "both skills"], 16);
  seg(L.ta, P.base, P.tox, C.red, mk.tox);
  point(L.ta, P.tox, C.red, 8);
  label(L.ta, P.tox, "θ toxic", 0, -16, "middle", C.red);
  seg(L.ta, P.base, P.detox, C.red, mk.tox, "8 6");
  point(L.ta, P.detox, C.banana, 10);
  label(L.ta, P.detox, "θ base − τ toxic", 18, 5, "start", C.banana);

  L.base = space.append("g");
  point(L.base, P.base, INK, 11);
  label(L.base, P.base, "θ base", -18, 5, "end");

  /* ============ SLERP ============ */
  const slerp = svg.append("g");
  const O = [170, 500];
  const R = 330;
  const a1 = (-12 * Math.PI) / 180;
  const a2 = (-78 * Math.PI) / 180;
  const at = (a, r = R) => [O[0] + r * Math.cos(a), O[1] + r * Math.sin(a)];
  const A1 = at(a1);
  const A2 = at(a2);
  slerp.append("path").attr("d", d3.arc()({ innerRadius: R, outerRadius: R, startAngle: Math.PI / 2 + a2 - 0.25, endAngle: Math.PI / 2 + a1 + 0.2 })).attr("transform", `translate(${O})`).attr("fill", "none").attr("stroke", INK).attr("stroke-opacity", 0.25).attr("stroke-width", 1.5).attr("stroke-dasharray", "3 5");
  point(slerp, O, INK, 6);
  label(slerp, O, "origin", -12, 5, "end");
  [
    [A1, C.magenta, mk.math, "model A", 16, "start"],
    [A2, C.cyan, mk.code, "model B", -16, "end"],
  ].forEach(([p, col, m, t, dx, anchor]) => {
    seg(slerp, O, p, col, m);
    point(slerp, p, col);
    label(slerp, p, t, dx, 5, anchor, col);
  });
  slerp.append("line").attr("x1", A1[0]).attr("y1", A1[1]).attr("x2", A2[0]).attr("y2", A2[1]).attr("stroke", INK).attr("stroke-width", 2.5).attr("stroke-dasharray", "7 6");
  const arcPath = slerp
    .append("path")
    .attr("d", d3.arc()({ innerRadius: R, outerRadius: R, startAngle: Math.PI / 2 + a2, endAngle: Math.PI / 2 + a1 }))
    .attr("transform", `translate(${O})`)
    .attr("fill", "none")
    .attr("stroke", C.banana)
    .attr("stroke-width", 4);
  const midChord = [(A1[0] + A2[0]) / 2, (A1[1] + A2[1]) / 2];
  const midArc = at((a1 + a2) / 2);
  lines(label(slerp, [A1[0] - (A1[0] - A2[0]) * 0.35, A1[1] - (A1[1] - A2[1]) * 0.35], "", -12, 26, "end"), ["linear:", "the straight line"], 15);
  label(slerp, midArc, "SLERP: along the arc", 14, -10, "start", C.banana);
  const dotL = point(slerp, A1, INK, 7);
  const dotS = point(slerp, A1, C.banana, 8);
  const tText = slerp.append("text").attr("class", "viz-mono").attr("x", 520).attr("y", 560).style("font-size", "14px").style("fill", INK);

  function runSlerp() {
    if (!D) {
      dotL.attr("cx", midChord[0]).attr("cy", midChord[1]);
      dotS.attr("cx", midArc[0]).attr("cy", midArc[1]);
      tText.text("t = 0.50");
      return;
    }
    const ease = d3.easeCubicInOut;
    const tw = (t) => {
      const e = ease(t);
      const s = e < 0.5 ? e * 2 : 2 - e * 2; // there and back
      dotL.attr("cx", A1[0] + (A2[0] - A1[0]) * s).attr("cy", A1[1] + (A2[1] - A1[1]) * s);
      const p = at(a1 + (a2 - a1) * s);
      dotS.attr("cx", p[0]).attr("cy", p[1]);
      tText.text(`t = ${s.toFixed(2)}`);
    };
    dotS.interrupt("run").transition("run").duration(3600).ease(d3.easeLinear).tween("t", () => tw);
  }

  /* ============ TIES ============ */
  const ties = svg.append("g");
  const TA = [0.8, -0.1, 0.5, -0.6, 0.05, 0.7, -0.3, 0.15, -0.9, 0.4];
  const TB = [0.6, 0.4, -0.7, -0.5, -0.08, 0.2, 0.6, -0.1, -0.4, -0.05];
  const TRIM = 0.2;
  const keepA = TA.map((v) => Math.abs(v) >= TRIM);
  const keepB = TB.map((v) => Math.abs(v) >= TRIM);
  const elect = TA.map((v, i) => Math.sign((keepA[i] ? v : 0) + (keepB[i] ? TB[i] : 0)));
  const merged = TA.map((v, i) => {
    const vals = [keepA[i] ? v : 0, keepB[i] ? TB[i] : 0].filter((x) => x !== 0 && Math.sign(x) === elect[i]);
    return vals.length ? d3.mean(vals) : 0;
  });
  const px = d3.scaleBand().domain(d3.range(10)).range([150, 670]).padding(0.35);
  const sc = 52;
  const rowsT = [
    { y: 180, vals: TA, keep: keepA, col: C.magenta, name: "τ math" },
    { y: 330, vals: TB, keep: keepB, col: C.cyan, name: "τ code" },
  ];
  const phaseT = ties.append("g").attr("transform", "translate(30,82)");
  const phases = ["1 · trim", "2 · elect sign", "3 · merge agreeing"];
  const phaseChips = phases.map((p, i) => {
    const c = phaseT.append("g").attr("transform", `translate(${i * 215},0)`);
    const r = c.append("rect").attr("width", 200).attr("height", 30).attr("fill", "none").attr("stroke", INK).attr("stroke-width", 2);
    const t = c.append("text").attr("class", "viz-label").attr("x", 100).attr("y", 20).attr("text-anchor", "middle").text(p);
    return { r, t };
  });
  const tiesBars = rowsT.map((r) => {
    ties.append("line").attr("x1", 140).attr("x2", 680).attr("y1", r.y).attr("y2", r.y).attr("stroke", INK).attr("stroke-opacity", 0.5);
    ties.append("text").attr("class", "viz-label").attr("x", 30).attr("y", r.y + 5).style("fill", r.col).style("text-transform", "none").style("font-size", "13.5px").text(r.name);
    return ties
      .append("g")
      .selectAll("rect")
      .data(r.vals)
      .join("rect")
      .attr("x", (v, i) => px(i))
      .attr("width", px.bandwidth())
      .attr("y", (v) => (v > 0 ? r.y - v * sc : r.y))
      .attr("height", (v) => Math.abs(v) * sc)
      .attr("fill", r.col)
      .attr("stroke", C.inkDark)
      .attr("stroke-width", 1.5);
  });
  const signs = ties
    .append("g")
    .selectAll("text")
    .data(elect)
    .join("text")
    .attr("x", (v, i) => px(i) + px.bandwidth() / 2)
    .attr("y", 418)
    .attr("text-anchor", "middle")
    .style("font", "900 20px var(--font-heavy)")
    .style("fill", (v) => (v > 0 ? C.mint : v < 0 ? C.salmon : INK))
    .text((v) => (v > 0 ? "+" : v < 0 ? "−" : "·"));
  ties.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 418).text("elected sign");
  const mY = 510;
  ties.append("line").attr("x1", 140).attr("x2", 680).attr("y1", mY).attr("y2", mY).attr("stroke", INK).attr("stroke-opacity", 0.5);
  ties.append("text").attr("class", "viz-label").attr("x", 30).attr("y", mY + 5).style("fill", C.banana).text("merged");
  const mBars = ties
    .append("g")
    .selectAll("rect")
    .data(merged)
    .join("rect")
    .attr("x", (v, i) => px(i))
    .attr("width", px.bandwidth())
    .attr("fill", C.banana)
    .attr("stroke", C.inkDark)
    .attr("stroke-width", 1.5);
  const conflict = ties
    .append("g")
    .selectAll("text")
    .data([2, 6])
    .join("text")
    .attr("class", "viz-text")
    .attr("x", (i) => px(i) + px.bandwidth() / 2)
    .attr("y", 448)
    .attr("text-anchor", "middle")
    .style("font-size", "11px")
    .style("fill", C.salmon)
    .text("conflict");

  function runTies() {
    const setPhase = (k) =>
      phaseChips.forEach(({ r, t }, i) => {
        r.attr("fill", i === k ? C.banana : "none");
        t.style("fill", i === k ? C.inkDark : INK);
      });
    setPhase(-1);
    tiesBars.forEach((b) => b.interrupt().attr("opacity", 1).attr("stroke", C.inkDark).attr("stroke-width", 1.5));
    signs.attr("opacity", 0);
    conflict.attr("opacity", 0);
    mBars.interrupt().attr("y", mY).attr("height", 0);
    later(700, () => {
      setPhase(0);
      tiesBars.forEach((b, r) => b.transition().duration(500).attr("opacity", (v, i) => (rowsT[r].keep[i] ? 1 : 0.15)));
    });
    later(1900, () => {
      setPhase(1);
      signs.transition().duration(400).attr("opacity", 1);
      conflict.transition().duration(400).attr("opacity", 1);
      tiesBars.forEach((b, r) =>
        b
          .filter((v, i) => rowsT[r].keep[i] && Math.sign(v) !== elect[i])
          .transition()
          .duration(400)
          .attr("stroke", C.red)
          .attr("stroke-width", 3)
          .attr("opacity", 0.35)
      );
    });
    later(3100, () => {
      setPhase(2);
      mBars
        .transition()
        .duration(700)
        .attr("y", (v) => (v > 0 ? mY - v * sc : mY))
        .attr("height", (v) => Math.abs(v) * sc);
    });
  }

  /* ============ DARE ============ */
  const dare = svg.append("g");
  const r = rng(16);
  const DV = d3.range(16).map(() => (r() - 0.5) * 0.5);
  const dropped = new Set(d3.shuffler(r)(d3.range(16)).slice(0, 12)); // drop 75%
  const dx = d3.scaleBand().domain(d3.range(16)).range([150, 670]).padding(0.3);
  const dsc = 110;
  const d1 = 190;
  const d2 = 450;
  [
    [d1, "τ before"],
    [d2, "τ after DARE"],
  ].forEach(([y, t], i) => {
    dare.append("line").attr("x1", 140).attr("x2", 680).attr("y1", y).attr("y2", y).attr("stroke", INK).attr("stroke-opacity", 0.5);
    dare.append("text").attr("class", "viz-label").attr("x", 30).attr("y", y + 5).style("fill", i ? C.banana : C.magenta).style("text-transform", "none").style("font-size", "13.5px").text(t);
  });
  dare
    .append("g")
    .selectAll("rect")
    .data(DV)
    .join("rect")
    .attr("x", (v, i) => dx(i))
    .attr("width", dx.bandwidth())
    .attr("y", (v) => (v > 0 ? d1 - v * dsc : d1))
    .attr("height", (v) => Math.abs(v) * dsc)
    .attr("fill", C.magenta)
    .attr("stroke", C.inkDark)
    .attr("stroke-width", 1.5);
  const dBars = dare
    .append("g")
    .selectAll("rect")
    .data(DV)
    .join("rect")
    .attr("x", (v, i) => dx(i))
    .attr("width", dx.bandwidth())
    .attr("fill", C.banana)
    .attr("stroke", C.inkDark)
    .attr("stroke-width", 1.5);
  const crosses = dare
    .append("g")
    .selectAll("text")
    .data(d3.range(16).filter((i) => dropped.has(i)))
    .join("text")
    .attr("x", (i) => dx(i) + dx.bandwidth() / 2)
    .attr("y", d2 + 6)
    .attr("text-anchor", "middle")
    .style("font", "900 16px var(--font-heavy)")
    .style("fill", C.red)
    .text("✕");
  const dareNote = dare.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 290).style("font-size", "15px").style("fill", INK);
  const dareNote2 = dare.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 600).style("font-size", "12px").style("fill", INK).attr("opacity", 0.75).text("Drop rate p = 0.75 here for illustration; survivors are scaled by 1 / (1 − p) = 4.");

  function runDare() {
    const at0 = (v) => (v > 0 ? d2 - v * dsc : d2);
    dBars.interrupt().attr("y", at0).attr("height", (v) => Math.abs(v) * dsc).attr("opacity", 1);
    crosses.attr("opacity", 0);
    dareNote.text("Start from the task vector…");
    later(900, () => {
      dareNote.text("1 · drop a random 75% of the changes");
      dBars
        .filter((v, i) => dropped.has(i))
        .transition()
        .duration(500)
        .attr("y", d2)
        .attr("height", 0);
      crosses.transition().delay(300).duration(300).attr("opacity", 1);
    });
    later(2200, () => {
      dareNote.text("2 · rescale the survivors ×4 to keep the update's size");
      dBars
        .filter((v, i) => !dropped.has(i))
        .transition()
        .duration(700)
        .attr("y", (v) => (v > 0 ? d2 - v * 4 * dsc : d2))
        .attr("height", (v) => Math.abs(v) * 4 * dsc);
    });
  }

  /* ============ stacking, adapters, uses ============ */
  const more = svg.append("g");
  const moreIn = more.append("g").attr("transform", "translate(0,30)");
  label(moreIn, [30, 100], "layer stacking (frankenmerge)", 0, 0);
  const stack = (x, y, cols, w = 70) =>
    cols.forEach((c, i) =>
      more
        .append("rect")
        .attr("class", "layer")
        .attr("x", x)
        .attr("y", y - i * 26)
        .attr("width", w)
        .attr("height", 22)
        .attr("fill", c)
        .attr("stroke", C.inkDark)
        .attr("stroke-width", 1.5)
    );
  stack(40, 250, [C.magenta, C.magenta, C.magenta, C.magenta]);
  stack(130, 250, [C.cyan, C.cyan, C.cyan, C.cyan]);
  moreIn.append("path").attr("d", "M222,200 H282").attr("stroke", INK).attr("stroke-width", 2.5).attr("marker-end", mk.paper);
  stack(300, 276, [C.magenta, C.magenta, C.cyan, C.magenta, C.cyan, C.cyan]);
  lines(moreIn.append("text").attr("class", "viz-text").attr("x", 390).attr("y", 170).style("font-size", "13px").style("fill", INK), ["layers taken from both", "models, stacked into a", "deeper one"], 17);

  label(moreIn, [30, 340], "concatenating adapters", 0, 0);
  moreIn.append("rect").attr("x", 40).attr("y", 356).attr("width", 150).attr("height", 60).attr("fill", C.stone).attr("stroke", C.inkDark).attr("stroke-width", 2);
  moreIn.append("text").attr("class", "viz-label").attr("x", 115).attr("y", 391).attr("text-anchor", "middle").style("fill", C.inkDark).text("base");
  [
    ["adapter A", C.magenta],
    ["adapter B", C.cyan],
  ].forEach(([t, c], i) => {
    moreIn.append("rect").attr("x", 200 + i * 112).attr("y", 366).attr("width", 104).attr("height", 40).attr("fill", c).attr("stroke", C.inkDark).attr("stroke-width", 2);
    moreIn.append("text").attr("class", "viz-mono").attr("x", 252 + i * 112).attr("y", 391).attr("text-anchor", "middle").style("font-size", "12px").style("fill", C.inkDark).text(t);
  });

  label(moreIn, [30, 470], "where merging is useful", 0, 0);
  ["combining skills", "on-device deployment", "federated settings"].forEach((t, i) => {
    const b = moreIn.append("g").attr("class", "use").attr("transform", `translate(${40 + i * 215},490)`);
    b.append("rect").attr("width", 200).attr("height", 44).attr("fill", "none").attr("stroke", C.banana).attr("stroke-width", 2.5);
    b.append("text").attr("class", "viz-label").attr("x", 100).attr("y", 27).attr("text-anchor", "middle").style("fill", C.banana).text(t);
  });

  /* ============ steps ============ */
  const GROUPS = { space, slerp, ties, dare, more };
  const STEPS = [
    { g: "space", layers: ["tv", "base"], title: "τ = θ finetuned − θ base" },
    { g: "space", layers: ["tv", "soup", "base"], title: "θ soup = ½ (θ math + θ code)" },
    { g: "space", layers: ["tv", "ta", "base"], dim: ["tv"], title: "θ base + τ math + τ code   ·   θ base − τ toxic" },
    { g: "slerp", title: "SLERP: interpolate along the arc" },
    { g: "ties", title: "TIES: trim → elect sign → merge" },
    { g: "dare", title: "DARE: drop and rescale" },
    { g: "more", title: "other merges, and why bother" },
  ];

  function go(step) {
    token++;
    const s = STEPS[step];
    title.text(s.title);
    Object.entries(GROUPS).forEach(([k, g]) => g.interrupt("show").transition("show").duration(450).style("opacity", k === s.g ? 1 : 0));
    if (s.g === "space") {
      Object.entries(L).forEach(([k, g]) =>
        g
          .interrupt("show")
          .transition("show")
          .duration(450)
          .style("opacity", s.layers.includes(k) ? (s.dim?.includes(k) ? 0.45 : 1) : 0)
      );
    }
    if (s.g === "slerp") runSlerp();
    if (s.g === "ties") runTies();
    if (s.g === "dare") runDare();
    if (s.g === "more") {
      more.selectAll("rect.layer").attr("opacity", 0).transition("show").delay((d, i) => i * 50 * D).duration(250 * D).attr("opacity", 1);
    }
  }

  Object.values(GROUPS).forEach((g) => g.style("opacity", 0));
  scrolly(document.querySelector("#ft-merge-scrolly"), { onStep: go });
}
