// SLMs and cascades: a stream of requests of mixed difficulty.
// Router: a noisy difficulty estimate picks small or large up front.
// Cascade: everything tries the small model; a check escalates failures to the large one.
// One "threshold" slider moves traffic towards the large model in both modes.
// Every number here is illustrative: a seeded population of 2,000 requests.
import { d3, svgIn, C, slider, buttons, rng, visibleInterval, reducedMotion } from "../shared/js/viz.js";
import { normalFrom } from "./util.js";

const N = 2000;
const COST = { small: 1, large: 15 };
const LAT = { small: 0.4, large: 2.0 };

function population() {
  const r = rng(7);
  const nrm = normalFrom(r);
  return d3.range(N).map(() => {
    const d = Math.pow(r(), 1.7); // skews easy
    const ps = 1 / (1 + Math.exp((d - 0.45) * 14));
    const pl = 1 / (1 + Math.exp((d - 0.9) * 14));
    const okS = r() < ps;
    const okL = r() < pl;
    const dh = d + 0.15 * nrm(); // router's noisy difficulty estimate
    const c = Math.min(1, Math.max(0, (okS ? 0.7 : 0.3) + 0.13 * nrm())); // cascade check score
    return { d, okS, okL, dh, c };
  });
}

// s ∈ [0, 1]: 0 keeps everything on the small model, 1 sends everything large.
const toLarge = (mode, p, s) => (mode === "router" ? p.dh > 1.15 - 1.3 * s : p.c < s);

function metrics(pop, mode, s) {
  let cost = 0;
  let ok = 0;
  let large = 0;
  let lat = 0;
  for (const p of pop) {
    const L = toLarge(mode, p, s);
    if (mode === "router") {
      cost += L ? COST.large : COST.small;
      lat += L ? LAT.large : LAT.small;
    } else {
      cost += COST.small + (L ? COST.large : 0);
      lat += LAT.small + (L ? LAT.large : 0);
    }
    ok += L ? p.okL : p.okS;
    large += L;
  }
  return { cost: cost / N / COST.large, q: ok / N, large: large / N, lat: lat / N };
}

export function mountRoute() {
  const W = 1100;
  const H = 520;
  const svg = svgIn("#cmp-route", W, H, { label: "Requests routed between a small and a large model, with cost and quality" });
  const pop = population();
  const allSmall = { cost: COST.small / COST.large, q: d3.mean(pop, (p) => p.okS) };
  const allLarge = { cost: 1, q: d3.mean(pop, (p) => p.okL) };
  const diffColor = (d) => d3.interpolateRgb(C.cyan, C.violet)(Math.min(1, d * 1.2));

  /* ---------- flow diagram ---------- */
  const linkG = svg.append("g");
  const P = {
    QR: "M40,150 H216",
    RS: "M250,116 C250,84 290,84 336,84",
    RL: "M250,184 C250,224 470,224 536,224",
    SK: "M500,84 H616",
    KO: "M616,84 C700,84 740,136 806,136",
    KL: "M588,112 V192",
    LO: "M720,224 C770,224 770,168 806,168",
  };
  const links = {};
  Object.entries(P).forEach(([k, d]) => {
    links[k] = linkG.append("path").attr("d", d).attr("fill", "none").attr("stroke", C.stone).attr("stroke-linecap", "butt").attr("stroke-opacity", 0.9);
  });
  const dotG = svg.append("g"); // dots pass behind the model boxes: "being processed"
  const shareT = {};
  [
    ["RS", 282, 74],
    ["RL", 400, 246],
    ["KO", 705, 92],
    ["KL", 600, 158],
  ].forEach(([k, x, y]) => {
    shareT[k] = svg.append("text").attr("class", "viz-mono halo").attr("x", x).attr("y", y).style("font-size", "12px").style("font-weight", 600);
  });

  svg.append("text").attr("class", "viz-label").attr("x", 40).attr("y", 128).text("requests");
  // difficulty legend
  const lg = svg.append("g").attr("transform", "translate(40,184)");
  lg.append("text").attr("class", "viz-text").attr("x", 0).attr("y", 0).style("font-size", "11.5px").text("easy");
  d3.range(6).forEach((i) =>
    lg.append("circle").attr("cx", 38 + i * 14).attr("cy", -4).attr("r", 5).attr("fill", diffColor(i / 5 / 1.2)).attr("stroke", C.ink).attr("stroke-width", 1)
  );
  lg.append("text").attr("class", "viz-text").attr("x", 120).attr("y", 0).style("font-size", "11.5px").text("hard");

  // router diamond
  const router = svg.append("g");
  router.append("path").attr("d", "M250,116 L284,150 L250,184 L216,150 Z").attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  router.append("text").attr("class", "viz-label").attr("x", 250).attr("y", 154).attr("text-anchor", "middle").style("font-size", "10px").text("router");
  const pass = svg.append("text").attr("class", "viz-text").attr("x", 250).attr("y", 204).attr("text-anchor", "middle").style("font-size", "11.5px").style("font-style", "italic");

  const modelBox = (x, y, w, h, fill, name, sub) => {
    const g = svg.append("g");
    g.append("rect").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("text").attr("class", "viz-label").attr("x", x + w / 2).attr("y", y + h / 2 - 3).attr("text-anchor", "middle").style("font-size", "12px").text(name);
    g.append("text").attr("class", "viz-mono").attr("x", x + w / 2).attr("y", y + h / 2 + 14).attr("text-anchor", "middle").style("font-size", "11.5px").text(sub);
    return g;
  };
  modelBox(336, 58, 164, 52, C.mist, "small model", "1 unit · 0.4 s");
  modelBox(536, 198, 184, 54, C.pink, "large model", "15 units · 2 s");
  const check = svg.append("g");
  check.append("path").attr("d", "M588,58 L616,84 L588,110 L560,84 Z").attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  check.append("text").attr("class", "viz-label").attr("x", 588).attr("y", 88).attr("text-anchor", "middle").style("font-size", "9.5px").text("check");

  // outputs
  const outG = svg.append("g");
  outG.append("rect").attr("x", 806).attr("y", 112).attr("width", 26).attr("height", 80).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2.5);
  outG.append("text").attr("class", "viz-label").attr("x", 846).attr("y", 134).style("font-size", "11px").text("answers");
  outG.append("text").attr("class", "viz-text").attr("x", 846).attr("y", 152).style("font-size", "11.5px").text("each dot turns green if right,");
  outG.append("text").attr("class", "viz-text").attr("x", 846).attr("y", 168).style("font-size", "11.5px").text("red if wrong");
  const tally = svg.append("text").attr("class", "viz-mono").attr("x", 846).attr("y", 192).style("font-size", "11.5px");

  /* ---------- stats ---------- */
  const sy = 318;
  const stat = (x, y, label) => {
    svg.append("text").attr("class", "viz-label").attr("x", x).attr("y", y).style("font-size", "11px").text(label);
    return svg.append("text").attr("x", x).attr("y", y + 32).style("font", "900 28px var(--font-heavy)").style("fill", C.ink);
  };
  const vCost = stat(40, sy, "cost vs all-large");
  const vQ = stat(290, sy, "answers correct");
  const vL = stat(40, sy + 84, "sent to large model");
  const vLat = stat(290, sy + 84, "average latency");
  const subQ = svg.append("text").attr("class", "viz-text").attr("x", 290).attr("y", sy + 52).style("font-size", "11.5px");
  const subC = svg.append("text").attr("class", "viz-text").attr("x", 40).attr("y", sy + 52).style("font-size", "11.5px");

  /* ---------- cost–quality chart ---------- */
  const cx0 = 610;
  const cx1 = 1060;
  const cy0 = 470;
  const cy1 = 300;
  const x = d3.scaleLinear().domain([0, 1.1]).range([cx0, cx1]);
  const y = d3.scaleLinear().domain([0.55, 0.97]).range([cy0, cy1]);
  svg.append("text").attr("class", "viz-label").attr("x", cx0).attr("y", 288).text("cost vs quality · every threshold");
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${cy0})`)
    .call(d3.axisBottom(x).tickValues([0, 0.25, 0.5, 0.75, 1]).tickFormat((v) => `${Math.round(v * 100)}%`));
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(${cx0},0)`)
    .call(d3.axisLeft(y).tickValues([0.6, 0.7, 0.8, 0.9]).tickFormat((v) => `${Math.round(v * 100)}%`));
  svg.append("text").attr("class", "viz-text").attr("x", cx1).attr("y", cy0 + 34).attr("text-anchor", "end").style("font-size", "11.5px").text("cost (share of sending everything to the large model)");
  svg.append("text").attr("class", "viz-text").attr("x", cx0 + 8).attr("y", cy1 + 4).style("font-size", "11.5px").text("correct");
  const MODES = { router: { color: C.magenta, label: "router" }, cascade: { color: C.sky, label: "cascade" } };
  const curve = {};
  Object.keys(MODES).forEach((m) => {
    const pts = d3.range(0, 1.0001, 0.02).map((s) => metrics(pop, m, s));
    curve[m] = svg
      .append("path")
      .attr("d", d3.line()(pts.map((p) => [x(p.cost), y(p.q)])))
      .attr("fill", "none")
      .attr("stroke", MODES[m].color)
      .attr("stroke-width", 3);
  });
  [
    [allSmall, "all small", "start", 10, 14],
    [allLarge, "all large", "end", -10, 18],
  ].forEach(([p, label, anchor, dx, dy]) => {
    svg.append("circle").attr("cx", x(p.cost)).attr("cy", y(p.q)).attr("r", 5).attr("fill", C.ink);
    svg.append("text").attr("class", "viz-text halo").attr("x", x(p.cost) + dx).attr("y", y(p.q) + dy).attr("text-anchor", anchor).style("font-size", "11.5px").style("font-weight", 700).text(label);
  });
  const legend = svg.append("g").attr("transform", `translate(${cx0 + 210},${cy1 + 92})`);
  Object.entries(MODES).forEach(([m, d], i) => {
    legend.append("line").attr("x1", 0).attr("x2", 20).attr("y1", i * 18).attr("y2", i * 18).attr("stroke", d.color).attr("stroke-width", 3);
    legend.append("text").attr("class", "viz-text").attr("x", 26).attr("y", i * 18 + 4).style("font-size", "11.5px").text(d.label);
  });
  const marker = svg.append("circle").attr("r", 8).attr("fill", C.white).attr("stroke-width", 3);

  /* ---------- state ---------- */
  let mode = "router";
  let s = 0.5;
  const W_ = (share) => 3 + 26 * share;

  function draw(dur = 400) {
    const m = metrics(pop, mode, s);
    const R = mode === "router";
    const shSmallAccepted = 1 - m.large;
    const widths = R
      ? { QR: 1, RS: 1 - m.large, RL: m.large, SK: 1 - m.large, KO: 1 - m.large, KL: 0, LO: m.large }
      : { QR: 1, RS: 1, RL: 0, SK: 1, KO: shSmallAccepted, KL: m.large, LO: m.large };
    Object.entries(links).forEach(([k, el]) => {
      el.transition("w")
        .duration(dur)
        .attr("stroke-width", widths[k] > 0.001 ? W_(widths[k]) : 0)
        .attr("stroke", k === "RL" || k === "KL" || k === "LO" ? C.pink : C.stone);
    });
    shareT.RS.text(R ? `${Math.round((1 - m.large) * 100)}%` : "100%");
    shareT.RL.text(R ? `${Math.round(m.large * 100)}%` : "");
    shareT.KO.text(R ? "" : `${Math.round(shSmallAccepted * 100)}% pass`);
    shareT.KL.text(R ? "" : `${Math.round(m.large * 100)}% escalate`);
    router.transition("mode").duration(dur).style("opacity", R ? 1 : 0.25);
    check.transition("mode").duration(dur).style("opacity", R ? 0 : 1);
    pass.text(R ? "" : "no router: all try small first");

    vCost.text(`${Math.round(m.cost * 100)}%`);
    vQ.text(`${(m.q * 100).toFixed(1)}%`);
    vL.text(`${Math.round(m.large * 100)}%`);
    vLat.text(`${m.lat.toFixed(2)} s`);
    subQ.text(`all-large: ${(allLarge.q * 100).toFixed(1)}% · all-small: ${(allSmall.q * 100).toFixed(1)}%`);
    subC.text(R ? "router's own cost ignored" : "every request pays for the small try");

    Object.entries(curve).forEach(([k, el]) => el.transition().duration(250).style("opacity", k === mode ? 1 : 0.3));
    marker
      .attr("stroke", MODES[mode].color)
      .transition("m")
      .duration(dur)
      .attr("cx", x(m.cost))
      .attr("cy", y(m.q));
  }

  /* ---------- the stream of dots ---------- */
  const IN_S = "M40,150 H216 L250,116";
  const IN_L = "M40,150 H216 L250,184";
  const BOX_S = { d: "M336,84 H500", dur: 420 };
  const BOX_L = { d: "M536,224 H720", dur: 1300 };
  const routes = {
    small: [IN_S, P.RS, BOX_S, "M500,84 H616", P.KO],
    large: [IN_L, P.RL, BOX_L, P.LO],
    accept: [IN_S, P.RS, BOX_S, "M500,84 H616", P.KO],
    escalate: [IN_S, P.RS, BOX_S, "M500,84 H588 V198", { d: "M588,198 V224 H720", dur: 1300 }, P.LO],
  };
  // hidden paths used for measuring
  const measure = svg.append("g").style("display", "none");
  const pathCache = new Map();
  const pathEl = (d) => {
    if (!pathCache.has(d)) pathCache.set(d, measure.append("path").attr("d", d).node());
    return pathCache.get(d);
  };
  let next = 0;
  let nOk = 0;
  let nAll = 0;

  function spawn() {
    const p = pop[next++ % N];
    const L = toLarge(mode, p, s);
    const key = mode === "router" ? (L ? "large" : "small") : L ? "escalate" : "accept";
    const ok = L ? p.okL : p.okS;
    let t = dotG
      .append("circle")
      .attr("r", 6.5)
      .attr("fill", diffColor(p.d))
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.5)
      .attr("transform", "translate(40,150)");
    routes[key].forEach((seg) => {
      const d = typeof seg === "string" ? seg : seg.d;
      const el = pathEl(d);
      const len = el.getTotalLength();
      t = t
        .transition("flow")
        .duration(typeof seg === "string" ? Math.max(150, len * 3.2) : seg.dur)
        .ease(d3.easeLinear)
        .attrTween("transform", () => (u) => {
          const pt = el.getPointAtLength(u * len);
          return `translate(${pt.x},${pt.y})`;
        });
    });
    t.transition("flow")
      .duration(220)
      .on("start", function () {
        topG.node().appendChild(this); // above the answers bar
      })
      .attr("fill", ok ? C.good : C.rose)
      .attr("r", 7.5)
      .on("end", () => {
        nAll++;
        nOk += ok;
        tally.text(`stream so far: ${nOk} right of ${nAll}`);
      })
      .transition("flow")
      .delay(300)
      .duration(300)
      .style("opacity", 0)
      .remove();
  }

  const topG = svg.append("g");

  const ctr = document.querySelector("#cmp-route-controls");
  buttons(ctr, {
    label: "Strategy",
    options: [
      { value: "router", label: "Router (pick first)" },
      { value: "cascade", label: "Cascade (small first, escalate)" },
    ],
    value: mode,
    small: true,
    onChange: (v) => {
      mode = v;
      sl.set(Math.round(s * 100));
      draw();
    },
  });
  const sl = slider(ctr, {
    label: "Threshold",
    min: 0,
    max: 100,
    value: 50,
    format: (v) => (mode === "router" ? `large if est. difficulty > ${(1.15 - 1.3 * (v / 100)).toFixed(2)}` : `escalate if check score < ${(v / 100).toFixed(2)}`),
    onInput: (v) => {
      s = v / 100;
      draw(250);
    },
  });

  draw(0);
  tally.text("");
  if (!reducedMotion) visibleInterval(svg.node(), spawn, 420);
}
