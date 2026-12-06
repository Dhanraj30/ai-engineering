// Elo arena: random pairwise battles between models with hidden true strengths;
// ratings start equal and sort themselves out. Illustrative strengths.
import { d3, svgIn, C, SERIES, slider, button, rng, whileVisible, reducedMotion } from "../shared/js/viz.js";

const MODELS = [
  { name: "Aster", truth: 1050 },
  { name: "Basalt", truth: 1180 },
  { name: "Cedar", truth: 900 },
  { name: "Dune", truth: 1110 },
  { name: "Ember", truth: 980 },
];
const expected = (ra, rb) => 1 / (1 + 10 ** ((rb - ra) / 400));

export function mountElo() {
  const W = 1100;
  const H = 420;
  const svg = svgIn("#elo-viz", W, H, { label: "Elo ratings converging over many pairwise battles" });
  const m = { l: 70, r: 400, t: 56, b: 56 };
  const x = d3.scaleLinear().range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([760, 1300]).range([H - m.b, m.t]);
  const col = (i) => SERIES[i];

  svg.append("text").attr("class", "viz-label").attr("x", m.l).attr("y", 26).text("Elo rating after each battle");
  const lastT = svg.append("text").attr("class", "viz-text").attr("x", m.l).attr("y", 44).style("font-size", "12.5px");
  const xAxis = svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`);
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6));
  svg.append("g").attr("class", "gridline").selectAll("line").data(y.ticks(6)).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("text").attr("class", "viz-text").attr("x", W - m.r).attr("y", H - 16).attr("text-anchor", "end").style("font-size", "12px").text("battles →");
  svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(1000)).attr("y2", y(1000)).attr("stroke", C.ink).attr("stroke-dasharray", "2 4").attr("opacity", 0.5);
  const paths = MODELS.map((d, i) => svg.append("path").attr("fill", "none").attr("stroke", col(i)).attr("stroke-width", 2.5).attr("stroke-linejoin", "round"));
  const ends = MODELS.map((d, i) => svg.append("circle").attr("r", 5).attr("fill", col(i)).attr("stroke", C.ink).attr("stroke-width", 1.5));

  // leaderboard
  const lx = W - m.r + 50;
  svg.append("text").attr("class", "viz-label").attr("x", lx).attr("y", 26).text("leaderboard");
  svg.append("text").attr("class", "viz-mono").attr("x", W - 24).attr("y", 26).attr("text-anchor", "end").style("font-size", "10.5px").attr("opacity", 0.7).text("hidden truth");
  const bx = d3.scaleLinear().domain([760, 1300]).range([0, 190]);
  const rowH = 46;
  const rows = svg
    .append("g")
    .selectAll("g")
    .data(MODELS)
    .join("g");
  rows.append("rect").attr("x", lx).attr("y", 0).attr("width", 12).attr("height", 30).attr("fill", (d, i) => col(i)).attr("stroke", C.ink);
  rows.append("text").attr("class", "viz-label").attr("x", lx + 20).attr("y", 13).style("font-size", "12px").text((d) => d.name);
  const rBar = rows.append("rect").attr("x", lx + 20).attr("y", 18).attr("height", 12).attr("fill", (d, i) => col(i)).attr("stroke", C.ink).attr("stroke-width", 1.2);
  const rVal = rows.append("text").attr("class", "viz-mono").attr("y", 29).style("font-size", "11px");
  const rTrue = rows.append("text").attr("class", "viz-mono").attr("x", W - 24).attr("y", 22).attr("text-anchor", "end").style("font-size", "11px");
  const matchT = svg.append("text").attr("class", "viz-text").attr("x", lx).attr("y", 56 + 5 * rowH + 18).style("font-size", "12.5px").style("font-weight", 700);
  const trueRank = new Map([...MODELS].sort((a, b) => b.truth - a.truth).map((d, i) => [d.name, i + 1]));

  let K = 32;
  let seed = 3;
  let rand;
  let R;
  let hist;
  let battles;
  let last = "";

  function reset() {
    rand = rng(seed++);
    R = MODELS.map(() => 1000);
    hist = MODELS.map(() => [[0, 1000]]);
    battles = 0;
    last = "";
  }

  function battle() {
    const i = Math.floor(rand() * MODELS.length);
    let j = Math.floor(rand() * (MODELS.length - 1));
    if (j >= i) j++;
    const pTrue = expected(MODELS[i].truth, MODELS[j].truth);
    const iWins = rand() < pTrue;
    const E = expected(R[i], R[j]);
    const S = iWins ? 1 : 0;
    R[i] += K * (S - E);
    R[j] += K * (1 - S - (1 - E));
    battles++;
    hist[i].push([battles, R[i]]);
    hist[j].push([battles, R[j]]);
    const [w, l, ew] = iWins ? [i, j, E] : [j, i, 1 - E];
    last = `Battle ${battles}: ${MODELS[w].name} beat ${MODELS[l].name} (ratings expected ${Math.round(ew * 100)}% for ${MODELS[w].name}${ew < 0.5 ? ": an upset" : ""})`;
  }

  function draw(dur = 200) {
    x.domain([0, Math.max(60, battles)]);
    xAxis.call(d3.axisBottom(x).ticks(6).tickFormat(d3.format("d")));
    const line = d3.line().x((d) => x(d[0])).y((d) => y(Math.max(760, Math.min(1300, d[1]))));
    paths.forEach((p, i) => {
      const h = hist[i].concat([[battles, R[i]]]);
      p.attr("d", line(h));
      ends[i].attr("cx", x(battles)).attr("cy", y(Math.max(760, Math.min(1300, R[i]))));
    });
    const order = d3.range(MODELS.length).sort((a, b) => R[b] - R[a]);
    const rankOf = new Map(order.map((idx, r) => [idx, r]));
    rows.transition("lb").duration(dur).attr("transform", (d, i) => `translate(0,${56 + rankOf.get(i) * rowH})`);
    rBar.transition("lb").duration(dur).attr("width", (d, i) => bx(Math.max(760, Math.min(1300, R[i]))));
    rVal.transition("lb").duration(dur).attr("x", (d, i) => lx + 26 + bx(Math.max(760, Math.min(1300, R[i])))).text((d, i) => Math.round(R[i]));
    rTrue.text((d) => `#${trueRank.get(d.name)}`).style("fill", (d, i) => (trueRank.get(d.name) === rankOf.get(i) + 1 ? C.good : C.rose));
    const ok = order.every((idx, r) => trueRank.get(MODELS[idx].name) === r + 1);
    matchT.text(battles === 0 ? "Everyone starts at 1000." : ok ? "✓ Ranking matches the hidden truth" : "✗ Ranking doesn't match the truth yet").style("fill", battles === 0 ? C.ink : ok ? C.good : C.rose);
    lastT.text(last || "No battles yet.");
  }

  const ctr = document.querySelector("#elo-controls");
  button(ctr, "1 battle", () => {
    battle();
    draw();
  });
  button(ctr, "+50 battles", () => {
    for (let t = 0; t < 50; t++) battle();
    draw(400);
  });
  let auto = null;
  let visible = false;
  const autoBtn = button(ctr, "Auto ▶", () => (auto ? stopAuto() : startAuto()));
  function startAuto() {
    if (reducedMotion) {
      for (let t = 0; t < 200; t++) battle();
      return draw(0);
    }
    autoBtn.textContent = "Pause ❚❚";
    autoBtn.classList.add("is-active");
    auto = d3.interval(() => {
      if (!visible) return;
      battle();
      draw(80);
      if (battles >= 1500) stopAuto();
    }, 90);
  }
  function stopAuto() {
    auto?.stop();
    auto = null;
    autoBtn.textContent = "Auto ▶";
    autoBtn.classList.remove("is-active");
  }
  button(ctr, "Reset", () => {
    stopAuto();
    reset();
    draw(300);
  });
  slider(ctr, {
    label: "K-factor (step size)",
    min: 4,
    max: 64,
    step: 4,
    value: K,
    onInput: (v) => (K = v),
  });
  whileVisible(
    svg.node(),
    () => (visible = true),
    () => (visible = false)
  );

  reset();
  draw(0);
}
