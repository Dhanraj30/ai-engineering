// "Common RAG failures and fixes" as a debugger: pick a symptom, see which
// pipeline stages to inspect, the likely cause and the fixes (from the notes).
import { d3, svgIn, C, reducedMotion } from "../shared/js/viz.js";

const STAGES = [
  ["index", "chunk · embed · store"],
  ["retrieve", "top-k + filters"],
  ["rerank", "keep the best few"],
  ["prompt", "chunks + instructions"],
  ["generate", "answer + citations"],
];

const FAILURES = [
  {
    symptom: "“I don't know”, although the answer exists",
    stages: [0, 1],
    cause: "Retrieval miss: chunking, embeddings or exact terms.",
    fixes: ["Hybrid search", "Better chunking", "Query rewriting", "Check parser output"],
  },
  {
    symptom: "The answer cites the wrong document",
    stages: [0, 2],
    cause: "Reranking or ordering problems, or near-duplicate chunks.",
    fixes: ["Add a reranker", "Deduplicate", "Metadata filters"],
  },
  {
    symptom: "The answer contradicts the retrieved text",
    stages: [3, 4],
    cause: "Generation is not grounded in the context.",
    fixes: ["Stricter instructions", "Quote-then-answer", "Lower temperature", "Faithfulness checks"],
  },
  {
    symptom: "The answer is out of date",
    stages: [0, 1],
    cause: "Stale index, or old versions being retrieved.",
    fixes: ["Incremental indexing", "Filter or boost by date / version"],
  },
  {
    symptom: "It leaks another team's document",
    stages: [1],
    cause: "Missing ACL filter.",
    fixes: ["Enforce permissions in the retrieval query"],
  },
  {
    symptom: "It is slow",
    stages: [1, 2, 3],
    cause: "Too many chunks, a big reranker, long prompts.",
    fixes: ["Smaller k", "Faster reranker", "Cache", "Stream the answer"],
  },
];

export function mountFailures() {
  const host = document.querySelector("#fail-viz");
  host.innerHTML = `<div class="fx">
      <div class="fx-symptoms"><p class="fx-label">Symptom</p></div>
      <div class="fx-main">
        <p class="fx-symptom"></p>
        <div class="fx-diagram"></div>
        <div><p class="fx-label">Likely cause</p><p class="fx-cause"></p></div>
        <div><p class="fx-label">Fixes</p><div class="fx-fixes"></div></div>
      </div>
    </div>`;
  const symptomsEl = host.querySelector(".fx-symptoms");
  const titleEl = host.querySelector(".fx-symptom");
  const causeEl = host.querySelector(".fx-cause");
  const fixesEl = host.querySelector(".fx-fixes");

  // ---- pipeline diagram ----
  const W = 680;
  const H = 150;
  const svg = svgIn(host.querySelector(".fx-diagram"), W, H, { label: "RAG pipeline with the stages to inspect highlighted" });
  svg
    .append("defs")
    .append("marker")
    .attr("id", "rag-fx-arrow")
    .attr("viewBox", "0 0 10 10")
    .attr("refX", 8)
    .attr("refY", 5)
    .attr("markerWidth", 6)
    .attr("markerHeight", 6)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,0L10,5L0,10z")
    .attr("fill", C.ink);
  const bw = 118;
  const gap = 20;
  const x0 = (W - (5 * bw + 4 * gap)) / 2;
  const by = 44;
  const bh = 64;
  svg.append("text").attr("class", "viz-label").attr("x", x0).attr("y", 22).style("font-size", "10.5px").text("offline");
  svg.append("text").attr("class", "viz-label").attr("x", x0 + bw + gap).attr("y", 22).style("font-size", "10.5px").text("online · every request");
  const nodes = svg
    .selectAll("g.st")
    .data(STAGES)
    .join("g")
    .attr("class", "st")
    .attr("transform", (d, i) => `translate(${x0 + i * (bw + gap)},${by})`);
  nodes
    .append("rect")
    .attr("width", bw)
    .attr("height", bh)
    .attr("fill", C.white)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("stroke-dasharray", (d, i) => (i === 0 ? "6 4" : null));
  nodes.append("text").attr("class", "viz-label").attr("x", bw / 2).attr("y", 28).attr("text-anchor", "middle").style("font-size", "12.5px").text((d) => d[0]);
  nodes.append("text").attr("class", "viz-text").attr("x", bw / 2).attr("y", 47).attr("text-anchor", "middle").style("font-size", "10.5px").text((d) => d[1]);
  const badge = nodes.append("g").attr("transform", `translate(${bw - 2},2)`).style("opacity", 0);
  badge.append("circle").attr("r", 11).attr("fill", C.rose).attr("stroke", C.ink).attr("stroke-width", 2);
  badge.append("text").attr("y", 5).attr("text-anchor", "middle").style("font", "900 14px var(--font-heavy)").style("fill", C.white).text("!");
  d3.range(4).forEach((i) => {
    const x = x0 + (i + 1) * (bw + gap);
    svg.append("path").attr("d", `M${x - gap + 2},${by + bh / 2} H${x - 3}`).attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", "url(#rag-fx-arrow)");
  });
  svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 136).attr("text-anchor", "middle").style("font-size", "12px").style("font-style", "italic").text("red = where to look first");

  let current = 0;
  const btns = FAILURES.map((f, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn";
    b.textContent = f.symptom;
    b.addEventListener("click", () => select(i));
    symptomsEl.append(b);
    return b;
  });

  function select(i) {
    current = i;
    const f = FAILURES[i];
    btns.forEach((b, j) => {
      b.classList.toggle("is-active", j === i);
      b.setAttribute("aria-pressed", j === i);
    });
    titleEl.textContent = f.symptom;
    causeEl.textContent = f.cause;
    fixesEl.innerHTML = f.fixes.map((x) => `<span class="fx-fix">${x}</span>`).join("");
    const dur = reducedMotion ? 0 : 350;
    nodes
      .select("rect")
      .transition("hl")
      .duration(dur)
      .attr("fill", (d, j) => (f.stages.includes(j) ? C.salmon : C.white))
      .attr("stroke", (d, j) => (f.stages.includes(j) ? C.rose : C.ink))
      .attr("stroke-width", (d, j) => (f.stages.includes(j) ? 3.5 : 2));
    badge
      .transition("hl")
      .duration(dur)
      .style("opacity", (d, j) => (f.stages.includes(j) ? 1 : 0));
  }
  select(current);
}
