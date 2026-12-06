// H1: formula cards. Each card shows the formula (KaTeX); most flip over to a
// tiny live calculator whose defaults are the notes' worked examples.
import { FORMULAS, FAMILIES } from "./data.js";
import { renderMath } from "../shared/js/site.js";
import { reducedMotion } from "../shared/js/viz.js";

/* ---------- number formatting ---------- */
const num = (v, d = 0) => v.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: 0 });
const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
function sci(v, d = 2) {
  if (!isFinite(v)) return "—";
  if (v === 0) return "0";
  const e = Math.floor(Math.log10(Math.abs(v)));
  if (e < 6 && e > -3) return num(v, d);
  const m = v / 10 ** e;
  return `${m.toFixed(d)} × 10${String(e).replace(/./g, (c) => SUP[c])}`;
}
/** Binary units, as the notes use for the KV cache (0.5 MB, 2 GB, 128 KB). */
function bytes(b) {
  const u = ["B", "KB", "MB", "GB", "TB", "PB"];
  let i = 0;
  // Step up from 512 of a unit, so 524,288 B reads "0.5 MB" as in the notes.
  while (b >= 512 && i < u.length - 1) (b /= 1024), i++;
  return `${b >= 100 ? num(b, 0) : num(b, b >= 10 ? 1 : 2)} ${u[i]}`;
}
const gb = (v) => `${num(v, v < 10 ? 2 : 1)} GB`;
const billions = (v) => (v >= 1000 ? `${num(v / 1000, 2)}T` : `${num(v, 2)}B`);
const money = (v) => (v >= 1 ? `$${num(v, 2)}` : `$${v.toPrecision(3)}`);

/* ---------- calculators ---------- */
// source: "notes" when every default comes from the revision notes.
const CALCS = {
  compute: {
    source: "notes",
    sourceText: "A 7B model trained at the Chinchilla ratio (20 tokens per parameter).",
    inputs: [
      { id: "N", label: "Parameters", unit: "billion", value: 7, step: 1, min: 0.1 },
      { id: "D", label: "Training tokens", unit: "billion", value: 140, step: 10, min: 1 },
    ],
    compute: ({ N, D }) => ({
      big: sci(6 * N * 1e9 * D * 1e9),
      unit: "FLOPs",
      work: `6 × ${billions(N)} × ${billions(D)}`,
      note: `${num(D / N, 1)} tokens per parameter (Chinchilla optimum ≈ 20).`,
    }),
  },
  chinchilla: {
    source: "notes",
    sourceText: "A 7B model.",
    inputs: [{ id: "N", label: "Parameters", unit: "billion", value: 7, step: 1, min: 0.1 }],
    presets: [
      { label: "7B", set: { N: 7 } },
      { label: "70B", set: { N: 70 } },
    ],
    compute: ({ N }) => ({
      big: billions(20 * N),
      unit: "training tokens",
      work: `20 × ${billions(N)} params`,
      note: `Training compute at that point ≈ 6ND = ${sci(6 * N * 1e9 * 20 * N * 1e9)} FLOPs.`,
    }),
  },
  xent: {
    source: "illustrative",
    sourceText: "One token: P puts all its mass on the true next token, so H = −log Q(true token).",
    inputs: [{ id: "q", label: "Q(true next token)", unit: "probability", value: 0.25, step: 0.05, min: 0.001, max: 1 }],
    compute: ({ q }) => {
      const bits = -Math.log2(q);
      return {
        big: `${num(bits, 2)}`,
        unit: "bits",
        work: `−log₂(${q}) = ${num(bits, 2)} bits = ${num(-Math.log(q), 2)} nats`,
        note: `Perplexity for this token: 2^${num(bits, 2)} = ${num(2 ** bits, 2)}.`,
        viz: barViz([[`Q = ${q}`, q, "var(--cyan)"]], 1),
      };
    },
  },
  ppl: {
    source: "illustrative",
    sourceText: "Type a cross-entropy and pick its unit.",
    inputs: [{ id: "H", label: "Cross-entropy", unit: "", value: 2, step: 0.1, min: 0 }],
    presets: [
      { label: "in bits", set: { base: 2 } },
      { label: "in nats", set: { base: Math.E } },
    ],
    hidden: { base: 2 },
    compute: ({ H, base }) => {
      const p = base ** H;
      const unit = base === 2 ? "bits" : "nats";
      return {
        big: num(p, 2),
        unit: "perplexity",
        work: `${base === 2 ? "2" : "e"}^${H} (${unit})`,
        note: `Like choosing uniformly among ~${num(p, 1)} equally likely tokens at each step.`,
        viz: choicesViz(p),
      };
    },
  },
  cosine: {
    source: "illustrative",
    sourceText: "Two 2-D vectors stand in for embeddings with thousands of dimensions.",
    inputs: [
      { id: "ax", label: "a₁", value: 3, step: 0.5 },
      { id: "ay", label: "a₂", value: 1, step: 0.5 },
      { id: "bx", label: "b₁", value: 2, step: 0.5 },
      { id: "by", label: "b₂", value: 2, step: 0.5 },
    ],
    cols: 4,
    compute: ({ ax, ay, bx, by }) => {
      const dot = ax * bx + ay * by;
      const na = Math.hypot(ax, ay);
      const nb = Math.hypot(bx, by);
      if (!na || !nb) return { big: "—", unit: "undefined for a zero vector", work: "‖a‖ or ‖b‖ is 0" };
      const c = dot / (na * nb);
      return {
        big: num(c, 3),
        unit: `angle ${num((Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI, 0)}°`,
        work: `${num(dot, 2)} / (${num(na, 2)} × ${num(nb, 2)})`,
        note: "1 = same direction, 0 = unrelated (orthogonal), −1 = opposite.",
        viz: vectorsViz(ax, ay, bx, by),
      };
    },
  },
  rrf: {
    source: "illustrative",
    sourceText: "k ≈ 60 is from the notes; the ranks are an example. Use 0 for “not retrieved”.",
    inputs: [
      { id: "k", label: "k", value: 60, step: 1, min: 0 },
      { id: "r1", label: "Rank in BM25", value: 1, step: 1, min: 0 },
      { id: "r2", label: "Rank in dense", value: 3, step: 1, min: 0 },
    ],
    cols: 3,
    compute: ({ k, r1, r2 }) => {
      const part = (r) => (r > 0 ? 1 / (k + r) : 0);
      const s = part(r1) + part(r2);
      const solo = 1 / (k + 1);
      const terms = [r1, r2].filter((r) => r > 0).map((r) => `1/(${k}+${r})`);
      return {
        big: num(s, 4),
        unit: "fused score",
        work: terms.length ? terms.join(" + ") : "not retrieved by either",
        note: "Being found by both retrievers usually beats ranking first in only one.",
        viz: barViz(
          [
            ["this document", s, "var(--orange)"],
            ["#1 in one list only", solo, "var(--cyan)"],
          ],
          Math.max(s, solo, 2 / (k + 1))
        ),
      };
    },
  },
  latency: {
    source: "illustrative",
    sourceText: "Example inputs: pick your own model’s TTFT and TPOT.",
    inputs: [
      { id: "ttft", label: "TTFT", unit: "ms", value: 500, step: 50, min: 0 },
      { id: "tpot", label: "TPOT", unit: "ms/token", value: 30, step: 5, min: 0 },
      { id: "n", label: "Output tokens", value: 300, step: 50, min: 1 },
    ],
    cols: 3,
    compute: ({ ttft, tpot, n }) => {
      const dec = tpot * (n - 1);
      const t = ttft + dec;
      return {
        big: t >= 1000 ? `${num(t / 1000, 2)} s` : `${num(t, 0)} ms`,
        unit: "total latency",
        work: `${num(ttft)} + ${num(tpot)} × (${num(n)} − 1) ms`,
        note: `Decode is ${num((dec / t) * 100, 0)}% of the wait: shorter outputs are the cheapest speed-up.`,
        viz: splitViz([
          ["TTFT", ttft, "var(--peach)"],
          ["decode", dec, "var(--banana)"],
        ]),
      };
    },
  },
  cost: {
    source: "illustrative",
    sourceText: "Example prices; the $0.01 budget is the notes’ example constraint.",
    inputs: [
      { id: "nin", label: "Input tokens", value: 2000, step: 100, min: 0 },
      { id: "pin", label: "Input price", unit: "$ / 1M", value: 3, step: 0.25, min: 0 },
      { id: "nout", label: "Output tokens", value: 500, step: 50, min: 0 },
      { id: "pout", label: "Output price", unit: "$ / 1M", value: 15, step: 0.5, min: 0 },
    ],
    cols: 2,
    compute: ({ nin, pin, nout, pout }) => {
      const a = (nin * pin) / 1e6;
      const b = (nout * pout) / 1e6;
      const c = a + b;
      return {
        big: money(c),
        unit: "per request",
        work: `${num(nin)} × $${pin}/1M + ${num(nout)} × $${pout}/1M`,
        note: `${c <= 0.01 ? "Within" : "Over"} a $0.01/request budget · ${money(c * 1000)} per 1,000 requests.`,
        viz: splitViz([
          ["input", a, "var(--peach)"],
          ["output", b, "var(--banana)"],
        ]),
      };
    },
  },
  weights: {
    source: "notes",
    sourceText: "7B in FP16/BF16 (2 bytes) ≈ 14 GB; INT8 ≈ 7 GB; INT4 ≈ 3.5 GB.",
    inputs: [
      { id: "N", label: "Parameters", unit: "billion", value: 7, step: 1, min: 0.1 },
      { id: "b", label: "Bytes per param", value: 2, step: 0.5, min: 0.125 },
    ],
    cols: 2,
    presets: [
      { label: "7B", set: { N: 7 } },
      { label: "70B", set: { N: 70 } },
      { label: "FP16", set: { b: 2 } },
      { label: "INT8", set: { b: 1 } },
      { label: "INT4", set: { b: 0.5 } },
    ],
    compute: ({ N, b }) => ({
      big: gb(N * b),
      unit: "weights only",
      work: `${billions(N)} × ${b} bytes`,
      note: "Add the KV cache and runtime overhead (often 10–20%+).",
    }),
  },
  fullft: {
    source: "notes",
    sourceText: "7B model ≈ 112 GB before activations → multiple GPUs.",
    inputs: [{ id: "N", label: "Parameters", unit: "billion", value: 7, step: 1, min: 0.1 }],
    compute: ({ N }) => ({
      big: gb(16 * N),
      unit: "before activations",
      work: `${billions(N)} × 16 bytes`,
      note: "LoRA freezes the base weights; QLoRA fits a 7B finetune on one ~24 GB GPU.",
      viz: splitViz(
        [
          ["2", 2 * N, "var(--peach)"],
          ["2", 2 * N, "var(--salmon)"],
          ["4", 4 * N, "var(--magenta)"],
          ["8", 8 * N, "var(--banana)"],
        ],
        "bytes/param: weights · grads · FP32 master · Adam m, v"
      ),
    }),
  },
  kv: {
    source: "notes",
    sourceText: "Llama 2 7B: 32 layers, 32 KV heads, head_dim 128, FP16, one 4,096-token sequence.",
    inputs: [
      { id: "L", label: "Layers", value: 32, step: 1, min: 1 },
      { id: "h", label: "KV heads", value: 32, step: 1, min: 1 },
      { id: "d", label: "Head dim", value: 128, step: 8, min: 1 },
      { id: "s", label: "Seq length", value: 4096, step: 512, min: 1 },
      { id: "bt", label: "Batch", value: 1, step: 1, min: 1 },
      { id: "by", label: "Bytes", value: 2, step: 1, min: 0.5 },
    ],
    cols: 3,
    presets: [
      { label: "Llama 2 7B", set: { L: 32, h: 32, d: 128 } },
      { label: "Llama 3 8B (GQA)", set: { L: 32, h: 8, d: 128 } },
      { label: "Batch 16", set: { bt: 16 } },
    ],
    compute: ({ L, h, d, s, bt, by }) => {
      const per = 2 * L * h * d * by;
      return {
        big: bytes(per * s * bt),
        unit: `${bytes(per)} per token`,
        work: `2 × ${L} × ${h} × ${d} × ${num(s)} × ${bt} × ${by} B`,
        note: "GQA/MQA share K/V heads and cut this by the grouping factor.",
      };
    },
  },
  lora: {
    source: "notes",
    sourceText: "d = k = 4,096, r = 8 → 65,536 vs 16.8 million (~0.4%).",
    inputs: [
      { id: "d", label: "d", value: 4096, step: 256, min: 1 },
      { id: "k", label: "k", value: 4096, step: 256, min: 1 },
      { id: "r", label: "Rank r", value: 8, step: 4, min: 1 },
    ],
    cols: 3,
    compute: ({ d, k, r }) => {
      const t = r * (d + k);
      return {
        big: num(t),
        unit: "trainable params",
        work: `${r} × (${num(d)} + ${num(k)}) vs ${num(d)} × ${num(k)} = ${sci(d * k)}`,
        note: `${num((t / (d * k)) * 100, 2)}% of the full matrix.`,
        viz: loraViz(d, k, r),
      };
    },
  },
  agent: {
    source: "notes",
    sourceText: "95% per step over 10 steps: 0.95¹⁰ ≈ 0.60.",
    inputs: [
      { id: "p", label: "p per step", value: 0.95, step: 0.01, min: 0, max: 1 },
      { id: "n", label: "Steps n", value: 10, step: 1, min: 1, max: 60 },
    ],
    cols: 2,
    compute: ({ p, n }) => ({
      big: (p ** n).toFixed(2),
      unit: `${num(p ** n * 100, 0)}% of tasks succeed`,
      work: `${p}^${n} = ${(p ** n).toFixed(4)}`,
      note: "Shorter plans, verification and retries per step all push this back up.",
      viz: decayViz(p, n),
    }),
  },
  decode: {
    source: "notes",
    sourceText: "A 7B FP16 model (~14 GB) on a GPU with ~2 TB/s bandwidth.",
    inputs: [
      { id: "bw", label: "Bandwidth", unit: "TB/s", value: 2, step: 0.1, min: 0.01 },
      { id: "m", label: "Model size", unit: "GB", value: 14, step: 0.5, min: 0.1 },
    ],
    cols: 2,
    presets: [
      { label: "7B FP16 · 14 GB", set: { m: 14 } },
      { label: "7B INT4 · 3.5 GB", set: { m: 3.5 } },
    ],
    compute: ({ bw, m }) => ({
      big: `≈ ${num((bw * 1000) / m, 0)}`,
      unit: "tokens/s per sequence, at most",
      work: `${num(bw * 1000)} GB/s ÷ ${m} GB`,
      note: "Quantising to INT4 (~3.5 GB) raises the ceiling ~4×.",
    }),
  },
};

/* ---------- tiny inline visuals (fixed viewBox SVG strings) ---------- */
function barViz(rows, max) {
  const W = 300;
  const rowH = 26;
  const H = rows.length * rowH + 4;
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${rows
    .map(([label, v, fill], i) => {
      const w = Math.max(2, (v / max) * (W - 130));
      return `<text class="viz-text" x="0" y="${i * rowH + 17}" style="font-size:12px">${label}</text>
        <rect x="124" y="${i * rowH + 5}" width="${W - 128}" height="16" fill="#fff" stroke="#232f3e" stroke-width="1.5"/>
        <rect x="124" y="${i * rowH + 5}" width="${w}" height="16" fill="${fill}" stroke="#232f3e" stroke-width="1.5"/>`;
    })
    .join("")}</svg>`;
}

function splitViz(parts, legend) {
  const W = 300;
  const total = parts.reduce((a, p) => a + p[1], 0) || 1;
  let x = 0;
  const segs = parts.map(([label, v, fill]) => {
    const w = (v / total) * W;
    const s = `<rect x="${x}" y="4" width="${Math.max(w, 0)}" height="22" fill="${fill}" stroke="#232f3e" stroke-width="1.5"/>
      ${w > label.length * 6.6 + 10 ? `<text class="viz-mono" x="${x + 5}" y="19" style="font-size:10.5px">${label}</text>` : ""}`;
    x += w;
    return s;
  });
  const text = legend ?? parts.map(([l, v]) => `${l} ${num((v / total) * 100, 0)}%`).join(" · ");
  return `<svg viewBox="0 0 ${W} 50" aria-hidden="true">${segs.join("")}<text class="viz-text" x="0" y="44" style="font-size:11px">${text}</text></svg>`;
}

function choicesViz(p) {
  const n = Math.min(Math.round(p), 60);
  const cols = 20;
  const s = 13;
  const rows = Math.max(1, Math.ceil(n / cols));
  const cells = Array.from({ length: n }, (_, i) => {
    const x = (i % cols) * (s + 2);
    const y = Math.floor(i / cols) * (s + 2);
    return `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="var(--cyan)" stroke="#232f3e" stroke-width="1.2"/>`;
  }).join("");
  const more = p > 60.5 ? `<text class="viz-text" x="0" y="${rows * (s + 2) + 12}" style="font-size:11px">… showing 60 of ~${num(p, 0)}</text>` : "";
  return `<svg viewBox="0 0 ${cols * (s + 2)} ${rows * (s + 2) + (more ? 16 : 0)}" aria-hidden="true">${cells}${more}</svg>`;
}

function vectorsViz(ax, ay, bx, by) {
  const S = 150;
  const c = S / 2;
  const m = Math.max(Math.abs(ax), Math.abs(ay), Math.abs(bx), Math.abs(by), 1);
  const k = (S / 2 - 12) / m;
  const arrow = (x, y, col, lab) => {
    const X = c + x * k;
    const Y = c - y * k;
    const a = Math.atan2(c - Y, X - c);
    const h1 = [X - 9 * Math.cos(a - 0.4), Y + 9 * Math.sin(a - 0.4)];
    const h2 = [X - 9 * Math.cos(a + 0.4), Y + 9 * Math.sin(a + 0.4)];
    return `<line x1="${c}" y1="${c}" x2="${X}" y2="${Y}" stroke="${col}" stroke-width="3.5"/>
      <path d="M${X},${Y} L${h1} L${h2} Z" fill="${col}" stroke="#232f3e" stroke-width="1"/>
      <text class="viz-label halo" x="${X + (x >= 0 ? 6 : -14)}" y="${Y + (y >= 0 ? -4 : 14)}" style="font-size:12px">${lab}</text>`;
  };
  const a1 = Math.atan2(ay, ax);
  const a2 = Math.atan2(by, bx);
  const r = 22;
  let d = a2 - a1;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  const p1 = [c + r * Math.cos(a1), c - r * Math.sin(a1)];
  const p2 = [c + r * Math.cos(a1 + d), c - r * Math.sin(a1 + d)];
  const arc = `<path d="M${p1} A${r},${r} 0 0 ${d > 0 ? 0 : 1} ${p2}" fill="none" stroke="var(--orange)" stroke-width="3"/>`;
  return `<svg viewBox="0 0 ${S} ${S}" class="calc-viz-sq" aria-hidden="true">
    <line x1="0" y1="${c}" x2="${S}" y2="${c}" stroke="#232f3e" stroke-opacity=".25"/>
    <line x1="${c}" y1="0" x2="${c}" y2="${S}" stroke="#232f3e" stroke-opacity=".25"/>
    ${arc}${arrow(ax, ay, "var(--magenta)", "a")}${arrow(bx, by, "var(--sky)", "b")}</svg>`;
}

function loraViz(d, k, r) {
  // Full matrix d × k scaled into a 120px box; the adapters drawn to the same scale.
  const box = 110;
  const sc = box / Math.max(d, k);
  const w = k * sc;
  const h = d * sc;
  const rr = Math.max(2, r * sc);
  return `<svg viewBox="0 0 300 ${box + 22}" aria-hidden="true">
    <rect x="0" y="4" width="${w}" height="${h}" fill="var(--stone)" stroke="#232f3e" stroke-width="1.5"/>
    <text class="viz-mono" x="${w / 2}" y="${h / 2 + 8}" text-anchor="middle" style="font-size:11px">W  d×k</text>
    <text class="viz-label" x="${w + 12}" y="${h / 2 + 8}" style="font-size:15px">≈</text>
    <rect x="${w + 34}" y="4" width="${rr}" height="${h}" fill="var(--magenta)" stroke="#232f3e" stroke-width="1.5"/>
    <text class="viz-mono" x="${w + 34 + rr / 2}" y="${h + 18}" text-anchor="middle" style="font-size:11px">B</text>
    <rect x="${w + 46 + rr}" y="4" width="${w}" height="${rr}" fill="var(--banana)" stroke="#232f3e" stroke-width="1.5"/>
    <text class="viz-mono" x="${w + 46 + rr + w / 2}" y="${rr + 18}" text-anchor="middle" style="font-size:11px">A</text>
    <text class="viz-text" x="${w + 46 + rr}" y="${h - 6}" style="font-size:11px">drawn to scale</text></svg>`;
}

function decayViz(p, n) {
  const W = 300;
  const H = 74;
  const shown = Math.min(n, 60);
  const bw = W / shown;
  const bars = Array.from({ length: shown }, (_, i) => {
    const v = p ** (i + 1);
    const h = v * (H - 14);
    const last = i === shown - 1;
    return `<rect x="${i * bw + 1}" y="${H - h}" width="${Math.max(bw - 2, 1)}" height="${h}" fill="${last ? "var(--orange)" : "var(--banana)"}" stroke="#232f3e" stroke-width="${bw > 6 ? 1.2 : 0.5}"/>`;
  }).join("");
  const y50 = H - 0.5 * (H - 14);
  return `<svg viewBox="0 0 ${W} ${H + 14}" aria-hidden="true">${bars}
    <line x1="0" x2="${W}" y1="${y50}" y2="${y50}" stroke="#232f3e" stroke-dasharray="4 3"/>
    <text class="viz-text halo" x="${W}" y="${y50 - 4}" text-anchor="end" style="font-size:10.5px">50%</text>
    <text class="viz-text" x="0" y="${H + 12}" style="font-size:10.5px">P(all steps so far succeed), step 1 → ${n}</text></svg>`;
}

/* ---------- mounting ---------- */
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function mountFormulas(sel) {
  const root = document.querySelector(sel);
  root.classList.add("fx-grid");
  root.innerHTML = FORMULAS.map((f, i) => cardHtml(f, i)).join("");
  renderMath(root);
  // Long formulas shrink to fit their card instead of scrolling sideways.
  const fit = () =>
    root.querySelectorAll(".fx-math .tex-block").forEach((el) => {
      el.style.fontSize = "";
      let size = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollWidth > el.clientWidth + 1 && size > 11) {
        size -= 0.5;
        el.style.fontSize = `${size}px`;
      }
    });
  fit();
  document.fonts?.ready.then(fit);
  let fitTimer;
  window.addEventListener("resize", () => {
    clearTimeout(fitTimer);
    fitTimer = setTimeout(fit, 150);
  });

  root.querySelectorAll(".fx").forEach((card) => {
    const id = card.dataset.id;
    const calc = CALCS[id];
    if (!calc) return;
    const front = card.querySelector(".fx-front");
    const back = card.querySelector(".fx-back");
    const out = card.querySelector(".calc-out");
    const inputs = [...card.querySelectorAll(".calc-in input")];
    const values = { ...(calc.hidden || {}) };
    calc.inputs.forEach((d) => (values[d.id] = d.value));

    const update = () => {
      for (const el of inputs) {
        const v = parseFloat(el.value);
        el.classList.toggle("is-bad", !isFinite(v));
        if (isFinite(v)) values[el.dataset.k] = v;
      }
      const r = calc.compute(values);
      out.innerHTML = `
        <div class="calc-big"><b>${r.big}</b><span>${r.unit}</span></div>
        <p class="calc-work"><span class="sr-only">Working: </span>${esc(r.work)}</p>
        ${r.viz ? `<div class="calc-viz">${r.viz}</div>` : ""}
        ${r.note ? `<p class="calc-note">${esc(r.note)}</p>` : ""}`;
      card.querySelectorAll(".calc-preset").forEach((b) => {
        const p = calc.presets[+b.dataset.i];
        const on = Object.entries(p.set).every(([k, v]) => values[k] === v);
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on);
      });
    };
    inputs.forEach((el) => el.addEventListener("input", update));
    card.querySelectorAll(".calc-preset").forEach((b) =>
      b.addEventListener("click", () => {
        const p = calc.presets[+b.dataset.i];
        Object.assign(values, p.set);
        for (const el of inputs) if (el.dataset.k in p.set) el.value = p.set[el.dataset.k];
        update();
      })
    );
    card.querySelector(".calc-reset").addEventListener("click", () => {
      Object.assign(values, calc.hidden || {});
      calc.inputs.forEach((d, j) => ((inputs[j].value = d.value), (values[d.id] = d.value)));
      update();
    });

    const openBtn = card.querySelector(".fx-try");
    const closeBtn = card.querySelector(".fx-back-btn");
    let swapT = null;
    const setSide = (flipped) => {
      card.classList.toggle("is-flipped", flipped);
      // Swap which face sets the height when the card is edge-on (mid-flip).
      clearTimeout(swapT);
      swapT = setTimeout(() => card.classList.toggle("is-backflow", flipped), reducedMotion ? 0 : 300);
      front.toggleAttribute("inert", flipped);
      back.toggleAttribute("inert", !flipped);
      front.setAttribute("aria-hidden", flipped);
      back.setAttribute("aria-hidden", !flipped);
      openBtn.setAttribute("aria-expanded", flipped);
    };
    openBtn.addEventListener("click", () => {
      setSide(true);
      setTimeout(() => inputs[0]?.focus({ preventScroll: true }), 80);
    });
    closeBtn.addEventListener("click", () => {
      setSide(false);
      openBtn.focus({ preventScroll: true });
    });
    back.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeBtn.click();
    });
    setSide(false);
    update();
  });
}

function cardHtml(f, i) {
  const fam = FAMILIES[f.family];
  const calc = CALCS[f.id];
  const n = String(i + 1).padStart(2, "0");
  const head = (sub) => `<header class="fx-head"><span class="fx-n">${n}</span><h3>${esc(f.name)}</h3>${sub}</header>`;
  const front = `
    <div class="fx-face fx-front">
      ${head(`<span class="fx-fam">${fam.label}</span>`)}
      <div class="fx-math"><div class="tex-block" data-tex="${esc(f.tex)}"></div></div>
      <p class="fx-gist">${esc(f.gist)}</p>
      <footer class="fx-foot">
        ${calc ? `<button type="button" class="btn btn--sm fx-try" aria-expanded="false" aria-label="Open the ${esc(f.name)} calculator">Calculator <span aria-hidden="true">↻</span></button>` : `<span class="fx-nocalc">Formula only</span>`}
        <a class="fx-link" href="../${f.link}/" aria-label="Read the article that covers ${esc(f.name)}">Article <span aria-hidden="true">→</span></a>
      </footer>
    </div>`;
  if (!calc) return `<article class="fx fx--static" data-id="${f.id}" style="--tone:${fam.tone}" aria-label="${esc(f.name)}"><div class="fx-inner">${front}</div></article>`;
  const cols = calc.cols || Math.min(calc.inputs.length, 2);
  const back = `
    <div class="fx-face fx-back" role="group" aria-label="${esc(f.name)} calculator">
      ${head(`<span class="fx-src fx-src--${calc.source}">${calc.source === "notes" ? "Notes’ example" : "Illustrative inputs"}</span>`)}
      <p class="calc-formula">${esc(f.notes)}</p>
      <p class="calc-src">${esc(calc.sourceText)}</p>
      ${
        calc.presets
          ? `<div class="calc-presets btn-group" role="group" aria-label="Presets">${calc.presets
              .map((p, j) => `<button type="button" class="btn btn--sm calc-preset" data-i="${j}" aria-pressed="false">${esc(p.label)}</button>`)
              .join("")}</div>`
          : ""
      }
      <div class="calc-ins" style="--cols:${cols}">
        ${calc.inputs
          .map(
            (d) => `<label class="calc-in"><span>${esc(d.label)}${d.unit ? ` <i>${esc(d.unit)}</i>` : ""}</span>
            <input type="number" inputmode="decimal" data-k="${d.id}" value="${d.value}" step="${d.step ?? "any"}"${d.min !== undefined ? ` min="${d.min}"` : ""}${d.max !== undefined ? ` max="${d.max}"` : ""} /></label>`
          )
          .join("")}
      </div>
      <div class="calc-out" aria-live="polite"></div>
      <footer class="fx-foot">
        <button type="button" class="btn btn--sm fx-back-btn"><span aria-hidden="true">←</span> Formula</button>
        <button type="button" class="btn btn--sm calc-reset">Reset</button>
      </footer>
    </div>`;
  return `<article class="fx" data-id="${f.id}" style="--tone:${fam.tone}" aria-label="${esc(f.name)}"><div class="fx-inner">${front}${back}</div></article>`;
}

export { CALCS };
