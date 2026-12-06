// Dark scrollytelling scene: ML engineering vs AI engineering, one dimension per step.
import { scrolly } from "../shared/js/scrolly.js";

const ROWS = [
  ["Starting point", "Train your own model", "Adapt someone else's foundation model"],
  ["Model size", "Small to medium", "Very large → compute, latency and cost dominate"],
  ["Outputs", "Mostly closed-ended (a class, a number)", "Open-ended (text, images) → evaluation is much harder"],
  ["Main adaptation tools", "Features, architecture, training", "Prompting, RAG, agents, finetuning"],
  ["Interface", "Data first, product later", "Often product first: demo → users → collect data → improve"],
];

const arrow = `<span class="cmp-arrow" aria-hidden="true">↓</span>`;
const flow = (items) => items.map((t) => `<span class="cmp-box">${t}</span>`).join(arrow);
const meter = (label, n) =>
  `<div class="cmp-meter"><span>${label}</span><i>${Array.from({ length: 5 }, (_, k) => `<b class="${k < n ? "on" : ""}"></b>`).join("")}</i></div>`;

const PANELS = [
  // 1. starting point
  [
    `<div class="cmp-flow">${flow(["your data", "train", "your model"])}</div>`,
    `<div class="cmp-flow">${flow(["someone else's<br/>foundation model", "adapt", "your app"])}</div>`,
  ],
  // 2. size
  [
    `<div class="cmp-size"><div class="cmp-sq" style="--s:38px"></div><div class="cmp-cap">small to medium</div>${meter("compute", 1)}${meter("latency", 1)}${meter("cost", 1)}</div>`,
    `<div class="cmp-size"><div class="cmp-sq cmp-sq--big" style="--s:96px"></div><div class="cmp-cap">very large</div>${meter("compute", 5)}${meter("latency", 4)}${meter("cost", 5)}</div>`,
  ],
  // 3. outputs
  [
    `<div class="cmp-out"><span class="cmp-tag">spam</span><span class="cmp-tag">0.87</span><span class="cmp-tag">class 3</span><p>Compare with the label: <b class="ok">✓ exact</b></p></div>`,
    `<div class="cmp-out"><p class="cmp-para">“The launch moves to Friday; no action is needed from your team…”</p><p class="cmp-para cmp-para--alt">“Heads-up: launch is now Friday. Nothing to do.”</p><p>Both correct. Compare with what? <b class="warn">?</b></p></div>`,
  ],
  // 4. tools
  [
    `<div class="cmp-chips"><span>features</span><span>architecture</span><span>training</span></div>`,
    `<div class="cmp-chips"><span>prompting</span><span>RAG</span><span>agents</span><span>finetuning</span></div>`,
  ],
  // 5. interface
  [
    `<div class="cmp-flow">${flow(["data", "model", "product"])}</div>`,
    `<div class="cmp-loop"><span class="cmp-box">product (demo)</span><span class="cmp-box">users</span><span class="cmp-box">collect data</span><span class="cmp-box">improve</span><span class="cmp-cycle" aria-hidden="true">↻</span></div>`,
  ],
  // 6. full-stack
  [
    `<div class="cmp-venn" role="img" aria-label="Full-stack and AI engineering overlap">
       <svg viewBox="0 0 600 240">
         <circle cx="225" cy="120" r="112" fill="rgba(124,232,244,0.16)" stroke="#f1f3f3" stroke-width="3"/>
         <circle cx="375" cy="120" r="112" fill="rgba(255,223,80,0.16)" stroke="#ffdf50" stroke-width="3"/>
         <text x="182" y="112" text-anchor="middle" class="viz-label" style="font-size:13px">full-stack</text>
         <text x="182" y="132" text-anchor="middle" class="viz-text" style="font-size:12px">web app, APIs, UI</text>
         <text x="300" y="114" text-anchor="middle" class="viz-text" style="font-size:11.5px">models as</text>
         <text x="300" y="130" text-anchor="middle" class="viz-text" style="font-size:11.5px">API calls</text>
         <text x="414" y="92" text-anchor="middle" class="viz-label" style="font-size:13px">AI engineering</text>
         <text x="414" y="116" text-anchor="middle" class="viz-text" style="font-size:12px">+ evaluation</text>
         <text x="414" y="134" text-anchor="middle" class="viz-text" style="font-size:12px">+ prompt / context</text>
         <text x="414" y="152" text-anchor="middle" class="viz-text" style="font-size:12px">+ cost</text>
       </svg></div>`,
  ],
];

export function mountCompare() {
  const root = document.querySelector("#compare-viz");
  root.innerHTML = `
    <div class="cmp">
      <div class="cmp-head"><b>ML engineering</b><b>AI engineering</b></div>
      <div class="cmp-stage">${PANELS.map(
        (p) =>
          `<div class="cmp-panel${p.length === 1 ? " cmp-panel--one" : ""}">${p.map((c) => `<div class="cmp-col">${c}</div>`).join("")}</div>`
      ).join("")}</div>
      <table class="cmp-table">
        <tbody>${ROWS.map((r) => `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("")}</tbody>
      </table>
    </div>`;
  const panels = root.querySelectorAll(".cmp-panel");
  const rows = root.querySelectorAll(".cmp-table tr");
  const head = root.querySelector(".cmp-head");

  function go(step) {
    panels.forEach((p, i) => p.classList.toggle("is-active", i === step));
    rows.forEach((r, i) => {
      r.classList.toggle("is-seen", i <= step);
      r.classList.toggle("is-current", i === step);
    });
    head.classList.toggle("is-hidden", step === PANELS.length - 1);
  }
  scrolly(document.querySelector("#compare-scrolly"), { onStep: go });
}
