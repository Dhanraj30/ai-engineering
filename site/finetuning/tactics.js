// Scrollytelling: the practical finetuning recipe, one panel per step.
// Scores, curves and schedules are illustrative shapes, not measurements.
import { d3, svgIn, C, reducedMotion } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";
import { arrowMarker, lines } from "./util.js";

const STAGES = ["Prove", "Base model", "LoRA first", "Hyperparams", "Evaluate"];
const STAGE_OF = [0, 1, 2, 3, 3, 3, 3, 4];

export function mountTactics() {
  const W = 700;
  const H = 640;
  const svg = svgIn("#ft-tactics", W, H, { label: "The finetuning recipe, step by step" });
  const arrow = arrowMarker(svg, "ft-tac-arrow");
  const dur = reducedMotion ? 0 : 1;

  /* ---- stage tracker ---- */
  const tw = (W - 40 - 4 * 8) / 5;
  const tracker = svg
    .append("g")
    .selectAll("g")
    .data(STAGES)
    .join("g")
    .attr("transform", (d, i) => `translate(${20 + i * (tw + 8)},18)`);
  tracker.append("rect").attr("width", tw).attr("height", 34).attr("stroke", C.ink).attr("stroke-width", 2);
  tracker.append("text").attr("class", "viz-label").attr("x", tw / 2).attr("y", 22).attr("text-anchor", "middle").style("font-size", "11px").text((d) => d);

  const panels = d3.range(8).map(() => svg.append("g").style("opacity", 0));
  const enter = [];

  const box = (g, x, y, w, h, fill, title, body = [], opts = {}) => {
    const b = g.append("g").attr("transform", `translate(${x},${y})`);
    b.append("rect").attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", opts.stroke ?? C.ink).attr("stroke-width", opts.sw ?? 2.5);
    b.append("text").attr("class", "viz-label").attr("x", 14).attr("y", 24).text(title);
    if (body.length) lines(b.append("text").attr("class", "viz-text").attr("x", 14).attr("y", 46).style("font-size", "13.5px"), body, 18);
    return b;
  };

  /* ---- 0. prove feasibility ---- */
  {
    const g = panels[0];
    box(g, 30, 110, 270, 84, C.pink, "strongest model", ["+ your best prompt"]);
    box(g, 400, 110, 270, 84, C.cyan, "your task's eval set", ["realistic inputs, clear rubric"]);
    g.append("path").attr("d", "M302,152 H394").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", arrow);
    g.append("path").attr("d", "M535,196 C535,250 200,240 200,300").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", arrow);
    g.append("path").attr("d", "M535,196 V300").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", arrow);
    const yes = box(g, 40, 306, 300, 120, C.white, "✓ it can do the task", ["Worth trying to finetune a", "smaller, cheaper model to", "match it."], { stroke: C.good, sw: 4 });
    const no = box(g, 380, 306, 290, 120, C.white, "✗ even it can't", ["Finetuning a small model", "won't fix it. Rethink the task,", "the data or the approach."], { stroke: C.rose, sw: 4 });
    const dot = g.append("circle").attr("r", 9).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 490).attr("text-anchor", "middle").style("font-size", "15px").text("The cheapest finetuning experiment is a prompt.");
    enter[0] = () => {
      yes.style("opacity", 0);
      no.style("opacity", 0);
      dot.interrupt().attr("cx", 165).attr("cy", 152).attr("opacity", 1)
        .transition().duration(900 * dur).attr("cx", 535)
        .transition().duration(300 * dur).attr("opacity", 0)
        .on("end", () => {
          yes.transition().duration(400 * dur).style("opacity", 1);
          no.transition().delay(250 * dur).duration(400 * dur).style("opacity", 1);
        });
    };
  }

  /* ---- 1. progression path ---- */
  {
    const g = panels[1];
    g.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 104).text("a progression path");
    const M = [
      { x: 130, r: 72, name: "strong", role: ["validate", "the task"], fill: C.magenta },
      { x: 360, r: 52, name: "mid-size", role: ["finetune"], fill: C.pink },
      { x: 560, r: 34, name: "small", role: ["distil, if cost", "matters"], fill: C.peach },
    ];
    M.forEach((m, i) => {
      const c = g.append("g").attr("class", "m").attr("transform", `translate(${m.x},250)`);
      c.append("circle").attr("r", m.r).attr("fill", m.fill).attr("stroke", C.ink).attr("stroke-width", 3);
      c.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 5).text(m.name);
      lines(c.append("text").attr("class", "viz-text").attr("x", 0).attr("y", 112).attr("text-anchor", "middle").style("font-size", "14px"), m.role, 18);
      if (i < 2) g.append("path").attr("d", `M${m.x + m.r + 8},250 H${M[i + 1].x - M[i + 1].r - 10}`).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", arrow);
      // relative cost per call (illustrative)
      g.append("rect").attr("class", "cost").attr("x", m.x - 60).attr("y", 410).attr("height", 18).attr("width", [120, 62, 24][i]).attr("fill", C.coral).attr("stroke", C.ink).attr("stroke-width", 1.5);
    });
    g.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 400).style("font-size", "11px").text("relative cost per call (illustrative)");
    const note = g.append("g").attr("transform", "translate(30,480)");
    note.append("rect").attr("width", 640).attr("height", 56).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    note.append("rect").attr("width", 8).attr("height", 56).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2);
    lines(note.append("text").attr("class", "viz-text").attr("x", 22).attr("y", 24).style("font-size", "14px"), ["Instruction-tuned bases need less data for chat-style tasks", "than raw pre-trained bases."], 19);
    enter[1] = () => {
      g.selectAll("g.m").attr("opacity", 0).transition().delay((d, i) => i * 250 * dur).duration(400 * dur).attr("opacity", 1);
    };
  }

  /* ---- 2. LoRA first ---- */
  {
    const g = panels[2];
    const rungs = [
      { y: 140, name: "Full finetuning", sub: "only if evals demand it", mem: "7B ≈ 112 GB", fill: C.stone },
      { y: 280, name: "LoRA", sub: "the default starting point", mem: "7B ≈ 14 GB", fill: C.orange },
      { y: 420, name: "QLoRA", sub: "if memory-limited", mem: "7B ≈ 3.6 GB", fill: C.peach },
    ];
    g.append("path").attr("d", "M80,500 V150").attr("stroke", C.ink).attr("stroke-width", 3).attr("marker-end", arrow);
    g.append("text").attr("class", "viz-label").attr("transform", "translate(62,330) rotate(-90)").attr("text-anchor", "middle").text("escalate only on eval evidence");
    rungs.forEach((r) => {
      const b = g.append("g").attr("transform", `translate(110,${r.y})`);
      b.append("rect").attr("width", 450).attr("height", 84).attr("fill", r.fill).attr("stroke", C.ink).attr("stroke-width", r.name === "LoRA" ? 4 : 2.5);
      b.append("text").attr("x", 18).attr("y", 36).style("font", "900 22px var(--font-heavy)").style("fill", C.ink).style("text-transform", "uppercase").text(r.name);
      b.append("text").attr("class", "viz-text").attr("x", 18).attr("y", 62).style("font-size", "14px").text(r.sub);
      b.append("text").attr("class", "viz-mono").attr("x", 432).attr("y", 36).attr("text-anchor", "end").style("font-size", "12px").text(r.mem);
    });
    const tag = g.append("g").attr("transform", "translate(578,322)");
    tag.append("rect").attr("x", 0).attr("y", -16).attr("width", 102).attr("height", 30).attr("fill", C.ink);
    tag.append("text").attr("class", "viz-label").attr("x", 51).attr("y", 4).attr("text-anchor", "middle").style("fill", C.white).text("start here");
    g.append("text").attr("class", "viz-text").attr("x", 110).attr("y", 548).style("font-size", "12px").text("Weights + gradients + optimizer states, before activations (see the memory chart above).");
    enter[2] = () => {
      tag.interrupt().attr("transform", "translate(610,322)").style("opacity", 0).transition().duration(500 * dur).attr("transform", "translate(578,322)").style("opacity", 1);
    };
  }

  /* ---- 3. learning rate ---- */
  {
    const g = panels[3];
    const x = d3.scaleLinear().domain([0, 1000]).range([90, 650]);
    const y = d3.scaleLog().domain([1e-7, 1e-3]).range([480, 130]);
    g.append("g").attr("class", "axis").attr("transform", "translate(0,480)").call(d3.axisBottom(x).ticks(5));
    g.append("g").attr("class", "axis").attr("transform", "translate(90,0)").call(d3.axisLeft(y).ticks(4, (v) => v.toExponential(0)));
    g.append("text").attr("class", "viz-label").attr("x", 370).attr("y", 518).attr("text-anchor", "middle").text("training steps");
    g.append("text").attr("class", "viz-label").attr("x", 90).attr("y", 112).text("learning rate (log scale)");
    const sched = (peak) =>
      d3.range(0, 1001, 10).map((s) => {
        const warm = 100;
        const v = s < warm ? peak * (0.05 + 0.95 * (s / warm)) : peak * (0.1 + 0.9 * 0.5 * (1 + Math.cos((Math.PI * (s - warm)) / (1000 - warm))));
        return [x(s), y(v)];
      });
    const paths = [
      [1e-4, C.orange, "LoRA ≈ 1e-4"],
      [1e-5, C.violet, "full finetuning ≈ 1e-5"],
    ].map(([peak, col, label]) => {
      const p = g.append("path").attr("d", d3.line()(sched(peak))).attr("fill", "none").attr("stroke", col).attr("stroke-width", 4);
      g.append("text").attr("class", "viz-label halo").attr("x", x(330)).attr("y", y(peak) - 12).style("fill", C.ink).text(label);
      return p;
    });
    g.append("path").attr("d", `M${x(0)},${y(3.5e-4)} H${x(100)}`).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("text").attr("class", "viz-text").attr("x", x(50)).attr("y", y(3.5e-4) - 8).attr("text-anchor", "middle").style("font-size", "12px").text("warm-up");
    g.append("path").attr("d", `M${x(110)},${y(3.5e-4)} H${x(1000)}`).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "5 4");
    g.append("text").attr("class", "viz-text").attr("x", x(560)).attr("y", y(3.5e-4) - 8).attr("text-anchor", "middle").style("font-size", "12px").text("decay");
    g.append("text").attr("class", "viz-text").attr("x", x(1000)).attr("y", 150).attr("text-anchor", "end").style("font-size", "13px").style("fill", C.rose).style("font-weight", 700).text("↑ too high: destroys prior knowledge");
    g.append("text").attr("class", "viz-text").attr("x", 370).attr("y", 560).attr("text-anchor", "middle").style("font-size", "12px").text("Schedule shapes are illustrative; the two peaks are the notes' typical values.");
    enter[3] = () => {
      paths.forEach((p) => {
        const L = p.node().getTotalLength();
        p.interrupt().attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().duration(1100 * dur).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0);
      });
    };
  }

  /* ---- 4. batch size / gradient accumulation ---- */
  {
    const g = panels[4];
    g.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 112).text("gradient accumulation");
    const xs = [110, 250, 390, 530];
    const mbs = xs.map((x0, k) => {
      const mb = g.append("g").attr("transform", `translate(${x0 - 40},140)`);
      const sq = mb
        .selectAll("rect")
        .data(d3.range(4))
        .join("rect")
        .attr("x", (i) => (i % 2) * 42)
        .attr("y", (i) => Math.floor(i / 2) * 42)
        .attr("width", 38)
        .attr("height", 38)
        .attr("fill", C.peach)
        .attr("stroke", C.ink)
        .attr("stroke-width", 2);
      mb.append("text").attr("class", "viz-text").attr("x", 40).attr("y", 106).attr("text-anchor", "middle").style("font-size", "12px").text(`micro-batch ${k + 1}`);
      g.append("path").attr("d", `M${x0},258 V300`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow);
      const gc = g.append("g").attr("transform", `translate(${x0},326)`);
      const circ = gc.append("circle").attr("r", 22).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
      gc.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").attr("y", 5).style("font-size", "14px").text(`g${k + 1}`);
      g.append("path").attr("d", `M${x0},350 C${x0},390 320,380 320,400`).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", arrow);
      return { sq, circ };
    });
    const sum = g.append("g").attr("transform", "translate(320,430)");
    const sumC = sum.append("circle").attr("r", 26).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 3);
    sum.append("text").attr("text-anchor", "middle").attr("y", 9).style("font", "900 26px var(--font-heavy)").style("fill", C.ink).text("Σ");
    g.append("path").attr("d", "M348,430 H438").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", arrow);
    const stepB = g.append("g").attr("transform", "translate(444,404)");
    const stepR = stepB.append("rect").attr("width", 200).attr("height", 52).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
    stepB.append("text").attr("class", "viz-label").attr("x", 100).attr("y", 31).attr("text-anchor", "middle").text("1 optimizer step");
    lines(g.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 520).style("font-size", "14px"), ["Effective batch = 4 × micro-batch, at the memory cost of one.", "Larger effective batches give more stable updates."], 20);
    enter[4] = () => {
      mbs.forEach(({ sq, circ }, k) => {
        sq.interrupt().attr("fill", C.peach).transition().delay(k * 380 * dur).duration(250 * dur).attr("fill", C.orange);
        circ.interrupt().attr("fill", C.white).transition().delay((k * 380 + 200) * dur).duration(250 * dur).attr("fill", C.magenta);
      });
      sumC.interrupt().attr("fill", C.white).transition().delay(1700 * dur).duration(300 * dur).attr("fill", C.banana);
      stepR.interrupt().attr("fill", C.white).transition().delay(2000 * dur).duration(300 * dur).attr("fill", C.mint);
    };
  }

  /* ---- 5. epochs / overfitting ---- */
  {
    const g = panels[5];
    const x = d3.scaleLinear().domain([0, 6]).range([90, 650]);
    const y = d3.scaleLinear().domain([0, 1.2]).range([470, 130]);
    g.append("g").attr("class", "axis").attr("transform", "translate(0,470)").call(d3.axisBottom(x).ticks(6));
    g.append("g").attr("class", "axis").attr("transform", "translate(90,0)").call(d3.axisLeft(y).ticks(0));
    g.append("text").attr("class", "viz-label").attr("x", 370).attr("y", 508).attr("text-anchor", "middle").text("epochs");
    g.append("text").attr("class", "viz-label").attr("x", 90).attr("y", 112).text("loss (illustrative)");
    const tr = d3.range(0, 6.01, 0.1).map((e) => [e, 0.15 + 0.85 * Math.exp(-e / 1.1)]);
    const va = d3.range(0, 6.01, 0.1).map((e) => [e, 0.42 + 0.62 * Math.exp(-e / 0.9) + 0.045 * Math.max(0, e - 2.2) ** 1.5]);
    const best = va.reduce((a, b) => (b[1] < a[1] ? b : a));
    g.append("rect").attr("x", x(best[0])).attr("y", 130).attr("width", x(6) - x(best[0])).attr("height", 340).attr("fill", C.salmon).attr("opacity", 0.18);
    g.append("text").attr("class", "viz-label").attr("x", x(4.6)).attr("y", 152).attr("text-anchor", "middle").style("fill", C.rose).text("overfitting");
    const line = d3.line().x((d) => x(d[0])).y((d) => y(d[1])).curve(d3.curveMonotoneX);
    const pTr = g.append("path").attr("d", line(tr)).attr("fill", "none").attr("stroke", C.sky).attr("stroke-width", 4);
    const pVa = g.append("path").attr("d", line(va)).attr("fill", "none").attr("stroke", C.coral).attr("stroke-width", 4);
    g.append("text").attr("class", "viz-label halo").attr("x", x(5.9)).attr("y", y(tr[59][1]) + 22).attr("text-anchor", "end").style("fill", C.ink).text("training loss");
    g.append("text").attr("class", "viz-label halo").attr("x", x(5.9)).attr("y", y(va[59][1]) - 12).attr("text-anchor", "end").style("fill", C.ink).text("validation loss");
    g.append("line").attr("x1", x(best[0])).attr("x2", x(best[0])).attr("y1", 170).attr("y2", 470).attr("stroke", C.ink).attr("stroke-width", 2).attr("stroke-dasharray", "6 4");
    const stop = g.append("g").attr("transform", `translate(${x(best[0])},${y(best[1])})`);
    stop.append("circle").attr("r", 8).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 2.5);
    stop.append("text").attr("class", "viz-label halo").attr("x", 0).attr("y", -18).attr("text-anchor", "middle").text("stop here");
    g.append("text").attr("class", "viz-text").attr("x", 370).attr("y", 548).attr("text-anchor", "middle").style("font-size", "13px").text("1–3 epochs for larger datasets; more for small ones.");
    enter[5] = () => {
      [pTr, pVa].forEach((p, i) => {
        const L = p.node().getTotalLength();
        p.interrupt().attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().delay(i * 300 * dur).duration(1100 * dur).attr("stroke-dashoffset", 0);
      });
      stop.style("opacity", 0).transition().delay(1300 * dur).duration(300 * dur).style("opacity", 1);
    };
  }

  /* ---- 6. prompt loss weight ---- */
  {
    const g = panels[6];
    const rows = [
      { label: "prompt tokens", y: 260, toks: ["<user>", "Summarise", " this", " ticket:", " card", " charged", " twice", "</user>"], prompt: true },
      { label: "response tokens", y: 430, toks: ["<assistant>", "Billing", ":", " double", " charge", ".", "</assistant>"], prompt: false },
    ];
    const chipsAll = [];
    rows.forEach((r) => {
      g.append("text").attr("class", "viz-label").attr("x", 30).attr("y", r.y - 112).text(r.label);
      let x0 = 30;
      r.toks.forEach((t) => {
        const w = t.length * 7.6 + 12;
        const c = g.append("g").attr("transform", `translate(${x0},${r.y})`);
        c.append("rect").attr("width", w).attr("height", 30).attr("fill", r.prompt ? C.peach : C.banana).attr("stroke", C.ink).attr("stroke-width", 1.8);
        c.append("text").attr("class", "viz-mono").attr("x", w / 2).attr("y", 20).attr("text-anchor", "middle").style("font-size", "12.5px").text(t.replace(/^ /, "·"));
        const bar = g.append("rect").attr("x", x0 + 3).attr("width", w - 6).attr("fill", r.prompt ? C.stone : C.orange).attr("stroke", C.ink).attr("stroke-width", 1.5);
        chipsAll.push({ bar, y: r.y, prompt: r.prompt });
        x0 += w + 5;
      });
    });
    const capt = g.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 520).style("font-size", "15px").style("font-weight", 700);
    const capt2 = g.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 544).style("font-size", "13px");
    g.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 112).style("font-size", "12px").text("bar height = how much each token's loss counts");
    const setW = (wPrompt, t) =>
      chipsAll.forEach(({ bar, y, prompt }) => {
        const h = (prompt ? wPrompt : 1) * 70;
        bar.transition("w").duration(t).attr("y", y - 8 - Math.max(h, 2)).attr("height", Math.max(h, 2));
      });
    let tok = 0;
    enter[6] = () => {
      const my = ++tok;
      setW(1, 0);
      capt.text("Before: every token counts equally.");
      capt2.text("The model also learns to write the user's questions.");
      setTimeout(() => {
        if (my !== tok) return;
        setW(0, 700 * dur);
        capt.text("Prompt masked: loss only on the response.");
        capt2.text("The model learns to answer, not to repeat questions. (Down-weighting is the softer option.)");
      }, 1200 * dur);
    };
  }

  /* ---- 7. evaluate against the baseline ---- */
  {
    const g = panels[7];
    const groups = [
      { name: "your task", base: 58, ft: 81 },
      { name: "general capabilities", base: 74, ft: 66 },
    ];
    const x0 = d3.scaleBand().domain(groups.map((d) => d.name)).range([90, 650]).padding(0.25);
    const x1 = d3.scaleBand().domain(["base", "ft"]).range([0, x0.bandwidth()]).padding(0.12);
    const y = d3.scaleLinear().domain([0, 100]).range([470, 178]);
    g.append("g").attr("class", "axis").attr("transform", "translate(90,0)").call(d3.axisLeft(y).ticks(5));
    g.append("line").attr("x1", 90).attr("x2", 650).attr("y1", 470).attr("y2", 470).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("text").attr("class", "viz-label").attr("x", 90).attr("y", 118).text("score on the same eval set (illustrative)");
    const bars = [];
    groups.forEach((gr) => {
      const gx = x0(gr.name);
      ["base", "ft"].forEach((k) => {
        const b = g.append("rect").attr("x", gx + x1(k)).attr("width", x1.bandwidth()).attr("y", 470).attr("height", 0).attr("fill", k === "base" ? C.stone : C.orange).attr("stroke", C.ink).attr("stroke-width", 2);
        const t = g.append("text").attr("class", "viz-mono").attr("x", gx + x1(k) + x1.bandwidth() / 2).attr("y", y(gr[k]) - 8).attr("text-anchor", "middle").style("font-size", "14px").style("font-weight", 600).text(gr[k]).style("opacity", 0);
        bars.push({ b, t, v: gr[k] });
      });
      g.append("text").attr("class", "viz-label").attr("x", gx + x0.bandwidth() / 2).attr("y", 496).attr("text-anchor", "middle").text(gr.name);
      const d = gr.ft - gr.base;
      g.append("text")
        .attr("class", "delta viz-label")
        .attr("x", gx + x0.bandwidth() / 2)
        .attr("y", 528)
        .attr("text-anchor", "middle")
        .style("fill", d > 0 ? C.good : C.rose)
        .style("font-size", "14px")
        .text(d > 0 ? `+${d} ✓` : `−${-d}: regression ✗`)
        .style("opacity", 0);
    });
    const lg = g.append("g").attr("transform", "translate(90,148)");
    [
      ["prompted base (baseline)", C.stone],
      ["finetuned", C.orange],
    ].forEach(([t, c], i) => {
      lg.append("rect").attr("x", i * 170).attr("y", -10).attr("width", 13).attr("height", 13).attr("fill", c).attr("stroke", C.ink).attr("stroke-width", 1.5);
      lg.append("text").attr("class", "viz-text").attr("x", i * 170 + 19).attr("y", 1).style("font-size", "12px").text(t);
    });
    enter[7] = () => {
      bars.forEach(({ b, t, v }, i) => {
        b.interrupt().attr("y", 470).attr("height", 0).transition().delay(i * 160 * dur).duration(600 * dur).attr("y", y(v)).attr("height", 470 - y(v));
        t.style("opacity", 0).transition().delay((i * 160 + 600) * dur).duration(200 * dur).style("opacity", 1);
      });
      g.selectAll(".delta").style("opacity", 0).transition().delay(1300 * dur).duration(400 * dur).style("opacity", 1);
    };
  }

  function go(step) {
    const st = STAGE_OF[step];
    tracker.select("rect").transition().duration(300).attr("fill", (d, i) => (i === st ? C.banana : i < st ? C.peach : C.white));
    tracker.select("rect").attr("stroke-width", (d, i) => (i === st ? 3.5 : 2));
    panels.forEach((p, i) => p.interrupt("show").transition("show").duration(400).style("opacity", i === step ? 1 : 0));
    enter[step]?.();
  }

  scrolly(document.querySelector("#ft-tactics-scrolly"), { onStep: go });
}
