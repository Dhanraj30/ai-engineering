// Scrollytelling: the model-selection funnel. Candidate models (dots) are
// filtered on hard attributes, shortlisted on public data, decided on your own
// eval, then monitored. All candidates and scores are illustrative.
import { d3, svgIn, C, rng } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";

const W = 700;
const H = 660;
const CX = 350;
const hw = (y) => 330 - (y - 30) * (250 / 600);
const BANDS = [
  { y0: 30, y1: 160, label: "all candidate models", fill: C.white },
  { y0: 176, y1: 284, label: "1 · pass hard filters", fill: C.peach },
  { y0: 300, y1: 404, label: "2 · shortlist on public data", fill: C.banana },
  { y0: 420, y1: 520, label: "3 · your own eval", fill: C.mint },
  { y0: 536, y1: 636, label: "4 · production", fill: C.cyan },
];
const REASONS = ["licence", "data privacy", "context length", "price / latency"];

function makeModels() {
  const r = rng(21);
  const ms = d3.range(40).map((i) => ({
    id: i,
    api: r() < 0.5,
    fail: r() < 0.58 ? REASONS[Math.floor(r() * REASONS.length)] : null,
    pub: 0.55 + r() * 0.35,
  }));
  // survivors: pick public top-5 and give them own-eval scores where public #1 is our #3
  const surv = ms.filter((m) => !m.fail).sort((a, b) => b.pub - a.pub);
  surv.forEach((m, i) => (m.pubRank = i));
  const own = [0.78, 0.71, 0.86, 0.66, 0.74]; // by public rank 0..4
  surv.slice(0, 5).forEach((m, i) => (m.own = own[i]));
  return ms;
}

export function mountFunnel() {
  const svg = svgIn("#funnel-viz", W, H, { label: "Model selection funnel" });
  const ms = makeModels();
  const surv = ms.filter((m) => !m.fail);
  const short = surv.filter((m) => m.pubRank < 5);
  const winner = short.reduce((a, b) => (b.own > a.own ? b : a));
  const ownOrder = [...short].sort((a, b) => b.own - a.own);

  // ---- funnel bands ----
  const bandG = svg.append("g");
  const bandEls = BANDS.map((b) => {
    const g = bandG.append("g");
    g.append("path")
      .attr("d", `M${CX - hw(b.y0)},${b.y0}H${CX + hw(b.y0)}L${CX + hw(b.y1)},${b.y1}H${CX - hw(b.y1)}Z`)
      .attr("fill", b.fill)
      .attr("fill-opacity", 0.45)
      .attr("stroke", C.ink)
      .attr("stroke-width", 2.5);
    g.append("text").attr("class", "viz-label").attr("x", CX - hw(b.y0) + 14).attr("y", b.y0 + 20).style("font-size", "11px").text(b.label);
    return g;
  });

  // rejected pile (bottom-left, outside the funnel)
  const pile = { x: 18, y: 470, cols: 7, s: 15 };
  svg.append("text").attr("class", "viz-label").attr("x", pile.x).attr("y", pile.y - 14).style("font-size", "11px").text("rejected");
  const pilePos = (k) => [pile.x + 6 + (k % pile.cols) * pile.s, pile.y + 6 + Math.floor(k / pile.cols) * pile.s];

  const tally = svg.append("g").style("opacity", 0);
  const counts = d3.rollup(ms.filter((m) => m.fail), (v) => v.length, (m) => m.fail);
  tally.append("text").attr("class", "viz-label").attr("x", 618).attr("y", 196).style("font-size", "10.5px").text("failed on");
  REASONS.forEach((r, i) =>
    tally.append("text").attr("class", "viz-mono").attr("x", 618).attr("y", 214 + i * 16).style("font-size", "10.5px").text(`✕ ${r.split(" ")[0]} ${counts.get(r) ?? 0}`)
  );

  // labels for shortlist & own eval
  const shortG = svg.append("g").style("opacity", 0);
  const ownG = svg.append("g").style("opacity", 0);
  // 52 px apart keeps the outer labels inside the narrower lower bands.
  const slotX = (i) => CX - 104 + i * 52;
  short
    .sort((a, b) => a.pubRank - b.pubRank)
    .forEach((m, i) => {
      const t = shortG.append("text").attr("class", "viz-mono").attr("x", slotX(i)).attr("y", 381).attr("text-anchor", "middle").style("font-size", "10.5px");
      t.append("tspan").text(`#${i + 1}`);
      t.append("tspan").attr("x", slotX(i)).attr("dy", 12).text(m.pub.toFixed(2));
    });
  shortG.append("text").attr("class", "viz-text").attr("x", CX + hw(322) + 10).attr("y", 340).style("font-size", "11.5px").text("public rank");
  shortG.append("text").attr("class", "viz-text").attr("x", CX + hw(322) + 10).attr("y", 356).style("font-size", "11.5px").text("· benchmark");
  ownOrder.forEach((m, i) => {
    const t = ownG.append("text").attr("class", "viz-mono").attr("x", slotX(i)).attr("y", 499).attr("text-anchor", "middle").style("font-size", "10.5px");
    t.append("tspan").text(`#${i + 1}`);
    t.append("tspan").attr("x", slotX(i)).attr("dy", 12).text(m.own.toFixed(2));
  });
  const pubOfWinner = winner.pubRank + 1;
  const pubLeader = short.find((m) => m.pubRank === 0);
  const leaderOwn = ownOrder.indexOf(pubLeader) + 1;
  ownG.append("text").attr("class", "viz-label").attr("x", CX + hw(470) + 10).attr("y", 456).style("font-size", "11px").text("your data,");
  ownG.append("text").attr("class", "viz-label").attr("x", CX + hw(470) + 10).attr("y", 471).style("font-size", "11px").text("your prompts");
  ownG.append("text").attr("class", "viz-text").attr("x", CX + hw(470) + 10).attr("y", 492).style("font-size", "11.5px").text(`public #1 → your #${leaderOwn}`);
  ownG.append("text").attr("class", "viz-text").attr("x", CX + hw(470) + 10).attr("y", 508).style("font-size", "11.5px").text(`winner was public #${pubOfWinner}`);

  // production: sparkline + loop arrow
  const prodG = svg.append("g").style("opacity", 0);
  const spark = d3.range(16).map((i) => 0.86 - (i > 10 ? (i - 10) * 0.035 : 0) + Math.sin(i * 1.7) * 0.012);
  const sx = d3.scaleLinear().domain([0, 15]).range([CX + 28, CX + 116]);
  const sy = d3.scaleLinear().domain([0.6, 0.9]).range([620, 570]);
  prodG.append("path").attr("d", d3.line().x((d, i) => sx(i)).y((d) => sy(d))(spark)).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
  prodG.append("circle").attr("cx", sx(15)).attr("cy", sy(spark[15])).attr("r", 5).attr("fill", C.red).attr("stroke", C.ink).attr("stroke-width", 1.5);
  prodG.append("text").attr("class", "viz-mono").attr("x", sx(0)).attr("y", 566).style("font-size", "10px").text("live quality");
  prodG.append("text").attr("class", "viz-label").attr("x", sx(15) + 10).attr("y", sy(spark[15]) + 4).style("font-size", "10.5px").attr("fill", C.rose).text("drift");
  const defs = svg.append("defs");
  defs.append("marker").attr("id", "fn-arrow").attr("viewBox", "0 0 10 10").attr("refX", 8).attr("refY", 5).attr("markerWidth", 6).attr("markerHeight", 6).attr("orient", "auto").append("path").attr("d", "M0,0L10,5L0,10z").attr("fill", C.ink);
  prodG.append("path").attr("d", "M480,600 C 690,600 690,120 672,72").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("stroke-dasharray", "7 6").attr("marker-end", "url(#fn-arrow)");
  prodG.append("text").attr("class", "viz-label").attr("x", 662).attr("y", 400).attr("text-anchor", "middle").attr("transform", "rotate(-90 662 400)").style("font-size", "11px").text("re-evaluate continuously");

  // ---- dots ----
  const dotG = svg.append("g");
  const dots = dotG
    .selectAll("g")
    .data(ms)
    .join("g");
  dots.append("circle").attr("r", 9).attr("stroke", C.ink).attr("stroke-width", 2);

  // ---- positions per step ----
  const p0 = (m) => [CX - 262 + (m.id % 10) * 58, 64 + Math.floor(m.id / 10) * 24];
  const survIdx = new Map(surv.map((m, i) => [m, i]));
  const p1 = (m) => {
    const i = survIdx.get(m);
    const n = surv.length;
    const perRow = Math.ceil(n / 2);
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const width = 2 * hw(250) - 90;
    return [CX - width / 2 + (col + 0.5) * (width / perRow), 222 + row * 34];
  };
  const rejectOrder = new Map();
  const reject = (m) => {
    if (!rejectOrder.has(m)) rejectOrder.set(m, rejectOrder.size);
    return pilePos(rejectOrder.get(m));
  };
  const p2 = (m) => [slotX(m.pubRank), 352];
  const p3 = (m) => [slotX(ownOrder.indexOf(m)), 470];
  const p4 = () => [CX - 40, 590];

  function layout(step) {
    rejectOrder.clear();
    // rejection order: hard-filter fails first, then non-shortlisted, then shortlisted losers
    const out = [];
    ms.forEach((m) => {
      if (m.fail && step >= 1) out.push(m);
    });
    surv.forEach((m) => {
      if (m.pubRank >= 5 && step >= 2) out.push(m);
    });
    out.forEach((m) => reject(m));
    return (m) => {
      if (rejectOrder.has(m)) return { pos: reject(m), state: "out" };
      if (step === 0) return { pos: p0(m), state: "in" };
      if (step === 1) return { pos: p1(m), state: "in" };
      if (step === 2) return { pos: p2(m), state: "short" };
      if (step === 3) return { pos: p3(m), state: m === winner ? "win" : "short" };
      // step 4
      return m === winner ? { pos: p4(m), state: "win" } : { pos: p3(m), state: "dim" };
    };
  }

  function go(step) {
    const L = layout(step);
    dots
      .transition("move")
      .duration(800)
      .delay((m) => (L(m).state === "out" ? 0 : 120 + (m.id % 10) * 25))
      .ease(d3.easeCubicInOut)
      .attr("transform", (m) => `translate(${L(m).pos})`)
      .style("opacity", (m) => (L(m).state === "dim" ? 0.25 : 1));
    dots
      .select("circle")
      .transition("fill")
      .duration(500)
      .attr("r", (m) => (L(m).state === "out" ? 6 : L(m).state === "win" ? 12 : 9))
      .attr("fill", (m) => {
        const s = L(m).state;
        if (s === "out") return C.stone;
        if (s === "win") return C.orange;
        return m.api ? C.sky : C.pink;
      });
    bandEls.forEach((b, i) => b.transition("band").duration(500).style("opacity", i <= step ? 1 : 0.25));
    tally.transition("ann").duration(400).style("opacity", step >= 1 ? 1 : 0);
    shortG.transition("ann").duration(400).style("opacity", step === 2 ? 1 : step > 2 ? 0.35 : 0);
    ownG.transition("ann").duration(400).style("opacity", step >= 3 ? 1 : 0);
    prodG.transition("ann").duration(400).style("opacity", step >= 4 ? 1 : 0);
  }

  // legend
  const leg = svg.append("g").attr("transform", "translate(24,600)");
  [[C.sky, "commercial API"], [C.pink, "open weights"]].forEach(([c, t], i) => {
    leg.append("circle").attr("cx", 6).attr("cy", i * 20).attr("r", 6).attr("fill", c).attr("stroke", C.ink).attr("stroke-width", 1.5);
    leg.append("text").attr("class", "viz-text").attr("x", 18).attr("y", i * 20 + 4).style("font-size", "11px").text(t);
  });

  dots.attr("transform", (m) => `translate(${p0(m)})`);
  scrolly(document.querySelector("#funnel-scrolly"), { onStep: go });
}
