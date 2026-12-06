// Autoregressive vs masked language models on one sentence: which context
// each one may use to predict the target word. Guesses are illustrative.
import { d3, svgIn, C, buttons, button, reducedMotion } from "../shared/js/viz.js";

const WORDS = ["The", "customer", "wants", "to", "cancel", "her", "subscription", "today"];

// Illustrative top-3 guesses for each target position.
const AR = [
  [["The", 0.05], ["I", 0.04], ["A", 0.03]],
  [["first", 0.09], ["customer", 0.04], ["company", 0.03]],
  [["is", 0.22], ["wants", 0.12], ["has", 0.1]],
  [["to", 0.83], ["a", 0.07], ["her", 0.03]],
  [["know", 0.18], ["speak", 0.12], ["cancel", 0.09]],
  [["the", 0.31], ["her", 0.22], ["their", 0.15]],
  [["order", 0.24], ["subscription", 0.21], ["account", 0.17]],
  [[".", 0.48], ["today", 0.12], ["now", 0.07]],
];
const MASKED = [
  [["The", 0.71], ["A", 0.19], ["This", 0.04]],
  [["customer", 0.38], ["user", 0.21], ["woman", 0.11]],
  [["wants", 0.52], ["needs", 0.18], ["tried", 0.09]],
  [["to", 0.96], ["and", 0.01], ["will", 0.01]],
  [["cancel", 0.74], ["renew", 0.09], ["pause", 0.06]],
  [["her", 0.81], ["the", 0.11], ["his", 0.03]],
  [["subscription", 0.62], ["membership", 0.14], ["order", 0.09]],
  [["today", 0.41], ["immediately", 0.19], ["now", 0.12]],
];

export function mountLmTypes() {
  const W = 760;
  const H = 360;
  const svg = svgIn("#lmtypes-viz", W, H, { label: "Which context an autoregressive and a masked language model can see" });
  const cw = (t) => Math.max(30, t.length * 8.6 + 18);
  const gap = 8;
  const total = d3.sum(WORDS, cw) + gap * (WORDS.length - 1);
  let x0 = (W - total) / 2;
  const pos = WORDS.map((w, i) => {
    const p = { w, i, x: x0, width: cw(w), cx: x0 + cw(w) / 2 };
    x0 += p.width + gap;
    return p;
  });
  const ROW = 160;

  const title = svg.append("text").attr("class", "viz-label").attr("x", 24).attr("y", 32).style("font-size", "14px");
  const sub = svg.append("text").attr("class", "viz-text").attr("x", 24).attr("y", 52).style("font-size", "13px");
  const arcsG = svg.append("g");
  const futureT = svg.append("text").attr("class", "viz-text halo").attr("text-anchor", "middle").attr("y", ROW - 30).style("font-size", "12px").style("font-style", "italic");

  const chips = svg
    .append("g")
    .selectAll("g")
    .data(pos)
    .join("g")
    .attr("transform", (d) => `translate(${d.x},${ROW})`)
    .style("cursor", "pointer")
    .on("click", (e, d) => {
      target = d.i;
      draw();
    });
  chips.append("rect").attr("class", "chip").attr("y", -18).attr("height", 36).attr("width", (d) => d.width).attr("rx", 3).attr("stroke", C.ink).attr("stroke-width", 2);
  chips.append("text").attr("class", "viz-mono word").attr("x", (d) => d.width / 2).attr("y", 5).attr("text-anchor", "middle").style("font-size", "14px");
  chips.append("text").attr("class", "viz-mono truth").attr("x", (d) => d.width / 2).attr("y", 34).attr("text-anchor", "middle").style("font-size", "10px").attr("opacity", 0.6);

  // guesses
  svg.append("text").attr("class", "viz-label").attr("x", 24).attr("y", 232).text("model's top guesses");
  const gx = 250;
  const gw = 300;
  const guessRows = svg
    .append("g")
    .selectAll("g")
    .data(d3.range(3))
    .join("g")
    .attr("transform", (i) => `translate(${gx},${214 + i * 32})`);
  guessRows.append("rect").attr("width", gw).attr("height", 24).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
  guessRows.append("rect").attr("class", "bar").attr("height", 24).attr("width", 0).attr("stroke", C.ink).attr("stroke-width", 1.5);
  guessRows.append("text").attr("class", "viz-mono tok").attr("x", -10).attr("y", 17).attr("text-anchor", "end").style("font-size", "13px");
  guessRows.append("text").attr("class", "viz-mono pct").attr("y", 17).style("font-size", "11px");
  const verdict = svg.append("text").attr("class", "viz-text").attr("x", gx + gw + 70).attr("y", 248).attr("text-anchor", "middle").style("font-size", "13px").style("font-weight", 700);
  const verdict2 = svg.append("text").attr("class", "viz-text").attr("x", gx + gw + 70).attr("y", 266).attr("text-anchor", "middle").style("font-size", "12px");
  const useFor = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 340).attr("text-anchor", "middle").style("font-size", "13.5px");

  let mode = "ar";
  let target = 4;
  let genTimer = null;

  function arc(i, j) {
    const a = pos[i].cx;
    const b = pos[j].cx;
    const h = 22 + Math.abs(b - a) * 0.16;
    return `M${a},${ROW - 19} C${a},${ROW - 19 - h} ${b},${ROW - 19 - h} ${b},${ROW - 19}`;
  }

  function draw(dur = 350) {
    const ar = mode === "ar";
    const sees = (i) => (ar ? i < target : i !== target);
    title.text(ar ? "Autoregressive (causal, decoder-only)" : "Masked (encoder-only)");
    sub.text(ar ? "Predicts the next word from the words before it. GPT, Claude, Llama, Gemini." : "Predicts a hidden word from the words on both sides. BERT.");

    chips
      .select(".chip")
      .transition("chip")
      .duration(dur)
      .attr("fill", (d) => (d.i === target ? C.banana : sees(d.i) ? C.peach : C.white))
      .attr("opacity", (d) => (d.i === target || sees(d.i) ? 1 : 0.55));
    chips.select(".chip").attr("stroke-dasharray", (d) => (d.i !== target && !sees(d.i) ? "5 4" : null)).attr("stroke-width", (d) => (d.i === target ? 3 : 2));
    chips
      .select(".word")
      .text((d) => (d.i === target ? (ar ? "?" : "[MASK]") : d.w))
      .style("font-size", (d) => (d.i === target && !ar && d.w.length < 6 ? "10.5px" : "14px"))
      .attr("opacity", (d) => (d.i === target || sees(d.i) ? 1 : 0.3));
    chips.select(".truth").text((d) => (d.i === target ? `true: ${d.w}` : ""));

    const ctx = pos.filter((d) => sees(d.i));
    arcsG
      .selectAll("path")
      .data(ctx, (d) => d.i)
      .join(
        (e) => e.append("path").attr("fill", "none").attr("stroke", C.rose).attr("stroke-width", 2.5).attr("stroke-linecap", "round").attr("opacity", 0).attr("d", (d) => arc(d.i, target)),
        (u) => u,
        (x) => x.transition("arc").duration(200).attr("opacity", 0).remove()
      )
      .transition("arc")
      .duration(dur)
      .attr("d", (d) => arc(d.i, target))
      .attr("opacity", 0.8);

    const nFuture = WORDS.length - 1 - target;
    if (ar && nFuture > 0) {
      const a = pos[target + 1].x;
      const b = pos[WORDS.length - 1].x + pos[WORDS.length - 1].width;
      futureT.attr("x", (a + b) / 2).text("not written yet: can't see");
    } else futureT.text("");

    const guesses = (ar ? AR : MASKED)[target];
    const truth = WORDS[target];
    guessRows.select(".bar").transition("bar").duration(dur).attr("width", (i) => gw * guesses[i][1]).attr("fill", (i) => (guesses[i][0] === truth ? C.orange : C.banana));
    guessRows.select(".tok").text((i) => guesses[i][0]);
    guessRows.select(".pct").transition("bar").duration(dur).attr("x", (i) => gw * guesses[i][1] + 8).text((i) => `${Math.round(guesses[i][1] * 100)}%`);
    const rank = guesses.findIndex((g) => g[0] === truth);
    verdict.text(rank === 0 ? "top guess ✓" : rank > 0 ? `true word ranked #${rank + 1}` : "true word not in top 3").style("fill", rank === 0 ? C.good : C.rose);
    const left = target;
    const right = WORDS.length - 1 - target;
    verdict2.text(ar ? `sees ${left} word${left === 1 ? "" : "s"} (left only)` : `sees ${left} left + ${right} right`);
    useFor.html(ar ? `Used for <tspan font-weight="700">generation</tspan>: it never needs the future, so it can write one token at a time.` : `Used for <tspan font-weight="700">classification, embeddings and retrieval</tspan>: understanding text you already have.`);
  }

  buttons(document.querySelector("#lmtypes-controls"), {
    options: [
      { label: "Autoregressive", value: "ar" },
      { label: "Masked", value: "mlm" },
    ],
    value: mode,
    onChange: (m) => {
      stopGen();
      mode = m;
      genBtn.disabled = m !== "ar";
      draw();
    },
  });
  const actions = document.querySelector("#lmtypes-actions");
  button(actions, "◀ Previous word", () => {
    stopGen();
    target = (target + WORDS.length - 1) % WORDS.length;
    draw();
  }, { small: true });
  button(actions, "Next word ▶", () => {
    stopGen();
    target = (target + 1) % WORDS.length;
    draw();
  }, { small: true });
  const genBtn = button(actions, "Generate left to right", () => {
    if (genTimer) return stopGen();
    target = 1;
    draw();
    genBtn.textContent = "Stop";
    genTimer = setInterval(() => {
      if (target >= WORDS.length - 1) return stopGen();
      target++;
      draw();
    }, reducedMotion ? 400 : 1100);
  }, { small: true });
  function stopGen() {
    clearInterval(genTimer);
    genTimer = null;
    genBtn.textContent = "Generate left to right";
  }

  draw(0);
}
