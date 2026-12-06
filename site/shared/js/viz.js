// Small helpers shared by every visualisation. Figures draw in a fixed viewBox
// coordinate system and scale with CSS, so code never deals with resize.
import * as d3 from "d3";
// d3 is marked side-effect-free, so a production build drops d3-transition,
// whose only job is to add .transition() to selections. Import it for effect.
import "d3-transition";

export const C = {
  ink: "#232f3e",
  inkDark: "#161e2d",
  stone: "#d4dada",
  paper: "#f1f3f3",
  white: "#ffffff",
  orange: "#ff9900",
  coral: "#fc6a49",
  peach: "#fbd8bf",
  salmon: "#ffad97",
  magenta: "#f46ebb",
  pink: "#ffa4d1",
  banana: "#ffdf50",
  red: "#ff5053",
  rose: "#df2a5d",
  violet: "#7c5aed",
  galaxy: "#330066",
  navy: "#003181",
  sky: "#2074d5",
  aqua: "#007faa",
  sea: "#005276",
  cyan: "#7ce8f4",
  mint: "#38ef7d",
  mist: "#9ffcea",
  good: "#1f9d55",
};

/** Categorical sequence for series that need distinct colours. */
export const SERIES = [C.magenta, C.sky, C.orange, C.violet, C.aqua, C.coral, C.mint, C.banana];

export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Create a responsive SVG in `container` with a fixed coordinate system. */
export function svgIn(container, width, height, { className = "", label = "" } = {}) {
  const el = typeof container === "string" ? document.querySelector(container) : container;
  const svg = d3
    .select(el)
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("preserveAspectRatio", "xMidYMid meet")
    .attr("class", className);
  if (label) svg.attr("role", "img").attr("aria-label", label);
  return svg;
}

/** Labelled range slider. Returns { el, input, value(), set(v) }. */
export function slider(parent, { label, min, max, step = 1, value, format = (v) => v, onInput }) {
  const wrap = document.createElement("label");
  wrap.className = "control";
  wrap.innerHTML = `
    <span class="control-label"><span>${label}</span><span class="control-value"></span></span>
    <input class="slider" type="range" min="${min}" max="${max}" step="${step}" value="${value}" />`;
  const input = wrap.querySelector("input");
  const out = wrap.querySelector(".control-value");
  const render = () => (out.textContent = format(+input.value));
  input.addEventListener("input", () => {
    render();
    onInput?.(+input.value);
  });
  render();
  parent.append(wrap);
  return {
    el: wrap,
    input,
    value: () => +input.value,
    set(v, fire = false) {
      input.value = v;
      render();
      if (fire) onInput?.(+input.value);
    },
  };
}

/** Segmented button group. Returns { el, value(), set(v) }. */
export function buttons(parent, { options, value, onChange, small = false, label = "" }) {
  const wrap = document.createElement("div");
  wrap.className = "control";
  if (label) wrap.innerHTML = `<span class="control-label"><span>${label}</span></span>`;
  const group = document.createElement("div");
  group.className = "btn-group";
  group.setAttribute("role", "group");
  let current = value;
  const btns = options.map((o) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `btn${small ? " btn--sm" : ""}`;
    b.textContent = o.label;
    b.addEventListener("click", () => set(o.value, true));
    group.append(b);
    return { b, o };
  });
  function set(v, fire) {
    current = v;
    btns.forEach(({ b, o }) => {
      b.classList.toggle("is-active", o.value === v);
      b.setAttribute("aria-pressed", o.value === v);
    });
    if (fire) onChange?.(v);
  }
  set(value, false);
  wrap.append(group);
  parent.append(wrap);
  return { el: wrap, value: () => current, set };
}

/** Plain button. */
export function button(parent, label, onClick, { small = false } = {}) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = `btn${small ? " btn--sm" : ""}`;
  b.textContent = label;
  b.addEventListener("click", onClick);
  parent.append(b);
  return b;
}

/**
 * Run `start` while `el` is on screen and `stop` when it leaves, so looping
 * animations never burn CPU off-screen.
 */
export function whileVisible(el, start, stop, { threshold = 0.15 } = {}) {
  let on = false;
  const io = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting && !on) {
        on = true;
        start();
      } else if (!e.isIntersecting && on) {
        on = false;
        stop?.();
      }
    },
    { threshold }
  );
  io.observe(el);
  return () => io.disconnect();
}

/** Repeating timer that only ticks while `el` is visible. */
export function visibleInterval(el, fn, ms) {
  let id = null;
  return whileVisible(
    el,
    () => {
      fn();
      id = setInterval(fn, ms);
    },
    () => clearInterval(id)
  );
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function softmax(logits, temperature = 1) {
  const t = Math.max(temperature, 1e-6);
  const m = Math.max(...logits);
  const ex = logits.map((l) => Math.exp((l - m) / t));
  const s = ex.reduce((a, b) => a + b, 0);
  return ex.map((e) => e / s);
}

/** Seeded PRNG (mulberry32) so "random" demos are reproducible. */
export function rng(seed = 42) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const fmt = {
  pct: (v, d = 0) => `${(v * 100).toFixed(d)}%`,
  num: d3.format(","),
  si: (v) => d3.format(".3~s")(v).replace("G", "B"),
  bytes(b) {
    const u = ["B", "KB", "MB", "GB", "TB", "PB"];
    let i = 0;
    while (b >= 1024 && i < u.length - 1) (b /= 1024), i++;
    return `${b < 10 ? b.toFixed(1) : Math.round(b)} ${u[i]}`;
  },
};

export { d3 };
