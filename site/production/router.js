// Router vs gateway: the router decides WHERE a request goes; the gateway is the
// single front door to model providers (auth, limits, cost, fallbacks, logs).
import { d3, svgIn, C, buttons, whileVisible, reducedMotion } from "../shared/js/viz.js";

const QUERIES = [
  { text: "What time do you close on Sunday?", intent: "store hours", difficulty: "easy", lang: "en", dest: "small", why: "Easy and in scope → the cheapest model that can answer it." },
  { text: "Find the risky clauses in this contract", intent: "analysis", difficulty: "hard", lang: "en", dest: "strong", why: "Hard, multi-step reasoning → worth paying for the strong model." },
  { text: "¿Dónde está mi pedido?", intent: "order status", difficulty: "easy", lang: "es", dest: "small", why: "Language is a routing signal too; this one is an easy order question → small model." },
  { text: "Write me a poem about my cat", intent: "out of scope", difficulty: "n/a", lang: "en", dest: "canned", why: "Out of scope for a support assistant → canned answer, no model call at all." },
  { text: "Someone hacked my account and moved money", intent: "fraud report", difficulty: "sensitive", lang: "en", dest: "human", why: "Sensitive topic → straight to a person." },
];

const W = 900;
const H = 410;
const ROUTER = { x: 455, y: 196, w: 170, h: 150 };
const GW = { x0: 580, x1: 888, y0: 18, y1: 236 };
const DEST = {
  small: { x0: 600, y0: 106, w: 132, h: 40, label: "Small model" },
  strong: { x0: 600, y0: 158, w: 132, h: 40, label: "Strong model" },
  smallB: { x0: 758, y0: 106, w: 118, h: 40, label: "Small model" },
  strongB: { x0: 758, y0: 158, w: 118, h: 40, label: "Strong model" },
  canned: { x0: 580, y0: 252, w: 308, h: 48, label: "Canned answer" },
  human: { x0: 580, y0: 312, w: 308, h: 48, label: "Human agent" },
};
const chipY = (i) => 44 + i * 66;

export function mountRouter() {
  const svg = svgIn("#router-viz", W, H, { label: "A router classifying requests and a gateway in front of model providers" });
  const defs = svg.append("defs");
  [
    ["pa-router-arrow", C.ink, 6],
    ["pa-router-arrow-hl", C.orange, 3.4],
  ].forEach(([id, fill, size]) =>
    defs
      .append("marker")
      .attr("id", id)
      .attr("viewBox", "0 0 10 10")
      .attr("refX", 8)
      .attr("refY", 5)
      .attr("markerWidth", size)
      .attr("markerHeight", size)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,0L10,5L0,10z")
      .attr("fill", fill)
  );
  const hatch = defs
    .append("pattern")
    .attr("id", "pa-router-hatch")
    .attr("patternUnits", "userSpaceOnUse")
    .attr("width", 7)
    .attr("height", 7)
    .attr("patternTransform", "rotate(45)");
  hatch.append("rect").attr("width", 7).attr("height", 7).attr("fill", C.white);
  hatch.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 7).attr("stroke", C.salmon).attr("stroke-width", 4);

  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 28).text("click a request");

  /* ---- edges (drawn first, under everything) ---- */
  const inG = svg.append("g");
  const inEdges = inG
    .selectAll("path")
    .data(QUERIES)
    .join("path")
    .attr("d", (d, i) => {
      const y = chipY(i) + 22;
      return `M330,${y} C352,${y} 350,${ROUTER.y} ${ROUTER.x - ROUTER.w / 2 - 2},${ROUTER.y}`;
    })
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5)
    .attr("opacity", 0.2);

  const rx1 = ROUTER.x + ROUTER.w / 2;
  const target = (k) => {
    const b = DEST[k];
    return [b.x0, b.y0 + b.h / 2];
  };
  const outD = (k) => {
    const [x, y] = target(k);
    return `M${rx1},${ROUTER.y} C${rx1 + 30},${ROUTER.y} ${x - 34},${y} ${x - 2},${y}`;
  };
  const outG = svg.append("g");
  const outEdges = outG
    .selectAll("path")
    .data(["small", "strong", "canned", "human"])
    .join("path")
    .attr("d", outD)
    .attr("fill", "none")
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.5)
    .attr("opacity", 0.25)
    .attr("marker-end", "url(#pa-router-arrow)");
  const failover = svg
    .append("path")
    .attr("fill", "none")
    .attr("stroke", C.orange)
    .attr("stroke-width", 3.5)
    .attr("marker-end", "url(#pa-router-arrow-hl)")
    .attr("opacity", 0);

  /* ---- query chips ---- */
  const chips = svg
    .append("g")
    .selectAll("g")
    .data(QUERIES)
    .join("g")
    .attr("class", "rt-chip")
    .attr("transform", (d, i) => `translate(20,${chipY(i)})`)
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", (d) => `Route: ${d.text}`)
    .style("cursor", "pointer")
    .on("click", (e, d) => select(QUERIES.indexOf(d)))
    .on("keydown", (e, d) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        select(QUERIES.indexOf(d));
      }
    });
  chips.append("rect").attr("width", 310).attr("height", 44).attr("rx", 3).attr("fill", C.peach).attr("stroke", C.ink).attr("stroke-width", 2);
  chips.append("text").attr("class", "viz-text").attr("x", 12).attr("y", 27).style("font-size", (d) => (d.text.length > 36 ? "12.5px" : "13.5px")).text((d) => d.text);

  /* ---- router ---- */
  const rg = svg.append("g").attr("transform", `translate(${ROUTER.x - ROUTER.w / 2},${ROUTER.y - ROUTER.h / 2})`);
  const routerRect = rg.append("rect").attr("width", ROUTER.w).attr("height", ROUTER.h).attr("rx", 3).attr("fill", C.pink).attr("stroke", C.ink).attr("stroke-width", 3);
  rg.append("text").attr("class", "viz-label").attr("x", 12).attr("y", 24).style("font-size", "14px").text("Router");
  rg.append("text").attr("class", "viz-text").attr("x", 12).attr("y", 42).style("font-size", "11.5px").text("small, fast classifier");
  const READ = ["intent", "difficulty", "language"];
  const readT = rg
    .selectAll("text.read")
    .data(READ)
    .join("text")
    .attr("class", "read viz-mono")
    .attr("x", 12)
    .attr("y", (d, i) => 74 + i * 22)
    .style("font-size", "11.5px");
  rg.append("line").attr("x1", 12).attr("x2", ROUTER.w - 12).attr("y1", 54).attr("y2", 54).attr("stroke", C.ink).attr("opacity", 0.3);

  /* ---- gateway + destinations ---- */
  const gw = svg.append("g");
  gw.append("rect")
    .attr("x", GW.x0)
    .attr("y", GW.y0)
    .attr("width", GW.x1 - GW.x0)
    .attr("height", GW.y1 - GW.y0)
    .attr("fill", "rgba(212, 218, 218, 0.45)")
    .attr("stroke", C.ink)
    .attr("stroke-width", 3);
  gw.append("text").attr("class", "viz-label").attr("x", GW.x0 + 12).attr("y", GW.y0 + 22).style("font-size", "14px").text("Gateway");
  gw.append("text").attr("class", "viz-mono").attr("x", GW.x0 + 12).attr("y", GW.y0 + 42).style("font-size", "10.5px").text("auth · rate limits · quotas");
  gw.append("text").attr("class", "viz-mono").attr("x", GW.x0 + 12).attr("y", GW.y0 + 57).style("font-size", "10.5px").text("cost per team · fallbacks · logging");
  gw.append("text").attr("class", "viz-label").attr("x", 600).attr("y", 98).style("font-size", "10.5px").text("Provider A");
  const provBLabel = gw.append("text").attr("class", "viz-label").attr("x", 758).attr("y", 98).style("font-size", "10.5px").text("Provider B");
  gw.append("text").attr("class", "viz-text").attr("x", GW.x0 + 12).attr("y", GW.y1 - 14).style("font-size", "11.5px").text("one API to every provider · easy model swaps");

  const destG = svg
    .append("g")
    .selectAll("g")
    .data(Object.entries(DEST))
    .join("g")
    .attr("transform", ([, b]) => `translate(${b.x0},${b.y0})`);
  destG
    .append("rect")
    .attr("class", "body")
    .attr("width", ([, b]) => b.w)
    .attr("height", ([, b]) => b.h)
    .attr("rx", 3)
    .attr("stroke", C.ink)
    .attr("stroke-width", 2)
    .attr("stroke-dasharray", ([k]) => (k.endsWith("B") ? "5 4" : null))
    .attr("fill", ([k]) => (k === "canned" ? C.stone : k === "human" ? C.cyan : C.magenta));
  destG
    .append("text")
    .attr("class", "viz-label")
    .attr("x", ([, b]) => (b.w > 200 ? 14 : b.w / 2))
    .attr("y", ([, b]) => (b.w > 200 ? 20 : b.h / 2 + 4))
    .attr("text-anchor", ([, b]) => (b.w > 200 ? "start" : "middle"))
    .style("font-size", "11.5px")
    .text(([, b]) => b.label);
  const destNote = destG
    .filter(([k]) => k === "canned" || k === "human")
    .append("text")
    .attr("class", "viz-text")
    .attr("x", 14)
    .attr("y", 37)
    .style("font-size", "11.5px")
    .text(([k]) => (k === "canned" ? "“I can help with orders, billing and accounts.”" : "a person handles sensitive topics"));
  void destNote;
  const downMark = destG
    .filter(([k]) => k === "small" || k === "strong")
    .append("g")
    .attr("transform", ([, b]) => `translate(${b.w},0)`)
    .attr("opacity", 0);
  downMark.append("circle").attr("r", 9).attr("fill", C.white).attr("stroke", C.rose).attr("stroke-width", 2);
  downMark.append("text").attr("y", 5).attr("text-anchor", "middle").style("font", "900 13px var(--font-heavy)").attr("fill", C.rose).text("✕");

  const packet = svg.append("circle").attr("r", 8).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("opacity", 0);
  const whyT = svg.append("text").attr("class", "viz-text").attr("x", W / 2).attr("y", 394).attr("text-anchor", "middle").style("font-size", "14.5px");

  /* ---- state ---- */
  let current = -1;
  let outage = false;

  function along(path, dur) {
    const node = path.node();
    const L = node.getTotalLength();
    return packet
      .transition("route")
      .duration(reducedMotion ? 0 : dur)
      .ease(d3.easeCubicInOut)
      .attrTween("transform", () => (t) => {
        const p = node.getPointAtLength(t * L);
        return `translate(${p.x},${p.y})`;
      });
  }

  function finalBox(q) {
    if ((q.dest === "small" || q.dest === "strong") && outage) return `${q.dest}B`;
    return q.dest;
  }

  function paint(q, done) {
    // decisions are visible only once the packet reaches each stage
    const fin = q ? finalBox(q) : null;
    destG
      .select("rect.body")
      .attr("fill", ([k]) => {
        const base = k === "canned" ? C.stone : k === "human" ? C.cyan : C.magenta;
        if (outage && (k === "small" || k === "strong")) return "url(#pa-router-hatch)";
        return base;
      })
      .attr("opacity", ([k]) => (k.endsWith("B") && !outage ? 0.45 : 1))
      .transition("hl")
      .duration(250)
      .attr("stroke", ([k]) => (done && k === fin ? C.orange : C.ink))
      .attr("stroke-width", ([k]) => (done && k === fin ? 4.5 : 2));
    downMark.attr("opacity", outage ? 1 : 0);
    provBLabel.attr("opacity", outage ? 1 : 0.55);
  }

  function select(i, animate = true) {
    current = i;
    const q = QUERIES[i];
    chips.select("rect").attr("stroke", (d, j) => (j === i ? C.orange : C.ink)).attr("stroke-width", (d, j) => (j === i ? 4 : 2));
    inEdges.attr("stroke", (d, j) => (j === i ? C.orange : C.ink)).attr("stroke-width", (d, j) => (j === i ? 3.5 : 1.5)).attr("opacity", (d, j) => (j === i ? 1 : 0.2));
    outEdges.attr("stroke", C.ink).attr("stroke-width", 1.5).attr("opacity", 0.25).attr("marker-end", "url(#pa-router-arrow)");
    failover.attr("opacity", 0);
    readT.text((d) => `${d}: …`);
    whyT.text("");
    routerRect.attr("stroke", C.ink);
    paint(q, false);

    const inPath = inEdges.filter((d, j) => j === i);
    const outPath = outEdges.filter((k) => k === q.dest);
    packet.interrupt("route").attr("opacity", 1);
    const dur = animate ? 1 : 0;
    along(inPath, 700 * dur)
      .end()
      .then(() => {
        routerRect.attr("stroke", C.orange);
        readT.text((d) => `${d}: ${d === "intent" ? q.intent : d === "difficulty" ? q.difficulty : q.lang}`);
        outPath.attr("stroke", C.orange).attr("stroke-width", 3.5).attr("opacity", 1).attr("marker-end", "url(#pa-router-arrow-hl)").raise();
        return along(outPath, 800 * dur).delay(animate && !reducedMotion ? 450 : 0).end();
      })
      .then(() => {
        const fin = finalBox(q);
        if (fin !== q.dest) {
          const a = DEST[q.dest];
          const b = DEST[fin];
          failover
            .attr("d", `M${a.x0 + a.w + 10},${a.y0 + a.h / 2} H${b.x0 - 2}`)
            .attr("opacity", 1);
          return along(failover, 450 * dur).end();
        }
      })
      .then(() => {
        packet.transition("route").duration(reducedMotion ? 0 : 300).attr("opacity", 0);
        paint(q, true);
        const fin = finalBox(q);
        whyT.text(fin !== q.dest ? `${q.why.split("→")[0]}→ provider A is down, so the gateway fails over to provider B. The app never noticed.` : q.why);
      })
      .catch(() => {}); // interrupted by a newer click
  }

  const ctr = document.querySelector("#router-controls");
  buttons(ctr, {
    small: true,
    label: "Provider A",
    value: false,
    options: [
      { label: "Healthy", value: false },
      { label: "Outage", value: true },
    ],
    onChange: (v) => {
      outage = v;
      if (current >= 0) {
        // replay the current request so the failover is visible
        select(QUERIES[current].dest === "small" || QUERIES[current].dest === "strong" ? current : 1);
      }
    },
  });

  paint(null, false);
  readT.text((d) => `${d}: …`);
  let played = false;
  whileVisible(svg.node(), () => {
    if (!played) {
      played = true;
      select(0);
    }
  });
}
