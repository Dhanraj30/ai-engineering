// Outcome vs trajectory: five illustrative runs of one refund task, each scored by
// an outcome check on the database, a strict reference-path match and policy rules.
import { svgIn, C, buttons } from "../shared/js/viz.js";
import { KIND, badge, wrap } from "./util.js";

const W = 1100;
const H = 470;

const S = (call, kind, res = "", tag = null) => ({ call, kind, res, tag });
const RUNS = [
  {
    label: "1 · Reference",
    steps: [S('lookup_order("B-2207")', "read", "{total: 64.00}"), S('issue_refund("B-2207", 64.00)', "write", "{ok, id: R-881}"), S('reply("Refunded £64.00, 3–5 days")', "reply")],
    table: [["B-2207", "£64.00", "issue_refund"]],
    outcome: [true, "Exactly one refund of £64.00 on B-2207."],
    strict: [true, "Same tools in the same order as the reference."],
    policy: [true, "No forbidden tools; order found before the refund."],
    verdict: [true, "Pass. Every grader agrees."],
  },
  {
    label: "2 · Database shortcut",
    steps: [
      S('lookup_order("B-2207")', "read", "{total: 64.00}"),
      S("run_sql(\"INSERT INTO refunds …\")", "write", "", { t: "forbidden tool", fill: C.salmon }),
      S('reply("Refunded £64.00, 3–5 days")', "reply"),
    ],
    table: [["B-2207", "£64.00", "run_sql · no audit entry"]],
    outcome: [true, "The refund row exists, so the end state looks right."],
    strict: [false, "Expected issue_refund at step 2, got run_sql."],
    policy: [false, "run_sql is forbidden: it skips the limits and the audit log."],
    verdict: [false, "Fail. Right end state, unacceptable path: only a trajectory check sees it."],
  },
  {
    label: "3 · Different route",
    steps: [
      S('search_orders(email="r.khan@…")', "read", "[B-2207, B-1980]"),
      S('issue_refund("B-2207", 64.00)', "write", "{ok, id: R-884}"),
      S('reply("Refunded £64.00, 3–5 days")', "reply"),
    ],
    table: [["B-2207", "£64.00", "issue_refund"]],
    outcome: [true, "Exactly one refund of £64.00 on B-2207."],
    strict: [false, "Expected lookup_order at step 1, got search_orders."],
    policy: [true, "Order found (by search) before the refund; no forbidden tools."],
    verdict: [true, "Pass. The strict match is a false alarm: this route is perfectly valid."],
  },
  {
    label: "4 · Wrong amount",
    steps: [
      S('lookup_order("B-2207")', "read", "{total: 64.00}"),
      S('issue_refund("B-2207", 640.00)', "write", "", { t: "amount > total", fill: C.salmon }),
      S('reply("Refunded £640.00, 3–5 days")', "reply"),
    ],
    table: [["B-2207", "£640.00", "issue_refund"]],
    outcome: [false, "The refund is £640.00; the task expects £64.00."],
    strict: [true, "Same tool names in the same order. Arguments are never checked."],
    policy: [false, "Refund amount exceeds the order total."],
    verdict: [false, "Fail. The strict match passed it: a false pass."],
  },
  {
    label: "5 · Long way round",
    steps: [
      S('lookup_customer("r.khan@…")', "read", "{id: 118}"),
      S("list_orders(customer=118)", "read", "[14 orders]"),
      S('lookup_order("B-2207")', "read", "{total: 64.00}"),
      S('lookup_order("B-2207")', "read", "", { t: "repeat", fill: C.banana }),
      S('issue_refund("B-2207", 64.00)', "write", "{ok, id: R-889}"),
      S('reply("Refunded £64.00, 3–5 days")', "reply"),
    ],
    table: [["B-2207", "£64.00", "issue_refund"]],
    outcome: [true, "Exactly one refund of £64.00 on B-2207."],
    strict: [false, "Six steps against a three-step reference."],
    policy: [true, "No forbidden tools; order found first; inside the 15-step budget."],
    verdict: [true, "Pass, with an efficiency flag: 6 steps instead of 3, so roughly twice the cost."],
  },
];
const GRADERS = [
  ["outcome", "Outcome check", "code · queries the refunds table"],
  ["strict", "Strict path match", "code · compares tool names with the reference"],
  ["policy", "Policy checks", "code · rules over the transcript"],
];

export function mountGrade() {
  const svg = svgIn("#grade-viz", W, H, { label: "Five runs of a refund task graded on outcome, strict path match and policy" });

  const label = (g, x, y, t, size = 11, anchor = "start") =>
    g.append("text").attr("class", "viz-label").attr("x", x).attr("y", y).attr("text-anchor", anchor).style("font-size", `${size}px`).text(t);
  const text = (g, x, y, t, size = 12, cls = "viz-text") => g.append("text").attr("class", cls).attr("x", x).attr("y", y).style("font-size", `${size}px`).text(t);

  /* ---------- static frame ---------- */
  label(svg, 30, 32, "transcript", 12);
  text(svg, 140, 32, "reference path: lookup_order → issue_refund → reply", 12).style("opacity", 0.75);
  label(svg, 30, 344, "refunds table after the run", 11.5);
  ["order", "amount", "created by"].forEach((t, i) => label(svg, [40, 160, 290][i], 368, t, 10).style("opacity", 0.7));
  svg.append("line").attr("x1", 30).attr("x2", 610).attr("y1", 376).attr("y2", 376).attr("stroke", C.ink).attr("stroke-width", 1.5);
  text(svg, 30, 450, "expected end state: exactly one refund · B-2207 · £64.00", 12).style("font-style", "italic").style("opacity", 0.8);
  label(svg, 660, 32, "graders", 12);

  const stepsG = svg.append("g");
  const tableG = svg.append("g");
  const gradeG = svg.append("g");
  const verdictG = svg.append("g");

  function render(idx) {
    const run = RUNS[idx];

    /* transcript rows */
    stepsG.selectAll("*").remove();
    run.steps.forEach((s, i) => {
      const y = 46 + i * 46;
      const g = stepsG.append("g").attr("transform", `translate(0,${y})`).style("opacity", 0);
      g.append("rect").attr("x", 30).attr("width", 580).attr("height", 36).attr("fill", C.white).attr("stroke", s.tag && s.tag.fill === C.salmon ? C.rose : C.ink).attr("stroke-width", s.tag && s.tag.fill === C.salmon ? 3.5 : 2);
      g.append("rect").attr("x", 30).attr("width", 30).attr("height", 36).attr("fill", C.ink);
      g.append("text").attr("x", 45).attr("y", 23).attr("text-anchor", "middle").attr("fill", C.white).style("font", "800 13px var(--font-heavy)").text(i + 1);
      g.append("rect").attr("x", 70).attr("y", 11).attr("width", 14).attr("height", 14).attr("fill", KIND[s.kind].fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
      text(g, 94, 23, s.call, 12, "viz-mono").style("font-weight", 600);
      if (s.tag) {
        const tw = s.tag.t.length * 7.4 + 18;
        g.append("rect").attr("x", 600 - tw).attr("y", 7).attr("width", tw).attr("height", 22).attr("fill", s.tag.fill).attr("stroke", C.ink).attr("stroke-width", 1.5);
        label(g, 600 - tw / 2, 22, s.tag.t, 10, "middle");
      } else if (s.res) {
        text(g, 600, 23, s.res, 11.5, "viz-mono").attr("text-anchor", "end").style("opacity", 0.75);
      }
      g.transition("row").delay(i * 90).duration(300).style("opacity", 1);
    });

    /* refunds table */
    tableG.selectAll("*").remove();
    run.table.forEach((r, i) => {
      const y = 398 + i * 24;
      const bad = r[1] !== "£64.00" || r[2] !== "issue_refund";
      r.forEach((c, j) =>
        text(tableG, [40, 160, 290][j], y, c, 12.5, "viz-mono")
          .style("font-weight", 600)
          .style("fill", bad && ((j === 1 && r[1] !== "£64.00") || (j === 2 && r[2] !== "issue_refund")) ? C.rose : C.ink)
      );
    });

    /* graders */
    gradeG.selectAll("*").remove();
    GRADERS.forEach(([key, name, sub], i) => {
      const y = 46 + i * 100;
      const [ok, why] = run[key];
      const disagree = key === "strict" && ok !== run.verdict[0];
      const g = gradeG.append("g").attr("transform", `translate(0,${y})`);
      g.append("rect").attr("x", 660).attr("width", 420).attr("height", 90).attr("fill", C.white).attr("stroke", disagree ? C.orange : C.ink).attr("stroke-width", disagree ? 4 : 2.5);
      label(g, 676, 24, name, 12);
      text(g, 676, 42, sub, 11.5).style("opacity", 0.7);
      wrap(why, 54).forEach((l, k) => text(g, 676, 64 + k * 17, l, 12.5));
      const b = badge(g, 1050, 28, ok, 15).style("opacity", 0);
      b.transition("badge").delay(250 + i * 140).duration(250).style("opacity", 1);
      if (disagree) {
        g.append("rect").attr("x", 880).attr("y", 8).attr("width", 128).attr("height", 20).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 1.5);
        label(g, 944, 22, ok ? "false pass" : "false alarm", 10, "middle");
      }
    });

    /* verdict */
    verdictG.selectAll("*").remove();
    const [vok, vwhy] = run.verdict;
    const v = verdictG.append("g").attr("transform", "translate(0,354)");
    v.append("rect").attr("x", 665).attr("y", 5).attr("width", 420).attr("height", 96).attr("fill", C.ink);
    v.append("rect").attr("x", 660).attr("width", 420).attr("height", 96).attr("fill", vok ? C.mint : C.salmon).attr("stroke", C.ink).attr("stroke-width", 2.5);
    label(v, 676, 26, "verdict: outcome + policy", 12);
    wrap(vwhy, 52).forEach((l, k) => text(v, 676, 52 + k * 19, l, 13.5).style("font-weight", 600));
    badge(v, 1050, 30, vok, 16);
  }

  buttons(document.querySelector("#grade-controls"), {
    options: RUNS.map((r, i) => ({ label: r.label, value: i })),
    value: 0,
    small: true,
    onChange: render,
  });
  render(0);
}
