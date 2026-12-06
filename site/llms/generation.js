// Three smaller figures about generation: self-consistency voting,
// constrained decoding, and hallucination snowballing.
import { d3, svgIn, C, slider, button, buttons, rng, whileVisible } from "../shared/js/viz.js";

/* ================= Self-consistency ================= */
const WRONG = 3; // distinct wrong answers

function majorityAccuracy(p, n, trials, rand) {
  let wins = 0;
  for (let t = 0; t < trials; t++) {
    const tally = new Array(WRONG + 1).fill(0); // index 0 = correct
    for (let s = 0; s < n; s++) {
      if (rand() < p) tally[0]++;
      else tally[1 + Math.floor(rand() * WRONG)]++;
    }
    const best = Math.max(...tally);
    const leaders = tally.flatMap((v, i) => (v === best ? [i] : []));
    if (leaders[Math.floor(rand() * leaders.length)] === 0) wins++;
  }
  return wins / trials;
}

export function mountVote() {
  const W = 760;
  const H = 300;
  const svg = svgIn("#vote-viz", W, H, { label: "Majority-vote accuracy as the number of samples grows" });
  const ANS = [
    { label: "408 ✓", color: C.mint },
    { label: "398", color: C.salmon },
    { label: "418", color: C.pink },
    { label: "407", color: C.stone },
  ];

  // left: one draw of N samples + tally
  const left = svg.append("g").attr("transform", "translate(24,40)");
  left.append("text").attr("class", "viz-label").attr("y", -16).text("one round of votes");
  const dotsG = left.append("g");
  const tallyG = left.append("g").attr("transform", "translate(0,170)");
  const verdict = left.append("text").attr("class", "viz-text").attr("y", 250).style("font-size", "14px").style("font-weight", 700);

  // right: accuracy curve
  const cx = d3.scaleLinear().domain([1, 41]).range([420, 730]);
  const cy = d3.scaleLinear().domain([0, 1]).range([250, 40]);
  svg.append("text").attr("class", "viz-label").attr("x", 420).attr("y", 24).text("majority-vote accuracy");
  svg.append("g").attr("class", "axis").attr("transform", "translate(0,250)").call(d3.axisBottom(cx).ticks(5));
  svg.append("g").attr("class", "axis").attr("transform", "translate(420,0)").call(d3.axisLeft(cy).ticks(5).tickFormat(d3.format(".0%")));
  svg.append("text").attr("class", "viz-text").attr("x", 575).attr("y", 286).attr("text-anchor", "middle").style("font-size", "12px").text("samples N");
  const curve = svg.append("path").attr("fill", "none").attr("stroke", C.magenta).attr("stroke-width", 3);
  const base = svg.append("line").attr("x1", 420).attr("x2", 730).attr("stroke", C.ink).attr("stroke-dasharray", "4 4");
  const baseT = svg.append("text").attr("class", "viz-text halo").attr("x", 728).attr("text-anchor", "end").style("font-size", "11px");
  const marker = svg.append("circle").attr("r", 7).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2.5);

  let p = 0.45;
  let n = 9;
  let seed = 1;
  let curveData = [];

  function computeCurve() {
    const rand = rng(99);
    curveData = d3.range(1, 42, 2).map((k) => [k, majorityAccuracy(p, k, 2500, rand)]);
    curve.transition().duration(300).attr("d", d3.line().x((d) => cx(d[0])).y((d) => cy(d[1])).curve(d3.curveMonotoneX)(curveData));
    base.transition().duration(300).attr("y1", cy(p)).attr("y2", cy(p));
    baseT.transition().duration(300).attr("y", cy(p) - 6).text(`single sample: ${Math.round(p * 100)}%`);
  }

  function drawRound() {
    const rand = rng(seed);
    const votes = d3.range(n).map(() => (rand() < p ? 0 : 1 + Math.floor(rand() * WRONG)));
    const per = 9;
    dotsG
      .selectAll("circle")
      .data(votes)
      .join("circle")
      .attr("cx", (d, i) => (i % per) * 36 + 14)
      .attr("cy", (d, i) => Math.floor(i / per) * 30 + 10)
      .attr("r", 11)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.5)
      .attr("fill", (d) => ANS[d].color);
    const tally = ANS.map((a, i) => ({ ...a, v: votes.filter((x) => x === i).length }));
    const bx = d3.scaleLinear().domain([0, n]).range([0, 260]);
    const rows = tallyG
      .selectAll("g")
      .data(tally)
      .join((e) => {
        const g = e.append("g");
        g.append("rect").attr("height", 14);
        g.append("text").attr("class", "viz-mono").attr("x", -6).attr("y", 11).attr("text-anchor", "end").style("font-size", "11px");
        g.append("text").attr("class", "cnt viz-mono").attr("y", 11).style("font-size", "11px");
        return g;
      })
      .attr("transform", (d, i) => `translate(52,${i * 18})`);
    rows.select("rect").attr("fill", (d) => d.color).attr("stroke", C.ink).transition().duration(300).attr("width", (d) => bx(d.v));
    rows.select("text").text((d) => d.label);
    rows.select(".cnt").transition().duration(300).attr("x", (d) => bx(d.v) + 6).text((d) => d.v);
    const best = Math.max(...tally.map((t) => t.v));
    const leaders = tally.filter((t) => t.v === best);
    const win = leaders.length === 1 ? leaders[0] : null;
    verdict
      .text(win ? (win === tally[0] ? "Majority answer: 408 ✓ correct" : `Majority answer: ${win.label} ✗ wrong`) : "Tie: broken at random")
      .style("fill", win === tally[0] ? C.good : win ? C.rose : C.ink);
    const pt = curveData.find((d) => d[0] === n) ?? curveData[0];
    marker.transition().duration(300).attr("cx", cx(pt[0])).attr("cy", cy(pt[1]));
  }

  const ctr = document.querySelector("#vote-controls");
  slider(ctr, {
    label: "p (single sample correct)",
    min: 0.25,
    max: 0.9,
    step: 0.05,
    value: p,
    format: (v) => `${Math.round(v * 100)}%`,
    onInput: (v) => {
      p = v;
      computeCurve();
      drawRound();
    },
  });
  slider(ctr, {
    label: "Samples N",
    min: 1,
    max: 41,
    step: 2,
    value: n,
    format: (v) => v,
    onInput: (v) => {
      n = v;
      drawRound();
    },
  });
  button(ctr, "Vote again", () => {
    seed++;
    drawRound();
  });
  computeCurve();
  drawRound();
}

/* ================= Constrained decoding ================= */
// Each step: candidates [text, prob, valid, reason]
const CSTEPS = [
  [["{", 0.41, true], ["Sure", 0.3, false, "text outside JSON"], ["Here", 0.17, false, "text outside JSON"], ["```json", 0.12, false, "text outside JSON"]],
  [['"intent":', 0.55, true], ['"Intent":', 0.25, false, "unknown key"], ['"category":', 0.14, false, "unknown key"], ["}", 0.06, false, "missing required key"]],
  [[' "money back"', 0.38, false, "not in enum"], [' "refund"', 0.35, true], [' "order_status"', 0.17, true], [' "return"', 0.1, false, "not in enum"]],
  [[",", 0.86, true], ["}", 0.11, false, "missing “priority”"], [" and", 0.03, false, "invalid JSON"]],
  [[' "priority":', 0.74, true], [' "urgency":', 0.19, false, "unknown key"], [' "notes":', 0.07, false, "unknown key"]],
  [[' "high"', 0.46, false, "must be integer"], [" 2", 0.31, true], [" 1", 0.15, true], [" two", 0.08, false, "invalid JSON"]],
  [["}", 0.9, true], [",", 0.08, false, "trailing comma"], [" //", 0.02, false, "comments not allowed"]],
];

export function mountConstrained() {
  const W = 760;
  const H = 330;
  const svg = svgIn("#constrained-viz", W, H, { label: "Token-by-token JSON generation with and without constrained decoding" });
  svg.append("text").attr("class", "viz-label").attr("x", 24).attr("y", 30).text("output so far");
  const outBox = svg.append("rect").attr("x", 24).attr("y", 42).attr("width", W - 48).attr("height", 46).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  void outBox;
  const outT = svg.append("text").attr("class", "viz-mono").attr("x", 38).attr("y", 71).style("font-size", "16px");
  svg.append("text").attr("class", "viz-label").attr("x", 24).attr("y", 124).text("candidates for the next token");
  const candG = svg.append("g").attr("transform", "translate(180,140)");
  const statusT = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 312).attr("text-anchor", "middle").style("font-size", "15px").style("font-weight", 700);

  let constrained = true;
  let k = 0;
  let out = [];
  let timer = null;
  const bw = 300;

  function candidates() {
    const c = CSTEPS[k];
    if (!c) return [];
    const validMass = d3.sum(c.filter((x) => x[2]), (x) => x[1]);
    return c.map(([t, p, ok, why]) => ({ t, p, ok, why, shown: constrained ? (ok ? p / validMass : 0) : p }));
  }

  function pickIndex(cs) {
    // greedy for clarity: highest probability among allowed candidates
    let best = -1;
    cs.forEach((c, i) => {
      if ((!constrained || c.ok) && (best < 0 || c.shown > cs[best].shown)) best = i;
    });
    return best;
  }

  function draw(highlight = -1) {
    const cs = candidates();
    const rows = candG
      .selectAll("g.c")
      .data(cs, (d) => d.t)
      .join((e) => {
        const g = e.append("g").attr("class", "c");
        g.append("text").attr("class", "tok viz-mono").attr("x", -12).attr("y", 15).attr("text-anchor", "end").style("font-size", "14px");
        g.append("rect").attr("class", "track").attr("width", bw).attr("height", 22).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1);
        g.append("rect").attr("class", "bar").attr("height", 22).attr("width", 0);
        g.append("text").attr("class", "pct viz-mono").attr("y", 15).style("font-size", "11px");
        g.append("text").attr("class", "why viz-text").attr("x", bw + 60).attr("y", 15).style("font-size", "12px");
        g.append("line").attr("class", "strike").attr("y1", 11).attr("y2", 11).attr("stroke", C.red).attr("stroke-width", 2);
        return g;
      })
      .attr("transform", (d, i) => `translate(0,${i * 36})`);
    rows.select(".tok").text((d) => d.t).attr("opacity", (d) => (constrained && !d.ok ? 0.4 : 1));
    rows
      .select(".bar")
      .attr("fill", (d, i) => (i === highlight ? C.orange : d.ok ? C.banana : C.salmon))
      .transition()
      .duration(350)
      .attr("width", (d) => bw * d.shown);
    rows.select(".pct").attr("x", (d) => bw * d.shown + 6).text((d) => `${Math.round(d.shown * 100)}%`);
    rows
      .select(".why")
      .text((d) => (d.ok ? "" : `✕ ${d.why}`))
      .style("fill", C.rose)
      .attr("opacity", (d) => (d.ok ? 0 : constrained ? 1 : 0.85));
    rows
      .select(".strike")
      .attr("x1", (d) => -12 - d.t.length * 8.4)
      .attr("x2", -6)
      .attr("opacity", (d) => (constrained && !d.ok ? 1 : 0));

    outT.text(out.map((o) => o.t).join("") + (k < CSTEPS.length ? "▍" : ""));
    if (k >= CSTEPS.length) {
      const bad = out.filter((o) => !o.ok);
      statusT
        .text(bad.length ? `Valid JSON, but schema validation fails: ${bad.map((b) => b.why).join("; ")}` : "Valid JSON that matches the schema ✓")
        .style("fill", bad.length ? C.rose : C.good);
    } else statusT.text(`step ${k + 1} of ${CSTEPS.length}`).style("fill", C.ink);
  }

  function step() {
    if (k >= CSTEPS.length) return;
    const cs = candidates();
    const i = pickIndex(cs);
    draw(i);
    setTimeout(() => {
      out.push(cs[i]);
      k++;
      draw();
    }, 450);
  }

  function reset() {
    clearInterval(timer);
    timer = null;
    k = 0;
    out = [];
    draw();
  }

  const ctr = document.querySelector("#constrained-controls");
  buttons(ctr, {
    small: true,
    value: true,
    options: [
      { value: false, label: "Prompting only" },
      { value: true, label: "Constrained decoding" },
    ],
    onChange: (v) => {
      constrained = v;
      reset();
    },
  });
  button(ctr, "Next token", () => step());
  button(ctr, "Play", () => {
    reset();
    timer = setInterval(() => (k >= CSTEPS.length ? clearInterval(timer) : step()), 1000);
  });
  button(ctr, "Reset", reset);
  draw();
}

/* ================= Snowballing ================= */
const LINE1 = ["The", "Eiffel", "Tower", "was", "finished", "in", "1899", ",", "so", "it", "was", "built", "for"];
const LINE2 = ["the", "1900", "World's", "Fair", ",", "just", "after", "the", "turn", "of", "the", "century", "."];
const WRONG_I = 6;
const DEPENDENT = new Set([13 + 1, 13 + 2, 13 + 3, 13 + 8, 13 + 11]); // indices into the flat list

export function mountSnowball() {
  const W = 760;
  const H = 250;
  const svg = svgIn("#snowball-viz", W, H, { label: "A wrong token early in generation that later tokens build on" });
  const toks = [...LINE1, ...LINE2];
  const cw = (t) => Math.max(18, t.length * 8.6 + 14);
  const place = (line, y) => {
    const total = line.reduce((s, t) => s + cw(t), 0) + 5 * (line.length - 1);
    let x = (W - total) / 2;
    return line.map((t) => {
      const o = { t, x, y, w: cw(t) };
      x += o.w + 5;
      return o;
    });
  };
  const data = [...place(LINE1, 70), ...place(LINE2, 150)].map((d, i) => ({ ...d, i }));

  const arcsG = svg.append("g");
  const chips = svg
    .append("g")
    .selectAll("g")
    .data(data)
    .join("g")
    .attr("transform", (d) => `translate(${d.x},${d.y})`)
    .style("opacity", 0);
  chips.append("rect").attr("y", -16).attr("height", 32).attr("width", (d) => d.w).attr("rx", 3).attr("stroke", C.ink).attr("stroke-width", 2).attr("fill", C.white);
  chips.append("text").attr("class", "viz-mono").attr("x", (d) => d.w / 2).attr("y", 5).attr("text-anchor", "middle").style("font-size", "14px").text((d) => d.t);
  const note = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 225).attr("text-anchor", "middle").style("font-size", "14px");
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 26).text("model output");

  let timers = [];
  function play() {
    timers.forEach(clearTimeout);
    timers = [];
    chips.interrupt().style("opacity", 0).select("rect").attr("fill", C.white);
    arcsG.selectAll("*").remove();
    note.text("");
    data.forEach((d, idx) => {
      timers.push(
        setTimeout(() => {
          const c = chips.filter((x) => x.i === d.i);
          c.transition().duration(200).style("opacity", 1);
          if (d.i === WRONG_I) {
            c.select("rect").attr("fill", C.red);
            note.html(`<tspan fill="${C.rose}" font-weight="700">1899</tspan> is wrong (it was 1889), but it is now part of the context…`);
          }
          if (DEPENDENT.has(d.i)) {
            c.select("rect").attr("fill", C.salmon);
            const w = data[WRONG_I];
            arcsG
              .append("path")
              .attr("d", `M${d.x + d.w / 2},${d.y - 16} C${d.x + d.w / 2},${d.y - 50} ${w.x + w.w / 2},${w.y + 50} ${w.x + w.w / 2},${w.y + 16}`)
              .attr("fill", "none")
              .attr("stroke", C.rose)
              .attr("stroke-width", 2)
              .attr("stroke-dasharray", "4 4")
              .attr("opacity", 0.8);
          }
          if (idx === data.length - 1)
            note.html(`Every later claim is consistent with the <tspan fill="${C.rose}" font-weight="700">error</tspan>, not with the facts: fluent, confident, wrong.`);
        }, 250 * idx)
      );
    });
  }

  button(document.querySelector("#snowball-controls"), "Replay", play);
  let played = false;
  whileVisible(svg.node(), () => {
    if (!played) (played = true), play();
  });
}
