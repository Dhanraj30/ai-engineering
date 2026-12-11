// Hero: an image, a video, an audio clip and a text question each pass through
// their own encoder, and their tokens join one shared sequence that feeds a
// single model. Token counts are illustrative (a few squares per modality).
import { d3, svgIn, C, whileVisible, reducedMotion, rng } from "../shared/js/viz.js";
import { MOD, arrows, drawScene, wrap, makeRunner, quiet } from "./util.js";

const W = 1000;
const H = 420;
const CARD_X = 20;
const CARD_W = 190;
const ENC_X = 250;
const ENC_W = 150;
const TOK_X = 440;
const TOK_W = 13;
const TOK_GAP = 3;
const TOK_Y = 196;
const TOK_H = 26;

const SOURCES = [
  { id: "image", y: 62, enc: ["vision encoder"], n: 6 },
  { id: "video", y: 158, enc: ["frame sampler", "+ vision encoder"], n: 6 },
  { id: "audio", y: 254, enc: ["audio encoder"], n: 5 },
  { id: "text", y: 350, enc: ["tokenizer"], n: 5 },
];
const ANSWER = "The sun sets behind the hills while the narrator describes the view.";

export function mountHero(sel) {
  const svg = svgIn(sel, W, H);
  const url = arrows(svg, "mm-hero", { ink: C.ink, hl: C.orange }, 6);

  // token slots, left to right in source order
  const tokens = [];
  let k = 0;
  for (const s of SOURCES) {
    s.first = k;
    for (let i = 0; i < s.n; i++) tokens.push({ src: s, i, slot: k++ });
  }
  const slotX = (slot) => TOK_X + slot * (TOK_W + TOK_GAP);
  const stripEnd = slotX(tokens.length) - TOK_GAP;

  /* ---- connectors (encoder → its stretch of the strip) ---- */
  svg
    .append("g")
    .selectAll("path")
    .data(SOURCES)
    .join("path")
    .attr("d", (s) => {
      const x0 = ENC_X + ENC_W + 2;
      const x1 = slotX(s.first) + (s.n * (TOK_W + TOK_GAP)) / 2;
      const y1 = s.y < TOK_Y ? TOK_Y - 4 : TOK_Y + TOK_H + 4;
      return `M${x0},${s.y} C${x0 + 40},${s.y} ${x1},${(s.y + y1) / 2} ${x1},${y1}`;
    })
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5)
    .attr("stroke-dasharray", "4 4")
    .attr("opacity", 0.35);

  /* ---- source cards ---- */
  const cards = svg
    .append("g")
    .selectAll("g")
    .data(SOURCES)
    .join("g")
    .attr("transform", (s) => `translate(${CARD_X},${s.y - 38})`);
  cards.append("rect").attr("class", "card").attr("width", CARD_W).attr("height", 76).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  cards.append("rect").attr("width", 8).attr("height", 76).attr("fill", (s) => MOD[s.id].fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
  cards
    .append("text")
    .attr("class", "viz-label")
    .attr("x", 18)
    .attr("y", 18)
    .style("font-size", "11px")
    .text((s) => MOD[s.id].label);

  cards.each(function (s) {
    const g = d3.select(this);
    if (s.id === "image") {
      drawScene(g, { x: 18, y: 25, size: 44, stroke: 1.5, clipId: "mm-hero-img" });
      g.append("text").attr("class", "viz-text").attr("x", 72).attr("y", 46).style("font-size", "12px").text("a photo of");
      g.append("text").attr("class", "viz-text").attr("x", 72).attr("y", 62).style("font-size", "12px").text("the valley");
    } else if (s.id === "video") {
      [0.24, 0.42, 0.6].forEach((sy, i) => drawScene(g, { x: 18 + i * 50, y: 25, size: 44, sunY: sy, stroke: 1.5, clipId: `mm-hero-vid${i}` }));
      g.append("text").attr("class", "viz-text").attr("x", 170).attr("y", 52).style("font-size", "14px").text("…");
    } else if (s.id === "audio") {
      const r = rng(7);
      const pts = d3.range(0, 161, 2).map((x) => {
        const env = Math.max(0, Math.sin((x / 160) * Math.PI * 3)) ** 0.6;
        return [18 + x, 48 + (r() - 0.5) * 34 * env];
      });
      g.append("line").attr("x1", 18).attr("x2", 178).attr("y1", 48).attr("y2", 48).attr("stroke", C.ink).attr("opacity", 0.25);
      g.append("path").attr("d", d3.line()(pts)).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.5);
    } else {
      g.append("text").attr("class", "viz-mono").attr("x", 18).attr("y", 44).style("font-size", "13px").text("What happens in");
      g.append("text").attr("class", "viz-mono").attr("x", 18).attr("y", 62).style("font-size", "13px").text("this clip?");
    }
  });

  /* ---- encoders ---- */
  svg
    .append("g")
    .selectAll("path")
    .data(SOURCES)
    .join("path")
    .attr("d", (s) => `M${CARD_X + CARD_W + 3},${s.y} H${ENC_X - 4}`)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("marker-end", url("ink"));
  const encs = svg
    .append("g")
    .selectAll("g")
    .data(SOURCES)
    .join("g")
    .attr("transform", (s) => `translate(${ENC_X},${s.y - 23})`);
  encs.append("rect").attr("width", ENC_W).attr("height", 46).attr("rx", 3).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2.5);
  encs.each(function (s) {
    const t = d3.select(this).append("text").attr("class", "viz-label").attr("text-anchor", "middle").style("font-size", "11px");
    s.enc.forEach((line, i) =>
      t
        .append("tspan")
        .attr("x", ENC_W / 2)
        .attr("y", s.enc.length === 1 ? 27 : 20 + i * 15)
        .text(line)
    );
  });

  /* ---- shared sequence ---- */
  svg.append("text").attr("class", "viz-label halo").attr("x", TOK_X).attr("y", TOK_Y - 14).style("font-size", "12px").text("one shared token sequence");
  svg
    .append("rect")
    .attr("x", TOK_X - 6)
    .attr("y", TOK_Y - 5)
    .attr("width", stripEnd - TOK_X + 12)
    .attr("height", TOK_H + 10)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5)
    .attr("stroke-dasharray", "3 4")
    .attr("opacity", 0.5);
  const legend = svg.append("g").attr("transform", `translate(${TOK_X},${TOK_Y + TOK_H + 30})`);
  ["image", "video", "audio", "text"].forEach((id, i) => {
    const g = legend.append("g").attr("transform", `translate(${i * 88},0)`);
    g.append("rect").attr("width", 12).attr("height", 12).attr("y", -10).attr("fill", MOD[id].fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
    g.append("text").attr("class", "viz-text halo").attr("x", 17).style("font-size", "12px").text(MOD[id].label);
  });

  /* ---- model + answer ---- */
  const MX = 822;
  const MY = 128;
  const MW = 158;
  const MH = 164;
  svg.append("path").attr("d", `M${stripEnd + 10},${TOK_Y + TOK_H / 2} H${MX - 4}`).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", url("ink"));
  const model = svg.append("rect").attr("x", MX).attr("y", MY).attr("width", MW).attr("height", MH).attr("rx", 3).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 3);
  const layers = svg
    .append("g")
    .selectAll("rect")
    .data(d3.range(4))
    .join("rect")
    .attr("x", MX + 16)
    .attr("y", (i) => MY + 62 + i * 22)
    .attr("width", MW - 32)
    .attr("height", 14)
    .attr("rx", 2)
    .attr("fill", C.white)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5)
    .attr("opacity", 0.6);
  svg.append("text").attr("class", "viz-label").attr("x", MX + MW / 2).attr("y", MY + 26).attr("text-anchor", "middle").style("font-size", "13px").text("multimodal");
  svg.append("text").attr("class", "viz-label").attr("x", MX + MW / 2).attr("y", MY + 44).attr("text-anchor", "middle").style("font-size", "13px").text("model");

  svg.append("path").attr("d", `M${MX + MW / 2},${MY + MH + 2} V${MY + MH + 16}`).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", url("ink"));
  const ansRect = svg.append("rect").attr("x", MX - 10).attr("y", 312).attr("width", MW + 20).attr("height", 92).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const ansT = svg.append("text").attr("class", "viz-text").attr("x", MX).attr("y", 334).style("font-size", "13.5px").style("font-weight", 600);
  wrap(ANSWER, 21).forEach((l, i) => ansT.append("tspan").attr("x", MX).attr("dy", i ? 18 : 0).text(l));

  /* ---- tokens ---- */
  const tok = svg
    .append("g")
    .selectAll("rect")
    .data(tokens)
    .join("rect")
    .attr("width", TOK_W)
    .attr("height", TOK_H)
    .attr("rx", 2)
    .attr("fill", (d) => MOD[d.src.id].fill)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5);
  const home = (d) => `translate(${slotX(d.slot)},${TOK_Y})`;
  const start = (d) => `translate(${ENC_X + ENC_W - TOK_W - 6},${d.src.y - TOK_H / 2})`;

  function finalFrame() {
    tok.attr("transform", home).attr("opacity", 1);
    ansT.attr("opacity", 1);
    ansRect.attr("fill", C.banana);
    model.attr("stroke", C.ink);
  }

  if (reducedMotion) {
    finalFrame();
    return;
  }

  const runner = makeRunner();
  const highlight = (id) => {
    cards.select("rect.card").attr("stroke", (s) => (s.id === id ? C.orange : C.ink)).attr("stroke-width", (s) => (s.id === id ? 4 : 2.5));
    encs.select("rect").attr("stroke", (s) => (s.id === id ? C.orange : C.ink)).attr("stroke-width", (s) => (s.id === id ? 4 : 2.5));
  };

  async function cycle(id) {
    tok.interrupt("fly").attr("transform", start).attr("opacity", 0);
    ansT.attr("opacity", 0);
    ansRect.attr("fill", C.white);
    model.attr("stroke", C.ink).attr("stroke-width", 3);
    layers.attr("fill", C.white);
    await runner.wait(500, id);
    for (const s of SOURCES) {
      runner.check(id);
      highlight(s.id);
      await runner.wait(350, id);
      tok
        .filter((d) => d.src === s)
        .attr("opacity", 1)
        .transition("fly")
        .delay((d) => d.i * 90)
        .duration(700)
        .ease(d3.easeCubicInOut)
        .attr("transform", home);
      await runner.wait(700 + s.n * 90, id);
    }
    highlight(null);
    model.attr("stroke", C.orange).attr("stroke-width", 4);
    for (let i = 3; i >= 0; i--) {
      layers.filter((j) => j === i).attr("fill", C.banana);
      await runner.wait(220, id);
    }
    ansRect.attr("fill", C.banana);
    ansT.transition("fly").duration(500).attr("opacity", 1);
    await runner.wait(3200, id);
  }

  async function loop(id) {
    try {
      for (;;) await cycle(id);
    } catch (e) {
      quiet(e);
    }
  }

  finalFrame();
  whileVisible(
    svg.node(),
    () => loop(runner.next()),
    () => {
      runner.next();
      tok.interrupt("fly");
      ansT.interrupt("fly");
      highlight(null);
      finalFrame();
    }
  );
}
