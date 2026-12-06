// Input guardrail demo: detect PII, mask it with placeholders before the prompt
// leaves your system, then un-mask the model's reply on the way back.
// Detection is a deliberately small toy (regexes + a short first-name list).
import { buttons } from "../shared/js/viz.js";

const FIRST_NAMES = ["Priya", "Jane", "John", "Maria", "Carlos", "Aisha", "Wei", "Ahmed", "Sofia", "Ravi", "Omar", "Emma"];

// Order matters: earlier patterns win when matches overlap.
const PATTERNS = [
  ["EMAIL", /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
  ["CARD", /\b\d(?:[ -]?\d){12,15}\b/g],
  ["PHONE", /(?:\+\d{1,3}[ .-]?)?\(?\b\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/g],
  ["NAME", new RegExp(`\\b(?:${FIRST_NAMES.join("|")})(?:\\s+[A-Z][a-z]+)?\\b`, "g")],
];

const PRESETS = {
  "Billing complaint":
    "Hi, I'm Priya Sharma. My card 4111 1111 1111 1111 was charged twice. Email me at priya.sharma@example.com or call +1 415 555 0132.",
  "Phone update": "Please update my number to (212) 555-0199 and text me when it's done.",
  "No PII": "What's your returns policy for shoes bought online?",
};

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Pure: find PII spans, assign placeholders. */
export function detect(text) {
  const taken = new Array(text.length).fill(false);
  const spans = [];
  for (const [type, re] of PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      const s = m.index;
      const e = s + m[0].length;
      if (taken.slice(s, e).some(Boolean)) continue;
      for (let i = s; i < e; i++) taken[i] = true;
      spans.push({ type, s, e, value: m[0] });
    }
  }
  spans.sort((a, b) => a.s - b.s);
  const vault = new Map(); // placeholder -> value
  const byValue = new Map();
  const counts = {};
  for (const sp of spans) {
    const key = `${sp.type}:${sp.value}`;
    if (!byValue.has(key)) {
      counts[sp.type] = (counts[sp.type] ?? 0) + 1;
      const ph = `[${sp.type}_${counts[sp.type]}]`;
      byValue.set(key, ph);
      vault.set(ph, { type: sp.type, value: sp.value });
    }
    sp.ph = byValue.get(key);
  }
  return { spans, vault };
}

function segments(text, spans) {
  const out = [];
  let i = 0;
  for (const sp of spans) {
    if (sp.s > i) out.push({ t: text.slice(i, sp.s) });
    out.push({ t: sp.value, sp });
    i = sp.e;
  }
  if (i < text.length) out.push({ t: text.slice(i) });
  return out;
}

// Illustrative model reply, written only in terms of the placeholders it received.
function modelReply(vault, masked) {
  const first = (type) => [...vault].find(([, v]) => v.type === type)?.[0];
  const show = (ph) => (masked ? ph : vault.get(ph).value);
  const name = first("NAME");
  const email = first("EMAIL");
  const phone = first("PHONE");
  if (!vault.size) return "Here's what I found about that.";
  let r = name ? `Thanks, ${show(name)}. ` : "Thanks. ";
  r += "I've logged your request";
  if (email && phone) r += ` and will email ${show(email)} or call ${show(phone)}`;
  else if (email) r += ` and will email ${show(email)}`;
  else if (phone) r += ` and will text ${show(phone)}`;
  r += email || phone ? " with an update." : ".";
  return r;
}

// Render a reply string, turning placeholders (or restored values) into chips.
function chipify(text, vault, mode) {
  let html = esc(text);
  for (const [ph, v] of vault) {
    const needle = esc(mode === "ph" ? ph : v.value);
    const chip = `<span class="pii-chip pii-${v.type.toLowerCase()}${mode === "leak" ? " is-leak" : mode === "restored" ? " is-restored" : ""}">${needle}</span>`;
    html = html.split(needle).join(chip);
  }
  return html;
}

export function mountPii(sel) {
  const root = document.querySelector(sel);
  root.classList.add("pii");
  root.innerHTML = `
    <div class="pii-top">
      <div class="pii-presets"></div>
      <div class="pii-switch"></div>
    </div>
    <textarea class="text-input pii-input" rows="2" spellcheck="false" aria-label="Message to send to the assistant"></textarea>
    <div class="pii-flow">
      <div class="pii-head pii-head--you">Your system</div>
      <div class="pii-head pii-head--wire"><span>network boundary</span></div>
      <div class="pii-head pii-head--api">Third-party model API</div>

      <div class="pii-box"><span class="pii-tag">① User message</span><p class="pii-user"></p></div>
      <div class="pii-arrow">→<span class="pii-arrow-label">mask</span></div>
      <div class="pii-box pii-box--api"><span class="pii-tag">② What the provider receives</span><p class="pii-sent"></p></div>

      <div class="pii-box pii-box--vault"><span class="pii-tag">Vault · never leaves your side</span><div class="pii-vault"></div></div>
      <div class="pii-arrow pii-arrow--blank"></div>
      <div class="pii-box pii-box--api"><span class="pii-tag">③ Model reply <i>(illustrative)</i></span><p class="pii-reply"></p></div>

      <div class="pii-box pii-box--final"><span class="pii-tag">④ Shown to the user</span><p class="pii-final"></p></div>
      <div class="pii-arrow">←<span class="pii-arrow-label">un-mask</span></div>
      <div class="pii-box pii-box--verdict"><p class="pii-verdict"></p></div>
    </div>`;

  const input = root.querySelector("textarea");
  const el = (c) => root.querySelector(c);
  let on = true;

  buttons(el(".pii-presets"), {
    small: true,
    value: "Billing complaint",
    options: Object.keys(PRESETS).map((k) => ({ label: k, value: k })),
    onChange: (k) => {
      input.value = PRESETS[k];
      update();
    },
  });
  buttons(el(".pii-switch"), {
    small: true,
    label: "Input guardrail",
    value: true,
    options: [
      { label: "On", value: true },
      { label: "Off", value: false },
    ],
    onChange: (v) => {
      on = v;
      update();
    },
  });
  input.value = PRESETS["Billing complaint"];

  function update() {
    const text = input.value;
    const { spans, vault } = detect(text);
    const segs = segments(text, spans);
    el(".pii-user").innerHTML = segs
      .map((g) => (g.sp ? `<span class="pii-chip pii-${g.sp.type.toLowerCase()}" title="${g.sp.type}">${esc(g.t)}</span>` : esc(g.t)))
      .join("");
    el(".pii-sent").innerHTML = segs
      .map((g) => {
        if (!g.sp) return esc(g.t);
        return on
          ? `<span class="pii-chip pii-${g.sp.type.toLowerCase()} pii-ph">${g.sp.ph}</span>`
          : `<span class="pii-chip pii-${g.sp.type.toLowerCase()} is-leak">${esc(g.t)}</span>`;
      })
      .join("");
    el(".pii-vault").innerHTML = on && vault.size
      ? `<table class="pii-table">${[...vault]
          .map(([ph, v]) => `<tr><td><span class="pii-chip pii-${v.type.toLowerCase()} pii-ph">${ph}</span></td><td>→</td><td class="mono">${esc(v.value)}</td></tr>`)
          .join("")}</table>`
      : `<p class="pii-empty">${on ? "Nothing to mask." : "Guardrail off: nothing is masked, so there is nothing to keep."}</p>`;

    el(".pii-reply").innerHTML = chipify(modelReply(vault, on), vault, on ? "ph" : "leak");
    el(".pii-final").innerHTML = chipify(modelReply(vault, false), vault, "restored");

    const n = spans.length;
    const verdict = el(".pii-verdict");
    verdict.className = "pii-verdict";
    if (!n) verdict.innerHTML = "<b>No PII detected.</b> The prompt goes out unchanged.";
    else if (on) {
      verdict.classList.add("is-good");
      verdict.innerHTML = `<b>✓ ${n} value${n > 1 ? "s" : ""} masked.</b> The provider only ever saw placeholders; the user still gets a personal answer.`;
    } else {
      verdict.classList.add("is-bad");
      verdict.innerHTML = `<b>✕ ${n} piece${n > 1 ? "s" : ""} of personal data leaked</b> to a third-party API, in the prompt and again in the reply.`;
    }
    root.classList.toggle("is-off", !on);
  }

  input.addEventListener("input", update);
  update();
}
