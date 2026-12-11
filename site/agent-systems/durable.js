// Durable execution: an illustrative six-step refund task with explicit states and
// a checkpoint after every step. "Crash the worker" kills the current worker; a
// fresh worker resumes from the last checkpoint. Crashing inside step 4's window
// (provider has refunded, checkpoint not yet written) shows why side effects need
// idempotency keys. Everything is recomputed into one model and redrawn by render().
import { svgIn, C, buttons, button, whileVisible, reducedMotion } from "../shared/js/viz.js";
import { arrows, makeRunner, quiet } from "./util.js";

const W = 900;
const H = 480;
const KEY = "task-7f3:4";

const STEPS = [
  { name: "get_order", kind: "read", desc: "load the order", ck: "promised 2 Mar, delivered 12 Mar" },
  { name: "check_policy", kind: "capability", desc: "10 days late ≥ 7?", ck: "10 days late: eligible" },
  { name: "approval", kind: "gate", desc: "ask the support lead", ck: "approved by the support lead" },
  { name: "issue_refund", kind: "write", desc: "£42.00 back to card", ck: "refund R-889 recorded" },
  { name: "send_email", kind: "write", desc: "tell the customer", ck: "email sent" },
  { name: "finish", kind: "done", desc: "mark completed", ck: "task completed" },
];
const KFILL = { read: C.cyan, capability: C.mint, gate: C.banana, write: C.salmon, done: C.stone };
const NAMES = "ABCDEFGHIJ";

const PILLS = [
  { id: "pending", x: 90, y: 66, w: 96 },
  { id: "running", x: 270, y: 66, w: 96 },
  { id: "waiting_for_approval", x: 270, y: 124, w: 176 },
  { id: "completed", x: 490, y: 46, w: 112 },
  { id: "failed", x: 490, y: 100, w: 112 },
];

const CARD = { x0: 20, y: 192, w: 135, h: 62, gap: 10 };
const cardX = (i) => CARD.x0 + i * (CARD.w + CARD.gap);

function freshModel(keyOn) {
  return {
    keyOn,
    status: "pending",
    steps: STEPS.map(() => ({ st: "pending", note: "" })),
    workers: [],
    ck: [],
    ledger: [],
    provider: "",
    providerTone: "",
    done: false,
  };
}

export function mountDurable() {
  const svg = svgIn("#durable-viz", W, H, { label: "Durable execution: crash a worker and resume from a checkpoint" });
  const url = arrows(svg, "as-dur", { ink: C.ink, hl: C.orange }, 6);
  const logEl = document.querySelector("#durable-log");
  const runner = makeRunner();
  let keyOn = false;
  let M = freshModel(keyOn);
  let worker = null; // current live worker { name, step, phase }

  /* ---------- static: state machine ---------- */
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 26).text("task state");
  const sm = svg.append("g");
  const P = Object.fromEntries(PILLS.map((p) => [p.id, p]));
  const smLine = (d, label, lx, ly, anchor = "middle") => {
    sm.append("path").attr("d", d).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2).attr("marker-end", url("ink"));
    if (label) sm.append("text").attr("class", "viz-text halo").attr("x", lx).attr("y", ly).attr("text-anchor", anchor).style("font-size", "11px").text(label);
  };
  smLine(`M${P.pending.x + 48},66 H${P.running.x - 51}`);
  smLine(`M${P.running.x + 48},60 C380,60 380,46 ${P.completed.x - 59},46`);
  smLine(`M${P.running.x + 48},72 C380,72 380,100 ${P.failed.x - 59},100`);
  smLine(`M255,81 V107`, "needs approval", 247, 99, "end");
  smLine(`M285,109 V83`, "approved", 293, 99, "start");
  sm.append("text").attr("class", "viz-text").attr("x", P.failed.x + 62).attr("y", 104).style("font-size", "11px").attr("opacity", 0.7).text("retries run out");
  const pills = PILLS.map((p) => {
    const g = sm.append("g").attr("transform", `translate(${p.x},${p.y})`);
    const r = g.append("rect").attr("x", -p.w / 2).attr("y", -15).attr("width", p.w).attr("height", 30).attr("rx", 15).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
    g.append("text").attr("class", "viz-mono").attr("text-anchor", "middle").attr("y", 4).style("font-size", "12px").style("font-weight", 600).text(p.id);
    return { ...p, r, g };
  });

  /* ---------- static: workers panel ---------- */
  svg.append("rect").attr("x", 650).attr("y", 14).attr("width", 230).attr("height", 146).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("text").attr("class", "viz-label").attr("x", 662).attr("y", 36).text("workers");
  svg.append("text").attr("class", "viz-text").attr("x", 868).attr("y", 36).attr("text-anchor", "end").style("font-size", "11px").attr("opacity", 0.7).text("each holds a lease");
  const workerRows = [0, 1, 2, 3].map((i) => {
    const g = svg.append("g").attr("transform", `translate(662,${58 + i * 26})`);
    const sq = g.append("rect").attr("width", 20).attr("height", 20).attr("y", -14).attr("fill", "none").attr("stroke", "none");
    const letter = g.append("text").attr("class", "viz-label").attr("x", 10).attr("y", 1).attr("text-anchor", "middle").style("font-size", "11px");
    const t = g.append("text").attr("class", "viz-text").attr("x", 28).attr("y", 1).style("font-size", "11.5px");
    return { sq, letter, t };
  });

  /* ---------- static: step track ---------- */
  svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 178).text("task-7f3 · refund order A-1042");
  svg.append("text").attr("class", "viz-text").attr("x", 880).attr("y", 178).attr("text-anchor", "end").style("font-size", "11px").attr("opacity", 0.7).text("tag = the worker on that step");
  const cards = STEPS.map((s, i) => {
    const x = cardX(i);
    const g = svg.append("g").attr("transform", `translate(${x},${CARD.y})`);
    const r = g.append("rect").attr("width", CARD.w).attr("height", CARD.h).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("rect").attr("x", 1.5).attr("y", 1.5).attr("width", 8).attr("height", CARD.h - 3).attr("fill", KFILL[s.kind]);
    g.append("text").attr("class", "viz-label").attr("x", 17).attr("y", 23).style("font-size", "12px").text(i + 1);
    g.append("text").attr("class", "viz-mono").attr("x", 30).attr("y", 23).style("font-size", "12px").style("font-weight", 600).text(s.name);
    g.append("text").attr("class", "viz-text").attr("x", 17).attr("y", 45).style("font-size", "11.5px").text(s.desc);
    const tag = g.append("g").attr("transform", `translate(${CARD.w - 34},-11)`).attr("opacity", 0);
    const tagR = tag.append("rect").attr("width", 30).attr("height", 20).attr("fill", C.ink);
    const tagT = tag.append("text").attr("class", "viz-label").attr("x", 15).attr("y", 14).attr("text-anchor", "middle").style("font-size", "11px").style("fill", C.white);
    const st = svg.append("text").attr("class", "viz-text").attr("x", x + CARD.w / 2).attr("y", CARD.y + CARD.h + 20).attr("text-anchor", "middle").style("font-size", "11.5px").style("font-weight", 600);
    if (i < STEPS.length - 1) svg.append("path").attr("d", `M${x + CARD.w + 1},${CARD.y + CARD.h / 2} H${x + CARD.w + CARD.gap - 1}`).attr("stroke", C.ink).attr("stroke-width", 2);
    return { r, tag, tagR, tagT, st };
  });

  /* ---------- static: checkpoint store + provider ---------- */
  svg.append("rect").attr("x", 20).attr("y", 296).attr("width", 450).attr("height", 172).attr("rx", 3).attr("fill", C.paper).attr("stroke", C.ink).attr("stroke-width", 2.5);
  svg.append("text").attr("class", "viz-label").attr("x", 34).attr("y", 320).text("checkpoint store");
  svg.append("text").attr("class", "viz-text").attr("x", 456).attr("y", 320).attr("text-anchor", "end").style("font-size", "11px").attr("opacity", 0.7).text("durable: survives any worker");
  const CK_ROWS = 8;
  const ckRows = d3range(CK_ROWS).map((i) => svg.append("text").attr("class", "viz-mono").attr("x", 34).attr("y", 342 + i * 16).style("font-size", "10.5px"));

  svg.append("rect").attr("x", 490).attr("y", 296).attr("width", 390).attr("height", 172).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("stroke-dasharray", "6 4");
  svg.append("text").attr("class", "viz-label").attr("x", 504).attr("y", 320).text("payment provider");
  svg.append("text").attr("class", "viz-text").attr("x", 866).attr("y", 320).attr("text-anchor", "end").style("font-size", "11px").attr("opacity", 0.7).text("outside your system");
  const ledgerRows = [0, 1].map((i) => {
    const g = svg.append("g").attr("transform", `translate(504,${334 + i * 30})`);
    const r = g.append("rect").attr("width", 362).attr("height", 24).attr("fill", "none");
    const t = g.append("text").attr("class", "viz-mono").attr("x", 8).attr("y", 16).style("font-size", "11.5px").style("font-weight", 600);
    return { r, t };
  });
  const provNote = [0, 1].map((i) => svg.append("text").attr("class", "viz-text").attr("x", 504).attr("y", 414 + i * 16).style("font-size", "11.5px"));
  const totalT = svg.append("text").attr("class", "viz-label").attr("x", 504).attr("y", 456).style("font-size", "12px");

  function d3range(n) {
    return Array.from({ length: n }, (_, i) => i);
  }

  /* ---------- render ---------- */
  function render() {
    pills.forEach((p) => {
      const on = p.id === M.status;
      p.r.attr("fill", on ? (p.id === "completed" ? C.mint : C.orange) : C.white).attr("stroke-width", on ? 3.5 : 2);
      p.g.attr("opacity", p.id === "failed" ? 0.55 : 1);
    });

    const ws = M.workers.slice(-4);
    workerRows.forEach((row, i) => {
      const w = ws[i];
      if (!w) {
        row.sq.attr("fill", "none").attr("stroke", "none");
        row.letter.text("");
        row.t.text("");
        return;
      }
      const fill = w.st === "crashed" ? C.red : w.st === "done" ? C.stone : w.st === "released" ? C.white : C.orange;
      row.sq.attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
      row.letter.text(w.name).style("fill", w.st === "crashed" ? C.white : C.ink);
      row.t.text(w.text);
    });

    cards.forEach((c, i) => {
      const s = M.steps[i];
      const active = worker && worker.step === i && s.st === "running";
      const fill = s.st === "done" || s.st === "replayed" ? C.mist : s.st === "lost" ? "#ffe3e3" : C.white;
      c.r.attr("fill", fill).attr("stroke", active || s.st === "waiting" ? C.orange : s.st === "lost" ? C.red : C.ink).attr("stroke-width", active || s.st === "waiting" ? 4.5 : 2.5);
      const tagOwner = s.tag;
      c.tag.attr("opacity", tagOwner ? 1 : 0);
      if (tagOwner) {
        c.tagR.attr("fill", tagOwner.crashed ? C.red : C.ink);
        c.tagT.text(tagOwner.crashed ? `${tagOwner.name} ✕` : tagOwner.name);
      }
      const label = {
        pending: "",
        running: s.note || "running…",
        waiting: "parked: no worker",
        done: "✓ checkpoint",
        replayed: "↺ read from store",
        lost: s.note || "✕ lost in crash",
      }[s.st];
      c.st.text(label).style("fill", s.st === "lost" ? C.rose : s.st === "done" || s.st === "replayed" ? C.good : C.ink);
    });

    // Show the newest rows; earlier ones scroll off the top, marked with "…".
    const ck = M.ck.length > CK_ROWS ? [{ text: `… ${M.ck.length - CK_ROWS + 1} earlier rows`, kind: "more" }, ...M.ck.slice(-(CK_ROWS - 1))] : M.ck;
    ckRows.forEach((row, i) => {
      const r = ck[i];
      row.text(r ? r.text : i === 0 ? "(empty)" : "").style("fill", r?.kind === "key" ? C.sea : C.ink).attr("font-style", r?.kind === "more" ? "italic" : null).style("font-weight", r?.fresh ? 700 : 400).attr("opacity", r || i ? 1 : 0.55);
    });

    ledgerRows.forEach((row, i) => {
      const e = M.ledger[i];
      row.r.attr("fill", e ? (e.dup ? C.red : C.mist) : "none").attr("stroke", e ? C.ink : "none").attr("stroke-width", 1.5);
      row.t.text(e ? e.text : i === 0 ? "no refunds yet" : "").style("fill", e?.dup ? C.white : C.ink).attr("opacity", e || i ? 1 : 0.55);
    });
    const notes = M.provider ? M.provider.split("\n") : [];
    provNote.forEach((t, i) => t.text(notes[i] ?? "").style("fill", M.providerTone === "good" ? C.good : M.providerTone === "bad" ? C.rose : C.ink).style("font-weight", M.providerTone ? 600 : 400));
    const total = M.ledger.length * 42;
    totalT.text(M.ledger.length ? (M.ledger.length > 1 ? `refunded: £${total}.00 for a £42.00 order` : `refunded to the customer: £${total}.00`) : "").style("fill", M.ledger.length > 1 ? C.rose : C.ink);

    crashBtn.disabled = !(M.status === "running" || M.status === "waiting_for_approval") || M.done;
  }

  function log(html, tone = "") {
    logEl.className = `as-log${tone ? ` is-${tone}` : ""}`;
    logEl.innerHTML = html;
  }
  function addCk(text, kind = "ck") {
    M.ck.forEach((r) => (r.fresh = false));
    M.ck.push({ text, kind, fresh: true });
  }
  function setWorker(name, text, st = "running") {
    const w = M.workers.find((k) => k.name === name);
    if (w) Object.assign(w, { text, st });
    else M.workers.push({ name, text, st });
  }

  /* ---------- the worker ---------- */
  const T = (ms) => ms; // real-time durations; kept as a hook for tuning

  async function work(name, from, id) {
    const wait = (ms) => runner.wait(T(ms), id);
    for (let i = from; i < STEPS.length; i++) {
      runner.check(id);
      worker = { name, step: i, phase: "" };
      const s = M.steps[i];
      s.st = "running";
      s.note = "";
      s.tag = { name };
      M.status = "running";
      setWorker(name, `running step ${i + 1} · heartbeat ♥`);
      render();

      if (i === 2) {
        // ask for approval, then park: the worker is released while a person decides
        s.note = "approval requested";
        render();
        await wait(600);
        s.st = "waiting";
        s.tag = null;
        M.status = "waiting_for_approval";
        worker = null;
        setWorker(name, "released: task parked in the store", "released");
        log("<b>Waiting for approval.</b> The task is parked in the store with state <code>waiting_for_approval</code>. No worker holds it, so a wait of minutes or days costs nothing. Try crashing now.");
        render();
        await wait(2200);
        M.status = "running";
        worker = { name, step: i, phase: "" };
        s.st = "running";
        s.tag = { name };
        s.note = "approved";
        setWorker(name, `running step ${i + 1} · heartbeat ♥`);
        render();
        await wait(400);
      } else if (i === 3) {
        if (M.keyOn) {
          worker.phase = "key";
          s.note = "saving key…";
          if (!M.ck.some((r) => r.kind === "key")) addCk(`step 4 · key ${KEY} saved before the call`, "key");
          render();
          await wait(500);
        }
        worker.phase = "call";
        s.note = "calling provider…";
        log(`<b>Step 4: issue_refund.</b> The request is on its way to the payment provider${M.keyOn ? ` with <code>Idempotency-Key: ${KEY}</code>` : " with no idempotency key"}.`);
        render();
        await wait(900);
        // the provider acts
        if (M.keyOn && M.ledger.length) {
          M.provider = `key ${KEY} seen before:\nreturned the saved result, R-889. No new refund.`;
          M.providerTone = "good";
        } else {
          const n = M.ledger.length;
          M.ledger.push({ text: `${n ? "R-890" : "R-889"} · order A-1042 · £42.00${n ? "  ✕ duplicate" : ""}`, dup: n > 0 });
          if (n) {
            M.provider = "No key, so this looks like a brand-new request.\nThe provider refunds the order a second time.";
            M.providerTone = "bad";
          } else {
            M.provider = M.keyOn ? `Refund done; result stored under key ${KEY}.` : "Refund done. The response is on its way back…";
            M.providerTone = "";
          }
        }
        worker.phase = "window";
        s.note = "awaiting response…";
        if (M.ledger.length === 1 && !M.ledger[0].dup && M.providerTone === "") log("<b>The dangerous window.</b> The provider has refunded the order, but the response has not reached the worker and no checkpoint says so. <b>Crash the worker now.</b>", "warn");
        render();
        await wait(1900);
      } else {
        await wait(i === 5 ? 700 : 1200);
      }
      runner.check(id);
      s.st = "done";
      s.note = "";
      s.tag = null;
      addCk(`step ${i + 1} ✓ ${STEPS[i].ck}`);
      render();
      await wait(350);
    }
    // finished
    worker = null;
    M.status = "completed";
    M.done = true;
    setWorker(name, "finished the task", "done");
    render();
    const dup = M.ledger.length > 1;
    const crashes = M.workers.filter((w) => w.st === "crashed").length;
    if (dup) log(`<b>✕ Completed, with a double refund.</b> The resumed worker had no record of step 4 and no key to retry with, so the customer was refunded £84.00 for a £42.00 order. Turn the idempotency key on and crash in the same place.`, "bad");
    else if (crashes) log(`<b>✓ Completed after ${crashes} crash${crashes > 1 ? "es" : ""}.</b> Every step ran its side effect once. Each new worker replayed the finished steps from the store instead of calling the tools again${M.keyOn && M.provider.includes("seen before") ? ", and the provider deduplicated the in-flight refund by its key" : ""}.`, "ok");
    else log("<b>✓ Completed.</b> Six steps, six checkpoints. Press <b>Run task</b> again and crash the worker partway through.", "ok");
  }

  async function crash() {
    if (M.done) return;
    if (M.status === "waiting_for_approval") {
      log("<b>Nothing to crash.</b> While the task waits for approval it is parked in the store and no worker holds it. That is the point of durable state: a long wait ties up nothing.", "warn");
      return;
    }
    if (!worker) return;
    runner.next(); // the worker's code stops mid-step
    const { name, step, phase } = worker;
    worker = null;
    const s = M.steps[step];
    s.st = "lost";
    s.tag = { name, crashed: true };
    const ambiguous = step === 3 && phase === "window";
    s.note = ambiguous ? "✕ crashed: outcome unknown" : "✕ lost in crash";
    setWorker(name, `crashed in step ${step + 1} · heartbeat lost`, "crashed");
    render();
    log(
      ambiguous
        ? `<b>Worker ${name} crashed inside the window.</b> The provider has already refunded the order, but nothing in the store says so. To the next worker, step 4 looks unfinished.`
        : `<b>Worker ${name} crashed in step ${step + 1}.</b> Its in-memory progress on this step is gone. Everything checkpointed is safe in the store.`,
      "bad"
    );
    const id = runner.id;
    try {
      await runner.wait(1500, id);
      const next = NAMES[M.workers.length % NAMES.length];
      setWorker(name, "lease expired → re-queued", "crashed");
      const from = M.steps.findIndex((k) => k.st !== "done" && k.st !== "replayed");
      M.steps.forEach((k, i) => {
        if (i < from) k.st = "replayed";
      });
      s.st = "pending";
      s.tag = null;
      s.note = "";
      addCk(`worker ${next} loaded ${from} checkpoint${from === 1 ? "" : "s"}; resumes at step ${from + 1}`, "replay");
      setWorker(next, `picked up the task at step ${from + 1}`);
      render();
      log(`<b>Worker ${next} took over.</b> It read ${from} checkpoint${from === 1 ? "" : "s"} from the store and resumes at step ${from + 1}${from ? `, without calling ${from === 1 ? "that tool" : "those tools"} again` : ""}.${ambiguous ? (M.keyOn ? " It retries the refund with the same key." : " It retries the refund, with no key.") : ""}`);
      await runner.wait(1200, id);
      await work(next, from, id);
    } catch (e) {
      quiet(e);
    }
  }

  async function run() {
    const id = runner.next();
    M = freshModel(keyOn);
    worker = null;
    render();
    log("<b>Pending.</b> The task is queued; a worker is about to claim it.");
    try {
      await runner.wait(700, id);
      await work("A", 0, id);
    } catch (e) {
      quiet(e);
    }
  }

  /* ---------- controls ---------- */
  const controls = document.querySelector("#durable-controls");
  button(controls, "Run task", run);
  const crashBtn = button(controls, "Crash the worker", crash);
  buttons(controls, {
    options: [
      { value: false, label: "Off" },
      { value: true, label: "On" },
    ],
    value: false,
    small: true,
    label: "Idempotency key",
    onChange: (v) => {
      keyOn = v;
      run();
    },
  });

  /* ---------- initial frame ---------- */
  if (reducedMotion) {
    // A still, meaningful frame: worker A crashed inside step 4's window; worker B
    // resumed from the checkpoints and the key stopped a second refund.
    M = freshModel(true);
    M.status = "completed";
    M.done = true;
    M.steps.forEach((s, i) => (s.st = i < 3 ? "replayed" : "done"));
    M.steps[3].tag = null;
    ["step 1 ✓ " + STEPS[0].ck, "step 2 ✓ " + STEPS[1].ck, "step 3 ✓ " + STEPS[2].ck].forEach((t) => M.ck.push({ text: t, kind: "ck" }));
    M.ck.push({ text: `step 4 · key ${KEY} saved before the call`, kind: "key" });
    M.ck.push({ text: "worker B loaded 3 checkpoints; resumes at step 4", kind: "replay" });
    M.ck.push({ text: "step 4 ✓ " + STEPS[3].ck, kind: "ck" });
    M.ck.push({ text: "step 5 ✓ email sent · step 6 ✓ completed", kind: "ck" });
    M.workers = [
      { name: "A", text: "crashed in step 4 · lease expired", st: "crashed" },
      { name: "B", text: "finished the task", st: "done" },
    ];
    M.ledger = [{ text: "R-889 · order A-1042 · £42.00", dup: false }];
    M.provider = `key ${KEY} seen before:\nreturned the saved result, R-889. No new refund.`;
    M.providerTone = "good";
    render();
    log("<b>Shown: a crash inside step 4, key on.</b> Worker A died after the provider refunded but before the checkpoint. Worker B resumed at step 4, retried with the same key, and the provider returned the original refund instead of paying twice. Press <b>Run task</b> to try it yourself.", "ok");
  } else {
    render();
    log("Press <b>Run task</b>.");
    let started = false;
    whileVisible(svg.node(), () => {
      if (!started) {
        started = true;
        run();
      }
    });
  }
}
