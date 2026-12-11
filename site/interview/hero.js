// Hero: a deck of question cards. The top card is read, flipped to its answer,
// then sorted onto the "review again" or "knew it" pile, exactly the loop the
// flashcard widget below runs.
import { d3, svgIn, C, whileVisible, reducedMotion, sleep } from "../shared/js/viz.js";
import { TOPICS } from "./questions.js";
import { SHORT } from "./deck.js";

const TONES = { F1: C.peach, F2: C.banana, F3: C.magenta, F4: C.cyan, F5: C.orange, F6: C.pink, F7: C.mint, F8: C.salmon, F9: C.mist, F10: C.coral };
const PICKS = [
  [9, "known"],
  [41, "known"],
  [22, "review"],
  [61, "known"],
  [75, "review"],
  [105, "known"],
  [92, "known"],
  [115, "review"],
];
const ALL = TOPICS.flatMap((t) => t.questions.map((q) => ({ ...q, topic: t.id })));
const CARDS = PICKS.map(([n, verdict]) => ({ ...ALL.find((q) => q.n === n), verdict }));

/** Greedy word wrap by character count (fixed viewBox, so no DOM measuring). */
function wrap(text, max) {
  const lines = [];
  let cur = "";
  for (const w of text.split(" ")) {
    if ((cur + " " + w).trim().length > max && cur) lines.push(cur), (cur = w);
    else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

const W = 1000;
const H = 400;
const CW = 340;
const CH = 214;
const STACK = { x: 500, y: 178 };
const PILES = { review: { x: 150, y: 196, label: "Review again", fill: C.salmon }, known: { x: 850, y: 196, label: "Knew it", fill: C.mint } };

export function mountHero(sel) {
  const svg = svgIn(sel, W, H);

  // ---- piles ----
  const counts = { review: 0, known: 0 };
  const pileG = {};
  const countText = {};
  for (const [k, p] of Object.entries(PILES)) {
    const g = svg.append("g").attr("transform", `translate(${p.x},${p.y})`);
    g.append("rect")
      .attr("x", -112)
      .attr("y", -72)
      .attr("width", 224)
      .attr("height", 144)
      .attr("fill", "rgba(255,255,255,0.55)")
      .attr("stroke", C.ink)
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "6 5");
    const tag = g.append("g").attr("transform", "translate(0,-94)");
    tag.append("rect").attr("x", -66).attr("y", -14).attr("width", 132).attr("height", 26).attr("fill", p.fill).attr("stroke", C.ink).attr("stroke-width", 2);
    tag.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 4).text(p.label);
    pileG[k] = svg.append("g");
    countText[k] = svg
      .append("text")
      .attr("class", "viz-label")
      .attr("x", p.x)
      .attr("y", p.y + 112)
      .attr("text-anchor", "middle")
      .style("font-size", "30px")
      .style("font-weight", 900)
      .text("0");
  }

  // ---- stack (cards waiting underneath) ----
  const under = svg.append("g");
  const underTones = ["F4", "F7", "F2", "F9"];
  underTones.forEach((t, i) => {
    const off = (underTones.length - i) * 7;
    const g = under.append("g").attr("transform", `translate(${STACK.x + off},${STACK.y + off})`);
    g.append("rect").attr("x", -CW / 2).attr("y", -CH / 2).attr("width", CW).attr("height", CH).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("rect").attr("x", -CW / 2).attr("y", -CH / 2).attr("width", CW).attr("height", 30).attr("fill", TONES[t]).attr("stroke", C.ink).attr("stroke-width", 2.5);
  });
  svg
    .append("text")
    .attr("class", "viz-label")
    .attr("x", STACK.x)
    .attr("y", 50)
    .attr("text-anchor", "middle")
    .text(`${TOPICS.reduce((n, t) => n + t.questions.length, 0)} questions · ${TOPICS.length} topics`);

  const topG = svg.append("g");

  // ---- keyboard legend ----
  const KEYS = [
    { id: "space", key: "Space", w: 76, label: "flip" },
    { id: "review", key: "R", w: 34, label: "review" },
    { id: "known", key: "K", w: 34, label: "knew it" },
  ];
  const keyG = svg.append("g").attr("transform", `translate(${STACK.x},${H - 28})`);
  let kx = -150;
  const keyRects = {};
  for (const k of KEYS) {
    const g = keyG.append("g").attr("transform", `translate(${kx},0)`);
    keyRects[k.id] = g
      .append("rect")
      .attr("y", -16)
      .attr("width", k.w)
      .attr("height", 28)
      .attr("fill", C.white)
      .attr("stroke", C.ink)
      .attr("stroke-width", 2);
    g.append("rect").attr("x", 3).attr("y", 12).attr("width", k.w - 3).attr("height", 3).attr("fill", C.ink);
    g.append("text").attr("class", "viz-mono").attr("x", k.w / 2).attr("y", 3).attr("text-anchor", "middle").style("font-size", "13px").style("font-weight", 600).text(k.key);
    g.append("text").attr("class", "viz-text").attr("x", k.w + 8).attr("y", 3).style("font-size", "13px").text(k.label);
    kx += k.w + 8 + k.label.length * 7.4 + 22;
  }
  function press(id) {
    keyRects[id]
      .interrupt()
      .attr("fill", C.orange)
      .transition()
      .delay(260)
      .duration(400)
      .attr("fill", C.white);
  }

  // ---- one card ----
  function drawCard(g, q) {
    const front = g.append("g").attr("class", "front");
    front.append("rect").attr("x", -CW / 2).attr("y", -CH / 2).attr("width", CW).attr("height", CH).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 3);
    front.append("rect").attr("x", -CW / 2).attr("y", -CH / 2).attr("width", CW).attr("height", 34).attr("fill", TONES[q.topic]).attr("stroke", C.ink).attr("stroke-width", 3);
    front.append("text").attr("class", "viz-label").attr("x", -CW / 2 + 14).attr("y", -CH / 2 + 22).text(`${q.topic} · ${SHORT[q.topic]}`);
    front.append("text").attr("class", "viz-mono").attr("x", CW / 2 - 14).attr("y", -CH / 2 + 22).attr("text-anchor", "end").style("font-weight", 600).text(`Q${q.n}`);
    const lines = wrap(q.q, 26).slice(0, 4);
    const y0 = 12 - ((lines.length - 1) * 26) / 2;
    lines.forEach((l, i) =>
      front
        .append("text")
        .attr("x", 0)
        .attr("y", y0 + i * 26)
        .attr("text-anchor", "middle")
        .style("font-family", "var(--font-heavy)")
        .style("font-weight", 900)
        .style("font-size", "19px")
        .attr("fill", C.ink)
        .text(l)
    );

    const back = g.append("g").attr("class", "back").style("display", "none");
    back.append("rect").attr("x", -CW / 2).attr("y", -CH / 2).attr("width", CW).attr("height", CH).attr("fill", C.paper).attr("stroke", C.ink).attr("stroke-width", 3);
    back.append("rect").attr("x", -CW / 2).attr("y", -CH / 2).attr("width", CW).attr("height", 34).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 3);
    back.append("text").attr("class", "viz-label").attr("x", -CW / 2 + 14).attr("y", -CH / 2 + 22).text("Answer");
    back.append("text").attr("class", "viz-mono").attr("x", CW / 2 - 14).attr("y", -CH / 2 + 22).attr("text-anchor", "end").style("font-weight", 600).text(`Q${q.n}`);
    wrap(q.a, 40)
      .slice(0, 3)
      .forEach((l, i) =>
        back
          .append("text")
          .attr("class", "viz-text")
          .attr("x", -CW / 2 + 16)
          .attr("y", -CH / 2 + 62 + i * 21)
          .style("font-size", "13.5px")
          .text(i === 2 ? `${l} …` : l)
      );
    // the rest of the answer, as ruled lines
    [0.92, 0.8, 0.86, 0.55].forEach((f, i) =>
      back
        .append("rect")
        .attr("x", -CW / 2 + 16)
        .attr("y", -CH / 2 + 122 + i * 18)
        .attr("width", (CW - 32) * f)
        .attr("height", 7)
        .attr("fill", C.stone)
    );
    const stamp = g.append("g").attr("class", "stamp").attr("opacity", 0).attr("transform", "translate(96,70) rotate(-8)");
    stamp.append("rect").attr("x", -62).attr("y", -16).attr("width", 124).attr("height", 30).attr("fill", PILES[q.verdict].fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
    stamp.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 5).text(PILES[q.verdict].label);
  }

  const at = (x, y, sx = 1, r = 0, s = 1) => `translate(${x},${y}) rotate(${r}) scale(${sx * s},${s})`;

  let running = false;
  let run = 0;
  let i = 0;

  async function play(id) {
    const alive = () => running && id === run;
    while (alive()) {
      const q = CARDS[i % CARDS.length];
      i++;
      const g = topG.append("g").attr("transform", at(STACK.x + 14, STACK.y + 14)).attr("opacity", 0);
      drawCard(g, q);
      g.transition().duration(450).ease(d3.easeCubicOut).attr("opacity", 1).attr("transform", at(STACK.x, STACK.y));
      await sleep(1700);
      if (!alive()) return;
      press("space");
      await sleep(180);
      g.transition().duration(200).ease(d3.easeCubicIn).attr("transform", at(STACK.x, STACK.y, 0.02));
      await sleep(210);
      g.select(".front").style("display", "none");
      g.select(".back").style("display", null);
      g.transition().duration(220).ease(d3.easeCubicOut).attr("transform", at(STACK.x, STACK.y));
      await sleep(1700);
      if (!alive()) return;
      press(q.verdict);
      g.select(".stamp").transition().duration(200).attr("opacity", 1);
      await sleep(520);
      if (!alive()) return;
      const p = PILES[q.verdict];
      const r = (Math.random() - 0.5) * 10;
      g.transition()
        .duration(650)
        .ease(d3.easeCubicInOut)
        .attr("transform", at(p.x + (Math.random() - 0.5) * 10, p.y + (Math.random() - 0.5) * 6, 1, r, 0.58));
      await sleep(660);
      if (!alive()) return;
      pileG[q.verdict].node().append(g.node());
      g.select(".stamp").attr("opacity", 0);
      counts[q.verdict]++;
      countText[q.verdict].text(counts[q.verdict]);
      // keep the piles light
      const kids = pileG[q.verdict].selectAll(":scope > g").nodes();
      if (kids.length > 4) kids[0].remove();
      if (i % CARDS.length === 0) {
        await sleep(900);
        for (const k of Object.keys(PILES)) {
          pileG[k].selectAll(":scope > g").transition().duration(400).attr("opacity", 0).remove();
          counts[k] = 0;
          countText[k].text(0);
        }
      }
      await sleep(250);
    }
  }

  if (reducedMotion) {
    // Static frame: two cards already sorted, the next question on top.
    const [a, b, c] = CARDS;
    for (const [q, k] of [
      [a, "known"],
      [b, "known"],
      [c, "review"],
    ]) {
      const g = pileG[k].append("g").attr("transform", at(PILES[k].x, PILES[k].y, 1, k === "known" ? 3 : -3, 0.58));
      drawCard(g, q);
      counts[k]++;
      countText[k].text(counts[k]);
    }
    drawCard(topG.append("g").attr("transform", at(STACK.x, STACK.y)), CARDS[3]);
    return;
  }

  whileVisible(
    svg.node(),
    () => {
      running = true;
      run++;
      play(run);
    },
    () => {
      running = false;
      run++;
      topG.selectAll("*").interrupt();
      topG.selectAll(":scope > g").remove();
    }
  );
}
