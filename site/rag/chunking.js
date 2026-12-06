// Chunking playground: fixed-size vs recursive chunking over a short, fictional
// annual report, with overlap and contextual chunk headers.
import { d3, svgIn, C, slider, buttons } from "../shared/js/viz.js";

const DOC_TITLE = "Acme Corp annual report 2025";
const SECTIONS = [
  {
    h: "Revenue",
    paras: [
      ["Total revenue reached $4.2 billion in fiscal 2025.", "Subscription revenue was the largest contributor.", "It grew 3% year over year, driven by enterprise renewals."],
      ["Hardware sales declined as more customers moved to cloud plans.", "Services revenue was flat."],
    ],
  },
  {
    h: "Customers",
    paras: [["Acme serves about 9,400 business customers in 31 countries.", "Enterprise accounts make up most of the revenue.", "Churn improved for the second year in a row."]],
  },
  {
    h: "Operating costs",
    paras: [
      ["Operating costs rose to $3.1 billion.", "The largest increase came from data-centre leases.", "Headcount stayed flat at roughly 12,000 people."],
      ["Marketing spend fell after the brand campaign ended in the second quarter."],
    ],
  },
  {
    h: "Outlook",
    paras: [["Management expects modest growth in 2026.", "The company will add AI features to its support product.", "Key risks are currency swings, supplier delays and new data-protection rules."]],
  },
];

const PALETTE = [C.peach, C.cyan, C.banana, C.pink, C.mint, C.salmon, "#c7b8ff", C.mist];

/* ---------- tokenisation into a tree of ranges ---------- */
function buildDoc() {
  const tokens = [];
  const sections = SECTIONS.map((sec, si) => {
    const start = tokens.length;
    const hWords = sec.h.split(" ");
    hWords.forEach((w, k) => tokens.push({ w, sec: si, head: true, sentEnd: k === hWords.length - 1 }));
    const heading = { start, end: tokens.length, kids: [], head: true };
    const paras = sec.paras.map((sents) => {
      const pStart = tokens.length;
      const kids = sents.map((s) => {
        const sStart = tokens.length;
        const words = s.split(" ");
        words.forEach((w, k) => tokens.push({ w, sec: si, sentEnd: k === words.length - 1 }));
        return { start: sStart, end: tokens.length, kids: words.map((_, k) => ({ start: sStart + k, end: sStart + k + 1, kids: [] })) };
      });
      return { start: pStart, end: tokens.length, kids };
    });
    return { start, end: tokens.length, kids: [heading, ...paras], name: sec.h };
  });
  return { tokens, sections };
}
const DOC = buildDoc();

/** Fixed-size windows of n tokens, stepping n - overlap. */
export function fixedChunks(total, n, ov) {
  const step = Math.max(1, n - ov);
  const out = [];
  for (let s = 0; s < total; s += step) {
    const e = Math.min(total, s + n);
    out.push([s, e]);
    if (e === total) break;
  }
  return out;
}

/** Recursive: sections -> paragraphs -> sentences -> words until a piece fits, then greedily merge (never across sections).
 *  Headings stay attached to the text that follows them, so a chunk can exceed the limit by a heading's length. */
export function recursiveChunks(sections, n, ov) {
  const atomize = (node) => (node.end - node.start <= n || !node.kids.length ? [[node.start, node.end, !!node.head]] : node.kids.flatMap(atomize));
  const out = [];
  for (const sec of sections) {
    const atoms = atomize(sec);
    let cur = [];
    const len = (arr) => arr.reduce((s, a) => s + a[1] - a[0], 0);
    for (const a of atoms) {
      // a heading never forms a chunk on its own: it stays attached to the text after it
      if (cur.length && len(cur) + (a[1] - a[0]) > n && !cur.every((c) => c[2])) {
        out.push([cur[0][0], cur[cur.length - 1][1]]);
        // carry trailing atoms into the next chunk as overlap
        const carry = [];
        for (let k = cur.length - 1; k >= 0; k--) {
          if (len(carry) + (cur[k][1] - cur[k][0]) > ov) break;
          carry.unshift(cur[k]);
        }
        cur = len(carry) + (a[1] - a[0]) <= n ? carry : [];
      }
      cur.push(a);
    }
    if (cur.length) out.push([cur[0][0], cur[cur.length - 1][1]]);
  }
  return out;
}

export function mountChunking() {
  const root = document.querySelector("#chunk-viz");
  const T = DOC.tokens;
  const total = T.length;
  root.innerHTML = `
    <div class="ck">
      <div class="ck-map"></div>
      <div class="ck-body">
        <div class="ck-doc"><p class="ck-title">${DOC_TITLE}</p></div>
        <div class="ck-side">
          <div class="ck-stats"></div>
          <div class="ck-detail"></div>
        </div>
      </div>
    </div>`;

  // ---- document (one span per word) ----
  const docEl = root.querySelector(".ck-doc");
  const spans = [];
  DOC.sections.forEach((sec) => {
    const h = document.createElement("p");
    h.className = "ck-h";
    docEl.append(h);
    for (let i = sec.kids[0].start; i < sec.kids[0].end; i++) addWord(h, i);
    sec.kids.slice(1).forEach((p) => {
      const el = document.createElement("p");
      el.className = "ck-p";
      docEl.append(el);
      for (let i = p.start; i < p.end; i++) addWord(el, i);
    });
  });
  function addWord(parent, i) {
    const s = document.createElement("span");
    s.className = "ck-w";
    s.textContent = `${T[i].w} `;
    s.dataset.i = i;
    parent.append(s);
    spans[i] = s;
  }

  // ---- chunk map (SVG) ----
  const MW = 1000;
  const MH = 92;
  const svg = svgIn(root.querySelector(".ck-map"), MW, MH, { label: "Map of chunks over the document" });
  const x = d3.scaleLinear().domain([0, total]).range([20, MW - 20]);
  DOC.sections.forEach((sec) => {
    svg.append("line").attr("x1", x(sec.start)).attr("x2", x(sec.start)).attr("y1", 8).attr("y2", MH - 6).attr("stroke", C.ink).attr("stroke-width", 2);
    svg.append("text").attr("class", "viz-label").attr("x", x(sec.start) + 5).attr("y", 17).style("font-size", "10px").text(sec.name);
  });
  svg.append("line").attr("x1", x(total)).attr("x2", x(total)).attr("y1", 8).attr("y2", MH - 6).attr("stroke", C.ink).attr("stroke-width", 2);
  T.forEach((t, i) => {
    if (t.sentEnd) svg.append("line").attr("x1", x(i + 1)).attr("x2", x(i + 1)).attr("y1", 24).attr("y2", 30).attr("stroke", C.ink).attr("opacity", 0.5);
  });
  svg.append("text").attr("class", "viz-text").attr("x", MW - 20).attr("y", 17).attr("text-anchor", "end").style("font-size", "11px").text("ticks = sentence ends");
  const barsG = svg.append("g");

  // ---- state ----
  let strategy = "fixed";
  let size = 24;
  let overlapPct = 0.15;
  let contextual = false;
  let chunks = [];
  let sel = 0;

  const statsEl = root.querySelector(".ck-stats");
  const detailEl = root.querySelector(".ck-detail");

  function compute() {
    const ov = Math.round(size * overlapPct);
    chunks = strategy === "fixed" ? fixedChunks(total, size, ov) : recursiveChunks(DOC.sections, size, ov);
  }

  function chunkText(c) {
    let out = "";
    for (let i = c[0]; i < c[1]; i++) {
      const t = T[i];
      const headStart = t.head && (i === 0 || !T[i - 1].head || T[i - 1].sec !== t.sec);
      if (headStart) out += `${out ? "\n" : ""}## `;
      out += t.w;
      out += t.head && t.sentEnd ? "\n" : " ";
    }
    return out.trim();
  }

  function render() {
    compute();
    const grewIdx = T.findIndex((t) => t.w === "grew");
    if (sel >= chunks.length) sel = chunks.findIndex((c) => c[0] <= grewIdx && grewIdx < c[1]);

    // colour each word by the chunk(s) it belongs to
    const owners = T.map(() => []);
    chunks.forEach((c, k) => {
      for (let i = c[0]; i < c[1]; i++) owners[i].push(k);
    });
    root.querySelectorAll(".ck-tag").forEach((e) => e.remove());
    spans.forEach((s, i) => {
      const o = owners[i];
      const a = PALETTE[o[0] % PALETTE.length];
      const b = o.length > 1 ? PALETTE[o[o.length - 1] % PALETTE.length] : null;
      s.style.background = b ? `repeating-linear-gradient(135deg, ${a} 0 5px, ${b} 5px 10px)` : a;
      s.classList.toggle("is-sel", o.includes(sel));
      s.classList.toggle("is-overlap", o.length > 1);
    });
    chunks.forEach((c, k) => {
      const tag = document.createElement("sup");
      tag.className = "ck-tag";
      tag.textContent = `c${k + 1}`;
      spans[c[0]].before(tag);
    });

    // map bars, alternating rows so overlaps are visible
    const bars = barsG
      .selectAll("g.bar")
      .data(chunks)
      .join((e) => {
        const g = e.append("g").attr("class", "bar").style("cursor", "pointer");
        g.append("rect").attr("height", 18);
        g.append("text").attr("class", "viz-mono").attr("y", 13).attr("text-anchor", "middle").style("font-size", "10.5px");
        g.on("click", (ev, d) => {
          sel = chunks.indexOf(d);
          render();
        });
        return g;
      });
    bars
      .transition("map")
      .duration(350)
      .attr("transform", (d, k) => `translate(${x(d[0])},${k % 2 ? 62 : 38})`);
    bars
      .select("rect")
      .attr("fill", (d, k) => PALETTE[k % PALETTE.length])
      .attr("stroke", C.ink)
      .attr("stroke-width", (d, k) => (k === sel ? 3 : 1.5))
      .transition("map")
      .duration(350)
      .attr("width", (d) => x(d[1]) - x(d[0]));
    bars
      .select("text")
      .text((d, k) => (x(d[1]) - x(d[0]) > 26 ? `c${k + 1}` : ""))
      .transition("map")
      .duration(350)
      .attr("x", (d) => (x(d[1]) - x(d[0])) / 2);

    // stats
    const stored = d3.sum(chunks, (c) => c[1] - c[0]);
    const midCuts = chunks.filter((c) => c[1] < total && !T[c[1] - 1].sentEnd).length;
    statsEl.innerHTML = `
      <div><b>${chunks.length}</b><span>chunks</span></div>
      <div><b>${(stored / chunks.length).toFixed(0)}</b><span>avg words</span></div>
      <div><b>${stored}</b><span>words stored <i>(doc: ${total})</i></span></div>
      <div class="${midCuts ? "is-bad" : "is-good"}"><b>${midCuts}</b><span>cut mid-sentence</span></div>`;

    // detail: exactly what gets embedded
    const c = chunks[sel];
    const secName = DOC.sections[T[c[0]].sec].name;
    const header = `From the 2025 Acme annual report, section ${secName}:`;
    detailEl.innerHTML = `
      <p class="ck-detail-head"><span class="ck-chip" style="background:${PALETTE[sel % PALETTE.length]}">c${sel + 1}</span>
        what gets embedded · ${c[1] - c[0]} words${contextual ? " + header" : ""}</p>
      <pre class="ck-pre">${contextual ? `<mark>${header}</mark>\n` : ""}${escapeHtml(chunkText(c))}</pre>
      <p class="ck-hint">${hint(c)}</p>`;
  }

  function hint(c) {
    const text = chunkText(c);
    if (/\bIt grew\b/.test(text) && !/Subscription/.test(text))
      return contextual
        ? "With the header, a search for revenue growth can find this chunk even though it only says “it”."
        : "“It grew 3%”, but what is “it”? This chunk lost its subject. Try contextual headers.";
    if (!T[c[1] - 1].sentEnd && c[1] < total) return "This chunk ends mid-sentence: the idea continues in the next chunk.";
    return "Click another chunk in the text or on the map above.";
  }

  const escapeHtml = (s) => s.replace(/[&<>]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[ch]);

  docEl.addEventListener("click", (e) => {
    const w = e.target.closest(".ck-w");
    if (!w) return;
    const i = +w.dataset.i;
    const k = chunks.findIndex((c) => c[0] <= i && i < c[1]);
    if (k >= 0) {
      sel = k;
      render();
    }
  });

  // ---- controls ----
  const ctr = document.querySelector("#chunk-controls");
  buttons(ctr, {
    label: "Strategy",
    options: [
      { label: "Fixed-size", value: "fixed" },
      { label: "Recursive", value: "recursive" },
    ],
    value: strategy,
    onChange: (v) => {
      strategy = v;
      sel = 1e9;
      render();
    },
  });
  const sizeS = slider(ctr, {
    label: "Chunk size",
    min: 10,
    max: 70,
    value: size,
    format: (v) => `${v} words`,
    onInput: (v) => {
      size = v;
      ovS.set(overlapPct);
      sel = 1e9;
      render();
    },
  });
  const ovS = slider(ctr, {
    label: "Overlap",
    min: 0,
    max: 0.4,
    step: 0.05,
    value: overlapPct,
    format: (v) => `${Math.round(v * 100)}% · ${Math.round(size * v)} words`,
    onInput: (v) => {
      overlapPct = v;
      sel = 1e9;
      render();
    },
  });
  buttons(ctr, {
    label: "Contextual headers",
    options: [
      { label: "Off", value: false },
      { label: "On", value: true },
    ],
    value: contextual,
    onChange: (v) => {
      contextual = v;
      render();
    },
  });

  void sizeS;
  sel = 1e9;
  render();
}
