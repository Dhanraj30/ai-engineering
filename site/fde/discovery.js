// Discovery checklist (coverage wheel + questions), the one-page scoping doc
// template, and the success-metric scoreboard.
import { d3, svgIn, C, buttons } from "../shared/js/viz.js";
import { esc } from "./util.js";

const GROUPS = [
  { k: "Business", col: C.banana, qs: ["What outcome matters (time saved, revenue, risk reduced)?", "How is it measured today?", "What happens if we do nothing?"] },
  { k: "Users", col: C.peach, qs: ["Who does this work now?", "Walk me through a typical case.", "Where do they lose time?", "What would they never trust a machine to do?"] },
  { k: "Data", col: C.cyan, qs: ["Where does the data live?", "Format, volume, quality, freshness?", "Who owns it?", "Can we access it, and under which approvals?"] },
  { k: "Systems", col: C.pink, qs: ["What systems must we read from or write to?", "Are APIs available?", "Authentication?"] },
  {
    k: "Constraints",
    col: C.mist,
    qs: ["Security review?", "Data residency?", "On-prem or VPC-only?", "Regulated data (PII/PHI)?", "Privacy laws (e.g., GDPR, HIPAA, India's DPDP Act)?", "Latency and budget?"],
  },
  { k: "Risk", col: C.salmon, qs: ["What does a wrong answer cost?", "Who must approve automated actions?"] },
];

export function mountDiscovery() {
  const root = document.querySelector("#disc");
  root.innerHTML = `
    <div class="disc-wheel"></div>
    <div class="disc-panel">
      <div class="disc-head"><span class="disc-swatch"></span><h3></h3><span class="disc-count"></span></div>
      <ul class="disc-list"></ul>
      <div class="disc-actions"></div>
      <p class="disc-status"></p>
    </div>`;
  const asked = GROUPS.map((g) => g.qs.map(() => false));
  const total = d3.sum(GROUPS, (g) => g.qs.length);
  let sel = 0;

  // ---- wheel ----
  const S = 420;
  const svg = svgIn(root.querySelector(".disc-wheel"), S, S, { label: "Discovery coverage by question group" });
  const g = svg.append("g").attr("transform", `translate(${S / 2},${S / 2})`);
  const r0 = 66;
  const r1 = 186;
  const pie = d3.pie().value(1).sort(null).padAngle(0.012)(GROUPS);
  const bgArc = d3.arc().innerRadius(r0).outerRadius(r1);
  const wedge = g
    .selectAll("g.w")
    .data(pie)
    .join("g")
    .attr("class", "w")
    .style("cursor", "pointer")
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", (d) => `${d.data.k} questions`)
    .on("click", (e, d) => pick(d.index))
    .on("keydown", (e, d) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick(d.index)));
  wedge.append("path").attr("class", "bg").attr("d", bgArc).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  wedge.append("path").attr("class", "fill").attr("fill", (d) => d.data.col);
  wedge.append("path").attr("class", "edge").attr("d", bgArc).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2);
  const lab = wedge.append("g").attr("transform", (d) => `translate(${d3.arc().innerRadius(128).outerRadius(128).centroid(d)})`);
  lab.append("text").attr("class", "viz-label halo").attr("text-anchor", "middle").attr("y", -2).style("font-size", "12px").text((d) => d.data.k);
  lab.append("text").attr("class", "viz-mono halo cnt").attr("text-anchor", "middle").attr("y", 15).style("font-size", "11px");
  const big = g.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 8).style("font-size", "26px");
  g.append("text").attr("class", "viz-text").attr("text-anchor", "middle").attr("y", 28).style("font-size", "11px").text("asked");

  // ---- panel ----
  const head = root.querySelector(".disc-head");
  const list = root.querySelector(".disc-list");
  const status = root.querySelector(".disc-status");
  const acts = root.querySelector(".disc-actions");
  const mk = (label, fn) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn--sm";
    b.textContent = label;
    b.addEventListener("click", fn);
    acts.append(b);
  };
  mk("Ask this group", () => {
    asked[sel] = asked[sel].map(() => true);
    render();
  });
  mk("Next group →", () => pick((sel + 1) % GROUPS.length));
  mk("Reset", () => {
    asked.forEach((a, i) => (asked[i] = a.map(() => false)));
    render();
  });

  function pick(i) {
    sel = i;
    render();
  }

  function render() {
    const grp = GROUPS[sel];
    head.querySelector("h3").textContent = grp.k;
    head.querySelector(".disc-swatch").style.background = grp.col;
    const n = asked[sel].filter(Boolean).length;
    head.querySelector(".disc-count").textContent = `${n} / ${grp.qs.length}`;
    list.innerHTML = grp.qs
      .map(
        (q, j) => `<li><label class="check${asked[sel][j] ? " is-on" : ""}"><input type="checkbox" data-j="${j}" ${asked[sel][j] ? "checked" : ""}/><span class="box"></span><span>${esc(q)}</span></label></li>`
      )
      .join("");
    list.querySelectorAll("input").forEach((inp) =>
      inp.addEventListener("change", () => {
        asked[sel][+inp.dataset.j] = inp.checked;
        render();
      })
    );

    const frac = (i) => asked[i].filter(Boolean).length / asked[i].length;
    wedge
      .select(".fill")
      .transition("fill")
      .duration(450)
      .attrTween("d", function (d) {
        const prev = this._r ?? r0;
        const next = r0 + (r1 - r0) * frac(d.index);
        this._r = next;
        const ir = d3.interpolate(prev, next);
        return (t) => d3.arc().innerRadius(r0).outerRadius(ir(t))(d);
      });
    wedge
      .select(".edge")
      .attr("stroke-width", (d) => (d.index === sel ? 5 : 2));
    wedge.filter((d) => d.index === sel).raise();
    wedge
      .transition("pop")
      .duration(300)
      .attr("transform", (d) => {
        if (d.index !== sel) return "translate(0,0)";
        const a = (d.startAngle + d.endAngle) / 2;
        return `translate(${Math.sin(a) * 8},${-Math.cos(a) * 8})`;
      });
    lab.select(".cnt").text((d) => `${asked[d.index].filter(Boolean).length}/${d.data.qs.length}`);
    const done = d3.sum(asked, (a) => a.filter(Boolean).length);
    big.text(`${done}/${total}`);
    const missing = GROUPS.filter((gr, i) => !asked[i].some(Boolean)).map((gr) => gr.k);
    status.innerHTML = missing.length
      ? `<b>Not yet touched:</b> ${missing.join(", ")}.`
      : done === total
        ? "<b>Every question asked.</b> Now write it down on one page."
        : "<b>Every group touched.</b> Keep going until the gaps are closed.";
  }
  render();
}

const SCOPE = [
  {
    t: "Problem and success metric",
    hint: "with a baseline number",
    fill: "Customer service is drowning in email: ~20k a day and a 48-hour backlog. Goal: reply within 4 hours. Slice-1 metric: median handling time for “where is my parcel?” emails.",
  },
  {
    t: "Users and workflow",
    hint: "current → proposed",
    fill: "Current: agents work the backlog in the ticketing tool. Proposed: the model drafts “where is my parcel?” replies from a template + tracking status; an agent approves with one click.",
  },
  {
    t: "In scope / out of scope",
    hint: "for phase 1",
    fill: "In: “where is my parcel?” emails (40% of a 500-email sample). Out: auto-send (phase 2), rescheduling (phase 3), compensation offers (stay human).",
  },
  {
    t: "Data sources, access, owners",
    hint: "",
    fill: "Customer emails (contain addresses and phone numbers: PII). Order data in an internal system with an API; the tracking API. Owners and approvals: confirm with the customer.",
  },
  {
    t: "Architecture and integration points",
    hint: "a sketch",
    fill: "Classifier (intent + tracking number) → tracking API tool call → draft from template + status → one-click approval inside the existing ticketing tool.",
  },
  {
    t: "Evaluation plan",
    hint: "eval set, metrics, acceptance bar",
    fill: "300 labelled emails. Measure classification accuracy and draft acceptance. Acceptance bar: 70% of drafts sent with no edits.",
  },
  {
    t: "Risks and mitigations",
    hint: "data quality, security, adoption",
    fill: "PII in emails → handling reviewed with security. Compensation → legal requires human sign-off, so it stays human. Adoption → drafts appear in the tool agents already use.",
  },
  {
    t: "Timeline and milestones",
    hint: "who does what on both sides",
    fill: "Phase 1: drafts with one-click approval. Phase 2: auto-send high-confidence tracking replies. Phase 3: rescheduling with a tool + approval.",
  },
];

export function mountScoping() {
  const doc = document.querySelector("#scope-doc");
  const widths = [[92, 64], [80, 88, 40], [70, 52], [86, 58], [94, 72], [60, 76], [88, 66, 30], [76, 50]];
  doc.innerHTML = `
    <div class="sd-top"><span>Technical scoping doc</span><span class="sd-page">1 / 1</span></div>
    <h3 class="sd-title"><span class="sd-blank">[Customer] · [use case] · phase 1</span><span class="sd-filled">National logistics co. · email backlog · phase 1</span></h3>
    <ol class="sd-list">${SCOPE.map(
      (s, i) => `<li>
        <h4>${s.t}${s.hint ? ` <em>${s.hint}</em>` : ""}</h4>
        <div class="sd-blank">${widths[i].map((w) => `<span class="sd-bar" style="width:${w}%"></span>`).join("")}</div>
        <p class="sd-filled">${esc(s.fill)}</p>
      </li>`
    ).join("")}</ol>`;
  buttons(document.querySelector("#scope-controls"), {
    options: [
      { label: "Blank template", value: "blank" },
      { label: "Filled: the parcel example", value: "filled" },
    ],
    value: "blank",
    onChange: (v) => doc.classList.toggle("is-filled", v === "filled"),
  });
}

const METRICS = [
  ["Time to value", "from kickoff to measurable value"],
  ["Adoption", "active users"],
  ["Task success", "or deflection rate"],
  ["Hours saved", "for the people doing the work"],
  ["Cost per task", "what each completed task costs"],
  ["Satisfaction", "customer satisfaction"],
  ["Product impact", "improvements their feedback produced"],
];

export function mountScoreboard() {
  const el = document.querySelector("#scoreboard");
  el.innerHTML = METRICS.map(
    ([t, s], i) => `<div class="sb-tile"><span class="sb-num">${String(i + 1).padStart(2, "0")}</span><b>${t}</b><span>${s}</span></div>`
  ).join("");
}
