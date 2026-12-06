// Decision helper: what is failing? -> RAG, finetuning, or both.
// SVG pipeline (question -> context -> weights -> answer) plus an HTML
// before/after pair. Examples are illustrative.
import { d3, svgIn, C, buttons, reducedMotion } from "../shared/js/viz.js";
import { arrowMarker } from "./util.js";

const CASES = {
  info: {
    label: "Missing or outdated information",
    docs: "refund-policy.md",
    rag: true,
    ft: false,
    verdict: "Use RAG",
    sub: "The model lacks or has outdated information: change what it reads.",
    q: "What's the refund window on annual plans?",
    before: "Refunds are available within 30 days of purchase.",
    beforeNote: "Sounds confident; the policy changed last month and the model can't know.",
    after: "Annual plans can be refunded within 14 days of renewal. [refund-policy.md]",
    code: false,
  },
  form: {
    label: "Has the info, behaves wrongly",
    docs: "no retrieval needed",
    rag: false,
    ft: true,
    verdict: "Use finetuning",
    sub: "It has the information but gets the format, style or reasoning wrong: change how it behaves.",
    q: "Classify: “Charged twice for March, please fix.” Reply in our ticket JSON.",
    before: "Sure! It sounds like the customer was double-charged, so this is probably a billing issue with fairly high priority.",
    beforeNote: "Right idea, wrong form: the parser downstream breaks.",
    after: '{"intent": "billing", "priority": 1}',
    code: true,
  },
  both: {
    label: "Both",
    docs: "refund-policy.md §2",
    rag: true,
    ft: true,
    verdict: "Use both",
    sub: "Retrieve the facts, and finetune the model to use retrieved context well.",
    q: "Classify this ticket and cite the policy that applies.",
    before: "This looks like a refund request. I think the window is 30 days.",
    beforeNote: "Wrong facts and wrong format.",
    after: '{"intent": "refund", "policy": "refund-policy.md §2", "eligible": true}',
    code: true,
  },
};

export function mountDecide() {
  const W = 1000;
  const H = 262;
  const root = document.querySelector("#ft-decide");
  const svg = svgIn(root, W, H, { label: "Pipeline showing whether RAG or finetuning fixes a failure" });
  const arrow = arrowMarker(svg, "ft-dec-arrow");

  const boxY = 70;
  const boxH = 104;
  const Q = { x: 20, w: 170 };
  const X = { x: 240, w: 270 };
  const M = { x: 560, w: 190 };
  const A = { x: 800, w: 180 };

  // tags above the two places you can intervene
  const tagRag = svg.append("g").attr("transform", `translate(${X.x + X.w / 2},34)`);
  tagRag.append("rect").attr("x", -110).attr("y", -15).attr("width", 220).attr("height", 24).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 2);
  tagRag.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 2).text("RAG changes this");
  const tagFt = svg.append("g").attr("transform", `translate(${M.x + M.w / 2},34)`);
  tagFt.append("rect").attr("x", -105).attr("y", -15).attr("width", 210).attr("height", 24).attr("fill", C.magenta).attr("stroke", C.ink).attr("stroke-width", 2);
  tagFt.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 2).text("finetuning changes this");

  const box = (b, fill, label) => {
    const g = svg.append("g");
    g.append("rect").attr("class", "frame").attr("x", b.x).attr("y", boxY).attr("width", b.w).attr("height", boxH).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("text").attr("class", "viz-label").attr("x", b.x + 10).attr("y", boxY + 20).text(label);
    return g;
  };

  // question
  const gQ = box(Q, C.peach, "question");
  const qText = gQ.append("text").attr("class", "viz-text").attr("x", Q.x + 10).attr("y", boxY + 46).style("font-size", "12.5px");

  // context window
  const gX = box(X, C.white, "context window");
  gX.append("rect").attr("x", X.x + 12).attr("y", boxY + 32).attr("width", X.w - 24).attr("height", 26).attr("fill", C.paper).attr("stroke", C.ink).attr("stroke-width", 1.5);
  gX.append("text").attr("class", "viz-mono").attr("x", X.x + 22).attr("y", boxY + 50).style("font-size", "12px").text("system prompt + question");
  const docRect = gX.append("rect").attr("x", X.x + 12).attr("y", boxY + 66).attr("width", X.w - 24).attr("height", 28).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const docText = gX.append("text").attr("class", "viz-mono").attr("x", X.x + 22).attr("y", boxY + 85).style("font-size", "12px");

  // model weights
  const gM = box(M, C.white, "model weights");
  const cells = gM
    .selectAll("rect.w")
    .data(d3.range(24))
    .join("rect")
    .attr("class", "w")
    .attr("x", (i) => M.x + 22 + (i % 8) * 19)
    .attr("y", (i) => boxY + 34 + Math.floor(i / 8) * 19)
    .attr("width", 17)
    .attr("height", 17)
    .attr("stroke", C.ink)
    .attr("stroke-width", 1)
    .attr("fill", C.stone);
  const ftPick = new Set([1, 4, 6, 9, 10, 13, 15, 18, 20, 23]);

  // answer
  const gA = box(A, C.banana, "answer");
  const mark = gA.append("text").attr("x", A.x + A.w / 2).attr("y", boxY + 78).attr("text-anchor", "middle").style("font", "900 40px var(--font-heavy)");
  const markSub = gA.append("text").attr("class", "viz-text").attr("x", A.x + A.w / 2).attr("y", boxY + 98).attr("text-anchor", "middle").style("font-size", "12px");

  // arrows
  const mid = boxY + boxH / 2;
  [
    [Q.x + Q.w, X.x],
    [X.x + X.w, M.x],
    [M.x + M.w, A.x],
  ].forEach(([a, b]) => svg.append("path").attr("d", `M${a + 4},${mid} H${b - 6}`).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", arrow));
  const dot = svg.append("circle").attr("r", 8).attr("cy", mid).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2).attr("opacity", 0);

  // verdict
  const verdict = svg.append("text").attr("x", W / 2).attr("y", 214).attr("text-anchor", "middle").style("font", "900 24px var(--font-heavy)").style("text-transform", "uppercase").style("fill", C.ink);
  const verdictSub = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 240).attr("text-anchor", "middle").style("font-size", "14px");

  // HTML before / after
  const pair = document.createElement("div");
  pair.className = "ft-dec";
  pair.innerHTML = `
    <div class="ft-dec-card is-bad"><span class="ft-dec-who">Before the fix ✗</span><p class="ft-dec-q"></p><p class="ft-dec-a"></p></div>
    <div class="ft-dec-card is-good"><span class="ft-dec-who">After the fix ✓</span><p class="ft-dec-q"></p><p class="ft-dec-a"></p></div>`;
  root.append(pair);
  const [bad, good] = pair.querySelectorAll(".ft-dec-card");

  const wrapQ = (s) => {
    // two short lines for the question box
    const words = s.split(" ");
    const out = [""];
    for (const w of words) {
      const cur = out[out.length - 1];
      if ((cur + " " + w).trim().length > 22 && out.length < 3) out.push(w);
      else out[out.length - 1] = (cur + " " + w).trim();
    }
    return out.slice(0, 3);
  };

  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

  function set(key) {
    const c = CASES[key];
    qText.selectAll("tspan").remove();
    const ql = wrapQ(c.q);
    ql.forEach((l, i) => qText.append("tspan").attr("x", Q.x + 10).attr("dy", i ? 16 : 0).text(i === 2 && ql.length === 3 && c.q.length > 66 ? `${l.slice(0, 18)}…` : l));

    tagRag.transition().duration(300).style("opacity", c.rag ? 1 : 0.15);
    tagFt.transition().duration(300).style("opacity", c.ft ? 1 : 0.15);
    gX.select(".frame").transition().duration(300).attr("stroke-width", c.rag ? 4 : 2.5);
    gM.select(".frame").transition().duration(300).attr("stroke-width", c.ft ? 4 : 2.5);
    docRect
      .attr("stroke-dasharray", c.rag ? null : "5 4")
      .transition()
      .duration(400)
      .attr("fill", c.rag ? C.cyan : C.white);
    docText.text(c.rag ? `retrieved: ${c.docs}` : c.docs).attr("opacity", c.rag ? 1 : 0.55);
    cells
      .transition()
      .duration(500)
      .delay((d, i) => (c.ft ? i * 15 : 0))
      .attr("fill", (i) => (c.ft && ftPick.has(i) ? C.magenta : C.stone));

    verdict.text(c.verdict);
    verdictSub.text(c.sub);

    bad.querySelector(".ft-dec-q").textContent = c.q;
    good.querySelector(".ft-dec-q").textContent = c.q;
    bad.querySelector(".ft-dec-a").innerHTML = `${esc(c.before)}<br/><em class="muted">${esc(c.beforeNote)}</em>`;
    good.querySelector(".ft-dec-a").innerHTML = c.code ? `<code>${esc(c.after)}</code>` : esc(c.after);

    // send a request through the pipeline, then show the fixed answer
    mark.text("✗").style("fill", C.rose);
    markSub.text("before");
    if (reducedMotion) {
      mark.text("✓").style("fill", C.good);
      markSub.text("after the fix");
      return;
    }
    dot
      .interrupt()
      .attr("cx", Q.x + Q.w / 2)
      .attr("opacity", 1)
      .transition()
      .duration(1100)
      .ease(d3.easeCubicInOut)
      .attr("cx", A.x + 30)
      .transition()
      .duration(200)
      .attr("opacity", 0)
      .on("end", () => {
        mark.text("✓").style("fill", C.good);
        markSub.text("after the fix");
      });
  }

  buttons(document.querySelector("#ft-decide-controls"), {
    label: "What is failing?",
    options: Object.entries(CASES).map(([value, c]) => ({ value, label: c.label })),
    value: "info",
    onChange: set,
  });
  set("info");
}
