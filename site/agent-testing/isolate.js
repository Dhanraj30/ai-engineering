// Isolating the agent under test: real systems, a mock backend, a sandbox, or
// record → replay. The diagram shows where each call goes; the table compares
// the set-ups. Ratings and messages are illustrative.
import { d3, svgIn, C, buttons, visibleInterval, reducedMotion } from "../shared/js/viz.js";
import { arrows } from "./util.js";

const W = 900;
const H = 340;
const T = reducedMotion ? 0 : 500;

const MODES = [
  { id: "real", label: "Real systems" },
  { id: "mock", label: "Mock backend" },
  { id: "sandbox", label: "Sandbox" },
  { id: "replay", label: "Record → replay" },
];

const TABLE = [
  ["Side effects", "real refunds, real emails", "none", "contained, then deleted", "none"],
  ["Same result every run?", "no: data and services change", "tools yes; the model still varies", "mostly", "yes"],
  ["Speed", "slow, network-bound", "fast", "medium: set-up per run", "fastest"],
  ["Cost per run", "tokens + API fees + risk", "model tokens", "model tokens + compute", "almost nothing"],
  ["Realism", "full", "only as good as the fake", "high", "frozen at recording time"],
  ["Blind spot", "unsafe and flaky as a test", "behaviour the fake does not model", "outside services it still calls", "model or prompt changes; new paths"],
];

const REAL = [
  { name: "payments API", fill: C.salmon, warn: "moves real money" },
  { name: "orders database", fill: C.cyan, warn: "live customer data" },
  { name: "email service", fill: C.salmon, warn: "emails real people" },
];

const CASSETTE = [
  ["#1", "model", "call lookup_order(A-1042)"],
  ["#2", "tool", "{total: 42.50, delivered}"],
  ["#3", "model", "call issue_refund(42.50)"],
  ["#4", "tool", "{ok: true, id: R-7731}"],
  ["#5", "model", "“Refunded £42.50.”"],
];

export function mountIsolate() {
  const svg = svgIn("#iso-viz", W, H, { label: "Where an agent's calls go under four test set-ups" });
  const url = arrows(svg, "at-iso", { ink: C.ink, hl: C.orange }, 7);
  const tableEl = document.querySelector("#iso-table");

  /* ---- agent under test ---- */
  svg.append("rect").attr("x", 20).attr("y", 50).attr("width", 200).attr("height", 250).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 3);
  svg.append("text").attr("class", "viz-label").attr("x", 34).attr("y", 76).text("agent under test");
  const box = (x, y, w, h, fill, title, sub) => {
    svg.append("rect").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
    svg.append("text").attr("class", "viz-label").attr("x", x + w / 2).attr("y", y + h / 2 - 2).attr("text-anchor", "middle").style("font-size", "13px").text(title);
    svg.append("text").attr("class", "viz-text").attr("x", x + w / 2).attr("y", y + h / 2 + 15).attr("text-anchor", "middle").style("font-size", "11.5px").text(sub);
  };
  box(38, 96, 164, 66, C.magenta, "agent loop", "asks the model");
  box(38, 196, 164, 80, C.peach, "tool code", "validates, then calls out");

  /* ---- lines ---- */
  const P = {
    model: { from: [202, 129], direct: [580, 52], cas: [300, 150] },
    tool: { from: [202, 236], direct: [580, 214], cas: [300, 236] },
  };
  const lineD = (a, b) => `M${a[0]},${a[1]} C${(a[0] + b[0]) / 2},${a[1]} ${(a[0] + b[0]) / 2},${b[1]} ${b[0] - 4},${b[1]}`;
  const lines = svg
    .append("g")
    .selectAll("path")
    .data(["model", "tool"])
    .join("path")
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 2.5)
    .attr("marker-end", url("ink"));
  const lineLabel = svg
    .append("g")
    .selectAll("text")
    .data(["model calls", "tool calls"])
    .join("text")
    .attr("class", "viz-text halo")
    .style("font-size", "12px")
    .style("font-weight", 600)
    .text((d) => d);

  /* ---- right side: provider + backend ---- */
  const right = svg.append("g");
  const provider = right.append("g");
  provider.append("rect").attr("x", 580).attr("y", 22).attr("width", 300).attr("height", 60).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2.5);
  provider.append("text").attr("class", "viz-label").attr("x", 596).attr("y", 48).style("font-size", "13px").text("model API");
  const provSub = provider.append("text").attr("class", "viz-text").attr("x", 596).attr("y", 68).style("font-size", "12px");

  const backend = right.append("g");

  /* ---- cassette (replay only) ---- */
  const cas = svg.append("g").attr("opacity", 0);
  cas.append("rect").attr("x", 300).attr("y", 104).attr("width", 250).attr("height", 196).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 3);
  cas.append("rect").attr("x", 316).attr("y", 116).attr("width", 218).attr("height", 30).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  [350, 500].forEach((cx) => cas.append("circle").attr("cx", cx).attr("cy", 131).attr("r", 10).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5));
  cas.append("text").attr("class", "viz-mono").attr("x", 425).attr("y", 136).attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 600).text("cassette.yaml");
  CASSETTE.forEach(([n, who, what], i) => {
    const t = cas.append("text").attr("class", "viz-mono").attr("x", 314).attr("y", 170 + i * 21).style("font-size", "11px");
    t.append("tspan").style("font-weight", 600).text(`${n} ${who === "model" ? "model" : "tool "} `);
    t.append("tspan").text(what);
  });
  cas.append("text").attr("class", "viz-text").attr("x", 425).attr("y", 318).attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 600).text("a call not on the tape → the test fails loudly");

  const caption = svg.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 26).style("font-size", "13px").style("font-weight", 600);

  /* ---- packets ---- */
  const packetsG = svg.append("g");
  let mode = "real";
  let tick = 0;

  function drawBackend() {
    backend.selectAll("*").remove();
    if (mode === "real" || mode === "replay") {
      REAL.forEach((r, i) => {
        const y = 114 + i * 68;
        backend.append("rect").attr("x", 580).attr("y", y).attr("width", 150).attr("height", 52).attr("fill", r.fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
        backend.append("text").attr("class", "viz-text").attr("x", 655).attr("y", y + 31).attr("text-anchor", "middle").style("font-size", "13px").style("font-weight", 600).text(r.name);
        backend.append("text").attr("class", "viz-text").attr("x", 742).attr("y", y + 31).style("font-size", "12px").style("fill", C.rose).style("font-weight", 600).text(`⚠ ${r.warn}`);
      });
    } else if (mode === "mock") {
      backend.append("rect").attr("x", 580).attr("y", 110).attr("width", 300).attr("height", 210).attr("fill", C.mist).attr("stroke", C.ink).attr("stroke-width", 2.5);
      backend.append("text").attr("class", "viz-label").attr("x", 596).attr("y", 136).style("font-size", "13px").text("mock backend · in memory");
      const lines = [
        ["orders = {A-1042: £42.50}", false],
        ["refund > order total → error", true],
        ["refund > £100 → approval queue", true],
        ["send_email → appended to a list", false],
      ];
      lines.forEach(([t, rule], i) => {
        backend.append("text").attr("class", "viz-mono").attr("x", 596).attr("y", 166 + i * 26).style("font-size", "12px").style("font-weight", rule ? 600 : 400).text(t);
      });
      backend.append("text").attr("class", "viz-text").attr("x", 596).attr("y", 282).style("font-size", "12px").style("font-weight", 600).text("rules live in code:");
      backend.append("text").attr("class", "viz-text").attr("x", 596).attr("y", 299).style("font-size", "12px").text("they hold whatever the model says");
    } else if (mode === "sandbox") {
      backend.append("rect").attr("x", 572).attr("y", 104).attr("width", 316).attr("height", 222).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("stroke-dasharray", "8 5");
      backend.append("text").attr("class", "viz-label").attr("x", 586).attr("y", 126).style("font-size", "12px").text("throwaway copy · one per run");
      REAL.forEach((r, i) => {
        const y = 138 + i * 50;
        backend.append("rect").attr("x", 586).attr("y", y).attr("width", 150).attr("height", 40).attr("fill", C.paper).attr("stroke", C.ink).attr("stroke-width", 2);
        backend.append("text").attr("class", "viz-text").attr("x", 661).attr("y", y + 25).attr("text-anchor", "middle").style("font-size", "12.5px").text(`${r.name} (copy)`);
      });
      backend.append("text").attr("class", "viz-text").attr("x", 748).attr("y", 170).style("font-size", "12px").text("created from");
      backend.append("text").attr("class", "viz-text").attr("x", 748).attr("y", 186).style("font-size", "12px").text("a snapshot,");
      backend.append("text").attr("class", "viz-text").attr("x", 748).attr("y", 202).style("font-size", "12px").text("deleted after");
      backend.append("text").attr("class", "viz-mono").attr("x", 586).attr("y", 314).style("font-size", "12px").style("font-weight", 600).text("create → run → check → destroy");
    }
  }

  function draw() {
    const replay = mode === "replay";
    lines
      .transition("route")
      .duration(T)
      .attr("d", (k) => lineD(P[k].from, replay ? P[k].cas : P[k].direct))
      .attr("stroke-dasharray", null);
    lineLabel.attr("x", 252).attr("y", (d, i) => [84, 214][i]).transition("route").duration(T).attr("opacity", replay ? 0 : 1);
    cas.transition("route").duration(T).attr("opacity", replay ? 1 : 0);
    right.transition("route").duration(T).attr("opacity", replay ? 0.22 : 1);
    provSub.text(
      {
        real: "the real model: real tokens, real cost",
        mock: "the real model: real tokens, real cost",
        sandbox: "the real model: real tokens, real cost",
        replay: "not called: answers come from the tape",
      }[mode]
    );
    drawBackend();
    caption.text(
      {
        real: "Every call leaves the test and touches production.",
        mock: "Tool calls stay in memory; only the model is real.",
        sandbox: "Calls go to a copy of the world that is thrown away.",
        replay: "Recorded once for real, then played back: nothing leaves the test.",
      }[mode]
    );
    // table: highlight the active column
    const col = MODES.findIndex((m) => m.id === mode) + 1;
    tableEl.querySelectorAll("tr").forEach((tr) => [...tr.children].forEach((c, j) => c.classList.toggle("is-active", j === col)));
  }

  /* ---- table ---- */
  tableEl.innerHTML = `<table class="table at-cmp"><thead><tr><th></th>${MODES.map((m) => `<th>${m.label}</th>`).join("")}</tr></thead>
    <tbody>${TABLE.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

  /* ---- packets: show traffic, flaky in "real" ---- */
  function emit() {
    const k = tick++ % 2 ? "tool" : "model";
    const path = lines.filter((d) => d === k).node();
    if (!path || !path.getAttribute("d")) return;
    const L = path.getTotalLength();
    const flaky = mode === "real" && tick % 3 === 0;
    const dur = { real: 1700, mock: 650, sandbox: 1050, replay: 380 }[mode];
    const dot = packetsG.append("circle").attr("r", 7).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2);
    dot
      .transition("packet")
      .duration(dur)
      .ease(d3.easeCubicInOut)
      .attrTween("transform", () => (t) => {
        const p = path.getPointAtLength(t * (flaky ? 0.7 : 1) * L);
        return `translate(${p.x},${p.y})`;
      })
      .on("end", function () {
        if (flaky) {
          d3.select(this).attr("fill", C.red).transition("packet").duration(500).attr("opacity", 0).remove();
        } else d3.select(this).remove();
      });
  }

  buttons(document.querySelector("#iso-controls"), {
    small: true,
    label: "Test set-up",
    value: mode,
    options: MODES.map((m) => ({ label: m.label, value: m.id })),
    onChange: (v) => {
      mode = v;
      packetsG.selectAll("*").interrupt("packet").remove();
      draw();
    },
  });

  draw();
  if (!reducedMotion) visibleInterval(svg.node(), emit, 750);
}
