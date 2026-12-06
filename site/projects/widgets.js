// The default stack, and the README template filled in from a project's plan.
import { buttons } from "../shared/js/viz.js";
import { ROOT } from "../shared/js/site.js";
import { PROJECTS, STACK, TOOLING, README, levelOf, articleOf } from "./data.js";

/** Suggested default stack: the app's layers, and the tooling around them. */
export function mountStack(sel) {
  const root = document.querySelector(sel);
  const slab = (l) => `<li class="st-layer"><span class="st-name">${l.layer}</span><span class="st-opts">${l.opts
    .map((o) => `<span class="st-opt">${o}</span>`)
    .join("")}</span></li>`;
  root.innerHTML = `
    <div class="st-col">
      <p class="st-title">The app</p>
      <ol class="st-stack">${STACK.map(slab).join("")}</ol>
    </div>
    <div class="st-col st-col--side">
      <p class="st-title">Around it</p>
      <ul class="st-stack st-stack--side">${TOOLING.map(slab).join("")}</ul>
    </div>`;
}

/** Short head of a build step: the part before its first colon, bracket or clause. */
function head(s) {
  const cuts = [": ", " (", "; ", ", ", " → "].map((c) => s.indexOf(c)).filter((i) => i > 6);
  let h = cuts.length ? s.slice(0, Math.min(...cuts)) : s.replace(/\.$/, "");
  if (h.length > 46) h = h.slice(0, h.lastIndexOf(" ", 44)) + "…";
  return h;
}

const blank = (label) => `<span class="rd-blank"><span>${label}</span><i aria-label="to fill in"></i></span>`;

export function mountReadme(pickSel, sheetSel) {
  const pick = document.querySelector(pickSel);
  const sheet = document.querySelector(sheetSel);

  function render(n) {
    const p = PROJECTS[n - 1];
    // latency and cost numbers get their own README section
    const isSpeed = (m) => /^(latency|cost|time|ttft|tpot|throughput|goodput)/i.test(m);
    const speed = p.measure.filter(isSpeed);
    const quality = p.measure.filter((m) => !isSpeed(m));
    const links = [...p.main, ...p.also].map((s) => `<a href="${ROOT}${s}/">${articleOf(s).short}</a>`).join(", ");
    const parts = [
      { src: "from the goal", body: `<p>${p.build}</p>` },
      {
        src: "from the build steps",
        body: `<ol class="rd-flow">${p.list.map((s) => `<li><span>${head(s)}</span></li>`).join("")}</ol>`,
      },
      { src: "yours", body: `<p class="rd-yours">Yours to write: what you chose and what you didn't. The trade-offs are in ${links}.</p>` },
      {
        src: "from what to measure",
        body: `${p.evaluate ? `<p>${p.evaluate}</p>` : ""}<div class="rd-blanks">${quality.map(blank).join("")}</div>`,
      },
      {
        src: speed.length ? "from what to measure" : "measured",
        body: `<div class="rd-blanks">${(speed.length ? speed : ["Latency per request", "Cost per request"]).map(blank).join("")}</div>`,
      },
      { src: "yours", body: `<p class="rd-yours">Yours to write: where it breaks.</p>` },
      {
        src: p.stretch ? "from the stretch goals" : "yours",
        body: p.stretch
          ? `<ul class="rd-next">${p.stretch.map((s) => `<li>${s}</li>`).join("")}</ul>`
          : `<p class="rd-yours">Yours to write: the next slice.</p>`,
      },
    ];
    sheet.style.setProperty("--tone", levelOf(p.level).tone);
    sheet.innerHTML = `
      <div class="rd-top"><span>README.md</span><span>Project ${String(p.n).padStart(2, "0")} · ${p.level}</span></div>
      <div class="rd-doc">
        <p class="rd-h1"><span aria-hidden="true">#</span> ${p.title}</p>
        ${README.map(
          (t, i) => `<section class="rd-sec">
            <p class="rd-h2"><span class="rd-num">${i + 1}</span><span class="rd-t"><span class="rd-hash" aria-hidden="true">##</span> ${t}</span><span class="rd-src rd-src--${parts[i].src === "yours" ? "yours" : "plan"}">${parts[i].src}</span></p>
            ${parts[i].body}
          </section>`
        ).join("")}
      </div>`;
  }

  buttons(pick, {
    label: "Project",
    small: true,
    value: 3,
    options: PROJECTS.map((p) => ({ label: String(p.n).padStart(2, "0"), value: p.n })),
    onChange: render,
  });
  render(3);
}
