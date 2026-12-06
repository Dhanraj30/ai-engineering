// Role comparison: an ordinal map (production code × customer contact) linked
// to the full comparison table from the notes. Plus the four skill areas.
import { d3, svgIn, C } from "../shared/js/viz.js";
import { arrowMarker, esc } from "./util.js";

const ROLES = [
  { id: "swe", name: "Product SWE", code: "Yes, in one product codebase", cust: "Rarely", owns: "Feature", output: "Product features for all customers", col: 0, row: 2 },
  { id: "fde", name: "FDE", code: "Yes, often in the customer's codebase", cust: "Constantly", owns: "The deployment's business result", output: "A working system in production + product feedback", col: 2, row: 2 },
  { id: "se", name: "Solutions engineer", tag: "/ architect", code: "Prototypes and reference code", cust: "Yes (often pre-sales)", owns: "Technical win / architecture", output: "Demos, reference architectures", col: 1, row: 1 },
  { id: "ade", name: "AI deployment engineer", tag: "(consultative)", code: "Less", cust: "Yes, with senior stakeholders", owns: "Adoption strategy", output: "What to deploy first, roadmap", col: 1, row: 0, dy: -17 },
  { id: "con", name: "Consultant", code: "Sometimes", cust: "Yes", owns: "Recommendations", output: "Reports, plans", col: 1, row: 0, dy: 19 },
];
const COLS = ["Rarely", "Yes", "Constantly"];
const ROWS = ["Less / sometimes", "Prototypes & reference code", "Production code"];

export function mountRoles() {
  const W = 1000;
  const H = 400;
  const svg = svgIn("#roles-viz", W, H, { label: "Roles placed by production code and customer contact" });
  const arrow = arrowMarker(svg, "roles-arrow", C.ink, 6);
  const m = { l: 250, r: 30, t: 40, b: 70 };
  const x = d3.scaleBand().domain(d3.range(3)).range([m.l, W - m.r]);
  const y = d3.scaleBand().domain(d3.range(3)).range([H - m.b, m.t]);

  // grid cells
  const cells = svg.append("g");
  for (let c = 0; c < 3; c++)
    for (let r = 0; r < 3; r++)
      cells
        .append("rect")
        .attr("x", x(c))
        .attr("y", y(r))
        .attr("width", x.bandwidth())
        .attr("height", y.bandwidth())
        .attr("fill", c === 2 && r === 2 ? "rgba(255,223,80,0.22)" : "rgba(255,255,255,0.6)")
        .attr("stroke", C.stone)
        .attr("stroke-width", 2);
  svg.append("rect").attr("x", m.l).attr("y", m.t).attr("width", W - m.l - m.r).attr("height", H - m.t - m.b).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2);

  // axes
  COLS.forEach((c, i) =>
    svg
      .append("text")
      .attr("class", "viz-text")
      .attr("x", x(i) + x.bandwidth() / 2)
      .attr("y", H - m.b + 22)
      .attr("text-anchor", "middle")
      .style("font-weight", 600)
      .text(c)
  );
  ROWS.forEach((r, i) =>
    svg
      .append("text")
      .attr("class", "viz-text")
      .attr("x", m.l - 12)
      .attr("y", y(i) + y.bandwidth() / 2 + 4)
      .attr("text-anchor", "end")
      .style("font-weight", 600)
      .text(r)
  );
  svg.append("text").attr("class", "viz-label").attr("x", m.l + (W - m.l - m.r) / 2).attr("y", H - 12).attr("text-anchor", "middle").text("customer-facing? →");
  svg.append("text").attr("class", "viz-label").attr("x", 22).attr("y", m.t + 6).text("writes code? ↑");

  // role tags
  const tagW = (r) => r.name.length * 9.3 + 22;
  const pos = (r) => [x(r.col) + x.bandwidth() / 2, y(r.row) + y.bandwidth() / 2 + (r.dy ?? 0)];
  const tags = svg
    .append("g")
    .selectAll("g")
    .data(ROLES)
    .join("g")
    .attr("class", "role-tag")
    .attr("transform", (r) => `translate(${pos(r)})`)
    .style("cursor", "pointer")
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", (r) => r.name)
    .on("click", (e, r) => select(r.id))
    .on("keydown", (e, r) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), select(r.id)));
  tags
    .append("rect")
    .attr("x", (r) => -tagW(r) / 2)
    .attr("y", -15)
    .attr("width", tagW)
    .attr("height", 30)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2);
  tags
    .append("text")
    .attr("class", "viz-label")
    .attr("text-anchor", "middle")
    .attr("y", 5)
    .style("font-size", "12.5px")
    .text((r) => r.name);

  // annotation on the FDE
  const fx = pos(ROLES[1]);
  svg
    .append("path")
    .attr("d", `M${fx[0] - 10},${fx[1] + 66} C${fx[0] - 10},${fx[1] + 46} ${fx[0]},${fx[1] + 38} ${fx[0]},${fx[1] + 20}`)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.8)
    .attr("marker-end", arrow);
  svg
    .append("text")
    .attr("class", "viz-text")
    .attr("x", fx[0] - 10)
    .attr("y", fx[1] + 82)
    .attr("text-anchor", "middle")
    .style("font-size", "12.5px")
    .style("font-style", "italic")
    .text("owns the business result");

  // ---- table ----
  const tableEl = document.querySelector("#roles-table");
  tableEl.innerHTML = `
    <div class="table-wrap roles-wrap">
      <table class="table roles-table">
        <thead><tr><th>Role</th><th>Writes production code?</th><th>Customer-facing?</th><th>Owns outcome?</th><th>Typical output</th></tr></thead>
        <tbody>${ROLES.map(
          (r) => `<tr data-id="${r.id}" tabindex="0"><td>${esc(r.name)}${r.tag ? ` <span class="muted">${r.tag}</span>` : ""}</td><td>${esc(r.code)}</td><td>${esc(r.cust)}</td><td>${esc(r.owns)}</td><td>${esc(r.output)}</td></tr>`
        ).join("")}</tbody>
      </table>
    </div>`;
  const rows = [...tableEl.querySelectorAll("tbody tr")];
  rows.forEach((tr) => {
    tr.addEventListener("click", () => select(tr.dataset.id));
    tr.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), select(tr.dataset.id)));
  });

  function select(id) {
    tags
      .select("rect")
      .transition("sel")
      .duration(250)
      .attr("fill", (r) => (r.id === id ? C.orange : C.white))
      .attr("stroke-width", (r) => (r.id === id ? 3 : 2));
    tags.filter((r) => r.id === id).raise();
    rows.forEach((tr) => tr.classList.toggle("is-selected", tr.dataset.id === id));
  }
  select("fde");
}

const SKILLS = [
  {
    t: "Software engineering",
    col: "var(--cyan)",
    items: ["full-stack", "APIs", "data pipelines", "cloud", "containers", "CI/CD", "debugging unfamiliar code fast"],
  },
  {
    t: "Applied AI",
    col: "var(--magenta)",
    items: ["prompting / context", "RAG", "agents & tools", "evaluation", "finetuning trade-offs", "serving", "cost"],
  },
  {
    t: "Data & integration",
    col: "var(--banana)",
    items: ["SQL", "ETL", "CRMs / ERPs / ticketing", "auth (SSO / OAuth)", "working inside security constraints"],
  },
  {
    t: "Customer & communication",
    col: "var(--peach)",
    items: ["discovery", "scoping", "managing expectations", "explaining trade-offs to non-technical stakeholders", "clear docs", "saying “no” or “not yet”"],
  },
];

export function mountSkills() {
  const el = document.querySelector("#skills");
  el.innerHTML = SKILLS.map(
    (s, i) => `
    <div class="skill" style="--c:${s.col}">
      <div class="skill-head"><span class="skill-num">${i + 1}</span><h3>${s.t}</h3></div>
      <ul>${s.items.map((it) => `<li>${it}</li>`).join("")}</ul>
    </div>`
  ).join("");
}
