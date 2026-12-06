// Where do labels come from? Supervised (a person), unsupervised (nobody),
// self-supervised (the data itself), each animated on illustrative data.
import { d3, svgIn, C, buttons, rng, whileVisible, reducedMotion } from "../shared/js/viz.js";

const W = 760;
const H = 380;

const EMAILS = [
  ["WIN a free cruise!!! Claim now", true],
  ["Lunch at 1 tomorrow?", false],
  ["Your invoice #4411 is attached", false],
  ["You've been selected for a prize", true],
  ["Notes from Monday's standup", false],
  ["Cheap meds, no prescription", true],
];
const SENT = ["Customers", "can", "cancel", "their", "plan", "anytime"];

export function mountLabels() {
  const svg = svgIn("#labels-viz", W, H, { label: "Where training labels come from in supervised, unsupervised and self-supervised learning" });
  const scenes = {};

  /* ---------- shared right-hand card: who labels? ---------- */
  const card = svg.append("g").attr("transform", "translate(548,24)");
  card.append("rect").attr("width", 192).attr("height", 300).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 3);
  card.append("text").attr("class", "viz-label").attr("x", 96).attr("y", 30).attr("text-anchor", "middle").text("labelled by");
  const icon = card.append("g").attr("transform", "translate(96,110)");
  const who = card.append("text").attr("class", "viz-label").attr("x", 96).attr("y", 192).attr("text-anchor", "middle").style("font-size", "15px");
  const stat1 = card.append("text").attr("class", "viz-mono").attr("x", 96).attr("y", 232).attr("text-anchor", "middle").style("font-size", "13px");
  const stat2 = card.append("text").attr("class", "viz-text").attr("x", 96).attr("y", 256).attr("text-anchor", "middle").style("font-size", "12px");
  const stat3 = card.append("text").attr("class", "viz-text").attr("x", 96).attr("y", 274).attr("text-anchor", "middle").style("font-size", "12px");
  const footer = svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 362).style("font-size", "14px").style("font-weight", 600);

  function drawIcon(kind) {
    icon.selectAll("*").remove();
    if (kind === "human") {
      icon.append("circle").attr("cy", -26).attr("r", 18).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2.5);
      icon.append("path").attr("d", "M-34,40 C-34,-6 34,-6 34,40Z").attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2.5);
      icon.append("text").attr("x", 30).attr("y", -10).style("font-size", "26px").text("✎");
    } else if (kind === "none") {
      icon.append("circle").attr("r", 38).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 3).attr("stroke-dasharray", "6 5");
      icon.append("line").attr("x1", -27).attr("y1", 27).attr("x2", 27).attr("y2", -27).attr("stroke", C.rose).attr("stroke-width", 4);
    } else {
      icon.append("rect").attr("x", -30).attr("y", -40).attr("width", 60).attr("height", 76).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
      [-24, -12, 0, 12].forEach((y, i) =>
        icon.append("rect").attr("x", -20).attr("y", y).attr("width", i === 2 ? 26 : 40).attr("height", 6).attr("fill", i === 2 ? C.banana : C.stone)
      );
      icon.append("path").attr("d", "M36,-6 C 58,-6 58,22 36,22").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
      icon.append("path").attr("d", "M40,16 L34,22 L40,28").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
    }
  }

  /* ---------- supervised: a person labels each email ---------- */
  {
    const g = svg.append("g").style("opacity", 0);
    g.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 40).text("inbox");
    g.append("text").attr("class", "viz-label").attr("x", 372).attr("y", 40).text("label");
    const rows = g
      .selectAll("g.row")
      .data(EMAILS)
      .join("g")
      .attr("class", "row")
      .attr("transform", (d, i) => `translate(20,${58 + i * 46})`);
    rows.append("rect").attr("width", 338).attr("height", 36).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    rows.append("path").attr("d", "M10,10h22v16h-22z M10,10l11,9l11,-9").attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.6);
    rows.append("text").attr("class", "viz-text").attr("x", 42).attr("y", 23).style("font-size", "13px").text((d) => d[0]);
    const tags = rows.append("g").attr("transform", "translate(352,0)").style("opacity", 0);
    tags.append("rect").attr("width", 102).attr("height", 36).attr("fill", (d) => (d[1] ? C.salmon : C.mint)).attr("stroke", C.ink).attr("stroke-width", 2);
    tags.append("text").attr("class", "viz-label").attr("x", 51).attr("y", 23).attr("text-anchor", "middle").style("font-size", "11.5px").text((d) => (d[1] ? "spam" : "not spam"));
    const pen = g.append("text").attr("x", 470).attr("y", 82).style("font-size", "22px").text("✎").style("opacity", 0);
    let k = 0;
    let timer = null;
    const show = (n) => {
      tags.transition("tag").duration(250).style("opacity", (d, i) => (i < n ? 1 : 0));
      pen.transition("pen").duration(350).attr("y", 82 + Math.min(n, EMAILS.length - 1) * 46).style("opacity", n < EMAILS.length ? 1 : 0);
      stat1.text(`labels written: ${n} / ${EMAILS.length}`);
    };
    scenes.sup = {
      g,
      enter() {
        drawIcon("human");
        who.text("a person");
        stat2.text("one human decision");
        stat3.text("per example");
        footer.text("Supervised: accurate labels, but each one costs a person's time.");
        k = 0;
        show(reducedMotion ? EMAILS.length : 0);
      },
      start() {
        if (reducedMotion) return;
        clearInterval(timer);
        timer = setInterval(() => {
          k = k >= EMAILS.length + 2 ? 0 : k + 1;
          show(Math.min(k, EMAILS.length));
        }, 900);
      },
      stop() {
        clearInterval(timer);
      },
    };
  }

  /* ---------- unsupervised: k-means finds groups ---------- */
  {
    const g = svg.append("g").style("opacity", 0);
    const x = d3.scaleLinear().domain([0, 10]).range([60, 500]);
    const y = d3.scaleLinear().domain([0, 10]).range([316, 50]);
    g.append("g").attr("class", "axis").attr("transform", "translate(0,316)").call(d3.axisBottom(x).ticks(0).tickSize(0));
    g.append("g").attr("class", "axis").attr("transform", "translate(60,0)").call(d3.axisLeft(y).ticks(0).tickSize(0));
    g.append("text").attr("class", "viz-text").attr("x", 500).attr("y", 334).attr("text-anchor", "end").style("font-size", "12px").text("visits per month →");
    g.append("text").attr("class", "viz-text").attr("transform", "translate(48,50) rotate(-90)").attr("text-anchor", "end").style("font-size", "12px").text("spend per visit →");
    g.append("text").attr("class", "viz-label").attr("x", 72).attr("y", 40).text("customers");
    const r = rng(7);
    const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
    const centres = [[2.2, 7.2], [7.4, 7.6], [5.6, 2.4]];
    const pts = d3.range(42).map((i) => {
      const c = centres[i % 3];
      return { x: Math.max(0.4, Math.min(9.6, c[0] + gauss() * 0.95)), y: Math.max(0.4, Math.min(9.6, c[1] + gauss() * 0.95)), k: -1 };
    });
    const COLS = [C.magenta, C.sky, C.orange];
    const dots = g
      .selectAll("circle.pt")
      .data(pts)
      .join("circle")
      .attr("class", "pt")
      .attr("cx", (d) => x(d.x))
      .attr("cy", (d) => y(d.y))
      .attr("r", 6.5)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.5);
    const cents = g.append("g");
    const INIT = [[4.5, 5.2], [5.2, 4.6], [4.8, 4.2]];
    let mu = INIT.map((c) => [...c]);
    let iter = 0;
    let timer = null;

    function paint(dur) {
      dots.transition("km").duration(dur).attr("fill", (d) => (d.k < 0 ? C.stone : COLS[d.k]));
      const cs = cents.selectAll("g.c").data(mu).join((e) => {
        const cg = e.append("g").attr("class", "c");
        cg.append("path").attr("d", d3.symbol(d3.symbolCross, 260)()).attr("stroke", C.ink).attr("stroke-width", 2);
        return cg;
      });
      cs.select("path").attr("fill", (d, i) => COLS[i]);
      cs.style("opacity", iter > 0 ? 1 : 0).transition("km").duration(dur).attr("transform", (d) => `translate(${x(d[0])},${y(d[1])})`);
      stat1.text(iter ? `k-means step ${iter}` : "no labels at all");
      stat2.text(iter ? "groups found: 3" : "the algorithm looks");
      stat3.text(iter ? "(names are up to you)" : "for structure");
    }
    function stepKmeans() {
      pts.forEach((p) => {
        p.k = d3.minIndex(mu, (m) => (m[0] - p.x) ** 2 + (m[1] - p.y) ** 2);
      });
      mu = mu.map((m, i) => {
        const mine = pts.filter((p) => p.k === i);
        return mine.length ? [d3.mean(mine, (p) => p.x), d3.mean(mine, (p) => p.y)] : m;
      });
      iter++;
    }
    function reset() {
      pts.forEach((p) => (p.k = -1));
      mu = INIT.map((c) => [...c]);
      iter = 0;
    }
    scenes.unsup = {
      g,
      enter() {
        drawIcon("none");
        who.text("nobody");
        footer.text("Unsupervised: no labels; the algorithm finds structure (here, three customer groups).");
        reset();
        if (reducedMotion) for (let i = 0; i < 6; i++) stepKmeans();
        paint(0);
      },
      start() {
        if (reducedMotion) return;
        clearInterval(timer);
        timer = setInterval(() => {
          if (iter >= 6) {
            reset();
          } else stepKmeans();
          paint(600);
        }, 1100);
      },
      stop() {
        clearInterval(timer);
      },
    };
  }

  /* ---------- self-supervised: labels from the text itself ---------- */
  {
    const g = svg.append("g").style("opacity", 0);
    const cw = (t) => Math.max(26, t.length * 8.4 + 16);
    const gap = 6;
    const total = d3.sum(SENT, cw) + gap * (SENT.length - 1);
    let x0 = 20 + (500 - total) / 2;
    const pos = SENT.map((t) => {
      const p = { t, x: x0, w: cw(t) };
      x0 += p.w + gap;
      return p;
    });
    const row = (y, title, sub) => {
      g.append("text").attr("class", "viz-label").attr("x", 20).attr("y", y - 44).text(title);
      g.append("text").attr("class", "viz-text").attr("x", 20).attr("y", y - 28).style("font-size", "12px").attr("opacity", 0.75).text(sub);
      const chips = g
        .append("g")
        .selectAll("g")
        .data(pos)
        .join("g")
        .attr("transform", (d) => `translate(${d.x},${y})`);
      chips.append("rect").attr("y", -17).attr("height", 34).attr("width", (d) => d.w).attr("rx", 3).attr("stroke", C.ink).attr("stroke-width", 2).attr("fill", C.white);
      chips.append("text").attr("class", "viz-mono").attr("x", (d) => d.w / 2).attr("y", 5).attr("text-anchor", "middle").style("font-size", "14px").text((d) => d.t);
      const ex = g.append("text").attr("class", "viz-text").attr("x", 20).attr("y", y + 42).style("font-size", "13.5px");
      return { chips, ex };
    };
    const A = row(116, "next word", "label = the word that comes next (autoregressive)");
    const B = row(262, "masked word", "label = the word that was hidden (masked)");
    let t = 0;
    let timer = null;
    function frame() {
      const a = (t % (SENT.length - 1)) + 1; // next-word target 1..n-1
      const b = t % SENT.length; // masked target 0..n-1
      A.chips.select("rect").transition("ss").duration(260).attr("fill", (d, i) => (i < a ? C.peach : i === a ? C.banana : C.white)).attr("opacity", (d, i) => (i > a ? 0.4 : 1));
      A.ex.html(`“${SENT.slice(0, a).join(" ")}” → label <tspan font-weight="700" fill="${C.rose}">“${SENT[a]}”</tspan>`);
      B.chips.select("rect").transition("ss").duration(260).attr("fill", (d, i) => (i === b ? C.banana : C.peach));
      B.chips.select("text").text((d, i) => (i === b ? "[MASK]" : d.t)).style("font-size", (d, i) => (i === b && d.t.length < 6 ? "10px" : "14px"));
      B.ex.html(`“${SENT.map((w, i) => (i === b ? "[MASK]" : w)).join(" ")}” → label <tspan font-weight="700" fill="${C.rose}">“${SENT[b]}”</tspan>`);
      t++;
    }
    scenes.self = {
      g,
      enter() {
        drawIcon("self");
        who.text("the data itself");
        stat1.text(`${SENT.length - 1 + SENT.length} labels, 1 sentence`);
        stat2.text("cost per label: zero");
        stat3.text("every sentence works");
        footer.text("Self-supervised: labels derived from the input, so they're free and unlimited.");
        t = 2;
        frame();
      },
      start() {
        if (reducedMotion) return;
        clearInterval(timer);
        timer = setInterval(frame, 1300);
      },
      stop() {
        clearInterval(timer);
      },
    };
  }

  /* ---------- mode switching ---------- */
  let mode = "sup";
  let visible = false;
  function setMode(m) {
    scenes[mode].stop();
    Object.entries(scenes).forEach(([k, s]) => s.g.interrupt("vis").transition("vis").duration(350).style("opacity", k === m ? 1 : 0));
    mode = m;
    scenes[m].enter();
    if (visible) scenes[m].start();
  }
  buttons(document.querySelector("#labels-controls"), {
    options: [
      { label: "Supervised", value: "sup" },
      { label: "Unsupervised", value: "unsup" },
      { label: "Self-supervised", value: "self" },
    ],
    value: mode,
    onChange: setMode,
  });
  scenes.sup.g.style("opacity", 1);
  scenes.sup.enter();
  whileVisible(
    svg.node(),
    () => {
      visible = true;
      scenes[mode].start();
    },
    () => {
      visible = false;
      scenes[mode].stop();
    }
  );
}
