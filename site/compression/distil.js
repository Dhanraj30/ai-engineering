// Knowledge distillation: a teacher's next-token distribution at temperature T.
// Raising T reveals "dark knowledge" (how the teacher ranks the wrong answers).
// "Train" runs gradient steps on the student's logits with the combined loss
//   L = α·T²·KL(p_T ‖ q_T) + (1 − α)·CE(y, q_1)
// whose gradient is α·T·(q_T − p_T) + (1 − α)·(q_1 − y).
// All logits are illustrative.
import { d3, svgIn, C, slider, button, softmax, reducedMotion } from "../shared/js/viz.js";

const TOKENS = ["mat", "rug", "sofa", "floor", "bed", "chair", "table", "roof", "moon", "banana"];
const TEACHER = [9.0, 6.8, 5.9, 5.5, 4.9, 4.4, 3.6, 2.4, -0.5, -2.0];
const STUDENT0 = [2.0, 0.2, -0.3, 0.9, 0.1, -0.2, 0.4, 0.6, 0.3, 0.5];
const LABEL = 0; // the true next token: "mat"
const STEPS = 25;
const LR = 1.0;

const entropyBits = (p) => -d3.sum(p, (v) => (v > 0 ? v * Math.log2(v) : 0));
const kl = (p, q) => d3.sum(p, (v, i) => (v > 0 ? v * Math.log(v / q[i]) : 0));
function kendall(a, b) {
  let s = 0;
  let n = 0;
  for (let i = 0; i < a.length; i++)
    for (let j = i + 1; j < a.length; j++) {
      s += Math.sign(a[i] - a[j]) * Math.sign(b[i] - b[j]);
      n++;
    }
  return s / n;
}

export function mountDistil() {
  const W = 1100;
  const H = 430;
  const svg = svgIn("#cmp-distil", W, H, { label: "Teacher and student next-token distributions at a chosen temperature, with distillation loss" });

  const rowY = (i) => 74 + i * 32;
  const bx = 226;
  const bw = 400;
  const x = d3.scaleLinear().domain([0, 1]).range([bx, bx + bw]);

  svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 26).text("the cat sat on the …");
  svg.append("text").attr("class", "viz-label").attr("x", 178).attr("y", 52).attr("text-anchor", "middle").style("font-size", "10.5px").text("label y");
  // legend
  const lg = svg.append("g").attr("transform", `translate(${bx},52)`);
  lg.append("rect").attr("x", 0).attr("y", -10).attr("width", 14).attr("height", 10).attr("fill", C.magenta);
  lg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 0).style("font-size", "12px").text("teacher (soft targets)");
  lg.append("rect").attr("x", 170).attr("y", -10).attr("width", 14).attr("height", 10).attr("fill", C.cyan);
  lg.append("text").attr("class", "viz-text").attr("x", 190).attr("y", 0).style("font-size", "12px").text("student");
  const tLab = svg.append("text").attr("class", "viz-label").attr("x", bx + bw).attr("y", 26).attr("text-anchor", "end");

  const rows = svg
    .append("g")
    .selectAll("g")
    .data(TOKENS)
    .join("g")
    .attr("transform", (d, i) => `translate(0,${rowY(i)})`);
  rows
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", 146)
    .attr("y", 5)
    .attr("text-anchor", "end")
    .style("font-size", "14px")
    .text((d) => d);
  rows
    .append("rect")
    .attr("x", 168)
    .attr("y", -9)
    .attr("width", 20)
    .attr("height", 18)
    .attr("fill", (d, i) => (i === LABEL ? C.banana : "none"))
    .attr("stroke", C.paper)
    .attr("stroke-opacity", (d, i) => (i === LABEL ? 1 : 0.35))
    .attr("stroke-width", 1.5);
  rows
    .filter((d, i) => i === LABEL)
    .append("text")
    .attr("class", "viz-mono on-light")
    .attr("x", 178)
    .attr("y", 4)
    .attr("text-anchor", "middle")
    .style("font-size", "11px")
    .style("font-weight", 600)
    .text("1");
  rows.append("line").attr("x1", bx).attr("x2", bx).attr("y1", -13).attr("y2", 13).attr("stroke", C.paper).attr("stroke-width", 1.5).attr("stroke-opacity", 0.6);
  const tBars = rows.append("rect").attr("x", bx).attr("y", -12).attr("height", 11).attr("fill", C.magenta);
  const sBars = rows.append("rect").attr("x", bx).attr("y", 1).attr("height", 11).attr("fill", C.cyan);
  const tVals = rows.append("text").attr("class", "viz-mono").attr("y", -3).style("font-size", "10.5px");
  const sVals = rows.append("text").attr("class", "viz-mono").attr("y", 10).style("font-size", "10.5px");

  /* ---- right panel ---- */
  const px = 720;
  svg.append("line").attr("x1", px - 30).attr("x2", px - 30).attr("y1", 20).attr("y2", 400).attr("stroke", C.paper).attr("stroke-opacity", 0.25).attr("stroke-width", 2);
  const block = (y, label) => {
    svg.append("text").attr("class", "viz-label").attr("x", px).attr("y", y).style("font-size", "11px").text(label);
    return svg.append("text").attr("class", "viz-text").attr("x", px).attr("y", y + 32).style("font", "900 27px var(--font-heavy)");
  };
  const vEnt = block(40, "teacher entropy at this T");
  const entSub = svg.append("text").attr("class", "viz-text").attr("x", px).attr("y", 94).style("font-size", "12px").text("information beyond “the answer is mat”");
  svg.append("text").attr("class", "viz-label").attr("x", px).attr("y", 140).style("font-size", "11px").text("loss for this example");
  const lossLines = ["α·T²·KL(teacher ‖ student)", "(1 − α)·CE(label, student)", "total"].map((label, i) => {
    const y = 164 + i * 21;
    svg.append("text").attr("class", "viz-mono").attr("x", px).attr("y", y).style("font-size", "12.5px").style("font-weight", i === 2 ? 600 : 400).text(label);
    return svg.append("text").attr("class", "viz-mono").attr("x", px + 320).attr("y", y).attr("text-anchor", "end").style("font-size", "12.5px").style("font-weight", 600);
  });
  svg.append("line").attr("x1", px).attr("x2", px + 320).attr("y1", 191).attr("y2", 191).attr("stroke", C.paper).attr("stroke-opacity", 0.4);
  const vTau = block(248, "near-miss ranking vs teacher");
  const tauSub = svg.append("text").attr("class", "viz-text").attr("x", px).attr("y", 302).style("font-size", "12px").text("Kendall's τ over the 9 wrong answers: 1 = same order");
  const steps = svg.append("text").attr("class", "viz-text").attr("x", px).attr("y", 340).style("font-size", "12.5px");
  const note = svg.append("text").attr("class", "viz-text").attr("x", px).attr("y", 362).style("font-size", "12.5px").style("font-weight", 700);

  let T = 1;
  let alpha = 0.7;
  let z = STUDENT0.slice();
  let nSteps = 0;
  let busy = false;

  function losses() {
    const p = softmax(TEACHER, T);
    const qT = softmax(z, T);
    const q1 = softmax(z, 1);
    const soft = alpha * T * T * kl(p, qT);
    const hard = (1 - alpha) * -Math.log(q1[LABEL]);
    return { p, qT, q1, soft, hard };
  }

  function draw(dur = 350) {
    const { p, qT, soft, hard } = losses();
    tLab.text(`T = ${T}`);
    tBars.data(p).transition("bars").duration(dur).attr("width", (d) => Math.max(1, x(d) - bx));
    sBars.data(qT).transition("bars").duration(dur).attr("width", (d) => Math.max(1, x(d) - bx));
    const pct = (v) => (v >= 0.995 ? "1.00" : v < 0.005 ? "<.01" : v.toFixed(2).replace(/^0/, ""));
    tVals
      .data(p)
      .text(pct)
      .transition("bars")
      .duration(dur)
      .attr("x", (d) => x(d) + 6);
    sVals
      .data(qT)
      .text(pct)
      .transition("bars")
      .duration(dur)
      .attr("x", (d) => x(d) + 6);

    vEnt.text(`${entropyBits(p).toFixed(2)} bits`);
    lossLines[0].text(soft.toFixed(2));
    lossLines[1].text(hard.toFixed(2));
    lossLines[2].text((soft + hard).toFixed(2));
    const tau = kendall(z.slice(1), TEACHER.slice(1));
    vTau.text(tau.toFixed(2).replace("-", "−")).style("fill", tau > 0.8 ? C.mint : tau > 0.4 ? C.banana : C.salmon);
    steps.text(nSteps ? `training steps so far: ${nSteps}` : "student not trained yet");
    note.text(
      T === 1 && nSteps === 0
        ? "At T = 1 the near-misses are almost invisible."
        : alpha === 0
          ? "α = 0: hard label only, no dark knowledge."
          : T >= 3
            ? "High T: the near-misses carry real weight."
            : ""
    );
  }

  function step() {
    const p = softmax(TEACHER, T);
    const qT = softmax(z, T);
    const q1 = softmax(z, 1);
    z = z.map((v, i) => v - LR * (alpha * T * (qT[i] - p[i]) + (1 - alpha) * (q1[i] - (i === LABEL ? 1 : 0))));
    nSteps++;
  }

  async function train() {
    if (busy) return;
    if (reducedMotion) {
      for (let i = 0; i < STEPS; i++) step();
      draw(0);
      return;
    }
    busy = true;
    for (let i = 0; i < STEPS; i++) {
      step();
      draw(70);
      await new Promise((r) => setTimeout(r, 70));
    }
    busy = false;
  }

  const ctr = document.querySelector("#cmp-distil-controls");
  slider(ctr, {
    label: 'Temperature <span class="var">T</span>',
    min: 1,
    max: 10,
    step: 0.5,
    value: T,
    format: (v) => `${v}`,
    onInput: (v) => {
      T = v;
      draw(250);
    },
  });
  slider(ctr, {
    label: 'Soft-target weight <span class="var">α</span>',
    min: 0,
    max: 1,
    step: 0.1,
    value: alpha,
    format: (v) => v.toFixed(1),
    onInput: (v) => {
      alpha = Math.round(v * 10) / 10;
      draw(0);
    },
  });
  button(ctr, `Train ${STEPS} steps`, train, { small: true });
  button(
    ctr,
    "Reset student",
    () => {
      if (busy) return;
      z = STUDENT0.slice();
      nSteps = 0;
      draw();
    },
    { small: true }
  );
  draw(0);
}
