// Latency and cost of one request: TTFT + TPOT × (n − 1), streamed in real time,
// and (input × price) + (output × price), checked against the notes' example constraints.
import { d3, svgIn, C, slider, button, reducedMotion } from "../shared/js/viz.js";

const STREAM =
  "Thanks for reaching out. I checked your account and your last order shipped on Monday. The tracking link is in the email we sent you. If the parcel has not arrived within five working days, reply here and I will open a claim with the courier for you. Is there anything else I can help with today? ";

export function mountLatency() {
  const W = 1100;
  const H = 360;
  const svg = svgIn("#lat-viz", W, H, { label: "Request timeline: time to first token, then one token every TPOT" });
  const m = { l: 40, r: 40 };
  const x = d3.scaleLinear().range([m.l, W - m.r]);
  const TY = 70;

  svg.append("text").attr("class", "viz-label").attr("x", m.l).attr("y", 26).text("one request, on a clock");
  const axis = svg.append("g").attr("class", "axis").attr("transform", `translate(0,${TY + 52})`);
  const ttftR = svg.append("rect").attr("y", TY).attr("height", 40).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2);
  const decR = svg.append("rect").attr("y", TY).attr("height", 40).attr("fill", C.magenta).attr("fill-opacity", 0.18).attr("stroke", C.ink).attr("stroke-width", 2);
  const ticks = svg.append("g");
  const ttftT = svg.append("text").attr("class", "viz-label halo").attr("y", TY - 8).style("font-size", "11px");
  const decT = svg.append("text").attr("class", "viz-label halo").attr("y", TY - 8).style("font-size", "11px");
  const totLine = svg.append("line").attr("y1", TY - 22).attr("y2", TY + 48).attr("stroke", C.ink).attr("stroke-width", 2.5);
  const totT = svg.append("text").attr("class", "viz-label halo").attr("y", TY - 26).attr("text-anchor", "end").style("font-size", "12px");
  const cursor = svg.append("line").attr("y1", TY - 4).attr("y2", TY + 44).attr("stroke", C.orange).attr("stroke-width", 4).attr("opacity", 0);
  svg.append("text").attr("class", "viz-text").attr("x", W - m.r).attr("y", TY + 88).attr("text-anchor", "end").style("font-size", "12px").text("seconds since the request was sent →");

  // stream box
  const sy = 182;
  svg.append("rect").attr("x", m.l).attr("y", sy).attr("width", W - m.l - m.r).attr("height", 62).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("text").attr("class", "viz-label").attr("x", m.l + 12).attr("y", sy + 20).style("font-size", "10.5px").text("what the user sees");
  const streamT = svg.append("text").attr("class", "viz-text").attr("x", m.l + 12).attr("y", sy + 46).style("font-size", "15px");
  const clockT = svg.append("text").attr("class", "viz-mono").attr("x", W - m.r - 12).attr("y", sy + 20).attr("text-anchor", "end").style("font-size", "11.5px");

  // cost + constraints
  const cy = 280;
  svg.append("text").attr("class", "viz-label").attr("x", m.l).attr("y", cy).style("font-size", "11px").text("cost per request");
  const costT = svg.append("text").attr("class", "viz-mono").attr("x", m.l).attr("y", cy + 26).style("font-size", "14px");
  const costT2 = svg.append("text").attr("class", "viz-text").attr("x", m.l).attr("y", cy + 50).style("font-size", "12.5px");
  const chips = svg.append("g").attr("transform", `translate(${W - m.r - 470},${cy - 6})`);
  const chip = (x0, label) => {
    const g = chips.append("g").attr("transform", `translate(${x0},0)`);
    const r = g.append("rect").attr("width", 225).attr("height", 52).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("text").attr("class", "viz-label").attr("x", 12).attr("y", 20).style("font-size", "11px").text(label);
    const t = g.append("text").attr("class", "viz-mono").attr("x", 12).attr("y", 41).style("font-size", "13px");
    return { r, t };
  };
  const cTTFT = chip(0, "constraint · TTFT < 1 s");
  const cCost = chip(245, "constraint · cost < $0.01");

  const st = { inTok: 2000, outTok: 300, ttft: 600, tpot: 25, pin: 1, pout: 4 };
  let streaming = null;

  const total = () => st.ttft + st.tpot * (st.outTok - 1);
  const cost = () => (st.inTok * st.pin + st.outTok * st.pout) / 1e6;
  const words = STREAM.split(/(?<= )/);
  const textFor = (k) => {
    let s = "";
    for (let i = 0; i < k; i++) s += words[i % words.length];
    return s.length > 118 ? "…" + s.slice(-117) : s;
  };

  function draw() {
    const T = total();
    x.domain([0, Math.max(T * 1.05, 1500)]);
    axis.call(d3.axisBottom(x).ticks(10).tickFormat((v) => `${(v / 1000).toFixed(v < 10000 && v % 1000 ? 1 : 0)} s`));
    ttftR.attr("x", x(0)).attr("width", x(st.ttft) - x(0));
    decR.attr("x", x(st.ttft)).attr("width", Math.max(0, x(T) - x(st.ttft)));
    const every = Math.ceil(st.outTok / 160);
    const tks = d3.range(0, st.outTok, every).map((i) => st.ttft + i * st.tpot);
    ticks
      .selectAll("line")
      .data(tks)
      .join("line")
      .attr("x1", (t) => x(t))
      .attr("x2", (t) => x(t))
      .attr("y1", TY + 8)
      .attr("y2", TY + 32)
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.2)
      .attr("opacity", 0.6);
    const ttftLabel = `TTFT ${(st.ttft / 1000).toFixed(2)} s: queue + prefill`;
    ttftT.attr("x", x(0)).text(ttftLabel);
    const decX = Math.max(x(st.ttft) + 8, x(0) + ttftLabel.length * 7.6 + 16);
    decT.attr("x", decX).text(`then ${st.outTok - 1} more tokens × TPOT ${st.tpot} ms`).attr("opacity", decX > x(T) - 260 ? 0 : 1);
    totLine.attr("x1", x(T)).attr("x2", x(T));
    totT.attr("x", x(T) - 6).text(`total ≈ ${(T / 1000).toFixed(2)} s`);

    const c = cost();
    costT.text(`${st.inTok.toLocaleString()} in × $${st.pin}/M + ${st.outTok.toLocaleString()} out × $${st.pout}/M = $${c.toFixed(4)}`);
    costT2.text(`≈ $${Math.round(c * 1e6).toLocaleString()} per million requests · output is ${Math.round((100 * st.outTok * st.pout) / (st.inTok * st.pin + st.outTok * st.pout))}% of the bill`);
    const okT = st.ttft < 1000;
    const okC = c < 0.01;
    cTTFT.r.attr("fill", okT ? C.mint : C.salmon);
    cTTFT.t.text(`${(st.ttft / 1000).toFixed(2)} s  ${okT ? "✓ pass" : "✗ fail"}`);
    cCost.r.attr("fill", okC ? C.mint : C.salmon);
    cCost.t.text(`$${c.toFixed(4)}  ${okC ? "✓ pass" : "✗ fail"}`);
    if (!streaming) {
      streamT.text(textFor(Math.min(st.outTok, 24)) + (st.outTok > 24 ? " …" : ""));
      clockT.text("press Stream to replay at real speed");
    }
  }

  function stream() {
    streaming?.stop();
    const T = total();
    const speed = T > 15000 ? T / 15000 : 1; // cap the replay at 15 s
    cursor.attr("opacity", 1);
    streaming = d3.timer((el) => {
      const t = el * speed;
      cursor.attr("x1", x(Math.min(t, T))).attr("x2", x(Math.min(t, T)));
      const k = t < st.ttft ? 0 : Math.min(st.outTok, 1 + Math.floor((t - st.ttft) / st.tpot));
      streamT.text(k ? textFor(k) : "");
      clockT.text(`t = ${(Math.min(t, T) / 1000).toFixed(2)} s · ${k} / ${st.outTok} tokens${speed > 1 ? ` · replay ×${speed.toFixed(1)}` : ""}${k === 0 ? " · waiting for the first token…" : ""}`);
      if (t >= T) {
        streaming.stop();
        streaming = null;
        cursor.transition("cur").delay(800).duration(300).attr("opacity", 0);
      }
    });
  }

  const ctr = document.querySelector("#lat-controls");
  const mk = (parent, label, key, min, max, step, fmt) =>
    slider(parent, {
      label,
      min,
      max,
      step,
      value: st[key],
      format: fmt,
      onInput: (v) => {
        st[key] = v;
        streaming?.stop();
        streaming = null;
        cursor.attr("opacity", 0);
        draw();
      },
    });
  mk(ctr, "Input tokens", "inTok", 100, 20000, 100, (v) => v.toLocaleString());
  mk(ctr, "Output tokens n", "outTok", 10, 1000, 10, (v) => v.toLocaleString());
  mk(ctr, "TTFT", "ttft", 100, 3000, 50, (v) => `${v} ms`);
  mk(ctr, "TPOT", "tpot", 5, 100, 1, (v) => `${v} ms`);
  const act = document.querySelector("#lat-actions");
  mk(act, "Input price", "pin", 0.1, 15, 0.1, (v) => `$${v.toFixed(2)} / M tokens`);
  mk(act, "Output price", "pout", 0.2, 60, 0.2, (v) => `$${v.toFixed(2)} / M tokens`);
  button(act, "Stream ▶", () => {
    if (reducedMotion) return draw();
    stream();
  });
  draw();
}
