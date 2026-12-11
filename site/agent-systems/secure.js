// Securing an enterprise agent: the model proposes a tool call; the application
// authenticates, authorises this call server-side, validates the arguments against
// the schema and business rules, executes with a short-lived scoped credential from
// a vault (never in the model's context), and audits every attempt. Each bad
// request is stopped by exactly one check. Users, orders and limits are illustrative.
import { d3, svgIn, C, buttons, button, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { arrows } from "./util.js";

const W = 900;
const H = 330;
const Y = 120;
const CHECKS = [
  { id: "authn", n: 1, title: "Authenticate", sub: "session valid?", x: 318 },
  { id: "authz", n: 2, title: "Authorise", sub: "this user, this order?", x: 440 },
  { id: "valid", n: 3, title: "Validate", sub: "schema + rules", x: 562 },
  { id: "exec", n: 4, title: "Execute", sub: "least privilege", x: 684 },
];
const BW = 108;
const BH = 70;
const SYS = { x: 818, w: 96 };

const SCEN = [
  {
    id: "ok",
    label: "Valid refund",
    call: ['issue_refund(', '  order_id="A-1042",', "  amount=42.00)"],
    who: "Priya · Birch & Co · session OK",
    stop: null,
    audit: 'ALLOW issue_refund(order=A-1042, amount=42.00) user=priya tenant=birch token=[redacted] → R-889',
    verdict: "<b>✓ Executed.</b> Every check passed. The execution service fetched a token from the vault that can issue refunds for this tenant and nothing else, and that expires within minutes. The model never saw it, and the audit log records the call with the token redacted.",
  },
  {
    id: "authn",
    label: "Expired session",
    call: ['issue_refund(', '  order_id="A-1042",', "  amount=42.00)"],
    who: "Priya · session expired",
    stop: 0,
    reason: "session expired",
    audit: 'DENY authn issue_refund(order=A-1042, amount=42.00) user=? reason="session expired"',
    verdict: "<b>Blocked at check 1, authentication.</b> The task was started by a session that has since expired. The agent cannot act for a user it can no longer vouch for, however reasonable the request looks.",
  },
  {
    id: "authz",
    label: "Someone else's order",
    call: ['issue_refund(', '  order_id="A-2210",', "  amount=42.00)"],
    who: "Priya · Birch & Co · session OK",
    stop: 1,
    reason: "A-2210 is Acme's order",
    audit: 'DENY authz issue_refund(order=A-2210, amount=42.00) user=priya tenant=birch reason="order belongs to another tenant"',
    verdict: "<b>Blocked at check 2, authorisation.</b> Order A-2210 belongs to Acme Ltd. Perhaps a pasted email talked the model into it; it doesn't matter why. The check runs on the server for this call, using Priya's identity, so no prompt can widen it.",
  },
  {
    id: "schema",
    label: "Malformed arguments",
    call: ['issue_refund(', '  order_id="A-1042",', '  amount="-42")'],
    who: "Priya · Birch & Co · session OK",
    stop: 2,
    reason: "amount must be > 0",
    audit: 'DENY schema issue_refund(order=A-1042, amount="-42") user=priya tenant=birch reason="amount must be a positive number"',
    verdict: "<b>Blocked at check 3, schema validation.</b> The amount is a string, and negative. Model-written arguments are untrusted input: validate types, ranges and required fields before anything runs, and return an error the model can act on.",
  },
  {
    id: "rule",
    label: "Over the limit",
    call: ['issue_refund(', '  order_id="A-1042",', "  amount=4200.00)"],
    who: "Priya · Birch & Co · session OK",
    stop: 2,
    reason: "more than the order total",
    audit: 'DENY rule issue_refund(order=A-1042, amount=4200.00) user=priya tenant=birch reason="exceeds order total 42.00"',
    verdict: "<b>Blocked at check 3, business rules.</b> The arguments are well-formed, but a refund cannot exceed the order total of £42.00. Limits like this live in the tool's code, never only in the prompt. A large but legitimate amount would be routed to an approval gate instead.",
  },
];

export function mountSecure() {
  const svg = svgIn("#secure-viz", W, H, { label: "Five checks between a proposed tool call and its execution" });
  const url = arrows(svg, "as-sec", { ink: C.paper, hl: C.orange, bad: C.red }, 6);
  const auditEl = document.querySelector("#secure-audit");
  const inkT = (sel) => sel.style("fill", C.ink);
  let current = SCEN[0];
  const log = [];
  let clock = 0;

  /* proposal card */
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 30).text("the model proposes");
  svg.append("rect").attr("x", 20).attr("y", 40).attr("width", 220).attr("height", 150).attr("rx", 3).attr("fill", C.magenta).attr("stroke", C.paper).attr("stroke-width", 2.5);
  inkT(svg.append("text").attr("class", "viz-label").attr("x", 34).attr("y", 62).style("font-size", "10.5px").text("tool call"));
  const callT = [0, 1, 2].map((i) => inkT(svg.append("text").attr("class", "viz-mono").attr("x", 34).attr("y", 86 + i * 20).style("font-size", "13px").style("font-weight", 600)));
  inkT(svg.append("text").attr("class", "viz-label").attr("x", 34).attr("y", 160).style("font-size", "9.5px").text("acting for"));
  const whoT = inkT(svg.append("text").attr("class", "viz-text").attr("x", 34).attr("y", 177).style("font-size", "12px").style("font-weight", 600));

  /* model context: no secrets */
  svg.append("rect").attr("x", 20).attr("y", 206).attr("width", 220).attr("height", 48).attr("rx", 3).attr("fill", "none").attr("stroke", C.paper).attr("stroke-width", 2).attr("stroke-dasharray", "5 4");
  svg.append("text").attr("class", "viz-label").attr("x", 34).attr("y", 226).style("font-size", "10.5px").text("model's context");
  svg.append("text").attr("class", "viz-text").attr("x", 34).attr("y", 244).style("font-size", "12px").text("no API keys, no tokens, ever");

  /* edges */
  const edgeEls = [];
  const xs = [240, ...CHECKS.map((c) => c.x + BW / 2)];
  const xe = [...CHECKS.map((c) => c.x - BW / 2 - 3), SYS.x - SYS.w / 2 - 3];
  for (let i = 0; i < xs.length; i++) edgeEls.push(svg.append("path").attr("d", `M${xs[i]},${Y} H${xe[i]}`).attr("stroke", C.paper).attr("stroke-width", 2.5).attr("marker-end", url("ink")));

  // The packet slides beneath the boxes so it never covers their labels.
  const pkLayer = svg.append("g");

  /* checks */
  const boxes = CHECKS.map((c) => {
    const g = svg.append("g").attr("transform", `translate(${c.x},${Y})`);
    const r = g.append("rect").attr("x", -BW / 2).attr("y", -BH / 2).attr("width", BW).attr("height", BH).attr("rx", 3).attr("fill", C.white).attr("stroke", C.paper).attr("stroke-width", 2.5);
    inkT(g.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", -12).style("font-size", "10px").text(`check ${c.n}`)).attr("opacity", 0.6);
    inkT(g.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 6).style("font-size", "10.5px").text(c.title));
    inkT(g.append("text").attr("class", "viz-text").attr("text-anchor", "middle").attr("y", 23).style("font-size", "10.5px").text(c.sub));
    const mark = svg.append("text").attr("x", c.x).attr("y", Y - BH / 2 - 10).attr("text-anchor", "middle").style("font", "900 26px var(--font-heavy)").attr("opacity", 0);
    const why = svg.append("text").attr("class", "viz-text").attr("x", c.x).attr("y", Y + BH / 2 + 20).attr("text-anchor", "middle").style("font-size", "11.5px").style("font-weight", 700).style("fill", C.salmon);
    return { ...c, r, mark, why };
  });

  /* payments system */
  const sg = svg.append("g").attr("transform", `translate(${SYS.x},${Y})`);
  const sysR = sg.append("rect").attr("x", -SYS.w / 2).attr("y", -BH / 2).attr("width", SYS.w).attr("height", BH).attr("rx", 3).attr("fill", C.white).attr("stroke", C.paper).attr("stroke-width", 2).attr("stroke-dasharray", "5 4");
  inkT(sg.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", -6).style("font-size", "11px").text("Payments"));
  inkT(sg.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 9).style("font-size", "11px").text("API"));
  const sysT = inkT(sg.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").attr("y", 27).style("font-size", "10.5px").style("font-weight", 600));

  /* vault */
  const ex = CHECKS[3];
  svg.append("rect").attr("x", ex.x - 62).attr("y", 8).attr("width", 124).attr("height", 34).attr("rx", 3).attr("fill", C.banana).attr("stroke", C.paper).attr("stroke-width", 2);
  inkT(svg.append("text").attr("class", "viz-label").attr("x", ex.x).attr("y", 30).attr("text-anchor", "middle").style("font-size", "11px").text("secrets vault"));
  svg.append("path").attr("d", `M${ex.x},42 V${Y - BH / 2 - 3}`).attr("stroke", C.paper).attr("stroke-width", 2).attr("stroke-dasharray", "4 3").attr("marker-end", url("ink"));
  svg.append("text").attr("class", "viz-text").attr("x", ex.x + 8).attr("y", 66).style("font-size", "10.5px").text("scoped,");
  svg.append("text").attr("class", "viz-text").attr("x", ex.x + 8).attr("y", 79).style("font-size", "10.5px").text("short-lived");

  /* audit strip */
  svg.append("rect").attr("x", 262).attr("y", 270).attr("width", 618).attr("height", 50).attr("rx", 3).attr("fill", C.white).attr("stroke", C.paper).attr("stroke-width", 2.5);
  inkT(svg.append("text").attr("class", "viz-label").attr("x", 276).attr("y", 290).style("font-size", "11px").text("5 · audit log"));
  inkT(svg.append("text").attr("class", "viz-text").attr("x", 868).attr("y", 290).attr("text-anchor", "end").style("font-size", "10.5px").text("every attempt, allowed or denied · secrets redacted")).attr("opacity", 0.75);
  const auditT = inkT(svg.append("text").attr("class", "viz-mono").attr("x", 276).attr("y", 309).style("font-size", "10px"));
  CHECKS.forEach((c) => svg.append("path").attr("d", `M${c.x},${Y + BH / 2 + 28} V268`).attr("stroke", C.paper).attr("stroke-width", 1.5).attr("stroke-dasharray", "2 4").attr("opacity", 0.6));

  const packet = pkLayer.append("circle").attr("r", 9).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("opacity", 0);

  function setCall(s) {
    s.call.forEach((l, i) => callT[i].text(l));
    whoT.text(s.who);
  }

  function paint(s, reached) {
    // reached: number of checks passed so far (or Infinity when the run has finished)
    const done = reached === Infinity;
    const stop = s.stop ?? CHECKS.length;
    boxes.forEach((b, i) => {
      const passed = done ? i < stop : i < reached;
      const failed = done && i === s.stop;
      b.r.attr("stroke", failed ? C.red : passed ? C.mint : C.paper).attr("stroke-width", failed || passed ? 4 : 2.5).attr("fill", failed ? "#ffe3e3" : C.white);
      b.mark.text(failed ? "✕" : "✓").style("fill", failed ? C.red : C.mint).attr("opacity", failed || passed ? 1 : 0);
      b.why.text(failed ? s.reason : "");
      const dim = done && s.stop !== null && i > s.stop;
      b.r.attr("opacity", dim ? 0.45 : 1);
    });
    edgeEls.forEach((e, i) => {
      const live = done ? i <= stop : i < reached;
      const bad = done && s.stop !== null && i === stop;
      e.attr("stroke", live ? (bad ? C.red : C.orange) : C.paper).attr("stroke-width", live ? 4 : 2.5).attr("marker-end", url(live ? (bad ? "bad" : "hl") : "ink")).attr("opacity", done && s.stop !== null && i > stop ? 0.3 : 1);
    });
    const ok = done && s.stop === null;
    sysR.attr("fill", ok ? C.mint : C.white);
    sysT.text(ok ? "R-889 ✓" : "");
  }

  function record(s) {
    clock += 7;
    const ts = `14:${String(2 + Math.floor(clock / 60)).padStart(2, "0")}:${String(clock % 60).padStart(2, "0")}`;
    log.unshift({ ts, text: s.audit, ok: s.stop === null });
    log.splice(6);
    auditT.text(`${ts} ${s.audit.length > 92 ? s.audit.slice(0, 91) + "…" : s.audit}`);
    auditEl.innerHTML = `
      <div class="as-audit-verdict ${s.stop === null ? "is-ok" : "is-bad"}">${s.verdict}</div>
      <div class="as-audit-head"><b>Audit log</b><span>newest first · illustrative</span></div>
      <ol>${log.map((e, i) => `<li class="${i === 0 ? "is-new" : ""}">${e.ts} <span class="${e.ok ? "ok" : "deny"}">${e.text.split(" ")[0]}</span> ${escapeHtml(e.text.slice(e.text.indexOf(" ") + 1))}</li>`).join("")}</ol>`;
  }

  let token = 0;
  async function play() {
    const my = ++token;
    const s = current;
    setCall(s);
    paint(s, 0);
    packet.interrupt("move").attr("opacity", 0);
    if (reducedMotion) {
      paint(s, Infinity);
      record(s);
      return;
    }
    auditEl.innerHTML = `<div class="as-audit-verdict">Checking <code>${escapeHtml(s.call.join(" ").replace(/\s+/g, " "))}</code>…</div>`;
    const stop = s.stop ?? CHECKS.length;
    const targets = [...CHECKS.slice(0, stop + 1).map((c) => c.x), ...(s.stop === null ? [SYS.x] : [])];
    packet.attr("opacity", 1).attr("transform", `translate(240,${Y})`);
    for (let i = 0; i < targets.length; i++) {
      try {
        await packet.transition("move").duration(480).ease(d3.easeCubicInOut).attr("transform", `translate(${targets[i]},${Y})`).end();
      } catch {
        return;
      }
      if (my !== token) return;
      if (i < CHECKS.length && i !== s.stop) paint(s, i + 1);
      await new Promise((r) => setTimeout(r, 160));
      if (my !== token) return;
    }
    packet.attr("opacity", 0);
    paint(s, Infinity);
    record(s);
  }

  const controls = document.querySelector("#secure-controls");
  buttons(controls, {
    options: SCEN.map((s) => ({ value: s.id, label: s.label })),
    value: SCEN[0].id,
    small: true,
    label: "Request",
    onChange: (v) => {
      current = SCEN.find((s) => s.id === v);
      play();
    },
  });
  button(controls, "Replay", play, { small: true });

  setCall(current);
  paint(current, 0);
  if (reducedMotion) {
    play();
    return;
  }
  auditEl.innerHTML = `<div class="as-audit-verdict">Pick a request, or press <b>Replay</b>.</div>`;
  let played = false;
  whileVisible(svg.node(), () => {
    if (!played) {
      played = true;
      play();
    }
  });
}

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
