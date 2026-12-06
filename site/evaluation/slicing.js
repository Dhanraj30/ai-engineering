// Slicing and Simpson's paradox: B wins on the overall average but loses on
// every slice, because a router sent it mostly easy tickets. Illustrative numbers.
import { d3, svgIn, C, buttons } from "../shared/js/viz.js";

// counts in units of 10 tickets
const DATA = [
  { name: "Model A", easy: [10, 9], hard: [50, 30] },
  { name: "Model B", easy: [50, 42], hard: [10, 5] },
];

export function mountSlicing() {
  const W = 760;
  const H = 470;
  const svg = svgIn("#slice-viz", W, H, { label: "Overall pass rate versus pass rate by slice" });
  const S = 20;
  const G = 4;
  const COLS = 10;
  const X0 = [50, 420];
  const TOP = 112;
  const HARD_TOP = TOP + 5 * (S + G) + 46;

  const pct = (p, n) => `${Math.round((100 * p) / n)}%`;
  const groups = DATA.map((d, mi) => {
    const sq = [];
    [["easy", d.easy], ["hard", d.hard]].forEach(([slice, [n, p]]) => {
      for (let k = 0; k < n; k++) sq.push({ slice, pass: k < p, k });
    });
    const g = svg.append("g");
    g.append("text").attr("class", "viz-label").attr("x", X0[mi]).attr("y", 30).style("font-size", "14px").text(d.name);
    const n = d.easy[0] + d.hard[0];
    const p = d.easy[1] + d.hard[1];
    const big = g.append("text").attr("class", "viz-label").attr("x", X0[mi]).attr("y", 80).style("font-size", "34px").text(pct(p, n));
    const bigSub = g.append("text").attr("class", "viz-text").attr("x", X0[mi] + 104).attr("y", 78).style("font-size", "12.5px").text(`overall: ${p * 10} of ${n * 10} tickets`);
    const easyL = g.append("text").attr("class", "viz-label").attr("x", X0[mi]).attr("y", TOP - 8).style("font-size", "11.5px").style("opacity", 0);
    const hardL = g.append("text").attr("class", "viz-label").attr("x", X0[mi]).attr("y", HARD_TOP - 8).style("font-size", "11.5px").style("opacity", 0);
    easyL.text(`easy tickets · ${pct(d.easy[1], d.easy[0])}`);
    hardL.text(`hard tickets · ${pct(d.hard[1], d.hard[0])}`);
    const cells = g
      .selectAll("rect")
      .data(sq)
      .join("rect")
      .attr("width", S)
      .attr("height", S)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.5);
    return { d, sq, cells, big, bigSub, easyL, hardL, mi };
  });

  const winA = svg.append("text").attr("class", "viz-label").attr("x", W / 2).attr("y", 430).attr("text-anchor", "middle").style("font-size", "14px");
  const note = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 454).attr("text-anchor", "middle").style("font-size", "13px");
  // Legend under the grids, clear of the model headings.
  const legend = svg.append("g").attr("transform", `translate(${W / 2 - 128},392)`);
  [[C.mint, "passed"], [C.white, "failed"]].forEach(([c, t], i) => {
    legend.append("rect").attr("x", i * 138).attr("y", -10).attr("width", 13).attr("height", 13).attr("fill", c).attr("stroke", C.ink);
    legend.append("text").attr("class", "viz-text").attr("x", i * 138 + 19).attr("y", 1).style("font-size", "12px").text(`${t} · 10 tickets`);
  });

  function draw(mode, dur = 700) {
    const sliced = mode === "slice";
    groups.forEach(({ sq, cells, big, bigSub, easyL, hardL, mi }) => {
      let easyIdx = 0;
      let hardIdx = 0;
      const pos = sq.map((s, i) => {
        if (!sliced) return [X0[mi] + (i % COLS) * (S + G), TOP + Math.floor(i / COLS) * (S + G)];
        const k = s.slice === "easy" ? easyIdx++ : hardIdx++;
        const top = s.slice === "easy" ? TOP : HARD_TOP;
        return [X0[mi] + (k % COLS) * (S + G), top + Math.floor(k / COLS) * (S + G)];
      });
      cells
        .transition("move")
        .duration(dur)
        .delay((s, i) => (sliced ? i * 6 : 0))
        .ease(d3.easeCubicInOut)
        .attr("x", (s, i) => pos[i][0])
        .attr("y", (s, i) => pos[i][1])
        .attr("fill", (s) => (s.pass ? (sliced ? (s.slice === "easy" ? C.cyan : C.magenta) : C.mint) : C.white))
        .attr("stroke-width", (s) => (sliced ? 2 : 1.5));
      big.transition("fade").duration(400).style("opacity", sliced ? 0.25 : 1);
      bigSub.transition("fade").duration(400).style("opacity", sliced ? 0.25 : 1);
      easyL.transition("fade").duration(400).delay(sliced ? 300 : 0).style("opacity", sliced ? 1 : 0);
      hardL.transition("fade").duration(400).delay(sliced ? 300 : 0).style("opacity", sliced ? 1 : 0);
    });
    if (sliced) {
      winA.text("Within every slice, Model A wins: 90% vs 84% easy, 60% vs 50% hard.").style("fill", C.good);
      note.text("B's average was inflated by its mix: the router sent it 50 easy tickets for every 10 hard ones.");
    } else {
      winA.text("Averaged over everything, Model B looks clearly better: 78% vs 65%.").style("fill", C.rose);
      note.text("Is it? Slice by difficulty before you ship B.");
    }
  }

  buttons(document.querySelector("#slice-controls"), {
    options: [
      { label: "Overall average", value: "all" },
      { label: "Slice by difficulty", value: "slice" },
    ],
    value: "all",
    onChange: (v) => draw(v),
  });
  draw("all", 0);
}
