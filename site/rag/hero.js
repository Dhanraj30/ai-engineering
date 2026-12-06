// Hero: a query lands in an embedding space and pulls its nearest chunks out
// into the prompt's context. Loops through a few queries while visible.
import { d3, svgIn, C, rng, whileVisible, reducedMotion } from "../shared/js/viz.js";

const FILL = [C.peach, C.mist, C.pink, C.cyan, C.salmon];
const CLUSTERS = [
  { name: "billing", cx: 150, cy: 112, lx: 150, ly: 46, labels: ["Refund policy · 30 days", "Refunds to original card", "Annual-plan refunds", "Billing discounts"] },
  { name: "shipping", cx: 410, cy: 100, lx: 410, ly: 36, labels: ["Track your parcel", "Lost parcel claims", "Delivery times", "Change delivery address"] },
  { name: "accounts", cx: 540, cy: 262, lx: 548, ly: 352, labels: ["Reset your password", "Two-factor sign-in", "Locked accounts", "Change your email"] },
  { name: "upload errors", cx: 330, cy: 268, lx: 330, ly: 356, labels: ["ERR-4012 · file too large", "ERR-4013 · session expired", "Failed transfers", "Upload limits"] },
  { name: "HR policies", cx: 118, cy: 282, lx: 118, ly: 356, labels: ["Leave policy", "Salary bands", "Expense policy", "Pension matching"] },
];
const QUERIES = [
  { text: "how do I get my money back?", c: 0 },
  { text: "ERR-4012 on upload", c: 3 },
  { text: "my parcel never arrived", c: 1 },
  { text: "how many days of leave?", c: 4 },
  { text: "can't sign in after a reset", c: 2 },
];
// offsets of the four labelled chunks, nearest to the query first
const NEAR = [
  [-14, 18],
  [24, 13],
  [20, -20],
  [-25, -13],
];

export function mountHero(sel) {
  const W = 1000;
  const H = 400;
  const svg = svgIn(sel, W, H);
  const rand = rng(7);

  // ---- points ----
  const pts = [];
  CLUSTERS.forEach((c, ci) => {
    c.labels.forEach((label, j) => pts.push({ x: c.cx + NEAR[j][0], y: c.cy + NEAR[j][1], c: ci, label }));
    for (let j = 0; j < 9; j++) {
      const a = (j / 9) * Math.PI * 2 + rand() * 0.5;
      const r = 40 + rand() * 22;
      pts.push({ x: c.cx + Math.cos(a) * r * 1.2, y: c.cy + Math.sin(a) * r * 0.85, c: ci });
    }
  });
  let tries = 0;
  while (pts.length < 77 && tries++ < 2000) {
    const p = { x: 40 + rand() * 580, y: 40 + rand() * 320, c: -1 };
    if (CLUSTERS.every((c) => Math.hypot(p.x - c.cx, p.y - c.cy) > 105) && pts.every((o) => Math.hypot(p.x - o.x, p.y - o.y) > 30)) pts.push(p);
  }
  pts.forEach((p) => {
    p.x = Math.max(34, Math.min(626, p.x));
    p.y = Math.max(34, Math.min(366, p.y));
  });

  // ---- frame ----
  svg.append("rect").attr("x", 20).attr("y", 20).attr("width", 620).attr("height", 360).attr("fill", "rgba(255,255,255,0.6)").attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "6 5");
  svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 12).text("embedding space · every dot is a chunk");
  CLUSTERS.forEach((c) => svg.append("text").attr("class", "viz-label").attr("x", c.lx).attr("y", c.ly).attr("text-anchor", "middle").style("font-size", "10px").attr("opacity", 0.45).text(c.name));

  const ring = svg.append("circle").attr("fill", C.orange).attr("fill-opacity", 0.08).attr("stroke", C.orange).attr("stroke-width", 2).attr("stroke-dasharray", "5 4").attr("r", 0).attr("opacity", 0);
  const linkG = svg.append("g");
  const dots = svg
    .append("g")
    .selectAll("circle")
    .data(pts)
    .join("circle")
    .attr("cx", (d) => d.x)
    .attr("cy", (d) => d.y)
    .attr("r", (d) => (d.label ? 6.5 : 5.5))
    .attr("fill", (d) => (d.c < 0 ? C.white : FILL[d.c]))
    .attr("stroke", (d) => (d.c < 0 ? C.stone : C.ink))
    .attr("stroke-width", 1.8);

  // ---- right: context slots ----
  const SX = 700;
  const SW = 280;
  const slotY = (i) => 64 + i * 64;
  svg.append("text").attr("class", "viz-label").attr("x", SX).attr("y", 44).text("retrieved context · top 4");
  d3.range(4).forEach((i) => {
    svg.append("rect").attr("x", SX).attr("y", slotY(i)).attr("width", SW).attr("height", 50).attr("fill", "none").attr("stroke", C.ink).attr("stroke-opacity", 0.35).attr("stroke-dasharray", "5 4");
  });
  const promptG = svg.append("g").attr("transform", `translate(${SX},${slotY(4) + 6})`);
  promptG.append("path").attr("d", "M140,0 V18").attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", "url(#rag-hero-arrow)");
  promptG.append("rect").attr("x", 0).attr("y", 26).attr("width", SW).attr("height", 36).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2);
  promptG.append("text").attr("class", "viz-label").attr("x", SW / 2).attr("y", 49).attr("text-anchor", "middle").text("prompt → LLM → cited answer");
  svg
    .append("defs")
    .append("marker")
    .attr("id", "rag-hero-arrow")
    .attr("viewBox", "0 0 10 10")
    .attr("refX", 8)
    .attr("refY", 5)
    .attr("markerWidth", 7)
    .attr("markerHeight", 7)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,0 L10,5 L0,10 z")
    .attr("fill", C.ink);
  const cardG = svg.append("g");

  // ---- query marker ----
  const qG = svg.append("g").style("opacity", 0);
  qG.append("rect").attr("x", -9).attr("y", -9).attr("width", 18).attr("height", 18).attr("transform", "rotate(45)").attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const qLabelBox = qG.append("rect").attr("y", -46).attr("height", 26).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  const qLabel = qG.append("text").attr("class", "viz-mono").attr("y", -28).style("font-size", "13px");

  let qi = 0;
  let timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));

  function place(q) {
    const c = CLUSTERS[q.c];
    const pos = { x: c.cx + 3, y: c.cy + 2 };
    const near = pts
      .map((p) => ({ p, d: Math.hypot(p.x - pos.x, p.y - pos.y) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 4);
    const text = `“${q.text}”`;
    const w = text.length * 7.8 + 16;
    // keep the label inside the space
    const lx = Math.max(24 - pos.x, Math.min(636 - pos.x - w, -w / 2));
    qLabelBox.attr("x", lx).attr("width", w);
    qLabel.attr("x", lx + 8).text(text);
    qG.attr("transform", `translate(${pos.x},${pos.y})`);
    return { pos, near };
  }

  function cards(near, pos, animate) {
    const sel = cardG
      .selectAll("g.card")
      .data(near)
      .join((e) => {
        const g = e.append("g").attr("class", "card");
        g.append("rect").attr("class", "bg").attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
        g.append("rect").attr("class", "tag").attr("width", 8).attr("height", 50).attr("stroke", C.ink).attr("stroke-width", 2);
        g.append("text").attr("class", "viz-text t").attr("x", 20).attr("y", 22).style("font-size", "14px").style("font-weight", 600);
        g.append("text").attr("class", "viz-mono d").attr("x", 20).attr("y", 40).style("font-size", "11px");
        return g;
      });
    sel.select(".t").text((d) => d.p.label);
    sel.select(".tag").attr("fill", (d) => FILL[d.p.c]);
    sel.select(".d").text((d, i) => `rank ${i + 1} · distance ${Math.round(d.d)}`);
    if (!animate) {
      sel.attr("transform", (d, i) => `translate(${SX},${slotY(i)})`).style("opacity", 1);
      sel.select(".bg").attr("x", 0).attr("y", 0).attr("width", SW).attr("height", 50);
      sel.selectAll("text, .tag").style("opacity", 1);
      return;
    }
    sel.attr("transform", (d) => `translate(${d.p.x},${d.p.y - 25})`).style("opacity", 0);
    sel.select(".bg").attr("x", -7).attr("y", 18).attr("width", 14).attr("height", 14);
    sel.selectAll("text, .tag").style("opacity", 0);
    sel
      .transition("fly")
      .delay((d, i) => i * 160)
      .duration(800)
      .ease(d3.easeCubicInOut)
      .style("opacity", 1)
      .attr("transform", (d, i) => `translate(${SX},${slotY(i)})`);
    sel
      .select(".bg")
      .transition("grow")
      .delay((d, i) => 600 + i * 160)
      .duration(450)
      .attr("x", 0)
      .attr("y", 0)
      .attr("width", SW)
      .attr("height", 50);
    sel
      .selectAll("text, .tag")
      .transition("show")
      .delay(function () {
        const i = near.indexOf(d3.select(this.parentNode).datum());
        return 850 + i * 160;
      })
      .duration(300)
      .style("opacity", 1);
    void pos;
  }

  function links(near, pos, animate) {
    const l = linkG
      .selectAll("line")
      .data(near)
      .join("line")
      .attr("x1", pos.x)
      .attr("y1", pos.y)
      .attr("x2", (d) => d.p.x)
      .attr("y2", (d) => d.p.y)
      .attr("stroke", C.orange)
      .attr("stroke-width", 2.5);
    if (!animate) return l.attr("opacity", 1).attr("stroke-dasharray", null);
    l.attr("stroke-dasharray", (d) => `${d.d} ${d.d}`)
      .attr("stroke-dashoffset", (d) => d.d)
      .attr("opacity", 1)
      .transition("draw")
      .delay((d, i) => i * 80)
      .duration(400)
      .attr("stroke-dashoffset", 0);
  }

  function cycle() {
    const q = QUERIES[qi % QUERIES.length];
    qi++;
    const { pos, near } = place(q);
    const nearSet = new Set(near.map((n) => n.p));
    qG.interrupt("q").style("opacity", 0).transition("q").duration(400).style("opacity", 1);

    later(() => {
      ring
        .attr("cx", pos.x)
        .attr("cy", pos.y)
        .attr("r", 0)
        .attr("opacity", 1)
        .transition("ring")
        .duration(700)
        .ease(d3.easeCubicOut)
        .attr("r", near[3].d + 10);
      dots.transition("dim").duration(500).attr("opacity", (d) => (nearSet.has(d) ? 1 : 0.45));
    }, 500);
    later(() => links(near, pos, true), 1250);
    later(() => {
      cards(near, pos, true);
      dots
        .filter((d) => nearSet.has(d))
        .transition("pull")
        .delay(300)
        .duration(400)
        .attr("fill", C.white);
    }, 1750);
    later(() => {
      cardG.selectAll("g.card").transition("fly").duration(400).style("opacity", 0);
      linkG.selectAll("line").transition("draw").duration(400).attr("opacity", 0);
      ring.transition("ring").duration(400).attr("opacity", 0);
      qG.transition("q").duration(400).style("opacity", 0);
      dots
        .transition("dim")
        .duration(400)
        .attr("opacity", 1)
        .attr("fill", (d) => (d.c < 0 ? C.white : FILL[d.c]));
    }, 5600);
    later(cycle, 6300);
  }

  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    svg.selectAll("*").interrupt("fly").interrupt("grow").interrupt("show").interrupt("draw").interrupt("ring").interrupt("q").interrupt("dim").interrupt("pull");
  }

  if (reducedMotion) {
    const { pos, near } = place(QUERIES[0]);
    qG.style("opacity", 1);
    ring.attr("cx", pos.x).attr("cy", pos.y).attr("r", near[3].d + 10).attr("opacity", 1);
    const nearSet = new Set(near.map((n) => n.p));
    dots.attr("opacity", (d) => (nearSet.has(d) ? 1 : 0.45)).attr("fill", (d) => (nearSet.has(d) ? C.white : d.c < 0 ? C.white : FILL[d.c]));
    links(near, pos, false);
    cards(near, pos, false);
    return;
  }
  whileVisible(
    svg.node(),
    () => {
      stop();
      cardG.selectAll("g.card").remove();
      linkG.selectAll("line").remove();
      later(cycle, 300);
    },
    stop
  );
}
