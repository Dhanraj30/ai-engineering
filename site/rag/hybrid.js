// BM25 vs dense vs hybrid: two ranked lists fused by Reciprocal Rank Fusion.
// BM25 scores are computed live; dense similarities are illustrative.
import { d3, svgIn, C, slider, buttons, button, reducedMotion, whileVisible } from "../shared/js/viz.js";
import { tooltip } from "../shared/js/site.js";
import { DOCS, QUERIES, bm25, rrf } from "./hybrid-data.js";

const W = 1000;
const H = 500;
const CW = 280;
const CH = 52;
const COL = { bm25: 20, fused: 360, dense: 700 };
const TOP = 130;
const rowY = (i) => TOP + i * 60;
const byId = Object.fromEntries(DOCS.map((d) => [d.id, d]));

export function mountHybrid() {
  const svg = svgIn("#hybrid-viz", W, H, { label: "BM25 and dense rankings merged with reciprocal rank fusion" });

  // query banner
  svg.append("text").attr("class", "viz-label").attr("x", W / 2).attr("y", 24).attr("text-anchor", "middle").text("query");
  const qBox = svg.append("rect").attr("y", 32).attr("height", 34).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const qText = svg.append("text").attr("class", "viz-mono").attr("x", W / 2).attr("y", 54).attr("text-anchor", "middle").style("font-size", "15px").style("font-weight", 600);

  const heads = [
    [COL.bm25, "BM25 · keyword", "exact terms, scored by term statistics", C.coral],
    [COL.fused, "Hybrid · RRF", "", C.ink],
    [COL.dense, "Dense · embedding", "meaning, scored by cosine similarity", C.sky],
  ];
  heads.forEach(([x, t, sub, col]) => {
    svg.append("rect").attr("x", x).attr("y", 86).attr("width", 6).attr("height", 30).attr("fill", col);
    svg.append("text").attr("class", "viz-label").attr("x", x + 14).attr("y", 99).style("font-size", "13px").text(t);
    svg.append("text").attr("class", "viz-text").attr("x", x + 14).attr("y", 115).style("font-size", "11.5px").text(sub);
  });
  const kLabel = svg.append("text").attr("class", "viz-mono").attr("x", COL.fused + 14).attr("y", 115).style("font-size", "11.5px");

  const linkG = svg.append("g");
  const colG = { bm25: svg.append("g"), dense: svg.append("g"), fused: svg.append("g") };
  const empty = svg.append("text").attr("class", "viz-text").attr("x", COL.bm25 + CW / 2).attr("text-anchor", "middle").style("font-size", "12px").style("font-style", "italic");
  const verdict = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", H - 16).attr("text-anchor", "middle").style("font-size", "14px");

  let qi = 0;
  let k = 60;
  let lists = null;

  function compute() {
    const q = QUERIES[qi];
    const b = bm25(q.text);
    const bIds = b.map((d) => d.id).slice(0, 5);
    const dIds = q.dense.map((d) => d[0]);
    const fused = rrf([bIds, dIds], k);
    return { q, b: b.slice(0, 5), dense: q.dense, fused };
  }

  function card(sel, col) {
    return sel.join((e) => {
      const g = e.append("g").attr("class", "card").style("cursor", "help");
      g.append("rect").attr("class", "bg").attr("width", CW).attr("height", CH).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
      g.append("text").attr("class", "rank viz-label").attr("x", 10).attr("y", 21).style("font-size", "12px");
      g.append("text").attr("class", "title viz-text").attr("x", 40).attr("y", 21).style("font-size", "13.5px").style("font-weight", 700);
      g.append("text").attr("class", "score viz-mono").attr("x", CW - 10).attr("y", 21).attr("text-anchor", "end").style("font-size", "12px").style("font-weight", 600);
      g.append("text").attr("class", "sub viz-mono").attr("x", 40).attr("y", 41).style("font-size", "11px");
      if (col === "fused") {
        g.append("rect").attr("class", "tagB").attr("x", CW - 44).attr("y", 31).attr("width", 16).attr("height", 14).attr("fill", C.coral);
        g.append("rect").attr("class", "tagD").attr("x", CW - 24).attr("y", 31).attr("width", 16).attr("height", 14).attr("fill", C.sky);
      }
      g.on("pointerenter", (ev, d) => {
        const doc = byId[d.id];
        const terms = d.terms ? Object.entries(d.terms).map(([t, v]) => `${t}: ${v.toFixed(2)}`).join(" · ") : "";
        tooltip.show(`<b>${doc.title}</b><br>${doc.text}${terms ? `<br><i>BM25 terms · ${terms}</i>` : ""}`, ev);
      })
        .on("pointermove", (ev) => tooltip.move(ev))
        .on("pointerleave", () => tooltip.hide());
      return g;
    });
  }

  function paint(sel, rel) {
    sel.select(".bg").attr("stroke", (d) => (d.id === rel ? C.good : C.ink)).attr("stroke-width", (d) => (d.id === rel ? 3.5 : 2)).attr("fill", (d) => (d.id === rel ? "#e3fcec" : C.white));
    sel.select(".title").text((d) => `${byId[d.id].title}${d.id === rel ? "  ✓" : ""}`);
  }

  function drawLists(animate) {
    lists = compute();
    const { q, b, dense } = lists;
    const w = q.text.length * 9 + 30;
    qBox.attr("x", W / 2 - w / 2).attr("width", w);
    qText.text(q.text);

    const bData = b.map((d, i) => ({ ...d, rank: i + 1 }));
    const bSel = card(colG.bm25.selectAll("g.card").data(bData, (d) => d.id), "bm25");
    bSel.select(".rank").text((d) => `#${d.rank}`);
    bSel.select(".score").text((d) => d.score.toFixed(2));
    bSel.select(".sub").text((d) => Object.keys(d.terms).map((t) => `“${t}”`).join(" + "));
    paint(bSel, q.relevant);
    empty
      .attr("y", rowY(bData.length) + 24)
      .text(bData.length < 5 ? `no other snippet shares a query term` : "");

    const dData = dense.map(([id, s], i) => ({ id, s, rank: i + 1 }));
    const dSel = card(colG.dense.selectAll("g.card").data(dData, (d) => d.id), "dense");
    dSel.select(".rank").text((d) => `#${d.rank}`);
    dSel.select(".score").text((d) => d.s.toFixed(2));
    dSel.select(".sub").text((d) => {
      const t = byId[d.id].text;
      return t.length > 30 ? `${t.slice(0, 29)}…` : t;
    });
    paint(dSel, q.relevant);

    [
      [bSel, COL.bm25, -30],
      [dSel, COL.dense, 30],
    ].forEach(([sel, x, dx]) => {
      if (animate && !reducedMotion) {
        sel
          .interrupt("enter")
          .attr("transform", (d, i) => `translate(${x + dx},${rowY(i)})`)
          .style("opacity", 0)
          .transition("enter")
          .delay((d, i) => i * 70)
          .duration(450)
          .attr("transform", (d, i) => `translate(${x},${rowY(i)})`)
          .style("opacity", 1);
      } else sel.attr("transform", (d, i) => `translate(${x},${rowY(i)})`).style("opacity", 1);
    });
  }

  function fuse(animate) {
    const { q, fused } = lists;
    const bRank = new Map(lists.b.map((d, i) => [d.id, i]));
    const dRank = new Map(lists.dense.map((d, i) => [d[0], i]));
    kLabel.text(`Σ 1/(k + rank) · k = ${k}`);

    const fData = fused.map((d, i) => ({ ...d, rank: i + 1 }));
    const fSel = card(colG.fused.selectAll("g.card").data(fData, (d) => d.id), "fused");
    fSel.select(".rank").text((d) => `#${d.rank}`);
    fSel.select(".score").text((d) => d.score.toFixed(4));
    fSel.select(".sub").text((d) => d.parts.map((p) => `1/(${k}+${p.rank})`).join(" + "));
    fSel.select(".tagB").attr("opacity", (d) => (bRank.has(d.id) ? 1 : 0.12));
    fSel.select(".tagD").attr("opacity", (d) => (dRank.has(d.id) ? 1 : 0.12));
    paint(fSel, q.relevant);

    const links = fData.flatMap((d, i) => [
      ...(bRank.has(d.id) ? [{ key: `b${d.id}`, x1: COL.bm25 + CW, y1: rowY(bRank.get(d.id)) + CH / 2, x2: COL.fused, y2: rowY(i) + CH / 2, col: C.coral, i }] : []),
      ...(dRank.has(d.id) ? [{ key: `d${d.id}`, x1: COL.dense, y1: rowY(dRank.get(d.id)) + CH / 2, x2: COL.fused + CW, y2: rowY(i) + CH / 2, col: C.sky, i }] : []),
    ]);
    const path = (l) => `M${l.x1},${l.y1} C ${(l.x1 + l.x2) / 2} ${l.y1}, ${(l.x1 + l.x2) / 2} ${l.y2}, ${l.x2} ${l.y2}`;
    const lSel = linkG
      .selectAll("path")
      .data(links, (l) => l.key)
      .join("path")
      .attr("fill", "none")
      .attr("stroke", (l) => l.col)
      .attr("stroke-width", 2.5)
      .attr("pathLength", 100);

    const fx = COL.fused;
    if (animate && !reducedMotion) {
      lSel
        .interrupt("fuse")
        .attr("d", path)
        .attr("stroke-dasharray", "100 100")
        .attr("stroke-dashoffset", 100)
        .transition("fuse")
        .delay((l) => 150 + l.i * 260)
        .duration(500)
        .attr("stroke-dashoffset", 0);
      fSel
        .interrupt("fuse")
        .attr("transform", (d, i) => `translate(${fx},${rowY(i) + 14})`)
        .style("opacity", 0)
        .transition("fuse")
        .delay((d, i) => 450 + i * 260)
        .duration(450)
        .attr("transform", (d, i) => `translate(${fx},${rowY(i)})`)
        .style("opacity", 1);
    } else {
      // reorder in place (k changed) or reduced motion
      lSel.filter(function () {
        return !this.getAttribute("d");
      }).attr("d", path);
      lSel.interrupt("fuse").attr("stroke-dasharray", null).transition("fuse").duration(reducedMotion ? 0 : 400).attr("d", path);
      fSel.interrupt("fuse").transition("fuse").duration(reducedMotion ? 0 : 400).attr("transform", (d, i) => `translate(${fx},${rowY(i)})`).style("opacity", 1);
    }

    const rb = bRank.has(q.relevant) ? `#${bRank.get(q.relevant) + 1}` : "not found";
    const rd = dRank.has(q.relevant) ? `#${dRank.get(q.relevant) + 1}` : "not found";
    const rf = fData.findIndex((d) => d.id === q.relevant) + 1;
    verdict.selectAll("tspan").remove();
    verdict.append("tspan").style("font-weight", 700).text(`${byId[q.relevant].title}: `);
    verdict.append("tspan").text(`BM25 ${rb} · dense ${rd} · `);
    verdict
      .append("tspan")
      .style("font-weight", 700)
      .style("fill", rf === 1 ? C.good : C.rose)
      .text(`hybrid #${rf}`);
  }

  function run() {
    colG.fused.selectAll("g.card").remove();
    linkG.selectAll("path").remove();
    drawLists(true);
    fuse(true);
  }

  // legend for the source tags
  const lg = svg.append("g").attr("transform", `translate(${COL.fused},${H - 52})`);
  lg.append("rect").attr("width", 12).attr("height", 12).attr("fill", C.coral);
  lg.append("text").attr("class", "viz-text").attr("x", 17).attr("y", 10).style("font-size", "11px").text("found by BM25");
  lg.append("rect").attr("x", 120).attr("width", 12).attr("height", 12).attr("fill", C.sky);
  lg.append("text").attr("class", "viz-text").attr("x", 137).attr("y", 10).style("font-size", "11px").text("found by dense");

  const ctr = document.querySelector("#hybrid-controls");
  buttons(ctr, {
    label: "Query",
    options: QUERIES.map((q, i) => ({ label: `${q.label}: ${q.text}`, value: i })),
    value: qi,
    onChange: (v) => {
      qi = v;
      run();
    },
  });
  slider(ctr, {
    label: 'RRF constant <span class="var">k</span>',
    min: 1,
    max: 100,
    value: k,
    format: (v) => (v === 60 ? "60 · usual" : v),
    onInput: (v) => {
      k = v;
      fuse(false);
    },
  });
  button(document.querySelector("#hybrid-actions"), "Replay fusion", run);

  drawLists(false);
  fuse(false);
  // play the fusion once, the first time the figure scrolls into view
  let played = false;
  whileVisible(svg.node(), () => {
    if (!played && !reducedMotion) {
      played = true;
      run();
    }
  }, null, { threshold: 0.5 });
}
