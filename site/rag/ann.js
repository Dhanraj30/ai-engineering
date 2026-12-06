// Dark scrollytelling deep dive: how ANN indexes avoid comparing the query with
// every vector. Brute force, HNSW (layers + greedy search), IVF, PQ, LSH.
import { d3, svgIn, C, reducedMotion } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";
import { buildAnn, hnswSearch } from "./ann-data.js";

const W = 700;
const H = 640;
const PAPER = C.paper;
const Q = { u: 0.78, v: 0.7 };
const CLUSTER = [C.peach, C.cyan, C.pink, C.banana, C.mint, C.violet];

// flat view
const fx = (u) => 90 + u * 520;
const fy = (v) => 80 + v * 520;
// layered (HNSW) view: three skewed planes, layer 2 on top
const TOPS = [452, 262, 72];
const lx = (u, v) => 130 + u * 400 + v * 110;
const ly = (v, L) => TOPS[L] + v * 130;

export function mountAnn() {
  const ann = buildAnn();
  const { pts, layers, edges, cents, assign, planes, hash } = ann;
  const search = hnswSearch(ann, Q);
  const svg = svgIn("#ann-viz", W, H, { label: "Approximate nearest neighbour indexes: HNSW, IVF, PQ and LSH" });
  const txt = (g, x, y, s, { size = 12, cls = "viz-text", anchor = "start", fill = PAPER, weight = null } = {}) =>
    g
      .append("text")
      .attr("class", cls)
      .attr("x", x)
      .attr("y", y)
      .attr("text-anchor", anchor)
      .style("font-size", `${size}px`)
      .style("fill", fill)
      .style("font-weight", weight)
      .text(s);
  const group = () => svg.append("g").style("opacity", 0);

  const counter = txt(svg, 20, 34, "", { cls: "viz-label", size: 13, fill: C.banana });
  const sub = txt(svg, 20, 54, "", { size: 12.5 });

  /* ---------- HNSW planes ---------- */
  const layerG = group();
  [0, 1, 2].forEach((L) => {
    const t = TOPS[L];
    layerG
      .append("path")
      .attr("d", `M${lx(0, 0)},${t} L${lx(1, 0)},${t} L${lx(1, 1)},${t + 130} L${lx(0, 1)},${t + 130} Z`)
      .attr("fill", "rgba(241,243,243,0.04)")
      .attr("stroke", PAPER)
      .attr("stroke-opacity", 0.45)
      .attr("stroke-width", 1.5);
    txt(layerG, 22, t + 58, `layer ${L}`, { cls: "viz-label", size: 12 });
    txt(layerG, 22, t + 76, `${layers[L].length} nodes`, { size: 11.5 }).attr("opacity", 0.75);
    if (L === 2) txt(layerG, 22, t + 92, "entry point", { size: 11.5 }).attr("opacity", 0.75);
  });
  // vertical connectors for promoted nodes
  layers[1].forEach((id) => {
    const p = pts[id];
    const top = layers[2].includes(id) ? 2 : 1;
    layerG
      .append("line")
      .attr("x1", lx(p.u, p.v))
      .attr("x2", lx(p.u, p.v))
      .attr("y1", ly(p.v, top))
      .attr("y2", ly(p.v, 0))
      .attr("stroke", PAPER)
      .attr("stroke-opacity", 0.18)
      .attr("stroke-dasharray", "2 4");
  });
  [0, 1, 2].forEach((L) => {
    const seen = new Set();
    edges[L].forEach((nbs, id) =>
      nbs.forEach((o) => {
        const key = id < o ? `${id}-${o}` : `${o}-${id}`;
        if (seen.has(key)) return;
        seen.add(key);
        layerG
          .append("line")
          .attr("x1", lx(pts[id].u, pts[id].v))
          .attr("y1", ly(pts[id].v, L))
          .attr("x2", lx(pts[o].u, pts[o].v))
          .attr("y2", ly(pts[o].v, L))
          .attr("stroke", C.cyan)
          .attr("stroke-opacity", L === 0 ? 0.35 : 0.6)
          .attr("stroke-width", L === 0 ? 1 : 1.6);
      })
    );
    if (L > 0)
      layers[L].forEach((id) =>
        layerG
          .append("circle")
          .attr("cx", lx(pts[id].u, pts[id].v))
          .attr("cy", ly(pts[id].v, L))
          .attr("r", 5.5)
          .attr("fill", C.cyan)
          .attr("stroke", C.inkDark)
          .attr("stroke-width", 1.5)
      );
  });

  /* ---------- HNSW search path ---------- */
  const searchG = group();
  [0, 1, 2].forEach((L) => star(searchG, lx(Q.u, Q.v), ly(Q.v, L), 9));
  searchG
    .append("line")
    .attr("x1", lx(Q.u, Q.v))
    .attr("x2", lx(Q.u, Q.v))
    .attr("y1", ly(Q.v, 2))
    .attr("y2", ly(Q.v, 0))
    .attr("stroke", C.banana)
    .attr("stroke-opacity", 0.5)
    .attr("stroke-dasharray", "3 4");
  const hopPaths = searchG
    .selectAll("path.hop")
    .data(search.hops.filter((h) => h.from !== null))
    .join("path")
    .attr("class", "hop")
    .attr("pathLength", 100)
    .attr("fill", "none")
    .attr("stroke", C.orange)
    .attr("stroke-width", (h) => (h.descend ? 2.5 : 4))
    .attr("stroke-linecap", "round")
    .attr("d", (h) => {
      const a = pts[h.from];
      const b = pts[h.to];
      return h.descend ? `M${lx(a.u, a.v)},${ly(a.v, h.layer + 1)} L${lx(b.u, b.v)},${ly(b.v, h.layer)}` : `M${lx(a.u, a.v)},${ly(a.v, h.layer)} L${lx(b.u, b.v)},${ly(b.v, h.layer)}`;
    });
  const hopNodes = searchG
    .selectAll("circle.hopn")
    .data(search.hops)
    .join("circle")
    .attr("class", "hopn")
    .attr("cx", (h) => lx(pts[h.to].u, pts[h.to].v))
    .attr("cy", (h) => ly(pts[h.to].v, h.layer))
    .attr("r", (h, i) => (i === search.hops.length - 1 ? 9 : 6.5))
    .attr("fill", (h, i) => (i === 0 ? C.white : i === search.hops.length - 1 ? C.orange : C.banana))
    .attr("stroke", C.inkDark)
    .attr("stroke-width", 2);
  const entryLabel = txt(searchG, 0, 0, "enter here", { size: 11.5, weight: 700, fill: C.white });
  {
    const e = pts[search.hops[0].to];
    entryLabel.attr("x", lx(e.u, e.v) + 12).attr("y", ly(e.v, 2) - 8);
  }

  /* ---------- exact search ---------- */
  const exactG = group();
  const exactLines = exactG
    .selectAll("line")
    .data(pts)
    .join("line")
    .attr("x1", fx(Q.u))
    .attr("y1", fy(Q.v))
    .attr("x2", (p) => fx(p.u))
    .attr("y2", (p) => fy(p.v))
    .attr("stroke", PAPER)
    .attr("stroke-width", 1)
    .attr("stroke-opacity", 0.35);

  /* ---------- IVF ---------- */
  const ivfG = group();
  const vor = d3.Delaunay.from(cents, (c) => fx(c.u), (c) => fy(c.v)).voronoi([fx(0), fy(0), fx(1), fy(1)]);
  const qd = cents.map((c) => Math.hypot(c.u - Q.u, c.v - Q.v));
  const probe = new Set(d3.range(cents.length).sort((a, b) => qd[a] - qd[b]).slice(0, 2));
  const probedCount = assign.filter((a) => probe.has(a)).length;
  cents.forEach((c, i) =>
    ivfG
      .append("path")
      .attr("d", vor.renderCell(i))
      .attr("fill", CLUSTER[i])
      .attr("fill-opacity", probe.has(i) ? 0.28 : 0.07)
      .attr("stroke", PAPER)
      .attr("stroke-opacity", 0.5)
      .attr("stroke-width", 1.5)
  );
  cents.forEach((c) =>
    ivfG
      .append("line")
      .attr("x1", fx(Q.u))
      .attr("y1", fy(Q.v))
      .attr("x2", fx(c.u))
      .attr("y2", fy(c.v))
      .attr("stroke", C.magenta)
      .attr("stroke-width", 1.5)
      .attr("stroke-dasharray", "4 4")
  );
  cents.forEach((c, i) =>
    ivfG
      .append("rect")
      .attr("x", fx(c.u) - 8)
      .attr("y", fy(c.v) - 8)
      .attr("width", 16)
      .attr("height", 16)
      .attr("fill", probe.has(i) ? C.magenta : C.inkDark)
      .attr("stroke", C.magenta)
      .attr("stroke-width", 2.5)
  );
  txt(ivfG, fx(0) + 6, fy(1) + 22, "■ cluster centre (k-means)   · shaded = clusters probed", { size: 11.5 }).attr("opacity", 0.8);

  /* ---------- LSH ---------- */
  const lshG = group();
  const qHash = hash(Q);
  planes.forEach((pl) => {
    // line through the centre perpendicular to the normal, clipped to the square
    const dx = -pl.ny;
    const dy = pl.nx;
    const ts = [];
    [
      [(0 - 0.5) / dx, dx],
      [(1 - 0.5) / dx, dx],
    ].forEach(([t]) => isFinite(t) && ts.push(t));
    [(0 - 0.5) / dy, (1 - 0.5) / dy].forEach((t) => isFinite(t) && ts.push(t));
    const inside = ts
      .map((t) => [0.5 + dx * t, 0.5 + dy * t])
      .filter(([u, v]) => u >= -1e-9 && u <= 1 + 1e-9 && v >= -1e-9 && v <= 1 + 1e-9);
    const [a, b] = [inside[0], inside[inside.length - 1]];
    lshG.append("line").attr("x1", fx(a[0])).attr("y1", fy(a[1])).attr("x2", fx(b[0])).attr("y2", fy(b[1])).attr("stroke", C.magenta).attr("stroke-width", 2.5);
  });
  const buckets = d3.group(pts, (p) => hash(p));
  buckets.forEach((members, code) => {
    const u = d3.mean(members, (p) => p.u);
    const v = d3.mean(members, (p) => p.v);
    txt(lshG, fx(u), fy(v) - 14, code, { cls: "viz-mono", size: 13, anchor: "middle", weight: 600, fill: code === qHash ? C.banana : PAPER })
      .attr("stroke", C.inkDark)
      .attr("stroke-width", 4)
      .attr("paint-order", "stroke");
  });
  const qBucket = buckets.get(qHash)?.length ?? 0;

  /* ---------- PQ panel ---------- */
  const pqG = group();
  {
    const vals = [0.12, -0.53, 0.88, 0.07, -0.31, 0.64, -0.02, 0.45];
    const recon = [0.1, -0.5, 0.9, 0.05, -0.3, 0.6, 0.0, 0.47];
    const codes = [17, 203, 88, 5];
    const cw = 62;
    const x0 = 102;
    txt(pqG, 20, 110, "one embedding (8 dimensions here; hundreds in practice)", { cls: "viz-label", size: 11 });
    vals.forEach((v, i) => {
      pqG.append("rect").attr("x", x0 + i * cw).attr("y", 124).attr("width", cw).attr("height", 40).attr("fill", CLUSTER[Math.floor(i / 2)]).attr("fill-opacity", 0.25).attr("stroke", PAPER).attr("stroke-width", 1.5);
      txt(pqG, x0 + i * cw + cw / 2, 149, v.toFixed(2), { cls: "viz-mono", size: 13, anchor: "middle" });
    });
    txt(pqG, x0 + 4 * cw, 186, "8 floats × 4 bytes = 32 bytes", { size: 12.5, anchor: "middle" }).attr("opacity", 0.8);
    // split into 4 sub-vectors
    d3.range(4).forEach((k) => {
      const x = x0 + k * 2 * cw;
      pqG.append("path").attr("d", `M${x + 6},196 v8 h${2 * cw - 12} v-8`).attr("fill", "none").attr("stroke", CLUSTER[k]).attr("stroke-width", 2);
      pqG
        .append("path")
        .attr("d", `M${x + cw},206 V244`)
        .attr("stroke", CLUSTER[k])
        .attr("stroke-width", 2)
        .attr("marker-end", "url(#rag-ann-arrow)");
      // mini codebook
      const r = d3.range(16).map((j) => [Math.sin(j * 2.3 + k) * 0.8, Math.cos(j * 1.7 + k * 2) * 0.8]);
      const bx = x + 14;
      const by = 252;
      const bw = 2 * cw - 28;
      pqG.append("rect").attr("x", bx).attr("y", by).attr("width", bw).attr("height", bw).attr("fill", "none").attr("stroke", PAPER).attr("stroke-opacity", 0.4);
      r.forEach(([a, b], j) =>
        pqG
          .append("circle")
          .attr("cx", bx + bw / 2 + (a * bw) / 2.2)
          .attr("cy", by + bw / 2 + (b * bw) / 2.2)
          .attr("r", j === 3 ? 5 : 2.6)
          .attr("fill", j === 3 ? C.orange : CLUSTER[k])
          .attr("stroke", j === 3 ? C.white : "none")
      );
      pqG.append("rect").attr("x", x + cw - 26).attr("y", 362).attr("width", 52).attr("height", 34).attr("fill", CLUSTER[k]).attr("stroke", PAPER).attr("stroke-width", 1.5);
      txt(pqG, x + cw, 385, codes[k], { cls: "viz-mono", size: 15, anchor: "middle", weight: 600, fill: C.inkDark });
    });
    txt(pqG, 20, 240, "split", { cls: "viz-label", size: 11 });
    txt(pqG, 20, 300, "codebook", { cls: "viz-label", size: 11 });
    txt(pqG, 20, 316, "(nearest", { size: 11 }).attr("opacity", 0.75);
    txt(pqG, 20, 330, "centroid)", { size: 11 }).attr("opacity", 0.75);
    txt(pqG, 20, 384, "code", { cls: "viz-label", size: 11 });
    txt(pqG, x0 + 4 * cw, 424, "4 one-byte codes = 4 bytes · 8× smaller", { size: 13.5, anchor: "middle", weight: 700, fill: C.banana });
    txt(pqG, 20, 476, "decoded back for distance maths (approximate)", { cls: "viz-label", size: 11 });
    recon.forEach((v, i) => {
      pqG.append("rect").attr("x", x0 + i * cw).attr("y", 490).attr("width", cw).attr("height", 40).attr("fill", "none").attr("stroke", PAPER).attr("stroke-width", 1.5).attr("stroke-dasharray", "4 3");
      txt(pqG, x0 + i * cw + cw / 2, 515, v.toFixed(2), { cls: "viz-mono", size: 13, anchor: "middle", fill: Math.abs(v - vals[i]) > 0.001 ? C.salmon : PAPER });
    });
    txt(pqG, x0 + 4 * cw, 556, "close to the original, not identical: the slight accuracy loss", { size: 12.5, anchor: "middle" }).attr("opacity", 0.85);
    txt(pqG, x0 + 4 * cw, 600, "illustrative values", { size: 11, anchor: "middle" }).attr("opacity", 0.55);
  }
  svg
    .append("defs")
    .append("marker")
    .attr("id", "rag-ann-arrow")
    .attr("viewBox", "0 0 10 10")
    .attr("refX", 8)
    .attr("refY", 5)
    .attr("markerWidth", 6)
    .attr("markerHeight", 6)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,0L10,5L0,10z")
    .attr("fill", PAPER);

  /* ---------- store panel ---------- */
  const storeG = group();
  {
    const chips = (items, y, fill, text) => {
      let x = 20;
      let row = 0;
      items.forEach((s) => {
        const w = s.length * 8.2 + 26;
        if (x + w > 680) {
          x = 20;
          row++;
        }
        storeG.append("rect").attr("x", x).attr("y", y + row * 46).attr("width", w).attr("height", 34).attr("fill", fill).attr("stroke", PAPER).attr("stroke-width", 1.5);
        txt(storeG, x + w / 2, y + row * 46 + 22, s, { size: 13.5, anchor: "middle", weight: 600, fill: text });
        x += w + 10;
      });
    };
    txt(storeG, 20, 190, "stores and libraries", { cls: "viz-label", size: 11.5 });
    chips(["pgvector (Postgres)", "Pinecone", "Weaviate", "Qdrant", "Milvus", "Chroma", "Elasticsearch / OpenSearch", "FAISS (library)"], 206, "rgba(124,232,244,0.14)", PAPER);
    txt(storeG, 20, 360, "choose on", { cls: "viz-label", size: 11.5 });
    chips(["scale", "filtering needs", "hybrid search support", "ops burden", "cost"], 376, C.banana, C.inkDark);
    txt(storeG, 20, 490, "and remember the index is approximate:", { size: 14 });
    txt(storeG, 20, 514, "measure recall@k on your own data after choosing one.", { size: 14 });
  }

  /* ---------- the points (shared by flat and layered views) ---------- */
  const dots = svg
    .append("g")
    .selectAll("circle")
    .data(pts)
    .join("circle")
    .attr("r", 5)
    .attr("fill", C.cyan)
    .attr("stroke", C.inkDark)
    .attr("stroke-width", 1.5)
    .attr("cx", (p) => fx(p.u))
    .attr("cy", (p) => fy(p.v))
    .style("opacity", 0);
  const flatQ = group();
  star(flatQ, fx(Q.u), fy(Q.v), 11);
  svg.node().append(searchG.node()); // keep the search path above the dots

  function star(g, x, y, r) {
    const pts5 = d3.range(10).map((i) => {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      return [x + Math.cos(a) * rr, y + Math.sin(a) * rr];
    });
    g.append("path").attr("d", `M${pts5.join("L")}Z`).attr("fill", C.banana).attr("stroke", C.inkDark).attr("stroke-width", 1.5);
  }

  const truth = pts[search.truth];
  const STEPS = [
    { view: "flat", show: [exactG, flatQ], c: `${pts.length} distance computations`, s: "Exact, and fine here. At millions of vectors, too slow." },
    { view: "layer", show: [layerG], c: "3 layers · each node links to its nearest neighbours", s: "Upper layers are sparse long-range links; layer 0 holds every vector." },
    { view: "layer", show: [layerG, searchG], c: `visited ${search.visited} of ${pts.length} nodes`, s: `${search.hops.filter((h) => !h.descend && h.from !== null).length} greedy hops found the true nearest neighbour.` },
    { view: "flat", show: [ivfG, flatQ], c: `${cents.length} centroids + ${probedCount} vectors compared`, s: `Only the ${probe.size} closest clusters are searched (out of ${cents.length}).` },
    { view: "none", show: [pqG], c: "product quantization", s: "Store a short code instead of the full vector." },
    { view: "flat", show: [lshG, flatQ], c: `bucket ${qHash}: ${qBucket} of ${pts.length} vectors`, s: "3 random cuts → 3-bit hash. Search only the query's bucket." },
    { view: "none", show: [storeG], c: "choosing a vector store", s: "Pick on scale, filtering, hybrid support, ops burden and cost." },
  ];
  const ALL = [layerG, searchG, exactG, ivfG, lshG, pqG, storeG, flatQ];
  const dur = reducedMotion ? 0 : 600;

  function go(step) {
    const st = STEPS[step];
    counter.text(st.c);
    sub.text(st.s);
    ALL.forEach((g) =>
      g
        .interrupt("show")
        .transition("show")
        .duration(dur)
        .style("opacity", st.show.includes(g) ? 1 : 0)
    );
    dots
      .interrupt("pos")
      .transition("pos")
      .duration(dur)
      .attr("cx", (p) => (st.view === "layer" ? lx(p.u, p.v) : fx(p.u)))
      .attr("cy", (p) => (st.view === "layer" ? ly(p.v, 0) : fy(p.v)))
      .attr("r", st.view === "layer" ? 4.5 : 5.5)
      .style("opacity", (p, i) => {
        if (st.view === "none") return 0;
        if (step === 3) return assign[i] === undefined || probe.has(assign[i]) ? 1 : 0.25;
        if (step === 5) return hash(p) === qHash ? 1 : 0.25;
        return 1;
      })
      .attr("fill", (p, i) => {
        if (step === 0 && p === truth) return C.orange;
        if (step === 3) return CLUSTER[assign[i]];
        return C.cyan;
      });

    if (step === 0 && !reducedMotion) {
      exactLines
        .interrupt("draw")
        .attr("stroke-opacity", 0)
        .transition("draw")
        .delay((p, i) => 200 + i * 12)
        .duration(200)
        .attr("stroke-opacity", (p) => (p === truth ? 1 : 0.35))
        .attr("stroke", (p) => (p === truth ? C.orange : PAPER))
        .attr("stroke-width", (p) => (p === truth ? 3 : 1));
    }
    if (step === 2) {
      const hops = search.hops.filter((h) => h.from !== null);
      hopPaths
        .interrupt("hop")
        .attr("stroke-dasharray", "100 100")
        .attr("stroke-dashoffset", reducedMotion ? 0 : 100)
        .transition("hop")
        .delay((h) => (reducedMotion ? 0 : 400 + hops.indexOf(h) * 330))
        .duration(reducedMotion ? 0 : 300)
        .attr("stroke-dashoffset", 0);
      hopNodes
        .interrupt("hop")
        .style("opacity", reducedMotion ? 1 : 0)
        .transition("hop")
        .delay((h, i) => (reducedMotion ? 0 : 300 + i * 330))
        .duration(200)
        .style("opacity", 1);
    }
  }

  scrolly(document.querySelector("#ann-scrolly"), { onStep: go });
}
