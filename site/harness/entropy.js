// Fighting entropy: an illustrative code-quality score over twelve working weeks
// (five days each) under three regimes, with the human time each one costs.
// The 20% for clean-up Fridays is OpenAI's figure; every other number is made up
// to show the shape: drift grows with output, Fridays fall behind, small
// continuous clean-ups keep the line flat.
import { d3, svgIn, C, buttons, rng, reducedMotion } from "../shared/js/viz.js";
import { esc } from "./util.js";

const W = 1000;
const H = 440;
const X0 = 76;
const X1 = 900;
const QY0 = 44;
const QY1 = 250;
const BY0 = 312;
const BY1 = 400;
const DAYS = 60;
const START = 90;

const drift = (w) => 0.45 + 0.07 * w; // quality lost per working day; grows as agents ship more

function series(mode) {
  const noise = rng(11);
  const out = [];
  let q = START;
  for (let d = 0; d < DAYS; d++) {
    const w = Math.floor(d / 5);
    const fri = d % 5 === 4;
    const jitter = (noise() - 0.5) * 0.5;
    if (mode === "none") q -= drift(w) + jitter;
    else if (mode === "fridays") q = fri ? Math.min(START, q + 3.2) : q - drift(w) - jitter;
    else q += 0.25 * (START - q) - 0.35 * drift(w) - jitter * 0.6; // agents fix a share of the gap daily
    out.push({ d, q: Math.max(30, q) });
  }
  return out;
}

const HOURS = {
  none: Array(12).fill(0),
  fridays: Array(12).fill(20),
  agents: [8, 5, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
};

const MODES = [
  { value: "none", label: "No clean-up" },
  { value: "fridays", label: "Clean-up Fridays" },
  { value: "agents", label: "Golden principles + clean-up agents" },
];

const NOTES = {
  none: "Agents copy the patterns they find, bad ones included, so every shortcut gets repeated. With nobody cleaning, the score falls faster as output grows.",
  fridays: "A fifth of the team's week goes on cleaning up. It holds the line at first, but drift grows with output and a fixed Friday cannot keep up: OpenAI found this did not scale.",
  agents: "Golden principles mean agents copy good patterns; recurring clean-up agents open small refactor pull requests that take a minute to review. A little setup at the start, then a small, steady cost.",
};

export function mountEntropy() {
  const svg = svgIn("#entropy-viz", W, H, { label: "Code quality and human clean-up time over twelve weeks under three regimes" });
  const stats = document.querySelector("#entropy-stats");
  const x = d3.scaleLinear().domain([0, DAYS - 1]).range([X0, X1]);
  const y = d3.scaleLinear().domain([30, 100]).range([QY1, QY0]);
  const xb = d3.scaleBand().domain(d3.range(12)).range([X0, X1]).padding(0.28);
  const yb = d3.scaleLinear().domain([0, 25]).range([BY1, BY0]);
  const all = Object.fromEntries(MODES.map((m) => [m.value, series(m.value)]));
  const line = d3
    .line()
    .x((p) => x(p.d))
    .y((p) => y(p.q));

  /* ---- quality chart ---- */
  svg.append("text").attr("class", "viz-label").attr("x", X0).attr("y", 24).style("font-size", "11.5px").text("code quality score · illustrative");
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(${X0 - 8},0)`)
    .call(d3.axisLeft(y).tickValues([40, 60, 80, 100]).tickSizeOuter(0));
  svg
    .append("g")
    .attr("class", "gridline")
    .selectAll("line")
    .data(d3.range(1, 12))
    .join("line")
    .attr("x1", (w) => x(w * 5 - 0.5))
    .attr("x2", (w) => x(w * 5 - 0.5))
    .attr("y1", QY0)
    .attr("y2", QY1);
  svg
    .append("g")
    .selectAll("text")
    .data(d3.range(12))
    .join("text")
    .attr("class", "viz-text")
    .attr("x", (w) => x(w * 5 + 2))
    .attr("y", QY1 + 20)
    .attr("text-anchor", "middle")
    .style("font-size", "11.5px")
    .text((w) => `wk ${w + 1}`);
  svg.append("line").attr("x1", X0 - 8).attr("x2", X1).attr("y1", QY1).attr("y2", QY1).attr("stroke", C.ink).attr("stroke-width", 2);

  const ghosts = svg
    .append("g")
    .selectAll("path")
    .data(MODES)
    .join("path")
    .attr("d", (m) => line(all[m.value]))
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5)
    .attr("stroke-dasharray", "4 4")
    .attr("opacity", 0.3);
  const main = svg.append("path").attr("fill", "none").attr("stroke", C.magenta).attr("stroke-width", 3.5).attr("stroke-linejoin", "round");
  const endDot = svg.append("circle").attr("r", 6).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2);
  const endLab = svg.append("text").attr("class", "viz-mono halo").style("font-size", "12.5px").style("font-weight", 600);

  /* ---- human time ---- */
  svg.append("text").attr("class", "viz-label").attr("x", X0).attr("y", BY0 - 12).style("font-size", "11.5px").text("human time on clean-up · % of the team's week");
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(${X0 - 8},0)`)
    .call(
      d3
        .axisLeft(yb)
        .tickValues([0, 10, 20])
        .tickFormat((v) => `${v}%`)
        .tickSizeOuter(0)
    );
  svg.append("line").attr("x1", X0 - 8).attr("x2", X1).attr("y1", BY1).attr("y2", BY1).attr("stroke", C.ink).attr("stroke-width", 2);
  const bars = svg
    .append("g")
    .selectAll("rect")
    .data(d3.range(12))
    .join("rect")
    .attr("x", (w) => xb(w))
    .attr("width", xb.bandwidth())
    .attr("y", BY1)
    .attr("height", 0)
    .attr("fill", C.peach)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5);
  const barLab = svg.append("g").selectAll("text").data(d3.range(12)).join("text").attr("class", "viz-mono").attr("x", (w) => xb(w) + xb.bandwidth() / 2).attr("text-anchor", "middle").style("font-size", "11px");
  svg
    .append("g")
    .selectAll("text")
    .data(d3.range(12))
    .join("text")
    .attr("class", "viz-text")
    .attr("x", (w) => xb(w) + xb.bandwidth() / 2)
    .attr("y", BY1 + 18)
    .attr("text-anchor", "middle")
    .style("font-size", "11.5px")
    .text((w) => `wk ${w + 1}`);

  function render(value) {
    const T = reducedMotion ? 0 : 700;
    const data = all[value];
    ghosts.attr("opacity", (m) => (m.value === value ? 0 : 0.3));
    main.interrupt("entropy");
    if (T) main.transition("entropy").duration(T).attr("d", line(data));
    else main.attr("d", line(data));
    const last = data[data.length - 1];
    endDot.transition("entropy").duration(T).attr("cx", x(last.d)).attr("cy", y(last.q));
    endLab
      .transition("entropy")
      .duration(T)
      .attr("x", x(last.d) + 12)
      .attr("y", y(last.q) + 4.5)
      .text(`wk 12: ${Math.round(last.q)}`);

    const hrs = HOURS[value];
    bars
      .transition("entropy")
      .duration(T)
      .attr("y", (w) => yb(hrs[w]))
      .attr("height", (w) => BY1 - yb(hrs[w]))
      .attr("fill", value === "fridays" ? C.salmon : C.peach);
    barLab
      .attr("y", (w) => yb(hrs[w]) - 5)
      .text((w) => (hrs[w] ? `${hrs[w]}%` : "0"));

    const avg = d3.mean(hrs);
    stats.innerHTML = `
      <div class="hx-counts">
        <div><span class="hx-count-sw" style="background:${C.magenta}"></span>quality in week 12: <b>${Math.round(last.q)}</b> (started at ${START})</div>
        <div><span class="hx-count-sw" style="background:${value === "fridays" ? C.salmon : C.peach}"></span>human time on clean-up: <b>${avg ? `${Math.round(avg * 10) / 10}%` : "none"}</b> of the week, on average</div>
      </div>
      <p class="hx-counts-note">${esc(NOTES[value])}</p>`;
  }

  buttons(document.querySelector("#entropy-controls"), {
    options: MODES,
    value: "fridays",
    onChange: render,
  });
  render("fridays");
}
