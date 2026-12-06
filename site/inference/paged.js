// PagedAttention vs contiguous reservation. The same stream of requests is
// served from the same 160 blocks of KV memory (16 tokens per block) two ways:
//  - naive: one contiguous slab per request, sized for prompt + max output;
//  - paged: blocks handed out on demand from anywhere, one block table per sequence.
// Both simulations are precomputed tick by tick; the slider scrubs through time.
import { d3, svgIn, C, slider, button, whileVisible, reducedMotion, rng } from "../shared/js/viz.js";
import { tooltip } from "../shared/js/site.js";
import { hatchPattern } from "./util.js";

const BLOCK = 16; // tokens per block
const COLS = 16;
const ROWS = 10;
const NB = COLS * ROWS;
const MAX_OUT = 400; // the naive server reserves room for this many output tokens

// Illustrative request stream: arrival tick, prompt tokens, actual output tokens.
const REQS = [
  [0, 180, 96],
  [0, 120, 260],
  [1, 240, 64],
  [1, 90, 200],
  [2, 300, 140],
  [3, 150, 48],
  [4, 200, 320],
  [5, 110, 120],
  [6, 260, 80],
  [7, 140, 180],
  [8, 190, 60],
  [9, 100, 240],
  [10, 220, 100],
  [11, 160, 150],
].map(([arrive, prompt, out], i) => ({ id: i, name: String.fromCharCode(65 + i), arrive, prompt, out }));

const COLORS = [C.magenta, C.sky, C.orange, C.violet, C.mint, C.coral, C.cyan, C.banana, C.pink, C.aqua, C.salmon, C.mist, C.peach, C.red];
const DARK = new Set([C.sky, C.violet, C.aqua, C.red]);

/* ---------------- simulations ---------------- */
function simulate(kind) {
  const mem = new Array(NB).fill(null); // block -> request id
  const st = REQS.map((r) => ({ ...r, state: "future", gen: 0, blocks: [], start: -1, end: -1 }));
  const rand = rng(5);
  const frames = [];
  const freeBlocks = () => d3.range(NB).filter((b) => mem[b] === null);

  function firstFit(n) {
    let run = 0;
    for (let b = 0; b < NB; b++) {
      run = mem[b] === null ? run + 1 : 0;
      if (run === n) return b - n + 1;
    }
    return -1;
  }
  function grab() {
    const free = freeBlocks();
    if (!free.length) return -1;
    return free[Math.floor(rand() * free.length)];
  }

  for (let t = 0; t < 200; t++) {
    // 1. every running sequence decodes one block's worth of tokens
    for (const r of st) {
      if (r.state !== "run" || r.start === t) continue;
      const next = Math.min(r.out, r.gen + BLOCK);
      if (kind === "paged") {
        const need = Math.ceil((r.prompt + next) / BLOCK);
        let ok = true;
        while (r.blocks.length < need) {
          const b = grab();
          if (b < 0) {
            ok = false;
            break;
          }
          mem[b] = r.id;
          r.blocks.push(b);
        }
        if (!ok) continue; // out of blocks: this sequence waits a tick
      }
      r.gen = next;
      if (r.gen >= r.out) {
        r.state = "done";
        r.end = t;
        r.blocks.forEach((b) => (mem[b] = null));
      }
    }
    // 2. admit waiting requests in arrival order
    for (const r of st) {
      if (r.state === "future" && r.arrive <= t) r.state = "wait";
      if (r.state !== "wait") continue;
      if (kind === "naive") {
        const n = Math.ceil((r.prompt + MAX_OUT) / BLOCK);
        const at = firstFit(n);
        if (at < 0) break; // head of the queue does not fit: everyone behind waits
        r.blocks = d3.range(at, at + n);
      } else {
        const n = Math.ceil(r.prompt / BLOCK);
        if (freeBlocks().length < n + 1) break;
        r.blocks = d3.range(n).map(() => {
          const b = grab();
          mem[b] = r.id;
          return b;
        });
      }
      r.blocks.forEach((b) => (mem[b] = r.id));
      r.state = "run";
      r.start = t;
    }
    // 3. snapshot
    const cells = new Array(NB).fill(null);
    let alloc = 0;
    let stored = 0;
    for (const r of st) {
      if (r.state !== "run") continue;
      let left = r.prompt + r.gen;
      stored += left;
      r.blocks.forEach((b) => {
        const tok = Math.max(0, Math.min(BLOCK, left));
        left -= tok;
        cells[b] = { id: r.id, tok };
        alloc++;
      });
    }
    frames.push({
      cells,
      running: st.filter((r) => r.state === "run").map((r) => r.id),
      waiting: st.filter((r) => r.state === "wait").map((r) => r.id),
      done: st.filter((r) => r.state === "done").length,
      waste: alloc ? 1 - stored / (alloc * BLOCK) : 0,
      used: alloc / NB,
      tables: Object.fromEntries(st.filter((r) => r.state === "run").map((r) => [r.id, [...r.blocks]])),
    });
    if (st.every((r) => r.state === "done")) break;
  }
  return frames;
}

export function mountPaged() {
  const W = 1100;
  const H = 480;
  const svg = svgIn("#paged-viz", W, H, { label: "KV memory under contiguous reservation and under PagedAttention" });
  const sims = { naive: simulate("naive"), paged: simulate("paged") };
  const T = Math.max(sims.naive.length, sims.paged.length);
  const frame = (kind, t) => sims[kind][Math.min(t, sims[kind].length - 1)];
  const hatches = COLORS.map((c, i) => hatchPattern(svg, `pg-h${i}`, { bg: C.white, line: c, width: 2.5 }));
  const col = (id) => COLORS[id % COLORS.length];

  const cs = 21;
  const pitch = 23;
  const gy = 70;
  const PANELS = [
    { kind: "naive", x: 40, title: "contiguous reservation", sub: `one slab per request: prompt + ${MAX_OUT} output tokens` },
    { kind: "paged", x: 600, title: "PagedAttention", sub: "16-token blocks, handed out on demand from anywhere" },
  ];
  let t = 0;
  let hover = null;

  const panels = PANELS.map((p) => {
    const g = svg.append("g").attr("transform", `translate(${p.x},0)`);
    g.append("text").attr("class", "viz-label").attr("y", 30).style("font-size", "13px").text(p.title);
    g.append("text").attr("class", "viz-text").attr("y", 50).style("font-size", "12.5px").text(p.sub);
    const cells = g
      .append("g")
      .attr("transform", `translate(0,${gy})`)
      .selectAll("g")
      .data(d3.range(NB))
      .join("g")
      .attr("transform", (b) => `translate(${(b % COLS) * pitch},${Math.floor(b / COLS) * pitch})`)
      .style("cursor", "pointer")
      .on("pointerenter", (e, b) => {
        const c = frame(p.kind, t).cells[b];
        if (!c) return;
        hover = c.id;
        render();
        tooltip.show(tipHtml(c.id), e);
      })
      .on("pointermove", (e) => tooltip.move(e))
      .on("pointerleave", () => {
        hover = null;
        tooltip.hide();
        render();
      });
    const bg = cells.append("rect").attr("width", cs).attr("height", cs).attr("stroke-width", 1);
    const fg = cells.append("rect").attr("height", cs).attr("pointer-events", "none");
    const lab = cells
      .append("text")
      .attr("class", "viz-label")
      .attr("x", cs / 2)
      .attr("y", cs / 2 + 4)
      .attr("text-anchor", "middle")
      .attr("pointer-events", "none")
      .style("font-size", "11px");
    const statA = g.append("text").attr("class", "viz-text").attr("y", gy + ROWS * pitch + 26).style("font-size", "14px");
    const wasteBar = g.append("g").attr("transform", `translate(0,${gy + ROWS * pitch + 40})`);
    wasteBar.append("rect").attr("width", COLS * pitch - 2).attr("height", 12).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
    const wasteFill = wasteBar.append("rect").attr("height", 12).attr("fill", C.rose).attr("stroke", C.ink).attr("stroke-width", 1.5);
    const wasteT = g.append("text").attr("class", "viz-text").attr("y", gy + ROWS * pitch + 72).style("font-size", "13px");
    g.append("text").attr("class", "viz-label").attr("y", gy + ROWS * pitch + 102).style("font-size", "11px").text("waiting");
    const queueG = g.append("g").attr("transform", `translate(70,${gy + ROWS * pitch + 88})`);
    const gapT = g.append("text").attr("class", "viz-text").attr("y", gy + ROWS * pitch + 128).style("font-size", "12.5px").style("fill", C.rose).style("font-weight", 700);
    return { ...p, g, cells, bg, fg, lab, statA, wasteFill, wasteT, queueG, gapT };
  });

  // legend
  const lg = svg.append("g").attr("transform", `translate(${(W - 640) / 2},${H - 14})`);
  lg.append("rect").attr("x", 0).attr("y", -11).attr("width", 14).attr("height", 14).attr("fill", C.magenta).attr("stroke", C.ink);
  lg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 1).style("font-size", "12px").text("tokens stored");
  lg.append("rect").attr("x", 130).attr("y", -11).attr("width", 14).attr("height", 14).attr("fill", hatches[0]).attr("stroke", C.ink);
  lg.append("text").attr("class", "viz-text").attr("x", 150).attr("y", 1).style("font-size", "12px").text("reserved but empty");
  lg.append("rect").attr("x", 300).attr("y", -11).attr("width", 14).attr("height", 14).attr("fill", hatches[0]).attr("stroke", C.ink);
  lg.append("rect").attr("x", 300).attr("y", -11).attr("width", 6).attr("height", 14).attr("fill", C.magenta);
  lg.append("text").attr("class", "viz-text").attr("x", 320).attr("y", 1).style("font-size", "12px").text("partly filled last block");
  lg.append("rect").attr("x", 480).attr("y", -11).attr("width", 14).attr("height", 14).attr("fill", C.white).attr("stroke", C.stone);
  lg.append("text").attr("class", "viz-text").attr("x", 500).attr("y", 1).style("font-size", "12px").text("free block");
  const midX = (40 + COLS * pitch + 600) / 2;
  svg.append("text").attr("class", "viz-label").attr("x", midX).attr("y", gy + 92).attr("text-anchor", "middle").style("font-size", "11px").text("time step");
  const clock = svg.append("text").attr("x", midX).attr("y", gy + 128).attr("text-anchor", "middle").style("font", "900 34px var(--font-heavy)").style("fill", C.ink);
  const clockOf = svg.append("text").attr("class", "viz-mono").attr("x", midX).attr("y", gy + 150).attr("text-anchor", "middle").style("font-size", "12px");

  function tipHtml(id) {
    const r = REQS[id];
    const fN = frame("naive", t);
    const fP = frame("paged", t);
    const tbl = fP.tables[id];
    const naiveN = Math.ceil((r.prompt + MAX_OUT) / BLOCK);
    return (
      `<b>Request ${r.name}</b> · prompt ${r.prompt} + output ${r.out} tokens<br>` +
      (fN.tables[id] ? `naive: holds ${naiveN} contiguous blocks<br>` : "naive: not running now<br>") +
      (tbl ? `paged: ${tbl.length} blocks, block table ${tbl.slice(0, 6).join(" → ")}${tbl.length > 6 ? " → …" : ""}` : "paged: not running now")
    );
  }

  function render() {
    clock.text(t);
    clockOf.text(`of ${T - 1}`);
    panels.forEach((p) => {
      const f = frame(p.kind, t);
      const op = (b) => (hover === null || (f.cells[b] && f.cells[b].id === hover) ? 1 : 0.22);
      p.bg
        .attr("fill", (b) => (f.cells[b] ? hatches[f.cells[b].id % COLORS.length] : C.white))
        .attr("stroke", (b) => (f.cells[b] ? C.ink : C.stone))
        .style("opacity", op);
      p.fg
        .attr("width", (b) => (f.cells[b] ? (f.cells[b].tok / BLOCK) * cs : 0))
        .attr("fill", (b) => (f.cells[b] ? col(f.cells[b].id) : "none"))
        .style("opacity", op);
      // letter on the first block of each request (first in its block table)
      const first = new Map(Object.entries(f.tables).map(([id, bl]) => [bl[0], +id]));
      p.lab
        .text((b) => (first.has(b) ? REQS[first.get(b)].name : ""))
        .style("fill", (b) => (first.has(b) && DARK.has(col(first.get(b))) && f.cells[b].tok === BLOCK ? C.white : C.ink))
        .style("opacity", op);
      p.statA.html(`<tspan font-weight="700">${f.running.length} running</tspan> · ${f.waiting.length} waiting · ${f.done} done · ${Math.round(f.used * 100)}% of blocks held`);
      p.wasteFill.attr("width", f.waste * (COLS * pitch - 2));
      p.wasteT.text(`held but holding no tokens: ${Math.round(f.waste * 100)}%`);
      // external fragmentation: enough free blocks in total, but no gap big enough
      let gapMsg = "";
      if (p.kind === "naive" && f.waiting.length) {
        const head = REQS[f.waiting[0]];
        const need = Math.ceil((head.prompt + MAX_OUT) / BLOCK);
        let run = 0;
        let best = 0;
        f.cells.forEach((c) => {
          run = c ? 0 : run + 1;
          best = Math.max(best, run);
        });
        const free = f.cells.filter((c) => !c).length;
        if (free >= need) gapMsg = `${head.name} needs ${need} contiguous blocks: ${free} are free, but the largest gap is ${best}`;
      }
      p.gapT.text(gapMsg);
      p.queueG
        .selectAll("g")
        .data(f.waiting.slice(0, 12), (d) => d)
        .join((enter) => {
          const q = enter.append("g");
          q.append("rect").attr("width", 20).attr("height", 20).attr("stroke", C.ink).attr("stroke-width", 1.5);
          q.append("text").attr("class", "viz-label").attr("x", 10).attr("y", 14).attr("text-anchor", "middle").style("font-size", "11px");
          return q;
        })
        .attr("transform", (d, i) => `translate(${i * 24},0)`)
        .call((q) => q.select("rect").attr("fill", (d) => col(d)))
        .call((q) =>
          q
            .select("text")
            .text((d) => REQS[d].name)
            .style("fill", (d) => (DARK.has(col(d)) ? C.white : C.ink))
        );
    });
  }

  /* ---- controls: play / step / scrub ---- */
  const ctr = document.querySelector("#paged-controls");
  let timer = null;
  let playing = !reducedMotion;
  let visible = false;
  const playBtn = button(ctr, "Pause", () => {
    playing = !playing;
    sync();
  });
  button(ctr, "Step", () => {
    playing = false;
    sync();
    setT((t + 1) % T);
  });
  const scrub = slider(ctr, {
    label: "Time step",
    min: 0,
    max: T - 1,
    value: t,
    onInput: (v) => {
      playing = false;
      sync();
      t = v;
      render();
    },
  });
  function setT(v) {
    t = v;
    scrub.set(t);
    render();
  }
  function tick() {
    if (t >= T - 1) setT(0);
    else setT(t + 1);
  }
  function sync() {
    playBtn.textContent = playing ? "Pause" : "Play";
    clearInterval(timer);
    timer = null;
    if (playing && visible) timer = setInterval(tick, 650);
  }
  if (reducedMotion) setT(14);
  whileVisible(
    svg.node(),
    () => {
      visible = true;
      sync();
    },
    () => {
      visible = false;
      sync();
    }
  );
  render();
}
