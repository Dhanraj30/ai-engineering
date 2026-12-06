// Worked designs A, B and C as tabbed, animated architecture diagrams, plus a
// back-of-envelope vector-storage calculator for design A.
import { d3, svgIn, C, buttons, button, slider, whileVisible, reducedMotion, rng } from "../shared/js/viz.js";
import { arrowMarker, setWrapped } from "./util.js";

const W = 1100;
const H = 520;

function node(g, { x, y, w, h, title, lines = [], fill = C.white, size = 11 }) {
  const n = g.append("g").attr("class", "dn").attr("transform", `translate(${x},${y})`);
  n.append("rect").attr("class", "nr").attr("width", w).attr("height", h).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2);
  const lh = size + 4;
  const y0 = h / 2 - (lines.length * lh) / 2 + 4;
  n.append("text").attr("class", "viz-label").attr("x", w / 2).attr("y", y0).attr("text-anchor", "middle").style("font-size", "12px").text(title);
  lines.forEach((l, i) =>
    n
      .append("text")
      .attr("class", "viz-text")
      .attr("x", w / 2)
      .attr("y", y0 + (i + 1) * lh)
      .attr("text-anchor", "middle")
      .style("font-size", `${size}px`)
      .text(l)
  );
  return n;
}

const link = (g, d, arrow, { dashed = false, width = 2 } = {}) =>
  g
    .append("path")
    .attr("d", d)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", width)
    .attr("stroke-dasharray", dashed ? "6 5" : null)
    .attr("marker-end", arrow);

/** Move `el` along the polyline `pts` at constant speed. Returns the transition. */
function travel(el, pts, { speed = 0.45, name = "route", delay = 0 } = {}) {
  const path = d3.line()(pts);
  const tmp = document.createElementNS("http://www.w3.org/2000/svg", "path");
  tmp.setAttribute("d", path);
  const len = tmp.getTotalLength();
  return el
    .interrupt(name)
    .attr("transform", `translate(${pts[0]})`)
    .transition(name)
    .delay(delay)
    .duration(reducedMotion ? 0 : len / speed)
    .ease(d3.easeLinear)
    .tween("pos", () => (t) => {
      const p = tmp.getPointAtLength(t * len);
      el.attr("transform", `translate(${p.x},${p.y})`);
    });
}

const fact = (title, items) => `<div class="dn-fact"><h4>${title}</h4><ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul></div>`;

/* =========================================================== A */
function buildA(g, arrow) {
  g.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 32).text("ingestion · offline");
  const ING = [
    { x: 20, w: 170, title: "sources", lines: ["SharePoint · Confluence", "Drive · tickets"] },
    { x: 215, w: 150, title: "connectors", lines: ["incremental sync", "change feeds / webhooks"] },
    { x: 390, w: 150, title: "parse", lines: ["layout-aware PDFs", "tables kept as tables"] },
    { x: 565, w: 150, title: "chunk", lines: ["~400–800 tokens", "+ contextual headers"] },
    { x: 740, w: 120, title: "embed", lines: ["re-embed only", "changed docs"] },
    { x: 885, w: 195, title: "indexes", lines: ["BM25 + vector", "metadata · ACL groups"], fill: C.cyan },
  ];
  ING.forEach((n, i) => {
    node(g, { ...n, y: 48, h: 74 });
    if (i < ING.length - 1) link(g, `M${n.x + n.w},85 H${ING[i + 1].x - 2}`, arrow);
  });
  const ingDoc = g.append("g").style("opacity", 0);
  ingDoc.append("rect").attr("x", -8).attr("y", -10).attr("width", 16).attr("height", 20).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 1.5);

  g.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 214).text("query path · online");
  const QW = 116;
  const qx = (i) => 20 + i * 134.86;
  const qy = 225;
  const QH = 72;
  const Q = [
    { title: "gateway", lines: ["auth: user identity", "+ group memberships"] },
    { title: "rewrite", lines: ["query rewriting", "with chat history"] },
    { title: "retrieve", lines: ["hybrid + ACL filter", "top 50"], fill: C.cyan },
    { title: "rerank", lines: ["cross-encoder", "top 8"] },
    { title: "prompt", lines: ["numbered sources"], fill: C.peach },
    { title: "model", lines: ["mid-size; stronger", "for multi-doc"], fill: C.magenta },
    { title: "output check", lines: ["citations support", "claims · PII policy"], fill: C.salmon },
    { title: "answer", lines: ["streamed, with", "citations"], fill: C.banana },
  ];
  const qn = Q.map((n, i) => {
    const el = node(g, { ...n, x: qx(i), y: qy, w: QW, h: QH });
    if (i < Q.length - 1) link(g, `M${qx(i) + QW},${qy + 36} H${qx(i + 1) - 2}`, arrow);
    return el;
  });
  link(g, `M982,122 V170 H${qx(2) + QW / 2} V${qy - 2}`, arrow, { dashed: true });
  g.append("text").attr("class", "viz-text halo").attr("x", 660).attr("y", 165).attr("text-anchor", "middle").style("font-size", "12px").text("search both indexes, filtered by the user's groups");

  // candidate funnel + answer
  const cands = d3.range(50).map((k) => ({ k, keep: [3, 7, 12, 18, 21, 30, 38, 44].indexOf(k) }));
  const gx = (k) => qx(2) - 62 + (k % 10) * 24;
  const gy = (k) => 336 + Math.floor(k / 10) * 17;
  const sx = (j) => qx(3) + 8 + j * 30;
  const chip = g
    .append("g")
    .selectAll("g")
    .data(cands)
    .join("g")
    .style("opacity", 0);
  chip.append("rect").attr("width", 20).attr("height", 13).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
  chip
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", 10)
    .attr("y", 10)
    .attr("text-anchor", "middle")
    .style("font-size", "8.5px")
    .style("font-weight", 700)
    .text((d) => (d.keep >= 0 ? d.keep + 1 : ""));
  const candLabel = g.append("text").attr("class", "viz-text").attr("x", qx(2) + 58).attr("y", 438).attr("text-anchor", "middle").style("font-size", "12px").style("opacity", 0);
  const srcLabel = g.append("text").attr("class", "viz-text").attr("x", sx(0)).attr("y", 476).style("font-size", "12px").style("opacity", 0).text("top 8 become numbered sources [1]–[8]");

  const bars = g.append("g").attr("transform", `translate(${qx(5)},336)`);
  const BL = [0.92, 0.78, 0.96, 0.6];
  const barW = qx(7) + QW - qx(5);
  const tok = bars
    .selectAll("rect")
    .data(BL)
    .join("rect")
    .attr("y", (d, i) => i * 20)
    .attr("height", 11)
    .attr("width", 0)
    .attr("fill", C.stone);
  const cites = bars
    .selectAll("g")
    .data([
      [0, "[2]"],
      [2, "[5]"],
    ])
    .join("g")
    .attr("transform", ([i]) => `translate(${barW * BL[i] + 6},${i * 20 - 2})`)
    .style("opacity", 0);
  cites.append("rect").attr("width", 26).attr("height", 15).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 1.5);
  cites
    .append("text")
    .attr("class", "viz-mono")
    .attr("x", 13)
    .attr("y", 11.5)
    .attr("text-anchor", "middle")
    .style("font-size", "9.5px")
    .text(([, t]) => t);
  const ansLabel = g.append("text").attr("class", "viz-text").attr("x", qx(5)).attr("y", 438).style("font-size", "12px").style("opacity", 0).text("the model streams an answer that cites its sources");

  const packet = g.append("circle").attr("r", 9).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5).style("opacity", 0);
  let timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, reducedMotion ? 0 : ms));

  function resetVisuals() {
    chip.interrupt("fx").style("opacity", 0).attr("transform", (d) => `translate(${gx(d.k)},${gy(d.k)})`);
    chip.select("rect").attr("fill", C.white);
    candLabel.style("opacity", 0);
    srcLabel.style("opacity", 0);
    tok.interrupt("fx").attr("width", 0);
    cites.interrupt("fx").style("opacity", 0);
    ansLabel.style("opacity", 0);
    qn.forEach((n) => n.select(".nr").attr("stroke-width", 2));
  }

  function run() {
    timers.forEach(clearTimeout);
    timers = [];
    resetVisuals();
    // a document syncs into the index first
    travel(ingDoc.style("opacity", 1), [[105, 85], [982, 85]], { speed: 0.9, name: "ing" }).on("end", () => ingDoc.style("opacity", 0));
    const cy = qy + QH; // ride the bottom edge of the boxes, clear of their labels
    const stops = Q.map((n, i) => [qx(i) + QW / 2, cy]);
    const seg = 700;
    packet.style("opacity", 1).attr("transform", `translate(${stops[0]})`);
    stops.forEach((p, i) => {
      later(() => {
        qn.forEach((n, j) => n.select(".nr").attr("stroke-width", j === i ? 4 : 2));
        packet
          .interrupt("hop")
          .transition("hop")
          .duration(reducedMotion ? 0 : seg - 120)
          .ease(d3.easeCubicInOut)
          .attr("transform", `translate(${p})`);
      }, 900 + i * seg);
    });
    const at = (i) => 900 + i * seg + seg - 120;
    later(() => {
      chip.transition("fx").delay((d) => d.k * 8).duration(200).style("opacity", 1);
      candLabel.text("50 candidates, already filtered by permissions").transition("fx").duration(300).style("opacity", 1);
    }, at(2));
    later(() => {
      chip
        .filter((d) => d.keep < 0)
        .transition("fx")
        .duration(400)
        .style("opacity", 0.15);
      chip
        .filter((d) => d.keep >= 0)
        .select("rect")
        .attr("fill", C.cyan);
      candLabel.text("the reranker keeps the best 8");
    }, at(3));
    later(() => {
      chip
        .filter((d) => d.keep >= 0)
        .transition("fx")
        .duration(700)
        .ease(d3.easeCubicInOut)
        .attr("transform", (d) => `translate(${sx(d.keep)},452)`)
        .style("opacity", 1);
      chip.filter((d) => d.keep < 0).transition("fx").duration(400).style("opacity", 0);
      candLabel.transition("fx").duration(300).style("opacity", 0);
      srcLabel.transition("fx").duration(400).style("opacity", 1);
    }, at(4));
    later(() => {
      tok
        .transition("fx")
        .delay((d, i) => i * 260)
        .duration(500)
        .ease(d3.easeLinear)
        .attr("width", (d) => barW * d);
      cites.transition("fx").delay(([i]) => i * 260 + 500).duration(200).style("opacity", 1);
      ansLabel.transition("fx").duration(300).style("opacity", 1);
    }, at(5));
    later(() => packet.transition("hop").duration(300).style("opacity", 0), at(7) + 400);
  }

  return {
    start() {
      run();
      this._loop = setInterval(run, 9000);
    },
    stop() {
      clearInterval(this._loop);
      timers.forEach(clearTimeout);
      packet.interrupt("hop");
      ingDoc.interrupt("ing");
    },
    actions(el) {
      button(el, "Send another query", () => {
        this.stop();
        this.start();
      });
    },
    notes: [
      fact("Requirements (assumed)", ["20k employees", "~5M documents across SharePoint, Confluence, Drive and tickets", "answers must respect document permissions", "p95 time-to-first-token &lt; 2 s; cite sources", "peak ~50 QPS"]),
      fact("Model choices", ["a mid-size model for most queries", "route complex multi-document questions to a stronger model", "semantic cache only for non-personal, public-to-all queries", "prompt-cache the system prompt"]),
      fact("Evaluation", ["300+ real questions labelled with relevant docs and reference answers, built with each department", "retrieval recall@10 and MRR", "faithfulness and answer correctness via a validated judge", "slices by department and doc type; regression gate in CI"]),
      fact("Scale &amp; cost", ["5M docs × ~10 chunks ≈ 50M chunks", "1,024 dims × 4 bytes ≈ 200 GB of raw vectors → shard or compress (PQ, lower precision)", "~3k input + 300 output tokens per query → cost per query × daily queries"]),
      fact("Risks", ["permission leaks → enforce in retrieval, test with red-team accounts", "stale content → freshness boost, show dates", "parsing errors on scanned or complex PDFs", "low adoption → integrate into Slack/Teams"]),
    ].join(""),
  };
}

/* =========================================================== B */
function buildB(g, arrow) {
  const N = {
    cust: { x: 20, y: 200, w: 140, h: 80, title: "customer", lines: ["chat or email"], fill: C.peach },
    inG: { x: 185, y: 200, w: 150, h: 80, title: "input guardrails", lines: ["PII masking", "injection · abuse"], fill: C.salmon },
    router: { x: 360, y: 200, w: 110, h: 80, title: "router", lines: ["classify intent"], fill: C.white },
    faq: { x: 520, y: 40, w: 240, h: 80, title: "FAQ · RAG", lines: ["over the policy knowledge base"], fill: C.cyan },
    human: { x: 520, y: 380, w: 240, h: 80, title: "human", lines: ["approvals · escalations", "handed a summary"], fill: C.banana },
    outG: { x: 788, y: 200, w: 168, h: 80, title: "output guardrails", lines: ["policy · tone", "no promises outside policy"], fill: C.salmon },
    resp: { x: 975, y: 200, w: 105, h: 80, title: "response", lines: [], fill: C.white },
  };
  const nodes = {};
  Object.entries(N).forEach(([k, n]) => (nodes[k] = node(g, { ...n, size: 10.5 })));
  // agent with tools
  const agent = g.append("g").attr("transform", "translate(520,160)");
  agent.append("rect").attr("class", "nr").attr("width", 240).attr("height", 170).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2);
  agent.append("text").attr("class", "viz-label").attr("x", 120).attr("y", 22).attr("text-anchor", "middle").style("font-size", "12px").text("agent with tools");
  const TOOLS = ["lookup_order(order_id)", "issue_refund(order_id, amount)", "create_ticket(summary, priority)"];
  const tool = agent
    .selectAll("g.tool")
    .data(TOOLS)
    .join("g")
    .attr("class", "tool")
    .attr("transform", (d, i) => `translate(10,${36 + i * 38})`);
  tool.append("rect").attr("width", 220).attr("height", 28).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
  tool.append("text").attr("class", "viz-mono").attr("x", 8).attr("y", 18).style("font-size", "10.5px").text((d) => d);
  const limitTag = g.append("g").attr("transform", "translate(652,342)").style("opacity", 0);
  limitTag.append("rect").attr("width", 116).attr("height", 24).attr("fill", C.red).attr("stroke", C.ink).attr("stroke-width", 1.5);
  limitTag.append("text").attr("class", "viz-mono").attr("x", 58).attr("y", 16).attr("text-anchor", "middle").style("font-size", "10.5px").style("fill", C.white).style("font-weight", 700).text("amount > limit");

  // links
  link(g, "M160,240 H183", arrow);
  link(g, "M335,240 H358", arrow);
  link(g, "M470,226 H490 V80 H518", arrow);
  link(g, "M470,240 H518", arrow);
  link(g, "M470,254 H490 V420 H518", arrow);
  link(g, "M760,80 H774 V226 H786", arrow);
  link(g, "M760,240 H786", arrow);
  link(g, "M956,240 H973", arrow);
  link(g, "M760,420 H1027 V284", arrow);
  link(g, "M640,330 V378", arrow, { dashed: true });

  // router categories
  const CATS = ["FAQ", "order status", "refund", "complaint", "out of scope"];
  const cat = g
    .append("g")
    .selectAll("text")
    .data(CATS)
    .join("text")
    .attr("class", "viz-mono")
    .attr("x", 470)
    .attr("y", (d, i) => 112 + i * 16)
    .attr("text-anchor", "end")
    .style("font-size", "11px")
    .text((d) => d);
  g.append("text").attr("class", "viz-label").attr("x", 470).attr("y", 94).attr("text-anchor", "end").text("routes");

  // request bubble
  g.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 34).text("customer says");
  const say = g.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 64).style("font-size", "17px").style("font-weight", 600);
  const outcome = g.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 118).style("font-size", "13px").style("font-weight", 600);

  // escalation triggers
  g.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 330).text("escalation triggers");
  const TRIG = ["low confidence", "repeated misunderstanding", "negative sentiment", "legal / safety keywords", "explicit request for a human"];
  const trig = g
    .append("g")
    .selectAll("g")
    .data(TRIG)
    .join("g")
    .attr("transform", (d, i) => `translate(20,${346 + i * 26})`);
  trig.append("rect").attr("width", 14).attr("height", 14).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
  trig.append("text").attr("class", "viz-text").attr("x", 24).attr("y", 12).style("font-size", "13px").text((d) => d);

  // safety
  g.append("text").attr("class", "viz-label").attr("x", 800).attr("y", 316).text("safety, in code");
  ["refund limit checked by the tool", "idempotency keys on refunds", "audit log of every action"].forEach((t, i) =>
    g
      .append("text")
      .attr("class", "viz-text")
      .attr("x", 800)
      .attr("y", 338 + i * 19)
      .style("font-size", "12.5px")
      .text(`· ${t}`)
  );

  const base = [
    [90, 240],
    [260, 240],
    [415, 240],
  ];
  const REQ = [
    { label: "Policy question", q: "“What's your returns policy?”", cat: 0, path: [...base, [490, 240], [490, 80], [640, 80], [774, 80], [774, 240], [872, 240], [1027, 240]], hl: ["faq", "outG", "resp"], out: "Answered from the policy knowledge base, checked by output guardrails." },
    { label: "Order status", q: "“Where is my order?”", cat: 1, tool: 0, path: [...base, [500, 240], [540, 210], [640, 210], [760, 240], [872, 240], [1027, 240]], hl: ["outG", "resp"], out: "The agent calls lookup_order and answers with the result." },
    { label: "Refund, within limit", q: "“My item arrived broken. Can I get a refund?”", cat: 2, tool: 1, path: [...base, [500, 240], [540, 248], [640, 248], [760, 240], [872, 240], [1027, 240]], hl: ["outG", "resp"], out: "issue_refund runs: the amount is within the limit, with an idempotency key and an audit-log entry." },
    { label: "Refund, over limit", q: "“Refund my whole order, please.”", cat: 2, tool: 1, over: true, path: [...base, [500, 240], [540, 248], [640, 248], [640, 330], [640, 420], [760, 420], [1027, 420], [1027, 282]], hl: ["human", "resp"], out: "The tool itself rejects the amount: above the limit it needs human approval." },
    { label: "Wants a human", q: "“Let me talk to a person.”", cat: 4, trig: 4, path: [...base, [490, 240], [490, 420], [640, 420], [760, 420], [1027, 420], [1027, 282]], hl: ["human", "resp"], out: "Escalated with a summary, so the customer doesn't have to repeat themselves." },
  ];

  const packet = g.append("circle").attr("r", 9).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5).style("opacity", 0);
  let pick = null;
  let idx = 0;
  let loop = null;
  let picker = null;

  function play(r) {
    setWrapped(say, r.q, 30, 22);
    outcome.text("").style("fill", C.ink);
    cat.style("fill", (d, i) => (i === r.cat ? C.rose : C.ink)).style("font-weight", (d, i) => (i === r.cat ? 700 : 400));
    tool.select("rect").attr("fill", (d, i) => (i === r.tool ? C.orange : C.white));
    limitTag.style("opacity", 0);
    trig.select("rect").attr("fill", (d, i) => (i === r.trig ? C.red : C.white));
    Object.entries(nodes).forEach(([k, n]) => n.select(".nr").attr("stroke-width", r.hl.includes(k) ? 3.5 : 2));
    agent.select(".nr").attr("stroke-width", r.tool != null ? 3.5 : 2);
    packet.style("opacity", 1);
    const t = travel(packet, r.path, { speed: 0.42 });
    if (r.over) setTimeout(() => limitTag.transition("show").duration(250).style("opacity", 1), reducedMotion ? 0 : 1500);
    t.on("end", () => {
      outcome.style("fill", r.over || r.trig != null ? C.rose : C.good);
      setWrapped(outcome, r.out, 44, 17);
    });
  }

  function cycle() {
    const r = pick ?? REQ[idx++ % REQ.length];
    picker?.set(REQ.indexOf(r));
    play(r);
  }

  return {
    start() {
      cycle();
      loop = setInterval(cycle, 6200);
    },
    stop() {
      clearInterval(loop);
      packet.interrupt("route");
    },
    actions(el) {
      picker = buttons(el, {
        options: REQ.map((r, i) => ({ label: r.label, value: i })),
        value: 0,
        small: true,
        onChange: (v) => {
          pick = REQ[v];
          clearInterval(loop);
          play(pick);
          loop = setInterval(cycle, 6200);
        },
      });
    },
    notes: [
      fact("Scope", ["answer policy questions", "look up orders", "process refunds ≤ a limit", "create tickets", "escalate everything else"]),
      fact("Escalation", ["low confidence, repeated misunderstanding, negative sentiment, legal/safety keywords, explicit request for a human", "hand off with a summary so the customer doesn't repeat themselves"]),
      fact("Evaluation", ["a library of simulated multi-turn conversations, including adversarial ones, with expected outcomes", "resolution rate, correct-tool-call rate, policy violation rate", "escalation precision/recall, CSAT, cost per conversation"]),
      fact("Safety", ["tools enforce limits in code, not in the prompt", "idempotency keys on refunds", "audit log of every action"]),
    ].join(""),
  };
}

/* =========================================================== C */
function buildC(g, arrow) {
  const cy = 210; // pipeline row centre
  const lane = 150; // documents ride above the row, clear of the labels
  const N = [
    { x: 20, w: 110, title: "files", lines: ["invoices", "contracts"], fill: C.peach },
    { x: 150, w: 130, title: "classify", lines: ["document type"] },
    { x: 300, w: 130, title: "OCR / layout", lines: ["for scans"] },
    { x: 450, w: 170, title: "extract", lines: ["strict JSON schema", "+ evidence: page, span"], fill: C.magenta },
  ];
  g.append("path").attr("d", `M75,${lane} H880`).attr("fill", "none").attr("stroke", C.stone).attr("stroke-width", 2).attr("stroke-dasharray", "3 5");
  g.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 128).text("documents in");
  N.forEach((n, i) => {
    node(g, { ...n, y: cy - 40, h: 80 });
    link(g, `M${n.x + n.w},${cy} H${(N[i + 1]?.x ?? 640) - 2}`, arrow);
  });
  const val = g.append("g").attr("transform", `translate(640,${cy - 40})`);
  val.append("rect").attr("width", 180).attr("height", 166).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  val.append("text").attr("class", "viz-label").attr("x", 90).attr("y", 24).attr("text-anchor", "middle").style("font-size", "12px").text("validate in code");
  const CHECKS = ["types", "required fields", "totals add up", "dates plausible", "vendor in master data"];
  const chk = val
    .selectAll("g")
    .data(CHECKS)
    .join("g")
    .attr("transform", (d, i) => `translate(14,${40 + i * 24})`);
  chk.append("rect").attr("width", 14).attr("height", 14).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
  chk.append("text").attr("class", "viz-text").attr("x", 22).attr("y", 12).style("font-size", "12.5px").text((d) => d);
  const why = g.append("text").attr("class", "viz-mono").attr("x", 730).attr("y", cy + 148).attr("text-anchor", "middle").style("font-size", "11.5px").style("font-weight", 700);

  // route diamond
  const dx = 880;
  link(g, `M820,${cy} H${dx - 44}`, arrow);
  g.append("path").attr("d", `M${dx},${cy - 42} L${dx + 42},${cy} L${dx},${cy + 42} L${dx - 42},${cy} Z`).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  g.append("text").attr("class", "viz-label").attr("x", dx).attr("y", cy - 2).attr("text-anchor", "middle").style("font-size", "11px").text("route");
  g.append("text").attr("class", "viz-text").attr("x", dx).attr("y", cy + 13).attr("text-anchor", "middle").style("font-size", "10px").text("confidence");
  node(g, { x: 950, y: 72, w: 130, h: 70, title: "auto-post", lines: ["to the ERP"], fill: C.mint });
  node(g, { x: 950, y: 300, w: 130, h: 80, title: "review queue", lines: ["document +", "highlighted evidence"], fill: C.banana });
  link(g, `M${dx},${cy - 42} V107 H948`, arrow);
  link(g, `M${dx},${cy + 42} V340 H948`, arrow);
  g.append("text").attr("class", "viz-text").attr("x", dx - 14).attr("y", 124).attr("text-anchor", "end").style("font-size", "11px").text("valid + confident");
  g.append("text").attr("class", "viz-text").attr("x", dx + 8).attr("y", 290).style("font-size", "11px").text("otherwise");

  // feedback loop
  link(g, `M1015,380 V430 H535 V${cy + 42}`, arrow, { dashed: true });
  g.append("text").attr("class", "viz-text halo").attr("x", 780).attr("y", 422).attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 600).text("reviewer corrections → training / eval data");
  g.append("text").attr("class", "viz-text").attr("x", 780).attr("y", 454).attr("text-anchor", "middle").style("font-size", "12px").text("thousands of corrected examples → finetune a small model (cheaper at volume)");

  // STP panel
  g.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 300).text("straight-through processing");
  const stp = g.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 354).style("font-size", "46px").style("letter-spacing", "0").text("–");
  const stpSub = g.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 380).style("font-size", "13px");
  g.append("text").attr("class", "viz-text").attr("x", 20).attr("y", 406).style("font-size", "12px").style("opacity", 0.75).text("% needing no human touch · illustrative stream");

  const docsG = g.append("g");
  const r = rng(11);
  let n = 0;
  let ok = 0;
  let loop = null;
  let pending = [];

  function launch() {
    const fail = r() < 0.28 ? Math.floor(r() * 6) : -1; // 0–4: a failed check, 5: low confidence
    const d = docsG.append("g").attr("transform", `translate(75,${lane})`);
    d.append("path").attr("d", "M-9,-12 H4 L9,-7 V12 H-9 Z").attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 1.5);
    d.append("path").attr("d", "M-5,-4 H5 M-5,0 H5 M-5,4 H3").attr("stroke", C.ink).attr("stroke-width", 1);
    travel(d, [
      [75, lane],
      [730, lane],
    ], { speed: 0.5, name: "a" }).on("end", () => {
      if (fail >= 0 && fail < 5) {
        chk.filter((c, i) => i === fail).select("rect").attr("fill", C.red);
        why.text(`✕ ${CHECKS[fail]}`).style("fill", C.rose);
      } else if (fail === 5) why.text("valid, but low confidence").style("fill", C.rose);
      else {
        chk.select("rect").attr("fill", C.mint);
        why.text("✓ all checks pass").style("fill", C.good);
      }
      d.select("path").attr("fill", fail >= 0 ? C.salmon : C.mint);
      const route = fail >= 0
        ? [[730, lane], [935, lane], [935, 340], [1015, 340]]
        : [[730, lane], [dx, lane], [dx, 107], [1015, 107]];
      const t = setTimeout(() => {
        chk.select("rect").attr("fill", C.white);
        travel(d, route, { speed: 0.5, name: "b" }).on("end", () => {
          n++;
          if (fail < 0) ok++;
          stp.text(`${Math.round((100 * ok) / n)}%`);
          stpSub.text(`${ok} auto-posted · ${n - ok} sent to review`);
          d.transition("fade").duration(300).style("opacity", 0).remove();
        });
      }, reducedMotion ? 0 : 600);
      pending.push(t);
    });
  }

  return {
    start() {
      launch();
      loop = setInterval(launch, 1500);
    },
    stop() {
      clearInterval(loop);
      pending.forEach(clearTimeout);
      pending = [];
      docsG.selectAll("g").interrupt("a").interrupt("b").remove();
      chk.select("rect").attr("fill", C.white);
      why.text("");
    },
    actions(el) {
      button(el, "Reset the counter", () => {
        n = 0;
        ok = 0;
        stp.text("–");
        stpSub.text("");
      });
    },
    notes: [
      fact("The job", ["extract fields from thousands of supplier invoices or contracts into an ERP", "ingest → classify document type → OCR/layout parsing for scans"]),
      fact("Extract", ["a strict JSON schema via function calling / structured outputs", "field-level evidence: page and text span"]),
      fact("Validate &amp; route", ["types, required fields, totals add up, dates plausible, vendor exists in master data", "fully valid + high confidence → auto-post; otherwise → human review with highlighted evidence"]),
      fact("Evaluate &amp; improve", ["field-level precision/recall and straight-through-processing rate", "track by vendor and document type", "better prompts and examples per document type first; finetune a small model once you have thousands of corrected examples"]),
    ].join(""),
  };
}

export function mountDesigns() {
  const svg = svgIn("#des-viz", W, H, { label: "Reference architectures for three worked system designs" });
  const arrow = arrowMarker(svg, "des-arrow", C.ink, 6);
  const groups = { A: svg.append("g"), B: svg.append("g"), C: svg.append("g") };
  const D = { A: buildA(groups.A, arrow), B: buildB(groups.B, arrow), C: buildC(groups.C, arrow) };
  const actions = document.querySelector("#des-actions");
  const notes = document.querySelector("#des-notes");
  let cur = null;
  let visible = false;

  function show(k) {
    if (cur) D[cur].stop();
    cur = k;
    Object.entries(groups).forEach(([key, g]) => g.style("display", key === k ? null : "none"));
    groups[k].style("opacity", 0).transition("tab").duration(350).style("opacity", 1);
    actions.innerHTML = "";
    D[k].actions(actions);
    notes.innerHTML = D[k].notes;
    if (visible) D[k].start();
  }

  buttons(document.querySelector("#des-tabs"), {
    options: [
      { label: "A · Knowledge assistant", value: "A" },
      { label: "B · Support agent", value: "B" },
      { label: "C · Document extraction", value: "C" },
    ],
    value: "A",
    onChange: show,
  });
  show("A");
  whileVisible(
    svg.node(),
    () => {
      visible = true;
      D[cur].start();
    },
    () => {
      visible = false;
      D[cur].stop();
    },
    { threshold: 0.3 }
  );
}

/* =========================================================== vector storage */
export function mountVectorCalc() {
  const VW = 800;
  const VH = 270;
  const svg = svgIn("#vec-viz", VW, VH, { label: "Raw vector storage calculator" });
  const formula = svg.append("text").attr("class", "viz-mono").attr("x", 30).attr("y", 40).style("font-size", "15px");
  const big = svg.append("text").attr("class", "viz-label").attr("x", 30).attr("y", 102).style("font-size", "46px").style("letter-spacing", "0");
  const sub = svg.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 128).style("font-size", "14px");
  const grid = svg.append("g").attr("transform", "translate(30,150)");
  const foot = svg.append("text").attr("class", "viz-text").attr("x", 30).attr("y", 258).style("font-size", "12px").style("opacity", 0.75);
  const PER = 10e9; // 10 GB per square
  const COLS = 46;
  // dashed outline: the notes' estimate, for comparison
  const REF = (5e6 * 10 * 1024 * 4) / PER;
  grid
    .append("g")
    .selectAll("rect")
    .data(d3.range(Math.ceil(REF)).map((i) => Math.min(1, REF - i)))
    .join("rect")
    .attr("x", (d, i) => (i % COLS) * 15 - 2)
    .attr("y", (d, i) => Math.floor(i / COLS) * 15 - 2)
    .attr("width", (d) => 11 * d + 4)
    .attr("height", 15)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-dasharray", "2 2")
    .attr("opacity", 0.5);

  const s = { docs: 5e6, chunks: 10, dims: 1024, bytes: 4 };
  function render() {
    const nChunks = s.docs * s.chunks;
    const bytes = nChunks * s.dims * s.bytes;
    const gb = bytes / 1e9;
    formula.text(`${d3.format(",")(s.docs)} docs × ${s.chunks} chunks × ${d3.format(",")(s.dims)} dims × ${s.bytes} B`);
    big.text(gb >= 1000 ? `${(gb / 1000).toFixed(2)} TB` : `${gb.toFixed(gb < 10 ? 2 : 1)} GB`);
    sub.text(`${d3.format(".3~s")(nChunks).replace("G", "B")} chunks${s.docs === 5e6 && s.chunks === 10 && s.dims === 1024 && s.bytes === 4 ? " · the notes' estimate: ≈ 200 GB" : ""}`);
    const nSq = bytes / PER;
    const data = d3.range(Math.ceil(nSq)).map((i) => Math.min(1, nSq - i));
    grid
      .selectAll("rect.sq")
      .data(data)
      .join((e) => e.append("rect").attr("class", "sq").attr("height", 11).attr("stroke", C.ink).attr("stroke-width", 1))
      .attr("x", (d, i) => (i % COLS) * 15)
      .attr("y", (d, i) => Math.floor(i / COLS) * 15)
      .attr("width", (d) => Math.max(1.5, 11 * d))
      .attr("fill", s.bytes === 4 ? C.salmon : s.bytes === 2 ? C.banana : C.mint);
    foot.text(`each square = 10 GB · dashed outline = the notes' 200 GB estimate`);
  }

  const ctr = document.querySelector("#vec-controls");
  slider(ctr, { label: "Documents", min: 0.5e6, max: 10e6, step: 0.5e6, value: s.docs, format: (v) => `${v / 1e6}M`, onInput: (v) => ((s.docs = v), render()) });
  slider(ctr, { label: "Chunks per doc", min: 1, max: 20, value: s.chunks, onInput: (v) => ((s.chunks = v), render()) });
  slider(ctr, { label: "Dimensions", min: 256, max: 3072, step: 128, value: s.dims, format: (v) => d3.format(",")(v), onInput: (v) => ((s.dims = v), render()) });
  buttons(ctr, {
    label: "Precision",
    options: [
      { label: "float32 · 4 B", value: 4 },
      { label: "float16 · 2 B", value: 2 },
      { label: "int8 · 1 B", value: 1 },
    ],
    value: 4,
    small: true,
    onChange: (v) => ((s.bytes = v), render()),
  });
  render();
}
