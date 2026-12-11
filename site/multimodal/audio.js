// Audio: waveform → log-Mel spectrogram → frames → audio tokens, on one time
// axis, with three tasks on top: speech recognition (words with timestamps),
// diarization (who spoke when) and speech synthesis (the same pipeline run in
// reverse). A playhead sweeps while the figure is visible. The conversation, the
// signal and the spectrogram are illustrative and drawn coarsely.
import { d3, svgIn, C, buttons, whileVisible, reducedMotion, rng } from "../shared/js/viz.js";
import { MOD, arrows } from "./util.js";

const W = 1000;
const H = 436;
const TX0 = 160;
const TX1 = 975;
const DUR = 6;
const LANES = {
  wave: { y: 30, h: 72 },
  spec: { y: 118, h: 90 },
  tok: { y: 226, h: 22 },
  out: { y: 270, h: 70 },
};
const SPK = {
  A: { fill: C.violet, label: "Speaker A" },
  B: { fill: C.aqua, label: "Speaker B" },
};
const SEGS = [
  { spk: "A", s: 0.25, e: 1.85, words: [["Can", 0.25, 0.5], ["you", 0.55, 0.75], ["hear", 0.8, 1.15], ["me?", 1.2, 1.85]] },
  { spk: "B", s: 2.3, e: 3.95, words: [["Yes,", 2.3, 2.65], ["loud", 2.8, 3.15], ["and", 3.2, 3.4], ["clear.", 3.45, 3.95]] },
  { spk: "A", s: 4.4, e: 5.75, words: [["Great,", 4.4, 4.85], ["let's", 4.95, 5.25], ["begin.", 5.3, 5.75]] },
];
const WORDS = SEGS.flatMap((g) => g.words.map(([w, s, e]) => ({ w, s, e, spk: g.spk })));
const TASKS = {
  asr: {
    out: "transcript",
    lines: ["Speech recognition: audio tokens in, text tokens out. Every word carries a timestamp,", "so each line of the transcript can point back to its moment in the recording."],
  },
  diar: {
    out: "speakers",
    lines: ["Diarization: who spoke when. The transcript says what was said; speaker segments,", "usually found by a separate step, are joined to it on the timestamps."],
  },
  tts: {
    out: "input text",
    lines: ["Speech synthesis: the pipeline in reverse. Text goes in, audio frames are generated", "left to right, and a decoder turns them back into a waveform."],
  },
};

export function mountAudio() {
  const controls = document.querySelector("#audio-controls");
  const svg = svgIn("#audio-viz", W, H, { label: "Audio as a waveform, a spectrogram and audio tokens, with speech recognition, diarization and synthesis" });
  const url = arrows(svg, "mm-aud", { ink: C.ink }, 6);
  const x = d3.scaleLinear().domain([0, DUR]).range([TX0, TX1]);
  const r = rng(21);
  let task = "asr";
  let time = DUR;

  // speech envelope: a bump per word
  const env = (t) => {
    for (const w of WORDS) if (t >= w.s && t <= w.e) return Math.sin((Math.PI * (t - w.s)) / (w.e - w.s)) ** 0.7;
    return 0;
  };
  const spkAt = (t) => SEGS.find((g) => t >= g.s - 0.05 && t <= g.e + 0.05)?.spk;

  /* ---- clip paths: input lanes reveal (TTS), output lane reveals (ASR, diarization) ---- */
  const defs = svg.append("defs");
  const clipIn = defs.append("clipPath").attr("id", "mm-aud-in").append("rect").attr("x", TX0 - 2).attr("y", 0).attr("height", H);
  const clipOut = defs.append("clipPath").attr("id", "mm-aud-out").append("rect").attr("x", TX0 - 2).attr("y", 0).attr("height", H);

  /* ---- lane labels ---- */
  const labels = [
    ["wave", ["waveform"]],
    ["spec", ["log-Mel", "spectrogram"]],
    ["tok", ["audio tokens"]],
  ];
  labels.forEach(([k, ls]) => {
    const L = LANES[k];
    const t = svg.append("text").attr("class", "viz-label").attr("x", 20).style("font-size", "11.5px");
    ls.forEach((l, i) =>
      t
        .append("tspan")
        .attr("x", 20)
        .attr("y", L.y + L.h / 2 + 4 - (ls.length - 1) * 7 + i * 14)
        .text(l)
    );
  });
  const outLabel = svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", LANES.out.y + LANES.out.h / 2 + 4).style("font-size", "11.5px");
  svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", LANES.spec.y + LANES.spec.h / 2 + 30).style("font-size", "11px").attr("opacity", 0.7).text("frequency ↑");

  // pipeline arrows between lanes (flip for synthesis)
  const flowY = [
    [LANES.wave.y + LANES.wave.h + 2, LANES.spec.y - 2],
    [LANES.spec.y + LANES.spec.h + 2, LANES.tok.y - 2],
    [LANES.tok.y + LANES.tok.h + 2, LANES.out.y - 2],
  ];
  const flow = svg
    .append("g")
    .selectAll("path")
    .data(flowY)
    .join("path")
    .attr("stroke", C.ink)
    .attr("stroke-width", 2.5)
    .attr("fill", "none")
    .attr("marker-end", url("ink"));

  /* ---- lane frames ---- */
  Object.values(LANES).forEach((L) => svg.append("rect").attr("x", TX0).attr("y", L.y).attr("width", TX1 - TX0).attr("height", L.h).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("opacity", 0.9));

  /* ---- waveform ---- */
  const inputs = svg.append("g").attr("clip-path", "url(#mm-aud-in)");
  const wy = LANES.wave.y + LANES.wave.h / 2;
  const waveSpk = inputs.append("g");
  let d = "";
  for (let px = TX0 + 1; px < TX1; px += 2) {
    const t = x.invert(px);
    const e = env(t);
    const a = Math.max(0.6, (LANES.wave.h / 2 - 4) * e * (0.45 + 0.55 * r()));
    d += `M${px},${wy - a}V${wy + a}`;
  }
  inputs.append("path").attr("d", d).attr("stroke", C.ink).attr("stroke-width", 1.4);

  /* ---- spectrogram ---- */
  const COLS = 60;
  const BINS = 20;
  const cw = (TX1 - TX0) / COLS;
  const bh = LANES.spec.h / BINS;
  const FORM = { A: [3, 8, 13], B: [5, 11, 16] };
  const heat = d3.scaleLinear().domain([0, 0.3, 0.65, 1]).range([C.white, C.pink, C.violet, C.galaxy]).clamp(true);
  const cells = [];
  for (let c = 0; c < COLS; c++) {
    const t = (c + 0.5) * (DUR / COLS);
    const e = Math.max(env(t - 0.03), env(t), env(t + 0.03));
    const sp = spkAt(t);
    for (let b = 0; b < BINS; b++) {
      let v = 0.06 * r();
      if (sp && e > 0) v += e * d3.sum(FORM[sp], (f) => Math.exp(-((b - f) ** 2) / 3)) * (0.65 + 0.35 * r());
      cells.push({ c, b, v });
    }
  }
  inputs
    .append("g")
    .selectAll("rect")
    .data(cells)
    .join("rect")
    .attr("x", (q) => TX0 + q.c * cw)
    .attr("y", (q) => LANES.spec.y + LANES.spec.h - (q.b + 1) * bh)
    .attr("width", cw + 0.4)
    .attr("height", bh + 0.4)
    .attr("fill", (q) => heat(q.v));

  /* ---- audio tokens ---- */
  const NT = 30;
  const tw = (TX1 - TX0) / NT;
  inputs
    .append("g")
    .selectAll("rect")
    .data(d3.range(NT))
    .join("rect")
    .attr("x", (i) => TX0 + i * tw + 3)
    .attr("y", LANES.tok.y + 3)
    .attr("width", tw - 6)
    .attr("height", LANES.tok.h - 6)
    .attr("rx", 2)
    .attr("fill", MOD.audio.fill)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.2);

  /* ---- outputs ---- */
  const outG = svg.append("g").attr("clip-path", "url(#mm-aud-out)");
  const oy = LANES.out.y;
  // transcript words
  const asrG = outG.append("g");
  asrG
    .selectAll("text.ts")
    .data(SEGS)
    .join("text")
    .attr("class", "ts")
    .attr("class", "viz-mono")
    .attr("x", (g) => x(g.s))
    .attr("y", oy + 18)
    .style("font-size", "11.5px")
    .attr("opacity", 0.75)
    .text((g) => `[${g.s.toFixed(2)} s]`);
  const wordG = asrG
    .selectAll("g.w")
    .data(WORDS)
    .join("g")
    .attr("class", "w")
    .attr("transform", (w) => `translate(${x(w.s)},${oy + 28})`);
  wordG
    .append("rect")
    .attr("width", (w) => Math.max(x(w.e) - x(w.s), w.w.length * 7.6 + 8))
    .attr("height", 28)
    .attr("rx", 2)
    .attr("fill", C.banana)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5);
  wordG.append("text").attr("class", "viz-mono").attr("x", 4).attr("y", 19).style("font-size", "12.5px").style("font-weight", 600).text((w) => w.w);
  // diarization bands
  const diarG = outG.append("g");
  const band = diarG
    .selectAll("g")
    .data(SEGS)
    .join("g")
    .attr("transform", (g) => `translate(${x(g.s)},${oy + 12})`);
  band
    .append("rect")
    .attr("width", (g) => x(g.e) - x(g.s))
    .attr("height", 46)
    .attr("rx", 2)
    .attr("fill", (g) => SPK[g.spk].fill)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2);
  band
    .append("text")
    .attr("class", "viz-label")
    .attr("x", 10)
    .attr("y", 28)
    .style("font-size", "12.5px")
    .style("fill", C.white)
    .text((g) => SPK[g.spk].label);
  // synthesis input text (always fully visible)
  const ttsG = svg.append("g");
  ttsG
    .selectAll("text")
    .data(SEGS)
    .join("text")
    .attr("class", "viz-mono")
    .attr("x", (g) => x(g.s))
    .attr("y", oy + 42)
    .style("font-size", "14px")
    .style("font-weight", 600)
    .text((g) => g.words.map((w) => w[0]).join(" "));
  // speaker tint on the waveform during diarization
  waveSpk
    .selectAll("rect")
    .data(SEGS)
    .join("rect")
    .attr("x", (g) => x(g.s))
    .attr("y", LANES.wave.y + 1)
    .attr("width", (g) => x(g.e) - x(g.s))
    .attr("height", LANES.wave.h - 2)
    .attr("fill", (g) => SPK[g.spk].fill);

  /* ---- time axis + playhead ---- */
  const axisY = LANES.out.y + LANES.out.h + 8;
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${axisY})`)
    .call(
      d3
        .axisBottom(x)
        .ticks(6)
        .tickFormat((v) => `${v} s`)
        .tickSizeOuter(0)
    )
    .selectAll("text")
    .style("font-size", "12.5px");
  const head = svg.append("line").attr("y1", LANES.wave.y - 6).attr("y2", LANES.out.y + LANES.out.h + 4).attr("stroke", C.orange).attr("stroke-width", 3);
  const expl = svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", axisY + 54).style("font-size", "14px");

  function render() {
    const px = x(time);
    const isTts = task === "tts";
    clipIn.attr("width", (isTts ? px : TX1) - TX0 + 4);
    clipOut.attr("width", (isTts ? TX1 : px) - TX0 + 4);
    head.attr("x1", px).attr("x2", px).attr("opacity", time >= DUR || reducedMotion ? 0 : 1);
  }

  function setTask(k) {
    task = k;
    asrG.style("display", k === "asr" ? null : "none");
    diarG.style("display", k === "diar" ? null : "none");
    ttsG.style("display", k === "tts" ? null : "none");
    waveSpk.selectAll("rect").attr("opacity", k === "diar" ? 0.25 : 0);
    outLabel.text(TASKS[k].out);
    flow.attr("d", ([a, b]) => (k === "tts" ? `M138,${b} V${a}` : `M138,${a} V${b}`));
    expl.selectAll("tspan").remove();
    TASKS[k].lines.forEach((l, i) => expl.append("tspan").attr("x", 20).attr("dy", i ? 20 : 0).text(l));
    render();
  }

  buttons(controls, {
    label: "Task",
    options: [
      { label: "Speech recognition", value: "asr" },
      { label: "Diarization", value: "diar" },
      { label: "Speech synthesis", value: "tts" },
    ],
    value: task,
    onChange: (k) => {
      setTask(k);
    },
  });
  setTask(task);

  if (reducedMotion) return;

  // sweep: 6 s of audio in 6 s, then hold the full result, then go again
  const CYCLE = DUR * 1000 + 2200;
  let timer = null;
  whileVisible(
    svg.node(),
    () => {
      timer = d3.timer((ms) => {
        const k = ms % CYCLE;
        time = Math.min(DUR, k / 1000);
        render();
      });
    },
    () => {
      timer?.stop();
      time = DUR;
      render();
    }
  );
}
