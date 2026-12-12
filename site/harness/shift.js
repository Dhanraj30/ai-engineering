// The shift handover (dark section). Step through the sessions of a long task with
// no handover, then with an initializer session, a JSON feature list, a progress
// file, init.sh and git. The pattern follows Justin Young's Anthropic post; the app,
// the 12 features and what happens in each session are illustrative.
import { svgIn, C, buttons, button, reducedMotion } from "../shared/js/viz.js";
import { esc } from "./util.js";

const W = 1000;
const H = 306;
const NF = 12;
const CX0 = 150;
const CW = 62;
const CG = 7.6;
const CY = 98;

// Feature states: "." not started, "o" listed with passes: false, "h" half-built,
// "p" works, "x" marked done but broken.
const RUNS = {
  none: [
    {
      tl: "S1",
      title: "Session 1: one shot at the whole app",
      f: "hhhhhhh.....",
      app: "broken",
      files: [false, false, false, 0],
      mode: "Tries to do too much at once",
      log: ["Reads the one-line prompt: build a clone of a chat app.", "Starts seven features at once.", "Runs out of context in the middle of the seventh.", "No commit, no notes. The next session inherits whatever is on disk."],
    },
    {
      tl: "S2",
      title: "Session 2: starting from nothing",
      f: "pxhhhhh.....",
      app: "runs",
      files: [false, false, false, 0],
      mode: "Wastes the session finding its feet",
      log: ["Has no memory of session 1 and no notes to read.", "Spends most of its context working out what exists and how to start the app.", "Gets the server running and finishes two features.", "Checks one with a unit test; the other is broken in the browser, and it calls both done."],
    },
    {
      tl: "S3",
      title: "Session 3: building on a crack",
      f: "pxpphhh.....",
      app: "runs",
      files: [false, false, false, 1],
      mode: "Marks features done without testing them",
      log: ["Starts cold again and reads code to guess what was done.", "Finishes two more of the half-built features.", "Never uses the app the way a user would, so F2's bug stays hidden.", "Commits everything with the message “more features”."],
    },
    {
      tl: "S4",
      title: "Session 4: breaking what worked",
      f: "xxppphh.....",
      app: "broken",
      files: [false, false, false, 2],
      mode: "Leaves bugs behind",
      log: ["Changes the shared session code to finish F5.", "That quietly breaks F1, the login, which worked yesterday.", "Nothing checks the app at the start or end of a session, so nobody notices.", "Commits."],
    },
    {
      tl: "S5",
      title: "Session 5: declaring victory",
      f: "xxppppp.....",
      app: "broken",
      files: [false, false, false, 3],
      mode: "Declares the job done too early",
      log: ["Looks around: lots of code, a server that starts, commit messages full of features.", "Finishes F6 and F7.", "Concludes the project is complete, and says so."],
    },
    {
      tl: "you",
      title: "Then you try it",
      f: "xxppppp.....",
      app: "broken",
      files: [false, false, false, 3],
      mode: "What the human finds",
      log: ["5 of 12 features work: about 40%.", "2 that were marked done are broken, including the login.", "5 were never built, and nothing on disk says so.", "Which session broke the login? The commits don't tell you."],
    },
  ],
  handover: [
    {
      tl: "S1",
      title: "Session 1: the initializer",
      f: "oooooooooooo",
      app: "runs",
      files: [true, true, true, 1],
      mode: "Sets up the shift handover",
      log: ["Expands the prompt into feature_list.json: 12 features, every one marked “passes”: false.", "Writes init.sh, which starts the dev server.", "Writes claude-progress.txt: what exists and what comes next.", "Makes the first git commit. Builds no features."],
    },
    {
      tl: "S2",
      title: "Session 2: the first coding session",
      f: "pooooooooooo",
      app: "runs",
      files: [true, true, true, 2],
      mode: "The start-up routine",
      log: ["pwd, then reads claude-progress.txt and the git log.", "Reads feature_list.json and picks F1, the top failing feature.", "Runs init.sh and a quick end-to-end check: the app starts.", "Builds F1, tests it in the browser like a user, sets passes to true.", "Commits, and updates the progress file."],
    },
    {
      tl: "S3",
      title: "Session 3: same routine",
      f: "ppoooooooooo",
      app: "runs",
      files: [true, true, true, 3],
      mode: "One feature at a time",
      log: ["Progress file, git log, feature list; init.sh and the end-to-end check pass.", "Builds F2, tests it in the browser, marks it passing.", "Commits, and notes in the progress file that search feels slow."],
    },
    {
      tl: "S4",
      title: "Session 4: the check that pays for itself",
      f: "pppooooooooo",
      app: "runs",
      files: [true, true, true, 4],
      mode: "Catches a broken state before new work",
      log: ["Runs the start-up routine.", "The end-to-end check fails: logging in is broken.", "The git log shows the last change touched the session code. It fixes that first.", "Only then builds F3, tests it, commits and updates the progress file."],
    },
    {
      tl: "S5",
      title: "Session 5: no premature ticks",
      f: "ppppoooooooo",
      app: "runs",
      files: [true, true, true, 5],
      mode: "Verifies before marking done",
      log: ["Start-up routine; the checks pass.", "Builds F4. The unit tests pass, but in the browser the Send button does nothing.", "Fixes it and tests again as a user would; only then sets passes to true.", "Commits, and updates the progress file."],
    },
    {
      tl: "S6–13",
      title: "Sessions 6 to 13: the same routine",
      f: "pppppppppppp",
      app: "runs",
      files: [true, true, true, 13],
      mode: "Slower per session, but it finishes",
      log: ["One feature per session, eight more times.", "Every session first checks that the last one left a working app.", "No feature is marked passing until it has been tested the way a user would use it.", "All 12 pass, and the git log and progress file show what changed and why."],
    },
  ],
};

const FILL = { ".": "none", o: "none", h: C.peach, p: C.mint, x: C.red };

export function mountShift() {
  const svg = svgIn("#shift-viz", W, H, { label: "Sessions of a long-running agent task with and without a handover" });
  const panel = document.querySelector("#shift-log");
  const controls = document.querySelector("#shift-controls");
  let mode = "none";
  let step = 0;
  const T = reducedMotion ? 0 : 400;

  /* ---- timeline ---- */
  const nodeX = (i) => 150 + i * 160;
  svg.append("line").attr("x1", nodeX(0)).attr("x2", nodeX(5)).attr("y1", 30).attr("y2", 30).attr("stroke", C.paper).attr("stroke-width", 2).attr("opacity", 0.5);
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 34).style("font-size", "11px").text("sessions");
  const nodes = svg
    .append("g")
    .selectAll("g")
    .data([0, 1, 2, 3, 4, 5])
    .join("g")
    .attr("transform", (i) => `translate(${nodeX(i)},30)`);
  nodes.append("circle").attr("r", 12).attr("stroke", C.paper).attr("stroke-width", 2);
  const nodeLab = nodes.append("text").attr("class", "viz-label").attr("y", 34).attr("text-anchor", "middle").style("font-size", "11px");

  /* ---- features ---- */
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", CY + 22).style("font-size", "11px").text("features");
  const fCount = svg.append("text").attr("class", "viz-mono").attr("x", 20).attr("y", CY + 42).style("font-size", "12px").style("fill", C.paper);
  const cells = svg
    .append("g")
    .selectAll("g")
    .data(Array.from({ length: NF }, (_, i) => i))
    .join("g")
    .attr("transform", (i) => `translate(${CX0 + i * (CW + CG)},${CY})`);
  cells.append("rect").attr("class", "cell").attr("width", CW).attr("height", 44).attr("stroke", C.paper).attr("stroke-width", 1.8);
  cells.append("text").attr("class", "lab viz-label").attr("x", CW / 2).attr("y", 27).attr("text-anchor", "middle").style("font-size", "12px").text((i) => `F${i + 1}`);
  const passes = cells.append("text").attr("class", "viz-mono").attr("x", CW / 2).attr("y", 62).attr("text-anchor", "middle").style("font-size", "11px").style("fill", C.paper);

  /* ---- artefacts on disk ---- */
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 202).style("font-size", "11px").text("on disk");
  const FILES = ["feature_list.json", "claude-progress.txt", "init.sh", "git commits"];
  const files = svg
    .append("g")
    .selectAll("g")
    .data(FILES)
    .join("g")
    .attr("transform", (d, i) => `translate(${CX0 + i * 212},184)`);
  files.append("rect").attr("width", 200).attr("height", 28).attr("fill", "none").attr("stroke", C.paper).attr("stroke-width", 1.5);
  files.append("text").attr("class", "viz-mono").attr("x", 10).attr("y", 19).style("font-size", "12.5px").style("fill", C.paper).text((d) => d);
  const fileMark = files.append("text").attr("class", "viz-label").attr("x", 190).attr("y", 20).attr("text-anchor", "end").style("font-size", "13px");

  /* ---- the app ---- */
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 252).style("font-size", "11px").text("the app");
  const appBox = svg.append("rect").attr("x", CX0).attr("y", 234).attr("width", 200).attr("height", 28).attr("stroke", C.paper).attr("stroke-width", 1.5);
  const appText = svg.append("text").attr("class", "viz-label").attr("x", CX0 + 100).attr("y", 253).attr("text-anchor", "middle").style("font-size", "12px");
  const modeText = svg.append("text").attr("class", "viz-text").attr("x", CX0 + 224).attr("y", 253).style("font-size", "13px").style("font-style", "italic");

  /* ---- legend ---- */
  const leg = svg.append("g").attr("transform", `translate(${CX0},292)`);
  [
    [C.mint, "works"],
    [C.peach, "half-built"],
    [C.red, "marked done, but broken"],
    ["none", "not built yet"],
  ].forEach(([fill, t], i) => {
    const x = [0, 110, 250, 470][i];
    leg.append("rect").attr("x", x).attr("y", -11).attr("width", 14).attr("height", 14).attr("fill", fill).attr("stroke", C.paper).attr("stroke-width", 1.5);
    leg.append("text").attr("class", "viz-text").attr("x", x + 22).attr("y", 0).style("font-size", "12.5px").text(t);
  });

  function render() {
    const run = RUNS[mode];
    const s = run[step];
    nodes
      .select("circle")
      .attr("fill", (i) => (i === step ? C.orange : i < step ? C.paper : C.inkDark))
      .attr("r", (i) => (i === step ? 14 : 11));
    nodeLab.text((i) => run[i].tl);

    const states = s.f.split("");
    cells
      .select(".cell")
      .transition("shift")
      .duration(T)
      .attr("fill", (i) => (FILL[states[i]] === "none" ? C.inkDark : FILL[states[i]]))
      .attr("stroke-dasharray", (i) => (states[i] === "." ? "4 4" : null));
    cells.select(".lab").style("fill", (i) => (FILL[states[i]] === "none" ? C.paper : C.ink));
    passes.text((i) => (mode === "handover" ? (states[i] === "p" ? "true" : "false") : "")).style("fill", (i) => (states[i] === "p" ? C.mint : C.paper)).attr("opacity", (i) => (states[i] === "p" ? 1 : 0.65));
    const works = states.filter((c) => c === "p").length;
    fCount.text(`${works} / ${NF} work`);

    fileMark
      .text((d, i) => (i === 3 ? String(s.files[3]) : s.files[i] ? "✓" : "✕"))
      .style("fill", (d, i) => ((i === 3 ? s.files[3] > 0 : s.files[i]) ? C.mint : C.red));

    appBox.attr("fill", s.app === "runs" ? C.mint : C.red);
    appText.text(s.app === "runs" ? "runs" : "broken").style("fill", C.ink);
    modeText.text(s.mode);

    panel.innerHTML = `
      <div class="hx-panel-kicker">${mode === "none" ? "No handover" : "Initializer + progress file"} · step ${step + 1} of ${run.length}</div>
      <h3>${esc(s.title)}</h3>
      <ol>${s.log.map((l) => `<li>${esc(l)}</li>`).join("")}</ol>`;
    back.disabled = step === 0;
    next.disabled = step === run.length - 1;
    stepLabel.textContent = `${step + 1} / ${run.length}`;
  }

  buttons(controls, {
    options: [
      { value: "none", label: "No handover" },
      { value: "handover", label: "Initializer + progress file" },
    ],
    value: mode,
    onChange: (v) => {
      mode = v;
      step = 0;
      render();
    },
  });
  const stepper = document.createElement("div");
  stepper.className = "hx-stepper";
  controls.append(stepper);
  const back = button(stepper, "◀ Back", () => {
    step = Math.max(0, step - 1);
    render();
  });
  const stepLabel = document.createElement("span");
  stepLabel.className = "hx-step-label";
  stepper.append(stepLabel);
  const next = button(stepper, "Next ▶", () => {
    step = Math.min(RUNS[mode].length - 1, step + 1);
    render();
  });
  render();
}
