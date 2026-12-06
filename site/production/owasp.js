// OWASP Top 10 for LLM Applications (2025): ten tiles, an attack-surface map that
// lights up where each risk enters, and the plain-words summary + key mitigations.
import { d3, svgIn, C, visibleInterval, reducedMotion } from "../shared/js/viz.js";

const RISKS = [
  { id: "LLM01", name: "Prompt Injection", plain: "Inputs (direct, or hidden in content) hijack the model's behaviour.", fix: ["Least privilege", "Isolate untrusted content", "Human approval", "Injection detection"], nodes: ["user", "docs", "vector", "model"], edges: ["user-model", "docs-vector", "vector-model"] },
  { id: "LLM02", name: "Sensitive Information Disclosure", plain: "The model reveals PII, secrets or confidential data.", fix: ["Redact at ingestion", "ACL-filtered retrieval", "Output PII filters"], nodes: ["vector", "model", "output"], edges: ["vector-model", "model-output"] },
  { id: "LLM03", name: "Supply Chain", plain: "Compromised models, datasets, libraries or plugins.", fix: ["Vet and pin sources", "Scan dependencies", "Signed artefacts"], nodes: ["supply"], edges: ["supply-model"] },
  { id: "LLM04", name: "Data and Model Poisoning", plain: "Training, finetuning or RAG data is manipulated to plant backdoors or bias.", fix: ["Data provenance", "Validation", "Anomaly detection"], nodes: ["data", "docs", "vector"], edges: ["data-model", "docs-vector"] },
  { id: "LLM05", name: "Improper Output Handling", plain: "Model output is passed unchecked to browsers, shells or SQL.", fix: ["Treat output as untrusted input", "Validate", "Escape", "Sandbox"], nodes: ["downstream"], edges: ["model-downstream"] },
  { id: "LLM06", name: "Excessive Agency", plain: "An agent has more tools, permissions or autonomy than it needs.", fix: ["Minimal tools and scopes", "Approvals for high-impact actions"], nodes: ["tools"], edges: ["model-tools"] },
  { id: "LLM07", name: "System Prompt Leakage", plain: "Hidden instructions (and any secrets in them) get exposed.", fix: ["Never put secrets in prompts", "Enforce rules outside the model"], nodes: ["sysprompt", "output"], edges: ["sysprompt-model", "model-output"] },
  { id: "LLM08", name: "Vector and Embedding Weaknesses", plain: "The RAG store leaks across tenants, or is poisoned or inverted.", fix: ["Per-tenant isolation", "Access controls", "Validate ingested docs"], nodes: ["vector"], edges: ["vector-model", "docs-vector"] },
  { id: "LLM09", name: "Misinformation", plain: "Confident false or misleading output (hallucination).", fix: ["Grounding", "Citations", "Verification", "Human review", "UX that signals uncertainty"], nodes: ["output"], edges: ["model-output"] },
  { id: "LLM10", name: "Unbounded Consumption", plain: "Excessive usage → cost blow-up, denial of service, model extraction.", fix: ["Rate limits", "Quotas", "Max tokens", "Timeouts", "Budget alerts"], nodes: ["volume", "model"], edges: ["volume-model"] },
];

const NODES = [
  { id: "volume", label: "Request volume", sub: "users · bots · scripts", x: 100, y: 62, w: 160 },
  { id: "user", label: "User input", sub: "chat · forms · files", x: 100, y: 190, w: 160 },
  { id: "docs", label: "Untrusted content", sub: "web pages · emails · docs", x: 100, y: 330, w: 170 },
  { id: "sysprompt", label: "System prompt", sub: "hidden instructions", x: 300, y: 62, w: 150 },
  { id: "supply", label: "Supply chain", sub: "models · data · libs · plugins", x: 490, y: 62, w: 180 },
  { id: "model", label: "LLM application", sub: "model + prompts + orchestration", x: 385, y: 196, w: 200, h: 74 },
  { id: "vector", label: "Vector store", sub: "embeddings · RAG index", x: 290, y: 330, w: 160 },
  { id: "data", label: "Training data", sub: "pre-training · finetuning", x: 480, y: 330, w: 160 },
  { id: "tools", label: "Tools & agency", sub: "permissions · scopes", x: 660, y: 120, w: 170 },
  { id: "downstream", label: "Downstream", sub: "browser · shell · SQL", x: 660, y: 226, w: 170 },
  { id: "output", label: "Output to user", sub: "answers · citations", x: 660, y: 330, w: 170 },
].map((n) => ({ h: 50, ...n }));
const N = Object.fromEntries(NODES.map((n) => [n.id, n]));
const EDGES = ["volume-model", "user-model", "docs-vector", "vector-model", "sysprompt-model", "supply-model", "data-model", "model-tools", "model-downstream", "model-output"];

// Clip a centre-to-centre line to the boundary of a box.
function clip(from, to, pad = 0) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const tx = dx ? (to.w / 2 + pad) / Math.abs(dx) : Infinity;
  const ty = dy ? (to.h / 2 + pad) / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty);
  return [to.x - dx * t, to.y - dy * t];
}

export function mountOwasp(sel) {
  const root = document.querySelector(sel);
  root.classList.add("ow");
  root.innerHTML = `
    <div class="ow-grid" role="tablist" aria-label="OWASP Top 10 for LLM Applications 2025">
      ${RISKS.map((r, i) => `<button type="button" class="ow-tile" role="tab" data-i="${i}"><span class="ow-id">${r.id}</span><span class="ow-name">${r.name}</span></button>`).join("")}
    </div>
    <div class="ow-main">
      <div class="viz-frame ow-map"></div>
      <div class="ow-detail" aria-live="polite"></div>
    </div>
    <div class="ow-foot"><span class="ow-tour"></span></div>`;

  const W = 760;
  const H = 400;
  const svg = svgIn(root.querySelector(".ow-map"), W, H, { label: "Attack surface of an LLM application" });
  const defs = svg.append("defs");
  [
    ["pa-owasp-arrow", "rgba(241,243,243,0.45)"],
    ["pa-owasp-arrow-hl", C.banana],
  ].forEach(([id, fill]) =>
    defs
      .append("marker")
      .attr("id", id)
      .attr("viewBox", "0 0 10 10")
      .attr("refX", 8)
      .attr("refY", 5)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,0L10,5L0,10z")
      .attr("fill", fill)
  );

  const edges = svg
    .append("g")
    .selectAll("line")
    .data(EDGES)
    .join("line")
    .each(function (id) {
      const [a, b] = id.split("-").map((k) => N[k]);
      const [x1, y1] = clip(b, a, 2);
      const [x2, y2] = clip(a, b, 4);
      d3.select(this).attr("x1", x1).attr("y1", y1).attr("x2", x2).attr("y2", y2);
    })
    .attr("stroke", C.stone)
    .attr("stroke-width", 2)
    .attr("marker-end", "url(#pa-owasp-arrow)");

  const nodes = svg
    .append("g")
    .selectAll("g")
    .data(NODES)
    .join("g")
    .attr("transform", (d) => `translate(${d.x},${d.y})`);
  nodes
    .append("rect")
    .attr("x", (d) => -d.w / 2)
    .attr("y", (d) => -d.h / 2)
    .attr("width", (d) => d.w)
    .attr("height", (d) => d.h)
    .attr("rx", 3)
    .attr("stroke-width", 2);
  nodes.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", -3).style("font", "800 12px var(--font-heavy)").style("letter-spacing", "0.08em").style("text-transform", "uppercase").text((d) => d.label);
  nodes.append("text").attr("class", "sub").attr("text-anchor", "middle").attr("y", 14).style("font", "400 11px var(--font-main)").text((d) => d.sub);
  const badges = nodes.append("g").attr("class", "badge").attr("transform", (d) => `translate(${d.w / 2 - 4},${-d.h / 2 - 2})`).style("opacity", 0);
  badges.append("rect").attr("x", -44).attr("y", -10).attr("width", 48).attr("height", 18).attr("fill", C.banana).attr("stroke", C.inkDark).attr("stroke-width", 1.5);
  const badgeT = badges.append("text").attr("x", -20).attr("y", 3).attr("text-anchor", "middle").style("font", "700 10.5px var(--font-mono)").attr("fill", C.inkDark);

  const detail = root.querySelector(".ow-detail");
  const tiles = [...root.querySelectorAll(".ow-tile")];
  let current = -1;

  function select(i) {
    current = i;
    const r = RISKS[i];
    tiles.forEach((t, k) => {
      t.classList.toggle("is-active", k === i);
      t.setAttribute("aria-selected", k === i);
    });
    const on = new Set(r.nodes);
    const onE = new Set(r.edges);
    nodes
      .select("rect")
      .transition("hl")
      .duration(350)
      .attr("fill", (d) => (on.has(d.id) ? C.rose : "rgba(241,243,243,0.06)"))
      .attr("stroke", (d) => (on.has(d.id) ? C.banana : "rgba(241,243,243,0.55)"))
      .attr("stroke-width", (d) => (on.has(d.id) ? 3 : 1.5));
    nodes.selectAll("text").attr("fill", (d) => (on.has(d.id) ? C.white : C.paper)).attr("opacity", (d) => (on.has(d.id) ? 1 : 0.6));
    edges
      .attr("marker-end", (d) => `url(#${onE.has(d) ? "pa-owasp-arrow-hl" : "pa-owasp-arrow"})`)
      .transition("hl")
      .duration(350)
      .attr("stroke", (d) => (onE.has(d) ? C.banana : "rgba(241,243,243,0.35)"))
      .attr("stroke-width", (d) => (onE.has(d) ? 3.5 : 1.5));
    badges.style("opacity", (d) => (on.has(d.id) ? 1 : 0));
    badgeT.text(r.id);
    detail.innerHTML = `
      <span class="ow-detail-id">${r.id}</span>
      <h3>${r.name}</h3>
      <p class="ow-plain">${r.plain}</p>
      <span class="ow-sub">Key mitigation</span>
      <ul>${r.fix.map((f) => `<li>${f}</li>`).join("")}</ul>
      <span class="ow-sub">Enters at</span>
      <p class="ow-where">${r.nodes.map((n) => N[n].label).join(" · ")}</p>`;
  }

  // Guided tour until the reader takes over.
  let touring = !reducedMotion;
  const tourEl = root.querySelector(".ow-tour");
  const stopTour = () => {
    touring = false;
    tourEl.textContent = "";
  };
  tiles.forEach((t, k) => {
    t.addEventListener("click", () => {
      stopTour();
      select(k);
    });
    t.addEventListener("mouseenter", () => {
      if (!touring) select(k);
    });
    t.addEventListener("focus", () => {
      stopTour();
      select(k);
    });
  });

  select(0);
  if (touring) {
    tourEl.textContent = "Touring all ten · click any tile to take over";
    let first = true;
    visibleInterval(
      root,
      () => {
        if (!touring) return;
        if (first) return void (first = false);
        select((current + 1) % RISKS.length);
      },
      3200
    );
  }
}
