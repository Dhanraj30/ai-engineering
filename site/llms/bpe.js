import { d3, svgIn, buttons, button, C } from "../shared/js/viz.js";
import { train, encodeWord, encode, SPACE } from "./bpe-core.js";

let model;
const getModel = () => (model ??= train(700));
const show = (t) => t.replaceAll(SPACE, "·");
const CHIP_COLORS = [C.peach, C.magenta, C.banana, C.cyan, C.mint, C.salmon];

/* ---------------- Merge step-through ---------------- */
export function mountBpeSteps(frameSel, controlsSel) {
  const W = 760;
  const H = 230;
  const svg = svgIn(frameSel, W, H, { label: "Byte-pair encoding merges, step by step" });
  const chipsG = svg.append("g").attr("transform", "translate(0, 92)");
  const ruleT = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 172).attr("text-anchor", "middle").style("font-size", "15px");
  const subT = svg.append("text").attr("class", "viz-text muted").attr("x", W / 2).attr("y", 196).attr("text-anchor", "middle");
  const stepT = svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 30);
  const wordT = svg.append("text").attr("class", "viz-label").attr("x", W - 20).attr("y", 30).attr("text-anchor", "end");

  let states = [];
  let k = 0;
  let timer = null;

  function keyed(history) {
    // Give each symbol a stable id so merges animate as two chips fusing.
    let cur = history[0].syms.map((t, i) => ({ id: i, t }));
    const out = [cur];
    for (let s = 1; s < history.length; s++) {
      const { a, b } = history[s].merge;
      const next = [];
      for (let i = 0; i < cur.length; i++) {
        if (i < cur.length - 1 && cur[i].t === a && cur[i + 1].t === b) {
          next.push({ id: cur[i].id, t: a + b, fresh: true, absorbed: cur[i + 1].id });
          i++;
        } else next.push({ id: cur[i].id, t: cur[i].t });
      }
      out.push(next);
      cur = next;
    }
    return out;
  }

  const chipW = (t) => Math.max(30, show(t).length * 10.2 + 18);

  function layout(list) {
    const gap = 6;
    const total = list.reduce((s, d) => s + chipW(d.t), 0) + gap * (list.length - 1);
    let x = (W - total) / 2;
    return list.map((d) => {
      const o = { ...d, x, w: chipW(d.t) };
      x += o.w + gap;
      return o;
    });
  }

  function render(dur = 550) {
    const list = layout(states[k]);
    const merge = k > 0 ? hist[k].merge : null;

    const sel = chipsG.selectAll("g.chip").data(list, (d) => d.id);
    const enter = sel
      .enter()
      .append("g")
      .attr("class", "chip")
      .attr("transform", (d) => `translate(${d.x},0)`)
      .style("opacity", 0);
    enter.append("rect").attr("y", -22).attr("height", 44).attr("rx", 3).attr("stroke", C.ink).attr("stroke-width", 2);
    enter.append("text").attr("class", "viz-mono").attr("y", 6).attr("text-anchor", "middle").style("font-size", "17px");

    sel
      .exit()
      .each(function (d) {
        // Slide absorbed chips into their partner before removing them.
        const partner = list.find((p) => p.absorbed === d.id);
        d3.select(this)
          .transition()
          .duration(dur)
          .attr("transform", partner ? `translate(${partner.x + partner.w / 2},0) scale(0.3,1)` : null)
          .style("opacity", 0)
          .remove();
      });

    const all = enter.merge(sel);
    all.transition().duration(dur).ease(d3.easeCubicOut).attr("transform", (d) => `translate(${d.x},0)`).style("opacity", 1);
    all
      .select("rect")
      .transition()
      .duration(dur)
      .attr("width", (d) => d.w)
      .attr("fill", (d) => (d.fresh && k > 0 ? C.banana : d.t.length > 1 ? C.peach : C.white));
    all
      .select("text")
      .text((d) => show(d.t))
      .transition()
      .duration(dur)
      .attr("x", (d) => d.w / 2);

    stepT.text(`Step ${k} / ${states.length - 1}`);
    if (!merge) {
      ruleT.html(`Start from single characters: <tspan font-weight="700">${list.length} symbols</tspan>`);
      subT.text("Press “Next merge” to apply the highest-priority merge the word contains.");
    } else {
      ruleT.html(
        `Merge #${merge.rank + 1}: <tspan class="viz-mono" font-weight="600">${show(merge.a)}</tspan> + <tspan class="viz-mono" font-weight="600">${show(merge.b)}</tspan> → <tspan class="viz-mono" font-weight="600">${show(merge.a + merge.b)}</tspan>`
      );
      subT.text(
        k === states.length - 1
          ? `Done: ${list.length} token${list.length > 1 ? "s" : ""}. No learned merge applies to any remaining pair.`
          : `This pair appeared ${merge.count.toLocaleString()}× in the training text when the merge was learned.`
      );
    }
  }

  let hist = [];
  function load(word) {
    stop();
    hist = encodeWord(word, getModel()).history;
    states = keyed(hist);
    k = 0;
    chipsG.selectAll("g.chip").remove();
    wordT.text(`“${word}”`);
    render(0);
  }

  const ctr = document.querySelector(controlsSel);
  buttons(ctr, {
    label: "Word",
    small: true,
    value: "unbelievable",
    options: ["unbelievable", "tokenization", "understanding", "transformers"].map((w) => ({ label: w, value: w })),
    onChange: load,
  });
  const nav = document.createElement("div");
  nav.className = "btn-group";
  ctr.append(nav);
  button(nav, "◀ Back", () => {
    stop();
    if (k > 0) k--, render();
  });
  button(nav, "Next merge ▶", () => {
    stop();
    if (k < states.length - 1) k++, render();
  });
  const playBtn = button(nav, "Play all", () => (timer ? stop() : play()));

  function play() {
    if (k >= states.length - 1) k = 0, render(0);
    playBtn.textContent = "Pause";
    timer = setInterval(() => {
      if (k < states.length - 1) k++, render();
      else stop();
    }, 900);
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    playBtn.textContent = "Play all";
  }

  // Train when the figure is near, not on page load.
  const io = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting) {
        io.disconnect();
        load("unbelievable");
      }
    },
    { rootMargin: "300px" }
  );
  io.observe(document.querySelector(frameSel));
}

/* ---------------- Live tokenizer ---------------- */
const PRESETS = {
  English: "The model reads tokens and predicts the next one, one token at a time.",
  "Rare word": "Antidisestablishmentarianism is a famously long word.",
  Numbers: "What is 1234567 + 891011? Models often slip on long arithmetic.",
  Code: "def tokenize(text): return text.lower().split()",
  Hindi: "नमस्ते दुनिया, आप कैसे हैं?",
};

export function mountTokenizer(sel) {
  const root = document.querySelector(sel);
  root.classList.add("tok");
  root.innerHTML = `
    <div class="tok-top">
      <div class="tok-presets"></div>
      <label class="tok-ids"><input type="checkbox" /> Show token IDs</label>
    </div>
    <textarea class="text-input tok-input" rows="2" spellcheck="false" aria-label="Text to tokenize"></textarea>
    <div class="tok-out" aria-live="polite"></div>
    <div class="tok-stats"></div>
    <p class="tok-note"></p>`;
  const input = root.querySelector("textarea");
  const out = root.querySelector(".tok-out");
  const stats = root.querySelector(".tok-stats");
  const note = root.querySelector(".tok-note");
  const ids = root.querySelector(".tok-ids input");

  buttons(root.querySelector(".tok-presets"), {
    small: true,
    value: "English",
    options: Object.keys(PRESETS).map((k) => ({ label: k, value: k })),
    onChange: (k) => {
      input.value = PRESETS[k];
      update();
    },
  });
  input.value = PRESETS.English;

  function update() {
    const toks = encode(input.value, getModel());
    out.innerHTML = toks
      .map((t, i) => {
        const label = ids.checked ? t.id : escapeHtml(show(t.text)).replaceAll("·", '<span class="tok-space">·</span>');
        const bg = t.byte ? C.stone : CHIP_COLORS[i % CHIP_COLORS.length];
        return `<span class="tok-chip${t.byte ? " is-byte" : ""}" style="background:${bg}" title="token id ${t.id}${t.byte ? " (raw byte)" : ""}">${label}</span>`;
      })
      .join("");
    const chars = [...input.value].length;
    const words = input.value.trim() ? input.value.trim().split(/\s+/).length : 0;
    const bytes = toks.filter((t) => t.byte).length;
    stats.innerHTML = `
      <div><b>${chars}</b><span>characters</span></div>
      <div><b>${words}</b><span>words</span></div>
      <div class="hl"><b>${toks.length}</b><span>tokens</span></div>
      <div><b>${words ? (toks.length / words).toFixed(2) : "–"}</b><span>tokens / word</span></div>`;
    note.textContent = bytes
      ? `${bytes} tokens are raw UTF-8 bytes (grey). This toy tokenizer never saw this script, so each character costs 3 byte-tokens. Production tokenizers do better, but lower-resource languages still need more tokens per word.`
      : "Leading spaces (·) are part of the token. Hover a chip to see its ID.";
  }

  input.addEventListener("input", update);
  ids.addEventListener("change", update);
  const io = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting) io.disconnect(), update();
    },
    { rootMargin: "300px" }
  );
  io.observe(root);
}

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
