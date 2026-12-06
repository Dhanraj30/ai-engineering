// Dense retrieval in 2-D: drag a query around an (illustrative) embedding space
// of help-centre chunks and watch the top-k by cosine similarity change.
import { d3, svgIn, C, slider, button } from "../shared/js/viz.js";
import { tooltip } from "../shared/js/site.js";

// [topic, label colour, items: [text, angle in degrees, radius]]
const TOPICS = [
  ["refunds", C.peach, [["Refund policy: 30 days", 31, 0.72], ["Refunds go to the original card", 26, 0.9], ["Annual-plan refunds", 36, 0.5], ["Billing discounts", 18, 0.62], ["Invoices and receipts", 11, 0.85], ["Payment methods", 44, 0.8]]],
  ["returns", C.salmon, [["Returns and exchanges", 56, 0.66], ["Store credit", 64, 0.88], ["Return shipping labels", 71, 0.55]]],
  ["shipping", C.mist, [["Track your parcel", 107, 0.8], ["Lost parcel claims", 116, 0.6], ["Delivery times", 122, 0.9], ["Change delivery address", 99, 0.55], ["Customs and duties", 130, 0.72]]],
  ["accounts", C.pink, [["Reset your password", 188, 0.7], ["Two-factor sign-in", 181, 0.88], ["Locked accounts", 194, 0.52], ["Change your email", 174, 0.62], ["Delete your account", 202, 0.84]]],
  ["upload errors", C.cyan, [["ERR-4013: session expired", 257, 0.7], ["ERR-4012: file too large", 251, 0.86], ["Failed transfers", 262, 0.52], ["Upload limits", 245, 0.62], ["Rate limits", 271, 0.82]]],
  ["product", C.banana, [["Storage plans compared", 312, 0.75], ["Desktop app install", 322, 0.55], ["Mobile app features", 331, 0.86], ["Sharing permissions", 304, 0.62]]],
];
const PRESETS = [
  ["how do I get my money back?", 30, 0.62],
  ["my parcel never arrived", 114, 0.62],
  ["I can't sign in", 190, 0.6],
  ["ERR-4012 on upload", 256, 0.6],
];

const rad = (deg) => (deg * Math.PI) / 180;

export function mountEmbed() {
  const host = document.querySelector("#embed-viz");
  host.innerHTML = `<div class="emb"><div class="emb-plot"></div>
    <div class="emb-side"><p class="emb-head">Query</p><p class="emb-q"></p>
    <p class="emb-head emb-k"></p><ol class="emb-list"></ol></div></div>`;
  const S = 540;
  const O = S / 2;
  const R = 225;
  const svg = svgIn(host.querySelector(".emb-plot"), S, S, { label: "Two-dimensional embedding space with a draggable query" });
  const px = (u) => O + u * R;
  const py = (v) => O - v * R;

  const pts = TOPICS.flatMap(([topic, fill, items]) =>
    items.map(([text, deg, r]) => ({ text, topic, fill, x: Math.cos(rad(deg)) * r, y: Math.sin(rad(deg)) * r }))
  );

  // axes through the origin
  svg.append("line").attr("x1", px(-1.08)).attr("x2", px(1.08)).attr("y1", O).attr("y2", O).attr("stroke", C.ink).attr("opacity", 0.25);
  svg.append("line").attr("y1", py(-1.08)).attr("y2", py(1.08)).attr("x1", O).attr("x2", O).attr("stroke", C.ink).attr("opacity", 0.25);
  svg.append("circle").attr("cx", O).attr("cy", O).attr("r", R).attr("fill", "none").attr("stroke", C.ink).attr("opacity", 0.12).attr("stroke-dasharray", "3 5");

  const wedge = svg.append("path").attr("fill", C.orange).attr("fill-opacity", 0.14).attr("stroke", C.orange).attr("stroke-opacity", 0.5);
  const ray = svg.append("line").attr("x1", O).attr("y1", O).attr("stroke", C.orange).attr("stroke-width", 2).attr("stroke-dasharray", "6 5");
  svg.append("circle").attr("cx", O).attr("cy", O).attr("r", 4).attr("fill", C.ink);
  svg.append("text").attr("class", "viz-mono halo").attr("x", O + 8).attr("y", O + 16).style("font-size", "11px").text("origin");

  // topic labels just outside the ring
  TOPICS.forEach(([topic, , items]) => {
    const deg = d3.mean(items, (d) => d[1]);
    const r = 1.18;
    const x = Math.max(55, Math.min(S - 55, px(Math.cos(rad(deg)) * r)));
    const y = py(Math.sin(rad(deg)) * r);
    svg
      .append("text")
      .attr("class", "viz-label")
      .attr("x", x)
      .attr("y", y + 4)
      .attr("text-anchor", "middle")
      .style("font-size", "10.5px")
      .attr("opacity", 0.6)
      .text(topic);
  });

  const linkG = svg.append("g");
  const dots = svg
    .append("g")
    .selectAll("circle")
    .data(pts)
    .join("circle")
    .attr("cx", (d) => px(d.x))
    .attr("cy", (d) => py(d.y))
    .attr("r", 6.5)
    .attr("fill", (d) => d.fill)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5)
    .style("cursor", "help")
    .on("pointerenter", (e, d) => tooltip.show(`<b>${d.text}</b><br>${d.topic}`, e))
    .on("pointermove", (e) => tooltip.move(e))
    .on("pointerleave", () => tooltip.hide());
  const rankG = svg.append("g").style("pointer-events", "none");

  const qG = svg.append("g").style("cursor", "grab");
  qG.append("circle").attr("r", 20).attr("fill", "transparent");
  qG.append("circle").attr("r", 12).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5);
  qG.append("text").attr("class", "viz-label").attr("y", 4.5).attr("text-anchor", "middle").style("font-size", "12px").text("Q");

  const side = host.querySelector(".emb-side");
  const qEl = side.querySelector(".emb-q");
  const kEl = side.querySelector(".emb-k");
  const listEl = side.querySelector(".emb-list");

  let q = { x: Math.cos(rad(30)) * 0.62, y: Math.sin(rad(30)) * 0.62 };
  let qText = PRESETS[0][0];
  let k = 4;

  function update() {
    const qn = Math.hypot(q.x, q.y) || 1e-6;
    const ranked = pts
      .map((p) => ({ p, cos: (p.x * q.x + p.y * q.y) / (qn * Math.hypot(p.x, p.y)) }))
      .sort((a, b) => b.cos - a.cos);
    const top = ranked.slice(0, k);
    const topSet = new Set(top.map((t) => t.p));

    qG.attr("transform", `translate(${px(q.x)},${py(q.y)})`);
    const qa = Math.atan2(q.y, q.x);
    ray.attr("x2", O + Math.cos(qa) * (R + 18)).attr("y2", O - Math.sin(qa) * (R + 18));

    // wedge spanning the top-k directions (d3.arc angles run clockwise from 12 o'clock)
    const diffs = top.map((t) => {
      let d = Math.atan2(t.p.y, t.p.x) - qa;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      return d;
    });
    const lo = Math.min(0, ...diffs) - 0.02;
    const hi = Math.max(0, ...diffs) + 0.02;
    wedge.attr("transform", `translate(${O},${O})`).attr("d", d3.arc()({ innerRadius: 0, outerRadius: R + 12, startAngle: Math.PI / 2 - (qa + hi), endAngle: Math.PI / 2 - (qa + lo) }));

    linkG
      .selectAll("line")
      .data(top)
      .join("line")
      .attr("x1", px(q.x))
      .attr("y1", py(q.y))
      .attr("x2", (d) => px(d.p.x))
      .attr("y2", (d) => py(d.p.y))
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.5)
      .attr("opacity", 0.55);
    dots.attr("r", (d) => (topSet.has(d) ? 8.5 : 6.5)).attr("stroke-width", (d) => (topSet.has(d) ? 3 : 1.5)).attr("opacity", (d) => (topSet.has(d) ? 1 : 0.55));

    const badges = rankG
      .selectAll("g")
      .data(top)
      .join((e) => {
        const g = e.append("g");
        g.append("rect").attr("x", 9).attr("y", -20).attr("width", 16).attr("height", 16).attr("fill", C.ink);
        g.append("text").attr("x", 17).attr("y", -8).attr("text-anchor", "middle").style("font", "800 11px var(--font-heavy)").style("fill", C.white);
        return g;
      })
      .attr("transform", (d) => `translate(${px(d.p.x)},${py(d.p.y)})`);
    badges.select("text").text((d, i) => i + 1);

    qEl.textContent = qText;
    kEl.innerHTML = `Top ${k} by cosine similarity <span>(smaller angle = higher cosine)</span>`;
    listEl.innerHTML = top
      .map(
        (t, i) => `<li><span class="emb-rank">${i + 1}</span><span>${t.p.text}<span class="emb-topic">${t.p.topic}</span></span>
        <span class="emb-score"><b>${t.cos.toFixed(3)}</b><small>angle ${Math.round((Math.acos(Math.min(1, t.cos)) * 180) / Math.PI)}°</small></span></li>`
      )
      .join("");
  }

  function setQuery(x, y, text) {
    const r = Math.hypot(x, y);
    const max = 1.05;
    const min = 0.15;
    const s = r > max ? max / r : r < min ? min / Math.max(r, 1e-6) : 1;
    q = { x: x * s, y: y * s };
    if (text) qText = text;
    update();
  }

  const toData = (e) => {
    const [mx, my] = d3.pointer(e, svg.node());
    return [(mx - O) / R, (O - my) / R];
  };
  qG.call(
    d3
      .drag()
      .container(svg.node())
      .on("start", () => qG.style("cursor", "grabbing"))
      .on("drag", (e) => {
        svg.interrupt("move");
        setQuery((e.x - O) / R, (O - e.y) / R, "custom query (dragged)");
      })
      .on("end", () => qG.style("cursor", "grab"))
  );
  svg.on("click", (e) => {
    if (e.defaultPrevented) return;
    const [x, y] = toData(e);
    svg.interrupt("move");
    setQuery(x, y, "custom query (clicked)");
  });

  function moveTo(deg, r, text) {
    const from = { ...q };
    const to = { x: Math.cos(rad(deg)) * r, y: Math.sin(rad(deg)) * r };
    qText = text;
    svg
      .interrupt("move")
      .transition("move")
      .duration(650)
      .ease(d3.easeCubicInOut)
      .tween("q", () => (t) => setQuery(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t));
  }

  const ctr = document.querySelector("#embed-controls");
  const presets = document.createElement("div");
  presets.className = "control";
  presets.innerHTML = `<span class="control-label"><span>Query presets</span></span>`;
  const group = document.createElement("div");
  group.className = "btn-group";
  presets.append(group);
  ctr.append(presets);
  PRESETS.forEach(([text, deg, r]) => button(group, text, () => moveTo(deg, r, text), { small: true }));
  slider(ctr, {
    label: "k",
    min: 1,
    max: 8,
    value: k,
    onInput: (v) => {
      k = v;
      update();
    },
  });

  update();
}
