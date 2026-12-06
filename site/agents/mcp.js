// MCP figures: (1) M × N integrations without a standard vs M + N with MCP;
// (2) host / client / server architecture and who controls each primitive.
import { d3, svgIn, C, slider, buttons } from "../shared/js/viz.js";
import { arrows } from "./util.js";

const APPS = ["Chat app", "IDE", "Agent", "Support bot", "Notebook", "CLI", "Browser", "Phone app"];
const TOOLS = ["GitHub", "Postgres", "CRM", "Files", "Calendar", "Email", "Search", "Tickets"];

/* ================= M × N vs M + N ================= */
export function mountMxN() {
  const frame = document.querySelector("#mxn-viz");
  frame.classList.add("ag-split", "ag-split--even");
  const W = 460;
  const H = 400;
  const panels = ["without", "with"].map((kind) => {
    const div = document.createElement("div");
    frame.append(div);
    const svg = svgIn(div, W, H, { label: kind === "without" ? "Integrations without a standard" : "Integrations with MCP" });
    svg.append("text").attr("class", "viz-label").attr("x", 20).attr("y", 26).style("font-size", "14px").text(kind === "without" ? "without a standard" : "with MCP");
    const count = svg.append("text").attr("class", "viz-mono").attr("x", 20).attr("y", 56).style("font-size", "19px").style("font-weight", 600);
    const lines = svg.append("g");
    const nodes = svg.append("g");
    return { kind, svg, count, lines, nodes };
  });

  const ys = (k) => {
    const step = Math.min(38, 280 / Math.max(k - 1, 1));
    return d3.range(k).map((i) => 236 + (i - (k - 1) / 2) * step);
  };
  const BW = 112;
  const BH = 30;

  function drawBoxes(g, names, x, fill, cls) {
    const sel = g
      .selectAll(`g.${cls}`)
      .data(names, (d) => d)
      .join((enter) => {
        const e = enter.append("g").attr("class", cls).style("opacity", 0);
        e.append("rect").attr("x", -BW / 2).attr("y", -BH / 2).attr("width", BW).attr("height", BH).attr("rx", 3).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2);
        e.append("text").attr("class", "viz-text").attr("text-anchor", "middle").attr("y", 5).style("font-size", "14.5px").style("font-weight", 600).text((d) => d);
        return e;
      });
    const y = ys(names.length);
    sel.transition("pos").duration(400).style("opacity", 1).attr("transform", (d, i) => `translate(${x},${y[i]})`);
    return y;
  }

  function render(M, N) {
    const apps = APPS.slice(0, M);
    const tools = TOOLS.slice(0, N);
    const [a, b] = panels;

    /* without: every app wired to every tool */
    const ay = drawBoxes(a.nodes, apps, 78, C.peach, "app");
    const ty = drawBoxes(a.nodes, tools, 382, C.cyan, "tool");
    const pairs = d3.cross(d3.range(M), d3.range(N));
    a.lines
      .selectAll("path")
      .data(pairs)
      .join("path")
      .attr("fill", "none")
      .attr("stroke", C.rose)
      .attr("stroke-width", 1.6)
      .attr("opacity", 0.6)
      .transition("pos")
      .duration(400)
      .attr("d", ([i, j]) => `M${78 + BW / 2},${ay[i]} C230,${ay[i]} 230,${ty[j]} ${382 - BW / 2},${ty[j]}`);
    a.count.text(`M × N = ${M} × ${N} = ${M * N}`);

    /* with: everything goes through the protocol */
    const by = drawBoxes(b.nodes, apps, 78, C.peach, "app");
    const sy = drawBoxes(b.nodes, tools, 382, C.cyan, "tool");
    const hub = b.nodes.selectAll("g.hub").data([0]).join((enter) => {
      const e = enter.append("g").attr("class", "hub").attr("transform", "translate(230,236)");
      e.append("rect").attr("x", -40).attr("y", -26).attr("width", 80).attr("height", 52).attr("rx", 3).attr("fill", C.banana).attr("stroke", C.ink).attr("stroke-width", 3);
      e.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 6).style("font-size", "15px").text("MCP");
      return e;
    });
    hub.raise();
    const links = [...by.map((y) => ({ k: `a${y}`, d: `M${78 + BW / 2},${y} C160,${y} 160,236 190,236` })), ...sy.map((y) => ({ k: `t${y}`, d: `M270,236 C300,236 300,${y} ${382 - BW / 2},${y}` }))];
    b.lines
      .selectAll("path")
      .data(links)
      .join("path")
      .attr("fill", "none")
      .attr("stroke", C.ink)
      .attr("stroke-width", 1.8)
      .attr("opacity", 0.7)
      .transition("pos")
      .duration(400)
      .attr("d", (d) => d.d);
    b.count.text(`M + N = ${M} + ${N} = ${M + N}`);
  }

  let M = 4;
  let N = 5;
  const controls = document.querySelector("#mxn-controls");
  slider(controls, { label: "Apps (M)", min: 1, max: 8, value: M, onInput: (v) => render((M = v), N) });
  slider(controls, { label: "Tools (N)", min: 1, max: 8, value: N, onInput: (v) => render(M, (N = v)) });
  render(M, N);
}

/* ================= Architecture ================= */
const SERVERS = [
  { name: "GitHub server", where: "remote", transport: "Streamable HTTP", y: 110, back: "sampling" },
  { name: "Postgres server", where: "local process", transport: "stdio", y: 230, back: "roots" },
  { name: "CRM server", where: "remote", transport: "Streamable HTTP", y: 350, back: "elicitation" },
];
const PRIMS = ["Tools", "Resources", "Prompts"];

const INFO = {
  tools: {
    who: "Controlled by the model",
    controller: "model",
    prim: "Tools",
    body: "Actions and functions with JSON-schema inputs. The host discovers them with <code>tools/list</code>; the model decides when to call one, and the client sends <code>tools/call</code>.",
    ex: "For example, a GitHub server's “create issue” or a Postgres server's “run query”.",
  },
  resources: {
    who: "Controlled by the application",
    controller: "app",
    prim: "Resources",
    body: "Read-only data identified by URIs: files, records, schemas. The application, not the model, decides what to include in the context.",
    ex: "For example, the schema of a table from the Postgres server.",
  },
  prompts: {
    who: "Controlled by the user",
    controller: "user",
    prim: "Prompts",
    body: "Reusable prompt templates and workflows that the user picks, often surfaced as slash commands.",
    ex: "For example, a “summarise this ticket” command from the CRM server.",
  },
  client: {
    who: "Offered by the client to the server",
    controller: "client",
    prim: null,
    body: "<b>Sampling</b>: the server asks the host's model to generate text. <b>Roots</b>: advisory filesystem or URI boundaries the server should work within (guidance, not a security boundary). <b>Elicitation</b>: the server asks the user for input.",
    ex: "Each needs the client to declare it during the initialize handshake.",
  },
};

export function mountMcpArch() {
  const W = 920;
  const H = 460;
  const svg = svgIn("#mcparch-viz", W, H, { label: "MCP architecture: one host with three clients, each connected to one server" });
  const url = arrows(svg, "ag-mcp", { ink: C.ink, hl: C.orange }, 6);

  /* ---- host frame ---- */
  svg.append("rect").attr("x", 130).attr("y", 30).attr("width", 350).attr("height", 410).attr("rx", 3).attr("fill", "rgba(251,216,191,0.18)").attr("stroke", C.ink).attr("stroke-width", 3);
  svg.append("text").attr("class", "viz-label").attr("x", 146).attr("y", 54).style("font-size", "13px").text("Host");
  svg.append("text").attr("class", "viz-text").attr("x", 146).attr("y", 72).style("font-size", "12px").text("the AI app: a chat app, IDE or agent");

  const actor = (id, x, y, w, h, fill, title, sub) => {
    const g = svg.append("g").attr("class", `act-${id}`).attr("transform", `translate(${x},${y})`);
    g.append("rect").attr("class", "bx").attr("x", -w / 2).attr("y", -h / 2).attr("width", w).attr("height", h).attr("rx", 3).attr("fill", fill).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", sub ? -2 : 5).style("font-size", "13px").text(title);
    if (sub) g.append("text").attr("class", "viz-text").attr("text-anchor", "middle").attr("y", 15).style("font-size", "11.5px").text(sub);
    return g;
  };

  /* ---- internal bus: model + app logic ↔ clients ---- */
  const bus = svg.append("g").attr("stroke", C.ink).attr("stroke-width", 2).attr("fill", "none").attr("opacity", 0.5);
  bus.append("path").attr("d", "M327,110 V350");
  bus.append("path").attr("d", "M310,150 H327");
  bus.append("path").attr("d", "M310,330 H327");
  SERVERS.forEach((s) => bus.append("path").attr("d", `M327,${s.y} H345`));

  /* ---- user ---- */
  svg.append("path").attr("d", "M100,240 H128").attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", url("ink"));
  const user = actor("user", 56, 240, 84, 56, C.peach, "User", "");

  const model = actor("model", 230, 150, 160, 58, C.magenta, "Model", "the LLM");
  const app = actor("app", 230, 330, 160, 58, C.white, "App logic", "builds the context");

  /* ---- connections client → server (+ reverse arrows for client features) ---- */
  const conn = svg.append("g");
  const back = svg.append("g").style("opacity", 0);
  SERVERS.forEach((s) => {
    conn.append("path").attr("d", `M457,${s.y} H${644}`).attr("stroke", C.ink).attr("stroke-width", 2.5).attr("marker-end", url("ink"));
    conn.append("text").attr("class", "viz-text halo").attr("x", 552).attr("y", s.y - 9).attr("text-anchor", "middle").style("font-size", "11.5px").text(s.transport);
    back.append("path").attr("d", `M646,${s.y + 22} H459`).attr("stroke", C.orange).attr("stroke-width", 3).attr("stroke-dasharray", "6 4").attr("marker-end", url("hl"));
    back.append("text").attr("class", "viz-label halo").attr("x", 552).attr("y", s.y + 40).attr("text-anchor", "middle").style("font-size", "11px").attr("fill", C.ink).text(s.back);
  });

  /* ---- clients ---- */
  const clients = SERVERS.map((s, i) => actor(`client${i}`, 400, s.y, 110, 48, C.stone, `Client ${i + 1}`, ""));

  /* ---- servers ---- */
  const chips = [];
  SERVERS.forEach((s) => {
    const g = svg.append("g").attr("transform", `translate(${776},${s.y})`);
    g.append("rect").attr("x", -128).attr("y", -48).attr("width", 256).attr("height", 96).attr("rx", 3).attr("fill", C.white).attr("stroke", C.ink).attr("stroke-width", 2.5);
    g.append("text").attr("class", "viz-label").attr("x", -116).attr("y", -26).style("font-size", "13px").text(s.name);
    g.append("text").attr("class", "viz-text").attr("x", 116).attr("y", -26).attr("text-anchor", "end").style("font-size", "11.5px").attr("opacity", 0.75).text(s.where);
    PRIMS.forEach((p, j) => {
      const c = g.append("g").attr("transform", `translate(${-82 + j * 82},14)`).datum(p);
      c.append("rect").attr("class", "chip").attr("x", -38).attr("y", -15).attr("width", 76).attr("height", 30).attr("fill", C.cyan).attr("stroke", C.ink).attr("stroke-width", 1.8);
      c.append("text").attr("class", "viz-text").attr("text-anchor", "middle").attr("y", 5).style("font-size", "12px").style("font-weight", 600).text(p);
      chips.push(c);
    });
  });
  svg.append("text").attr("class", "viz-label").attr("x", 648).attr("y", 30).style("font-size", "13px").text("Servers");
  svg.append("text").attr("class", "viz-text").attr("x", 904).attr("y", 30).attr("text-anchor", "end").style("font-size", "12px").text("one client per server");

  const info = document.querySelector("#mcparch-info");
  const ACTORS = { user, model, app };

  function select(key) {
    const I = INFO[key];
    chips.forEach((c) =>
      c
        .select("rect")
        .transition("hl")
        .duration(300)
        .attr("fill", (p) => (p === I.prim ? C.orange : key === "client" ? C.paper : C.cyan))
        .attr("stroke-width", (p) => (p === I.prim ? 3 : 1.8))
    );
    for (const [id, g] of Object.entries(ACTORS)) {
      const on = id === I.controller || (key === "client" && id !== "app");
      g.select(".bx").transition("hl").duration(300).attr("stroke", on ? C.orange : C.ink).attr("stroke-width", on ? 5 : 2.5);
    }
    clients.forEach((g) => g.select(".bx").transition("hl").duration(300).attr("stroke", key === "client" ? C.orange : C.ink).attr("stroke-width", key === "client" ? 5 : 2.5));
    back.transition("show").duration(300).style("opacity", key === "client" ? 1 : 0);
    info.innerHTML = `
      <div class="ag-kind ag-kind--workflow"><b>${I.who}</b></div>
      <h4>${I.prim ?? "Client features: sampling, roots, elicitation"}</h4>
      <p>${I.body}</p>
      <p class="ag-ex">${I.ex}</p>`;
  }

  buttons(document.querySelector("#mcparch-controls"), {
    options: [
      { value: "tools", label: "Tools" },
      { value: "resources", label: "Resources" },
      { value: "prompts", label: "Prompts" },
      { value: "client", label: "Client features" },
    ],
    value: "tools",
    onChange: select,
  });
  select("tools");
}
