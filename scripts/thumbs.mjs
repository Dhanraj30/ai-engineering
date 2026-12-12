// Generates the animated SVG card thumbnails in site/public/thumbs/.
// Run: node scripts/thumbs.mjs
// SVGs loaded through <img> can't use web fonts, so they use system fonts.
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const OUT = resolve(import.meta.dirname, "../site/public/thumbs");
mkdirSync(OUT, { recursive: true });

const C = {
  ink: "#232f3e",
  peach: "#fbd8bf",
  magenta: "#f46ebb",
  banana: "#ffdf50",
  cyan: "#7ce8f4",
  mint: "#38ef7d",
  coral: "#fc6a49",
  salmon: "#ffad97",
  stone: "#d4dada",
  sky: "#2074d5",
  violet: "#7c5aed",
  rose: "#df2a5d",
  orange: "#ff9900",
  paper: "#f1f3f3",
};

const BASE_CSS = `
  text{font-family:"Arial Black","Helvetica Neue",Arial,sans-serif;fill:${C.ink}}
  .lab{font-size:22px;letter-spacing:2px}
  .mono{font-family:Menlo,Consolas,monospace;font-weight:700}
  .s{stroke:${C.ink};stroke-width:4}
  .t{stroke:${C.ink};stroke-width:2.5}
  @media (prefers-reduced-motion: reduce){*{animation:none!important}}
`;

function frame(body, css = "", bg = "#fff") {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
<defs><pattern id="g" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="rgba(0,0,0,0.07)"/></pattern></defs>
<style>${BASE_CSS}${css}</style>
<rect width="800" height="500" fill="${bg}"/><rect width="800" height="500" fill="url(#g)"/>
${body}
</svg>`;
}

const thumbs = {};

/* 1. AI engineering: the three-layer stack */
thumbs["ai-engineering"] = frame(
  [
    { y: 320, fill: C.peach, label: "INFRASTRUCTURE", d: 0.6 },
    { y: 220, fill: C.magenta, label: "MODEL", d: 0.3 },
    { y: 120, fill: C.banana, label: "APPLICATION", d: 0 },
  ]
    .map(
      (l) => `<g class="slab" style="animation-delay:${l.d}s">
      <path d="M170 ${l.y + 40} L400 ${l.y - 20} L630 ${l.y + 40} L400 ${l.y + 100} Z" fill="${l.fill}" class="s"/>
      <path d="M170 ${l.y + 40} V${l.y + 62} L400 ${l.y + 122} L630 ${l.y + 62} V${l.y + 40} L400 ${l.y + 100} Z" fill="${C.ink}"/>
      <text class="lab" x="400" y="${l.y + 48}" text-anchor="middle">${l.label}</text></g>`
    )
    .join(""),
  `.slab{animation:bob 3s ease-in-out infinite}@keyframes bob{50%{transform:translateY(-12px)}}`
);

/* 2. LLMs: tokens + next-token bars */
{
  const toks = ["The", "cat", "sat", "on", "the"];
  let x = 70;
  const chips = toks
    .map((t) => {
      const w = t.length * 22 + 30;
      const s = `<rect x="${x}" y="370" width="${w}" height="56" rx="4" fill="${C.peach}" class="s"/><text class="mono" x="${x + w / 2}" y="407" font-size="28" text-anchor="middle">${t}</text>`;
      x += w + 12;
      return s;
    })
    .join("");
  const bars = [0.85, 0.5, 0.36, 0.25, 0.14]
    .map((v, i) => `<rect class="bar" style="animation-delay:${i * 0.25}s" x="${120 + i * 120}" y="${320 - v * 250}" width="80" height="${v * 250}" fill="${i ? C.banana : C.orange}"/>`)
    .join("");
  thumbs.llms = frame(
    `${bars}<line x1="90" x2="710" y1="320" y2="320" class="s"/>${chips}<rect x="${x}" y="370" width="90" height="56" rx="4" fill="${C.banana}" class="s blink"/><text class="mono blink" x="${x + 45}" y="407" font-size="28" text-anchor="middle">?</text>`,
    `.bar{transform-box:fill-box;transform-origin:bottom;animation:grow 2.4s ease-in-out infinite alternate;stroke:${C.ink};stroke-width:4}
     @keyframes grow{0%{transform:scaleY(.35)}100%{transform:scaleY(1)}}
     .blink{animation:bl 1.2s steps(2) infinite}@keyframes bl{50%{opacity:.25}}`
  );
}

/* 3. Evaluation: graded outputs */
{
  const cards = [];
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 3; c++) {
      const x = 90 + c * 215;
      const y = 90 + r * 185;
      const ok = (r * 3 + c) % 3 !== 1;
      const i = r * 3 + c;
      cards.push(`<g><rect x="${x}" y="${y}" width="185" height="150" fill="#fff" class="s"/>
        <rect x="${x + 20}" y="${y + 28}" width="120" height="12" fill="${C.stone}"/><rect x="${x + 20}" y="${y + 52}" width="140" height="12" fill="${C.stone}"/><rect x="${x + 20}" y="${y + 76}" width="90" height="12" fill="${C.stone}"/>
        <g class="mark" style="animation-delay:${i * 0.35}s"><circle cx="${x + 150}" cy="${y + 118}" r="26" fill="${ok ? C.mint : C.salmon}" class="s"/>
        <text x="${x + 150}" y="${y + 129}" font-size="30" text-anchor="middle">${ok ? "✓" : "✗"}</text></g></g>`);
    }
  thumbs.evaluation = frame(
    cards.join(""),
    `.mark{transform-box:fill-box;transform-origin:center;animation:pop 3.5s ease-out infinite}
     @keyframes pop{0%,10%{transform:scale(0)}20%,85%{transform:scale(1)}100%{transform:scale(0)}}`
  );
}

/* 4. Prompting: what fills the context window */
{
  const segs = [
    [C.peach, 120, "SYSTEM"],
    [C.magenta, 90, "TOOLS"],
    [C.cyan, 170, "DOCS"],
    [C.stone, 110, "HISTORY"],
    [C.salmon, 70, "USER"],
  ];
  let x = 80;
  const body = segs
    .map(([fill, w, l], i) => {
      const s = `<g class="seg" style="animation-delay:${i * 0.4}s"><rect x="${x}" y="170" width="${w}" height="150" fill="${fill}" class="s"/><text x="${x + w / 2}" y="252" font-size="17" text-anchor="middle" letter-spacing="1">${l}</text></g>`;
      x += w;
      return s;
    })
    .join("");
  thumbs.prompting = frame(
    `<rect x="70" y="120" width="660" height="250" fill="none" class="s" stroke-dasharray="14 10"/>
     <text class="lab" x="80" y="105">CONTEXT WINDOW</text>${body}
     <text x="${x + 10}" y="260" font-size="40" class="cur">▍</text>`,
    `.seg{animation:fill 5s ease-out infinite}@keyframes fill{0%{opacity:0}12%,85%{opacity:1}100%{opacity:0}}
     .cur{animation:bl 1s steps(2) infinite}@keyframes bl{50%{opacity:0}}`
  );
}

/* 5. RAG: query in embedding space */
{
  let seed = 5;
  const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const clusters = [
    [230, 170, C.peach],
    [560, 150, C.magenta],
    [470, 340, C.cyan],
    [210, 360, C.banana],
  ];
  const pts = [];
  clusters.forEach(([cx, cy, col]) => {
    for (let i = 0; i < 11; i++) pts.push([cx + (r() - 0.5) * 150, cy + (r() - 0.5) * 120, col]);
  });
  const q = [455, 300];
  const near = [...pts].sort((a, b) => Math.hypot(a[0] - q[0], a[1] - q[1]) - Math.hypot(b[0] - q[0], b[1] - q[1])).slice(0, 4);
  thumbs.rag = frame(
    `${near.map((p, i) => `<line class="ln" style="animation-delay:${i * 0.2}s" x1="${q[0]}" y1="${q[1]}" x2="${p[0]}" y2="${p[1]}" stroke="${C.rose}" stroke-width="5"/>`).join("")}
     ${pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="11" fill="${p[2]}" class="t"/>`).join("")}
     <circle class="ripple" cx="${q[0]}" cy="${q[1]}" r="20" fill="none" stroke="${C.rose}" stroke-width="4"/>
     <path d="M${q[0]} ${q[1] - 26} l7 17 18 1 -14 11 5 18 -16 -10 -16 10 5 -18 -14 -11 18 -1z" fill="${C.banana}" class="s"/>`,
    `.ripple{transform-box:fill-box;transform-origin:center;animation:rip 2s ease-out infinite}
     @keyframes rip{from{transform:scale(1);opacity:1}to{transform:scale(5);opacity:0}}
     .ln{animation:ln 2s ease-in-out infinite alternate}@keyframes ln{from{opacity:.15}to{opacity:.9}}`
  );
}

/* 6. Agents: the loop */
{
  const nodes = [
    [400, 90, "THINK", C.peach],
    [600, 330, "ACT", C.magenta],
    [200, 330, "OBSERVE", C.banana],
  ];
  thumbs.agents = frame(
    `<circle cx="400" cy="260" r="165" fill="none" class="s" stroke-dasharray="16 12"/>
     <g class="orbit"><circle cx="400" cy="95" r="16" fill="${C.rose}" class="t"/></g>
     ${nodes.map(([x, y, l, f]) => `<rect x="${x - 95}" y="${y - 34}" width="190" height="68" rx="6" fill="${f}" class="s"/><text class="lab" x="${x}" y="${y + 8}" text-anchor="middle">${l}</text>`).join("")}
     <text x="400" y="272" font-size="26" text-anchor="middle">TOOLS</text>`,
    `.orbit{transform-origin:400px 260px;animation:spin 4s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`
  );
}

/* 7. Finetuning: LoRA W + B·A */
{
  const grid = [];
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) grid.push(`<rect x="${60 + j * 32}" y="${110 + i * 32}" width="32" height="32" fill="${(i + j) % 3 ? "#e9eef2" : C.stone}" stroke="${C.ink}" stroke-width="1"/>`);
  thumbs.finetuning = frame(
    `${grid.join("")}<rect x="60" y="110" width="256" height="256" fill="none" class="s"/>
     <text class="lab" x="188" y="95" text-anchor="middle">W (FROZEN)</text>
     <text x="350" y="260" font-size="60" text-anchor="middle">+</text>
     <g class="ad"><rect x="400" y="110" width="44" height="256" fill="${C.magenta}" class="s"/><text class="lab" x="422" y="95" text-anchor="middle">B</text>
     <text x="478" y="255" font-size="44" text-anchor="middle">×</text>
     <rect x="510" y="214" width="256" height="44" fill="${C.banana}" class="s"/><text class="lab" x="638" y="200" text-anchor="middle">A</text></g>
     <text class="lab mono" x="588" y="320" text-anchor="middle" font-size="26">rank r = 8</text>`,
    `.ad{animation:pulse 2s ease-in-out infinite}@keyframes pulse{50%{opacity:.55}}`
  );
}

/* 8. Inference: continuous batching lanes */
{
  const lanes = [0, 1, 2, 3].map((l) => {
    const ws = [[180, 90, 240, 120], [110, 200, 80, 160], [240, 130, 150, 90], [90, 160, 210, 140]][l];
    const cols = [C.peach, C.magenta, C.cyan, C.banana, C.salmon];
    let x = 0;
    const blocks = [...ws, ...ws]
      .map((w, i) => {
        const s = `<rect x="${x}" y="0" width="${w - 8}" height="56" fill="${cols[(i + l) % cols.length]}" class="s"/>`;
        x += w;
        return s;
      })
      .join("");
    return `<g transform="translate(90,${95 + l * 85})"><g class="lane" style="animation-duration:${7 + l}s">${blocks}</g></g>`;
  });
  thumbs.inference = frame(
    `<defs><clipPath id="c"><rect x="90" y="80" width="620" height="360"/></clipPath></defs>
     <g clip-path="url(#c)">${lanes.join("")}</g>
     <rect x="90" y="80" width="620" height="360" fill="none" class="s"/>
     <text class="lab" x="90" y="62">GPU BATCH SLOTS</text>`,
    `.lane{animation:slide linear infinite}@keyframes slide{to{transform:translateX(-${640}px)}}`
  );
}

/* 9. Production: architecture with guardrails */
{
  const boxes = [
    [60, "USER", "#fff"],
    [210, "GUARD", C.salmon],
    [360, "ROUTER", C.magenta],
    [510, "MODEL", C.banana],
    [660, "GUARD", C.salmon],
  ];
  thumbs.production = frame(
    `<path d="M140 250 H660" class="s flow" fill="none" stroke-dasharray="14 12"/>
     ${boxes.map(([x, l, f]) => `<rect x="${x - 10}" y="200" width="110" height="100" fill="${f}" class="s"/><text x="${x + 45}" y="258" font-size="20" text-anchor="middle">${l}</text>`).join("")}
     <rect x="340" y="90" width="150" height="70" fill="${C.cyan}" class="s"/><text x="415" y="133" font-size="20" text-anchor="middle">CACHE</text>
     <rect x="340" y="340" width="150" height="70" fill="${C.peach}" class="s"/><text x="415" y="383" font-size="20" text-anchor="middle">RAG</text>
     <path d="M415 160V200M415 300V340" class="s"/>`,
    `.flow{animation:dash 1s linear infinite}@keyframes dash{to{stroke-dashoffset:-26}}`
  );
}

/* 10. FDE: engagement path */
{
  const path = "M70 400 C 180 400, 180 300, 280 300 S 380 180, 480 200 S 600 100, 730 110";
  const stops = [[70, 400], [175, 360], [280, 300], [380, 245], [480, 200], [600, 150], [730, 110]];
  thumbs.fde = frame(
    `<path id="p" d="${path}" fill="none" class="s" stroke-dasharray="14 10"/>
     ${stops.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="20" fill="${[C.peach, C.peach, C.magenta, C.magenta, C.cyan, C.banana, C.mint][i]}" class="s"/><text x="${x}" y="${y + 7}" font-size="18" text-anchor="middle">${i + 1}</text>`).join("")}
     <g><path d="M-14 -40 V0 M-14 -40 L20 -30 L-14 -20" fill="${C.coral}" class="t"/><animateMotion dur="6s" repeatCount="indefinite" path="${path}"/></g>
     <text class="lab" x="70" y="90">DISCOVER → SHIP → HAND OFF</text>`
  );
}

/* 11. Interview: flashcards */
thumbs.interview = frame(
  `<rect x="190" y="130" width="420" height="270" fill="${C.peach}" class="s" transform="rotate(-6 400 265)"/>
   <rect x="190" y="130" width="420" height="270" fill="${C.cyan}" class="s" transform="rotate(4 400 265)"/>
   <g class="card"><rect x="190" y="115" width="420" height="270" fill="#fff" class="s"/>
   <text x="400" y="225" font-size="72" text-anchor="middle">Q</text>
   <text x="400" y="290" font-size="22" text-anchor="middle" class="mono">Why divide by √dₖ?</text></g>`,
  `.card{transform-origin:400px 250px;animation:flip 3.2s ease-in-out infinite}
   @keyframes flip{0%,40%{transform:scaleX(1)}50%{transform:scaleX(0)}60%,100%{transform:scaleX(1)}}`
);

/* 12. Projects: staircase */
{
  const steps = Array.from({ length: 12 }, (_, i) => {
    const x = 70 + i * 55;
    const h = 40 + i * 27;
    const col = i < 2 ? C.mint : i < 7 ? C.banana : i < 11 ? C.magenta : C.coral;
    return `<rect class="st" style="animation-delay:${i * 0.18}s" x="${x}" y="${440 - h}" width="50" height="${h}" fill="${col}"/>`;
  }).join("");
  thumbs.projects = frame(
    `${steps}<path d="M700 105 V40 L745 55 L700 70" fill="${C.coral}" class="t"/>
     <text class="lab" x="660" y="140" text-anchor="end">BEGINNER → CAPSTONE</text>`,
    `.st{stroke:${C.ink};stroke-width:3;transform-box:fill-box;transform-origin:bottom;animation:rise 4s ease-out infinite}
     @keyframes rise{0%{transform:scaleY(0)}25%,90%{transform:scaleY(1)}100%{transform:scaleY(0)}}`
  );
}

/* 13. Cheat sheet: formulas */
thumbs.cheatsheet = frame(
  `<rect x="110" y="70" width="580" height="360" fill="#fff" class="s"/>
   ${[
     ["softmax(QKᵀ/√dₖ)·V", C.banana],
     ["C ≈ 6·N·D", C.cyan],
     ["RRF = Σ 1/(k + rank)", C.magenta],
     ["TTFT + TPOT·(n − 1)", C.peach],
     ["0.95¹⁰ ≈ 0.60", C.mint],
   ]
     .map(
       ([f, c], i) =>
         `<rect class="hl" style="animation-delay:${i * 0.5}s" x="140" y="${103 + i * 64}" width="${f.length * 17 + 20}" height="26" fill="${c}"/><text class="mono" x="150" y="${125 + i * 64}" font-size="28">${f}</text>`
     )
     .join("")}`,
  `.hl{transform-box:fill-box;transform-origin:left;animation:hl 5s ease-out infinite}
   @keyframes hl{0%{transform:scaleX(0)}15%,85%{transform:scaleX(1)}100%{transform:scaleX(0)}}`
);

/* 14. Transformer internals: a decoder block on the residual stream */
{
  const branch = (out, top, bot, add, label, fill) => `
    <path d="M260 ${out} H510 V${bot}" class="s flow" fill="none" stroke-dasharray="12 10"/>
    <path d="M510 ${top} V${add} H274" class="s flow" fill="none" stroke-dasharray="12 10"/>
    <rect x="390" y="${top}" width="240" height="${bot - top}" fill="${fill}" class="s"/>
    <text class="lab" x="510" y="${(top + bot) / 2 + 8}" text-anchor="middle">${label}</text>
    <circle cx="260" cy="${add}" r="14" fill="#fff" class="s"/><path d="M252 ${add}H268M260 ${add - 8}V${add + 8}" class="t"/>`;
  thumbs.transformer = frame(
    `<path d="M260 470 V40" class="s" fill="none"/><path d="M248 54 L260 34 L272 54" class="s" fill="none"/>
     ${branch(440, 340, 400, 300, "ATTENTION", C.magenta)}
     ${branch(270, 170, 230, 130, "MLP", C.cyan)}
     <text class="lab" x="200" y="255" text-anchor="middle" transform="rotate(-90 200 255)">RESIDUAL STREAM</text>
     <path d="M660 120 H690 V420 H660" class="s" fill="none"/><text x="735" y="282" font-size="40" text-anchor="middle">×N</text>
     <g><circle r="15" fill="${C.banana}" class="s"/><animateMotion dur="4s" repeatCount="indefinite" path="M260 470 V40"/></g>`,
    `.flow{animation:dash 1s linear infinite}@keyframes dash{to{stroke-dashoffset:-22}}`
  );
}

/* 15. Multimodal: image patches, text and audio become one token sequence */
{
  const sky = [C.cyan, C.cyan, C.cyan, C.banana];
  const patches = [];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const fill = i === 0 ? sky[j] : i === 1 ? (j === 3 ? C.banana : C.cyan) : i === 2 ? (j === 1 || j === 2 ? C.mint : C.cyan) : C.mint;
      patches.push(`<rect class="pt" style="animation-delay:${(i * 4 + j) * 0.12}s" x="${60 + j * 42}" y="${50 + i * 42}" width="42" height="42" fill="${fill}" stroke="${C.ink}" stroke-width="2"/>`);
    }
  let wave = "M60 380";
  for (let x = 0; x <= 170; x += 5) wave += ` L${60 + x} ${380 - Math.sin(x / 6) * (10 + 26 * Math.sin((x / 170) * Math.PI))}`;
  const row = (y, fill, labels, d0) =>
    labels
      .map((l, i) => `<g class="tk" style="animation-delay:${d0 + i * 0.15}s"><rect x="${320 + i * 52}" y="${y - 22}" width="44" height="44" rx="4" fill="${fill}" class="t"/>${l ? `<text class="mono" x="${342 + i * 52}" y="${y + 6}" font-size="15" text-anchor="middle">${l}</text>` : ""}</g>`)
      .join("");
  const arrow = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}" class="t"/><path d="M${x2 - 10} ${y2 - 7} L${x2} ${y2} L${x2 - 10} ${y2 + 7}" class="t" fill="none"/>`;
  thumbs.multimodal = frame(
    `${patches.join("")}<rect x="60" y="50" width="168" height="168" fill="none" class="s"/>
     <rect x="60" y="238" width="180" height="40" rx="4" fill="${C.peach}" class="s"/><text class="mono" x="150" y="264" font-size="17" text-anchor="middle">what is this?</text>
     <path d="${wave}" fill="none" class="s"/><text class="lab" x="60" y="335" font-size="18">AUDIO</text>
     ${arrow(240, 134, 305, 134)}${arrow(250, 258, 305, 258)}${arrow(240, 380, 305, 380)}
     ${row(134, C.cyan, ["", "", "", "", ""], 0)}${row(258, C.peach, ["what", "is", "this", "?", ""].slice(0, 4), 0.8)}${row(380, C.banana, ["", "", "", "", ""], 1.4)}
     ${arrow(585, 134, 625, 200)}${arrow(530, 258, 625, 258)}${arrow(585, 380, 625, 316)}
     <rect x="630" y="160" width="130" height="200" rx="6" fill="${C.magenta}" class="s"/><text class="lab" x="695" y="268" text-anchor="middle">LLM</text>`,
    `.pt{animation:pt 3s ease-in-out infinite}@keyframes pt{0%,100%{opacity:1}10%{opacity:.35}}
     .tk{animation:tk 4s ease-out infinite}@keyframes tk{0%{opacity:0}12%,85%{opacity:1}100%{opacity:0}}`
  );
}

/* 16. Agents in production: a durable state machine with checkpoints */
{
  const states = [
    ["PENDING", C.stone],
    ["RUNNING", C.banana],
    ["APPROVAL", C.magenta],
    ["DONE", C.mint],
  ];
  thumbs["agent-systems"] = frame(
    `<path d="M290 112 V230 M400 112 V230 M510 112 V230" class="t flow" stroke-dasharray="8 8"/>
     <path d="M115 230 V200 Q115 150 290 140" class="t flow" fill="none" stroke-dasharray="8 8"/>
     <path d="M685 230 V200 Q685 150 510 140" class="t flow" fill="none" stroke-dasharray="8 8"/>
     <ellipse cx="400" cy="112" rx="120" ry="18" fill="${C.cyan}" class="s"/>
     <path d="M280 60 V112 A120 18 0 0 0 520 112 V60" fill="${C.cyan}" class="s"/>
     <ellipse cx="400" cy="60" rx="120" ry="18" fill="${C.cyan}" class="s"/>
     <text x="400" y="100" font-size="18" text-anchor="middle" letter-spacing="1">CHECKPOINTS</text>
     ${states
       .map(([l, f], i) => `<rect x="${40 + i * 190}" y="230" width="150" height="70" rx="6" fill="${f}" class="s"/><text x="${115 + i * 190}" y="272" font-size="18" text-anchor="middle" letter-spacing="1">${l}</text>${i < 3 ? `<path d="M${192 + i * 190} 265 H${226 + i * 190}" class="s"/><path d="M${218 + i * 190} 257 L${228 + i * 190} 265 L${218 + i * 190} 273" class="t" fill="none"/>` : ""}`)
       .join("")}
     <rect x="230" y="380" width="150" height="62" rx="6" fill="${C.salmon}" class="s"/><text x="305" y="418" font-size="18" text-anchor="middle" letter-spacing="1">FAILED</text>
     <path d="M285 300 V378" class="s"/><path d="M335 378 Q370 340 340 302" class="t" fill="none" stroke-dasharray="6 6"/>
     <text x="420" y="350" font-size="16" letter-spacing="1">RETRY FROM CHECKPOINT</text>
     <g><circle r="13" fill="${C.rose}" class="t"/><animateMotion dur="6s" repeatCount="indefinite" path="M115 265 H685"/></g>`,
    `.flow{animation:dash 1s linear infinite}@keyframes dash{to{stroke-dashoffset:-16}}`
  );
}

/* 17. Compression: a big, partly pruned model becomes a small one */
{
  let seed = 11;
  const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const big = [];
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const pruned = r() < 0.4;
      big.push(`<rect ${pruned ? `class="pr" style="animation-delay:${(r() * 2).toFixed(2)}s" ` : ""}x="${60 + j * 32}" y="${110 + i * 32}" width="32" height="32" fill="${(i * 3 + j) % 4 ? C.peach : C.salmon}" stroke="${C.ink}" stroke-width="1"/>`);
    }
  const small = [];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) small.push(`<rect x="${540 + j * 32}" y="${174 + i * 32}" width="32" height="32" fill="${(i + j) % 2 ? C.banana : C.mint}" stroke="${C.ink}" stroke-width="1"/>`);
  thumbs.compression = frame(
    `${big.join("")}<rect x="60" y="110" width="256" height="256" fill="none" class="s"/>
     <text class="lab" x="188" y="95" text-anchor="middle">BIG MODEL</text>
     <g class="go"><path d="M350 238 H490" class="s"/><path d="M476 224 L494 238 L476 252" class="s" fill="none"/></g>
     <text x="420" y="214" font-size="15" text-anchor="middle" letter-spacing="1">PRUNE · DISTIL</text>
     <text x="420" y="278" font-size="15" text-anchor="middle" letter-spacing="1">QUANTISE</text>
     <g class="sm">${small.join("")}<rect x="540" y="174" width="128" height="128" fill="none" class="s"/></g>
     <text class="lab" x="604" y="159" text-anchor="middle">SMALL</text>
     <text class="mono" x="604" y="340" font-size="22" text-anchor="middle">FP16 → INT4</text>`,
    `.pr{animation:pr 4s ease-in-out infinite}@keyframes pr{0%,15%{opacity:1}35%,85%{opacity:.08}100%{opacity:1}}
     .go{animation:go 1.6s ease-in-out infinite}@keyframes go{50%{transform:translateX(10px)}}
     .sm{transform-box:fill-box;transform-origin:center;animation:sm 4s ease-in-out infinite}@keyframes sm{0%,30%{transform:scale(.85)}50%,85%{transform:scale(1)}100%{transform:scale(.85)}}`
  );
}

/* 18. Evaluating agents: tasks × trials, graded */
{
  const rows = [
    [1, 1, 1, 1, 1],
    [1, 0, 1, 1, 0],
    [0, 0, 1, 0, 0],
    [1, 1, 1, 0, 1],
  ];
  const cells = rows
    .flatMap((row, i) =>
      row.map((ok, j) => {
        const x = 230 + j * 92;
        const y = 120 + i * 78;
        return `<g class="mk" style="animation-delay:${(i * 5 + j) * 0.18}s"><rect x="${x}" y="${y}" width="72" height="60" fill="${ok ? C.mint : C.salmon}" class="t"/><text x="${x + 36}" y="${y + 42}" font-size="32" text-anchor="middle">${ok ? "✓" : "✗"}</text></g>`;
      })
    )
    .join("");
  const labels = rows.map((_, i) => `<rect x="80" y="${120 + i * 78}" width="120" height="60" fill="${C.peach}" class="t"/><text class="mono" x="140" y="${158 + i * 78}" font-size="20" text-anchor="middle">task ${i + 1}</text>`).join("");
  thumbs["agent-evals"] = frame(
    `${labels}${cells}<text class="lab" x="230" y="95">TRIAL 1 → 5</text>
     <text class="lab" x="720" y="455" text-anchor="end">PASS^K ≤ PASS@K</text>`,
    `.mk{transform-box:fill-box;transform-origin:center;animation:mk 5s ease-out infinite}
     @keyframes mk{0%,6%{transform:scale(0)}14%,88%{transform:scale(1)}100%{transform:scale(0)}}`
  );
}

/* 19. Testing & debugging agents: a trace waterfall with one failing span */
{
  const spans = [
    [0, 0, 560, C.stone, "agent run"],
    [1, 20, 150, C.magenta, "llm"],
    [1, 180, 110, C.cyan, "tool"],
    [1, 300, 120, C.magenta, "llm"],
    [1, 430, 80, C.rose, "tool ✗"],
    [1, 520, 40, C.magenta, ""],
  ];
  const bars = spans
    .map(([lvl, x, w, fill, l], i) => {
      const y = 110 + i * 56;
      return `<rect x="${130 + x}" y="${y}" width="${w}" height="40" fill="${fill}" class="t${fill === C.rose ? " bad" : ""}"/>${l ? `<text class="mono" x="${140 + x}" y="${y + 27}" font-size="18">${l}</text>` : ""}`;
    })
    .join("");
  thumbs["agent-testing"] = frame(
    `<path d="M120 90 V450 M120 450 H700" class="s" fill="none"/>${bars}
     <g class="lens"><circle cx="0" cy="0" r="46" fill="rgba(255,255,255,.35)" class="s"/><path d="M33 33 L70 70" class="s" stroke-width="10"/></g>
     <text class="lab" x="700" y="80" text-anchor="end">TRACE</text>`,
    `.lens{animation:lens 5s ease-in-out infinite}
     @keyframes lens{0%{transform:translate(260px,190px)}45%,80%{transform:translate(605px,354px)}100%{transform:translate(260px,190px)}}
     .bad{animation:bad 5s steps(1) infinite}@keyframes bad{0%,44%{fill:${C.stone}}45%,100%{fill:${C.rose}}}`
  );
}

/* 20. Harness engineering: the model inside its harness; guides travel in, sensors travel out */
{
  const pulses = [
    [-140, true, 0],
    [-40, false, 0.8],
    [40, true, 1.6],
    [180, false, 2.4],
    [140, true, 3.2],
    [0, false, 4.0],
  ];
  const keyframes = pulses
    .map(([a, inward], i) => {
      const [r0, r1] = inward ? [228, 84] : [84, 228];
      return `.p${i}{animation:p${i} 4.8s linear infinite;animation-delay:-${pulses[i][2]}s}
       @keyframes p${i}{0%{transform:rotate(${a}deg) translateX(${r0}px);opacity:0}10%,85%{opacity:1}100%{transform:rotate(${a}deg) translateX(${r1}px);opacity:0}}`;
    })
    .join("\n");
  const dots = pulses
    .map(([, inward], i) => `<rect class="p${i} t" x="-10" y="-10" width="20" height="20" fill="${inward ? C.cyan : C.orange}"/>`)
    .join("");
  thumbs["harness"] = frame(
    `<g transform="translate(400 258)">
       <circle r="200" fill="${C.banana}" class="s"/>
       <circle r="134" fill="${C.peach}" class="s"/>
       <circle r="68" fill="${C.magenta}" class="s"/>
       ${dots}
       <text class="lab" y="-146" text-anchor="middle">YOUR HARNESS</text>
       <text class="lab" y="-96" text-anchor="middle" font-size="18">AGENT</text>
       <text class="lab" y="8" text-anchor="middle">MODEL</text>
     </g>
     <rect x="26" y="410" width="20" height="20" fill="${C.cyan}" class="t"/><text class="mono" x="56" y="427" font-size="18">guides in</text>
     <rect x="26" y="446" width="20" height="20" fill="${C.orange}" class="t"/><text class="mono" x="56" y="463" font-size="18">sensors out</text>`,
    keyframes
  );
}

for (const [slug, svg] of Object.entries(thumbs)) writeFileSync(resolve(OUT, `${slug}.svg`), svg);
console.log(`wrote ${Object.keys(thumbs).length} thumbnails to ${OUT}`);
