// "Capability is ahead of implementation": a generic product falls into the
// gap every enterprise brings; with an FDE the gap gets bridged, and what is
// learned flows back to the product.
import { d3, svgIn, C, buttons, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { arrowMarker } from "./util.js";

const OBSTACLES = [
  { t: "messy data", x: 300, y: 282, w: 120, r: -3 },
  { t: "legacy systems", x: 428, y: 288, w: 142, r: 2 },
  { t: "security rules", x: 574, y: 280, w: 134, r: -2 },
  { t: "workflows", x: 340, y: 236, w: 116, r: 3 },
  { t: "politics", x: 492, y: 240, w: 100, r: -4 },
];
const PLANKS = ["discover", "scope", "design", "build", "roll out"];

export function mountGap() {
  const W = 1000;
  const H = 370;
  const svg = svgIn("#gap-viz", W, H, { label: "The gap between model capability and enterprise value" });
  const arrow = arrowMarker(svg, "gap-arrow", C.ink, 7);
  const top = 160;
  const pY = top - 24; // product sits on the cliff top
  const sunk = svg.append("g"); // the fallen product sits behind the obstacles

  // cliffs
  svg.append("rect").attr("x", -2).attr("y", top).attr("width", 292).attr("height", H - top + 2).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 3);
  svg.append("rect").attr("x", 710).attr("y", top).attr("width", 292).attr("height", H - top + 2).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 3);
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", top + 34).style("font-size", "14px").text("model capability");
  svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", top + 56).text("what foundation models can do");
  svg.append("text").attr("class", "viz-label").attr("x", 730).attr("y", top + 34).style("font-size", "14px").text("customer value");
  svg.append("text").attr("class", "viz-text").attr("x", 730).attr("y", top + 56).text("a working system in their environment");

  // the gap and what fills it
  svg.append("text").attr("class", "viz-label").attr("x", 500).attr("y", 212).attr("text-anchor", "middle").style("fill", C.rose).text("every enterprise's own…");
  const obs = svg
    .append("g")
    .selectAll("g")
    .data(OBSTACLES)
    .join("g")
    .attr("transform", (d) => `translate(${d.x},${d.y}) rotate(${d.r})`);
  obs.append("rect").attr("width", (d) => d.w).attr("height", 34).attr("fill", C.salmon).attr("stroke", C.ink).attr("stroke-width", 2);
  obs
    .append("text")
    .attr("class", "viz-label")
    .attr("x", (d) => d.w / 2)
    .attr("y", 22)
    .attr("text-anchor", "middle")
    .text((d) => d.t);

  // planks (the bridge)
  const pw = 420 / PLANKS.length;
  const plank = svg
    .append("g")
    .selectAll("g")
    .data(PLANKS)
    .join("g")
    .attr("transform", (d, i) => `translate(${290 + i * pw},${top})`)
    .style("opacity", 0);
  plank.append("rect").attr("width", pw).attr("height", 28).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2);
  plank
    .append("text")
    .attr("class", "viz-label")
    .attr("x", pw / 2)
    .attr("y", 19)
    .attr("text-anchor", "middle")
    .style("font-size", "11px")
    .text((d) => d);

  // feedback loop (appears once the bridge is built)
  const fb = svg.append("g").style("opacity", 0);
  const fbPath = fb
    .append("path")
    .attr("d", "M850,104 C800,14 330,14 250,96")
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 2.5)
    .attr("stroke-dasharray", "7 6")
    .attr("marker-end", arrow);
  fb.append("text").attr("class", "viz-label halo").attr("x", 545).attr("y", 24).attr("text-anchor", "middle").text("what they learn → product & research teams");
  void fbPath;

  // status line
  const status = svg.append("text").attr("class", "viz-text").attr("x", 500).attr("y", 354).attr("text-anchor", "middle").style("font-size", "15px").style("font-weight", 600);

  // the product
  const home = [150, pY];
  const prod = sunk.append("g").attr("transform", `translate(${home})`);
  const prodRect = prod.append("rect").attr("x", -66).attr("y", -22).attr("width", 132).attr("height", 44).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 3);
  const prodText = prod.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 5).text("generic product");

  let timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  function clear() {
    timers.forEach(clearTimeout);
    timers = [];
    prod.interrupt("move");
    plank.interrupt("show");
    fb.interrupt("show");
  }

  function setHome(label = "generic product") {
    prod.attr("transform", `translate(${home})`).style("opacity", 1);
    prodRect.attr("fill", C.white);
    prodText.text(label);
  }

  function playGeneric() {
    clear();
    setHome();
    plank.style("opacity", 0);
    fb.style("opacity", 0);
    status.text("A generic product, on its own…");
    if (reducedMotion) {
      prod.attr("transform", "translate(500,262) rotate(18)").style("opacity", 0.8);
      status.text("Generic products rarely work out of the box.");
      return;
    }
    prod
      .transition("move")
      .delay(300)
      .duration(900)
      .ease(d3.easeCubicInOut)
      .attr("transform", `translate(318,${pY})`)
      .transition()
      .duration(700)
      .ease(d3.easeCubicIn)
      .attr("transform", "translate(500,262) rotate(18)")
      .style("opacity", 0.8);
    later(() => status.text("Generic products rarely work out of the box."), 1900);
  }

  function playFde() {
    clear();
    setHome("same model");
    fb.style("opacity", 0);
    status.text("Someone has to bridge the gap…");
    if (reducedMotion) {
      plank.style("opacity", 1);
      fb.style("opacity", 1);
      prod.attr("transform", `translate(850,${pY})`);
      prodRect.attr("fill", C.banana);
      prodText.text("in production");
      status.text("The FDE bridges the gap, then reports back.");
      return;
    }
    plank
      .style("opacity", 0)
      .attr("transform", (d, i) => `translate(${290 + i * pw},${top - 30})`)
      .transition("show")
      .delay((d, i) => 200 + i * 260)
      .duration(400)
      .ease(d3.easeBackOut)
      .style("opacity", 1)
      .attr("transform", (d, i) => `translate(${290 + i * pw},${top})`);
    prod
      .transition("move")
      .delay(1700)
      .duration(1500)
      .ease(d3.easeCubicInOut)
      .attr("transform", `translate(850,${pY})`);
    later(() => {
      prodRect.attr("fill", C.banana);
      prodText.text("in production");
      status.text("The FDE bridges the gap, then reports back.");
      fb.transition("show").duration(600).style("opacity", 1);
    }, 3250);
  }

  const ctr = document.querySelector("#gap-controls");
  const mode = buttons(ctr, {
    options: [
      { label: "Generic product", value: "generic" },
      { label: "With an FDE", value: "fde" },
    ],
    value: "generic",
    onChange: (v) => (v === "generic" ? playGeneric() : playFde()),
  });

  setHome();
  status.text("Capability is ahead of implementation.");
  let played = false;
  whileVisible(
    svg.node(),
    () => {
      if (played) return;
      played = true;
      playGeneric();
      later(() => {
        mode.set("fde");
        playFde();
      }, 3600);
    },
    null,
    { threshold: 0.5 }
  );
}
