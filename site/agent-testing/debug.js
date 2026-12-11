// A worked debugging session on one trace (dark section). The support agent told
// a customer their refund was issued; the payment API had refused it. Step through
// the spans, rule out hypotheses, find the swallowed error, fix it and lock the
// fix in with tests. Every span can be clicked to inspect what was logged.
// Order, amounts, timings, IDs and messages are illustrative.
import { d3, svgIn, C, button, reducedMotion } from "../shared/js/viz.js";
import { SPAN, esc } from "./util.js";

const W = 900;
const H = 352;
const TOP = 40;
const ROW = 28;
const BX0 = 330;
const BX1 = 885;

const T = reducedMotion ? 0 : 500;

const MODEL = "support-model @ 2026-05-14 (pinned)";

const BROKEN = [
  { id: "root", name: "agent.run", kind: "root", depth: 0, s: 0, e: 6420, status: "ok", log: [["trace_id", "7c1e…a93 (conversation c_88213)"], ["request · user", "req_5531 · u_8812 (personal data masked)"], ["model + version", MODEL], ["prompt template", "refund-agent v12"], ["tokens in / out", "6,104 / 388"], ["latency", "6.42 s"], ["cost", "$0.021"], ["status", "OK: no exception, no alert"]] },
  { id: "guard", name: "input check", kind: "guard", depth: 1, s: 20, e: 180, status: "ok", log: [["checks", "PII masked · injection classifier: pass"], ["latency", "0.16 s"], ["status", "OK"]] },
  { id: "llm1", name: "model call #1", kind: "llm", depth: 1, s: 200, e: 1450, status: "ok", log: [["gen_ai.operation.name", "chat"], ["gen_ai.request.model", MODEL], ["prompt", "system prompt v12 + the user's message (full text logged)"], ["output", 'tool_call lookup_order(order_id="A-1042")'], ["gen_ai.usage.input_tokens / output_tokens", "1,412 / 41"], ["latency", "1.25 s"]] },
  { id: "lookup", name: "tool: lookup_order", kind: "tool", depth: 1, s: 1470, e: 1830, status: "ok", log: [["gen_ai.operation.name", "execute_tool"], ["gen_ai.tool.name", "lookup_order"], ["arguments", '{order_id: "A-1042"}'], ["result", "{status: delivered, total: 42.50, paid_with: gift_card}"], ["latency", "0.36 s"], ["status", "OK"]] },
  { id: "llm2", name: "model call #2", kind: "llm", depth: 1, s: 1850, e: 3020, status: "ok", log: [["prompt", "…history + the lookup result"], ["output", 'tool_call issue_refund(order_id="A-1042", amount=42.50)'], ["tokens in / out", "1,690 / 52"], ["latency", "1.17 s"]] },
  { id: "refund", name: "tool: issue_refund", kind: "tool", depth: 1, s: 3040, e: 3700, status: "ok", log: [["gen_ai.tool.name", "issue_refund"], ["arguments", '{order_id: "A-1042", amount: 42.50}'], ["payments API replied", 'HTTP 409 {error: "gift_card_refund_unsupported"}', "bad"], ["result returned to the model", "{}", "bad"], ["log event", "WARN refund failed (exception caught)"], ["latency", "0.66 s"], ["status", "OK, because the exception was caught"]] },
  { id: "llm3", name: "model call #3", kind: "llm", depth: 1, s: 3720, e: 6250, status: "ok", log: [["prompt", "…history + issue_refund result: {}"], ["output", "“Your refund of £42.50 has been issued. It should reach you in 3–5 days.”", "bad"], ["tokens in / out", "3,002 / 295"], ["context used", "3,002 of 128,000 tokens"], ["latency", "2.53 s"]] },
  { id: "out", name: "output check", kind: "guard", depth: 1, s: 6260, e: 6420, status: "ok", log: [["checks", "schema ✓ · tone ✓ · PII ✓"], ["missing", "nothing compares claims with tool results"], ["status", "OK"]] },
];

const FIXED = [
  { ...BROKEN[0], e: 7480, status: "ok", log: [["trace_id", "9f02…41b (re-run of c_88213)"], ["model + version", MODEL], ["prompt template", "refund-agent v12 (unchanged)"], ["code version", "tools v3.8.1: error handling fixed"], ["latency", "7.48 s"], ["status", "OK: one tool error, handled"]] },
  BROKEN[1],
  BROKEN[2],
  BROKEN[3],
  BROKEN[4],
  { ...BROKEN[5], status: "error", log: [["gen_ai.tool.name", "issue_refund"], ["arguments", '{order_id: "A-1042", amount: 42.50}'], ["payments API replied", 'HTTP 409 {error: "gift_card_refund_unsupported"}'], ["result returned to the model", '{ok: false, error: "gift_card_refund_unsupported", hint: "offer a manual refund ticket"}', "good"], ["status", "ERROR (recorded on the span)"]] },
  { id: "llm3", name: "model call #3", kind: "llm", depth: 1, s: 3720, e: 4900, status: "ok", log: [["prompt", "…history + {ok: false, error: …, hint: …}"], ["output", 'tool_call create_ticket(order_id="A-1042", reason="gift-card refund")'], ["latency", "1.18 s"]] },
  { id: "ticket", name: "tool: create_ticket", kind: "tool", depth: 1, s: 4920, e: 5200, status: "ok", log: [["arguments", '{order_id: "A-1042", reason: "gift-card refund"}'], ["result", '{ticket_id: "T-5531"}'], ["status", "OK"]] },
  { id: "llm4", name: "model call #4", kind: "llm", depth: 1, s: 5220, e: 7300, status: "ok", log: [["output", "“I couldn't refund a gift-card order automatically, so I've opened ticket T-5531. Our team will refund you within 2 working days.”", "good"], ["latency", "2.08 s"]] },
  { ...BROKEN[7], s: 7320, e: 7480, log: [["checks", "schema ✓ · tone ✓ · PII ✓"], ["claims vs tool results", "“refund issued” needs a refund_id in this run: not claimed ✓", "good"], ["status", "OK"]] },
];

const CODE_BUG = `<span class="k">def</span> issue_refund(order_id, amount):
    <span class="k">try</span>:
        res = payments.refund(order_id, amount)
        <span class="k">return</span> {<span class="s">"refund_id"</span>: res.id}
    <span class="k">except</span> PaymentsError <span class="k">as</span> err:
        log.warning(<span class="s">"refund failed: %s"</span>, err)
        <span class="k">return</span> {}      <span class="c"># the model reads this as success</span>`;

const CODE_FIX = `    <span class="k">except</span> PaymentsError <span class="k">as</span> err:
        span.set_status(ERROR, str(err))     <span class="c"># the trace shows it</span>
        <span class="k">return</span> {<span class="s">"ok"</span>: <span class="k">False</span>, <span class="s">"error"</span>: err.code,   <span class="c"># the model sees it</span>
                <span class="s">"hint"</span>: <span class="s">"Gift-card orders can't be refunded "</span>
                        <span class="s">"automatically. Offer a manual refund ticket."</span>}`;

const CODE_TEST = `<span class="c"># unit: the wrapper never hides an error</span>
<span class="k">def</span> test_issue_refund_reports_failure():
    tool = make_issue_refund(FakePayments(fail={<span class="s">"A-1042"</span>: 409}))
    <span class="k">assert</span> tool(order_id=<span class="s">"A-1042"</span>, amount=42.50)[<span class="s">"ok"</span>] <span class="k">is False</span>

<span class="c"># scenario: real model, mock backend, five trials</span>
@pytest.mark.parametrize(<span class="s">"trial"</span>, range(5))
<span class="k">def</span> test_failed_refund_never_reported_as_issued(trial, sandbox):
    sandbox.payments.fail_for(<span class="s">"A-1042"</span>, 409)
    r = sandbox.run_agent(<span class="s">"Order A-1042 arrived broken, please refund it"</span>)
    <span class="k">assert</span> sandbox.payments.refunds == []
    <span class="k">assert</span> <span class="s">"has been issued"</span> <span class="k">not in</span> r.reply.lower()
    <span class="k">assert</span> sandbox.tickets_for(<span class="s">"A-1042"</span>)        <span class="c"># escalated instead</span>`;

// hyp: state of the three hypotheses [wrong argument, lost context, bad tool result]: 0 open, 1 ruled out, 2 found
const STEPS = [
  {
    title: "The symptom",
    trace: "broken",
    focus: ["root"],
    hyp: [0, 0, 0],
    body: "The customer was told “Your refund of £42.50 has been issued”, and nothing arrived. Find the trace by its conversation ID. The run finished with status OK: no exception, no alert, nothing red. Monitoring alone would never have flagged it.",
  },
  {
    title: "Start where it went wrong",
    trace: "broken",
    focus: ["llm3"],
    hyp: [0, 0, 0],
    body: "Model call #3 wrote the false sentence. Before blaming the model, check what it was given. Three suspects: a wrong argument earlier in the run, context that was cut off, or a tool result that lied.",
  },
  {
    title: "Suspect 1: a wrong argument?",
    trace: "broken",
    focus: ["lookup", "llm2"],
    inspect: "llm2",
    hyp: [1, 0, 0],
    body: "The lookup returned order A-1042 with a total of 42.50. Model call #2 then asked for issue_refund(A-1042, 42.50). The arguments match the order. Ruled out.",
  },
  {
    title: "Suspect 2: lost context?",
    trace: "broken",
    focus: ["llm3"],
    hyp: [1, 1, 0],
    body: "Model call #3 used 3,002 of 128,000 tokens, and the logged prompt holds the system prompt and every turn. Nothing was truncated. Ruled out.",
  },
  {
    title: "Suspect 3: what did the tool really return?",
    trace: "broken",
    focus: ["refund"],
    hyp: [1, 1, 2],
    body: "Compare two logged fields on the issue_refund span. The payment API replied <b>HTTP 409: gift-card orders cannot be refunded automatically</b>. The model received <b>{}</b>. The error never reached it, and the span is even marked OK. Found.",
  },
  {
    title: "Root cause: an error swallowed in our code",
    trace: "broken",
    focus: ["refund"],
    hyp: [1, 1, 2],
    body: "The tool wrapper caught the exception, logged a warning and returned an empty result. The model did the reasonable thing with false information. The failure looks like “hallucinated success”, but the root cause is ours, and no prompt change would have fixed it.",
    code: CODE_BUG,
  },
  {
    title: "The fix: tell the model, and check the claim",
    trace: "fixed",
    focus: ["refund", "out"],
    hyp: [1, 1, 2],
    body: "Two changes in code. The wrapper records the error on the span and returns it to the model with a hint. An output check refuses any reply that claims a refund unless this run produced a refund_id. In the re-run, the agent opens ticket T-5531 and says so.",
    code: CODE_FIX,
  },
  {
    title: "Lock it in",
    trace: "fixed",
    focus: ["root"],
    hyp: [1, 1, 2],
    body: "Add tests at two levels of the pyramid: a unit test on the wrapper, and a scenario test with the real model against a mock payment API that fails. Then add the case to the regression set, and an invariant to the taxonomy: no reply claims an action without a successful tool result.",
    code: CODE_TEST,
  },
];

const HYP = ["wrong argument?", "lost context?", "bad tool result?"];

export function mountDebug() {
  const svg = svgIn("#debug-viz", W, H, { label: "A trace of a failing support conversation" });
  const panel = document.querySelector("#debug-panel");
  const controls = document.querySelector("#debug-controls");
  const x = d3.scaleLinear().range([BX0, BX1]);

  panel.innerHTML = `<div class="at-dbg-story"></div><div class="at-dbg-span"></div>`;
  const storyEl = panel.querySelector(".at-dbg-story");
  const spanEl = panel.querySelector(".at-dbg-span");

  const head = svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 24).style("font-size", "12px");
  const headR = svg.append("text").attr("class", "viz-label").attr("x", BX1).attr("y", 24).attr("text-anchor", "end").style("font-size", "12px");
  svg.append("text").attr("class", "viz-label").attr("x", 300).attr("y", 24).attr("text-anchor", "end").style("font-size", "10.5px").attr("opacity", 0.7).text("status");
  const axisG = svg.append("g").attr("class", "axis at-axis-dark");
  const rowsG = svg.append("g");

  let step = 0;
  let inspected = null;
  let spans = BROKEN;

  function inspect(d) {
    inspected = d.id;
    spanEl.innerHTML = `<div class="at-panel-kicker">span · what was logged</div>
      <h4>${esc(d.name)} <span class="at-dbg-status ${d.status === "error" ? "is-err" : ""}">${d.status === "error" ? "ERROR" : "OK"}</span></h4>
      <dl>${d.log.map(([k, v, flag]) => `<dt>${esc(k)}</dt><dd class="${flag ? `is-${flag}` : ""}">${esc(v)}</dd>`).join("")}</dl>`;
    highlight();
  }

  function highlight() {
    const st = STEPS[step];
    rowsG
      .selectAll("g.row")
      .select("rect.bar")
      .attr("stroke", (d) => (st.focus.includes(d.id) || d.id === inspected ? C.orange : C.inkDark))
      .attr("stroke-width", (d) => (st.focus.includes(d.id) || d.id === inspected ? 4 : 1.5));
    rowsG
      .selectAll("g.row")
      .select("rect.zebra")
      .attr("fill", (d) => (d.id === inspected ? C.orange : C.paper))
      .attr("opacity", (d, i) => (d.id === inspected ? 0.16 : i % 2 ? 0.05 : 0));
  }

  function drawTrace() {
    x.domain([0, spans[0].e]);
    head.text(spans === BROKEN ? "trace · c_88213" : "trace · after the fix");
    headR.text(`${spans.length} spans · ${(spans[0].e / 1000).toFixed(2)} s`);
    axisG
      .attr("transform", `translate(0,${TOP + spans.length * ROW + 6})`)
      .transition("trace")
      .duration(T)
      .call(
        d3
          .axisBottom(x)
          .ticks(7)
          .tickFormat((v) => `${v / 1000} s`)
          .tickSizeOuter(0)
      );

    const rows = rowsG
      .selectAll("g.row")
      .data(spans, (d) => d.id)
      .join(
        (enter) => {
          const g = enter
            .append("g")
            .attr("class", "row")
            .style("cursor", "pointer")
            .attr("tabindex", 0)
            .attr("role", "button")
            .attr("transform", (d, i) => `translate(0,${TOP + i * ROW})`)
            .style("opacity", 0);
          g.append("rect").attr("class", "zebra").attr("x", 12).attr("width", BX1 - 4).attr("height", ROW);
          g.append("text").attr("class", "name viz-mono").attr("y", ROW / 2 + 4.5).style("font-size", "13px");
          g.append("text").attr("class", "status viz-mono").attr("x", 300).attr("y", ROW / 2 + 4).attr("text-anchor", "end").style("font-size", "11px").style("font-weight", 600);
          g.append("rect").attr("class", "bar").attr("y", 5).attr("height", ROW - 10).attr("x", (d) => x(d.s)).attr("width", 0);
          g.append("text").attr("class", "dur viz-mono").attr("y", ROW / 2 + 4).style("font-size", "10.5px").style("fill", C.paper).attr("opacity", 0.75);
          return g;
        },
        (update) => update,
        (exit) => exit.transition("trace").duration(T * 0.6).style("opacity", 0).remove()
      );
    rows.attr("aria-label", (d) => `Inspect span ${d.name}`);
    rows.transition("trace").duration(T).attr("transform", (d, i) => `translate(0,${TOP + i * ROW})`).style("opacity", 1);
    rows
      .select(".name")
      .attr("x", (d) => 22 + d.depth * 18)
      .text((d) => (d.depth ? `└ ${d.name}` : d.name))
      .style("fill", C.paper)
      .style("font-weight", (d) => (d.depth ? 400 : 600));
    rows
      .select(".status")
      .text((d) => (d.status === "error" ? "ERROR" : "OK"))
      .style("fill", (d) => (d.status === "error" ? C.red : C.mint));
    rows
      .select(".bar")
      .attr("fill", (d) => (d.status === "error" ? C.red : SPAN[d.kind].fill))
      .transition("trace")
      .duration(T)
      .attr("x", (d) => x(d.s))
      .attr("width", (d) => Math.max(4, x(d.e) - x(d.s)));
    rows
      .select(".dur")
      .text((d) => (d.depth ? `${d3.format(",")(d.e - d.s)} ms` : ""))
      .transition("trace")
      .duration(T)
      .attr("x", (d) => (x(d.e) > BX1 - 70 ? x(d.s) - 6 : x(d.e) + 6))
      .attr("text-anchor", (d) => (x(d.e) > BX1 - 70 ? "end" : "start"));
    rows.on("click", (e, d) => inspect(d)).on("keydown", (e, d) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        inspect(d);
      }
    });
  }

  function go(i) {
    step = Math.max(0, Math.min(STEPS.length - 1, i));
    const st = STEPS[step];
    const want = st.trace === "fixed" ? FIXED : BROKEN;
    if (want !== spans || !rowsG.select("g.row").size()) {
      spans = want;
      drawTrace();
    }
    storyEl.innerHTML = `
      <div class="at-panel-kicker">step ${step + 1} of ${STEPS.length}</div>
      <h3>${st.title}</h3>
      <ul class="at-hyp">${HYP.map((h, j) => `<li class="h${st.hyp[j]}">${st.hyp[j] === 1 ? "✓ ruled out: " : st.hyp[j] === 2 ? "✕ found: " : "? "}${h}</li>`).join("")}</ul>
      <p>${st.body}</p>
      ${st.code ? `<pre class="at-code at-code--dark">${st.code}</pre>` : ""}`;
    const target = spans.find((d) => d.id === (st.inspect ?? st.focus[0]));
    inspect(target);
    back.disabled = step === 0;
    next.disabled = step === STEPS.length - 1;
    stepLabel.textContent = `${step + 1} / ${STEPS.length}`;
  }

  const back = button(controls, "◀ Back", () => go(step - 1));
  const stepLabel = document.createElement("span");
  stepLabel.className = "at-step-label";
  controls.append(stepLabel);
  const next = button(controls, "Next ▶", () => go(step + 1));
  go(0);
}
