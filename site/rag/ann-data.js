// Pure geometry for the ANN deep dive (no DOM): a seeded 2-D point cloud, a
// three-layer HNSW-style graph with greedy search, k-means cells for IVF and
// random hyperplanes for LSH. Coordinates live in the unit square.

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dist = (a, b) => Math.hypot(a.u - b.u, a.v - b.v);

export function buildAnn(seed = 5, n = 70) {
  const r = mulberry32(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const centres = [
    [0.2, 0.22],
    [0.55, 0.18],
    [0.85, 0.3],
    [0.25, 0.7],
    [0.6, 0.6],
    [0.82, 0.82],
  ];
  const pts = [];
  while (pts.length < n) {
    const c = centres[pts.length % centres.length];
    const p = { u: c[0] + gauss() * 0.09, v: c[1] + gauss() * 0.09 };
    if (p.u < 0.04 || p.u > 0.96 || p.v < 0.04 || p.v > 0.96) continue;
    if (pts.some((o) => dist(o, p) < 0.045)) continue;
    pts.push({ ...p, id: pts.length });
  }

  // ---- HNSW-style layers: every point on layer 0, a sample promoted upwards ----
  const shuffled = [...pts].sort(() => r() - 0.5);
  const layers = [pts.map((p) => p.id), shuffled.slice(0, 18).map((p) => p.id), shuffled.slice(0, 5).map((p) => p.id)];
  const M = [3, 3, 2];
  const edges = layers.map((ids, L) => {
    const set = new Map(ids.map((id) => [id, new Set()]));
    for (const id of ids) {
      const near = ids
        .filter((o) => o !== id)
        .sort((a, b) => dist(pts[id], pts[a]) - dist(pts[id], pts[b]))
        .slice(0, M[L]);
      for (const o of near) {
        set.get(id).add(o);
        set.get(o).add(id);
      }
    }
    return set;
  });

  // ---- k-means (a few Lloyd iterations from the generating centres) ----
  let cents = centres.map(([u, v]) => ({ u, v }));
  let assign = [];
  for (let it = 0; it < 6; it++) {
    assign = pts.map((p) => cents.reduce((best, c, i) => (dist(p, c) < dist(p, cents[best]) ? i : best), 0));
    cents = cents.map((c, i) => {
      const mine = pts.filter((_, j) => assign[j] === i);
      return mine.length ? { u: mine.reduce((s, p) => s + p.u, 0) / mine.length, v: mine.reduce((s, p) => s + p.v, 0) / mine.length } : c;
    });
  }

  // ---- LSH: three random lines through the middle of the space ----
  const planes = [0.35, 1.2, 2.3].map((a) => ({ a, nx: Math.cos(a), ny: Math.sin(a) }));
  const hash = (p) => planes.map((pl) => ((p.u - 0.5) * pl.nx + (p.v - 0.5) * pl.ny >= 0 ? "1" : "0")).join("");

  return { pts, layers, edges, cents, assign, planes, hash };
}

/** Greedy HNSW search from the top layer down. Returns hop events and the result. */
export function hnswSearch(ann, q) {
  const { pts, layers, edges } = ann;
  let cur = layers[2][0];
  let best = layers[2].reduce((b, id) => (dist(pts[id], q) > dist(pts[b], q) ? id : b), cur); // far entry point, for a visible path
  cur = best;
  const hops = [{ layer: 2, from: null, to: cur }];
  const visited = new Set([cur]);
  for (let L = 2; L >= 0; L--) {
    if (L < 2) hops.push({ layer: L, from: cur, to: cur, descend: true });
    for (;;) {
      let next = cur;
      for (const nb of edges[L].get(cur)) {
        visited.add(nb);
        if (dist(pts[nb], q) < dist(pts[next], q)) next = nb;
      }
      if (next === cur) break;
      hops.push({ layer: L, from: cur, to: next });
      cur = next;
    }
  }
  const truth = pts.reduce((b, p) => (dist(p, q) < dist(b, q) ? p : b), pts[0]).id;
  return { hops, found: cur, truth, visited: visited.size };
}
