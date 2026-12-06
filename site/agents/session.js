// Dark scrollytelling: one MCP session as a sequence diagram, from connection and
// the initialize handshake to tools/list, tools/call and a request back from the
// server. JSON-RPC payloads are simplified.
import { svgIn, C } from "../shared/js/viz.js";
import { scrolly } from "../shared/js/scrolly.js";
import { arrows } from "./util.js";

const LANES = [
  { id: "host", label: "Host + model", x: 108, fill: C.peach },
  { id: "client", label: "Client", x: 320, fill: C.stone },
  { id: "server", label: "CRM server", x: 532, fill: C.magenta },
];
const LX = Object.fromEntries(LANES.map((l) => [l.id, l.x]));

const MSGS = [
  { step: 0, from: "client", to: "server", y: 104, label: "connect: stdio or HTTP", dashed: true },
  { step: 1, from: "client", to: "server", y: 146, label: "initialize" },
  { step: 1, from: "server", to: "client", y: 180, label: "result: capabilities" },
  { step: 1, from: "client", to: "server", y: 214, label: "notifications/initialized" },
  { step: 2, from: "client", to: "server", y: 254, label: "tools/list" },
  { step: 2, from: "server", to: "client", y: 288, label: "tools: [get_order, …]" },
  { step: 2, from: "client", to: "host", y: 322, label: "definitions → model" },
  { step: 3, from: "host", to: "client", y: 362, label: "model calls get_order" },
  { step: 3, from: "client", to: "server", y: 396, label: "tools/call" },
  { step: 4, from: "server", to: "client", y: 430, label: "result: content" },
  { step: 4, from: "client", to: "host", y: 464, label: "into context (untrusted)" },
  { step: 5, from: "server", to: "client", y: 498, label: "sampling/createMessage" },
];

const STEP_ACTOR = ["client", "client", "server", "host", "server", "server"];

const PAYLOADS = [
  [
    "// stdio: the host launches the server as a local process;",
    "// credentials usually come from the environment",
    "$ crm-server",
    "",
    "// Streamable HTTP: a remote server at a URL",
    "POST https://mcp.example.com/mcp",
    "// authorisation optional; OAuth 2.1 when used",
  ],
  [
    '→ {"jsonrpc": "2.0", "id": 1, "method": "initialize",',
    '   "params": {"protocolVersion": "…",',
    '     "capabilities": {"sampling": {}, "elicitation": {}},',
    '     "clientInfo": {"name": "my-host"}}}',
    '← {"jsonrpc": "2.0", "id": 1, "result": {',
    '     "capabilities": {"tools": {}, "resources": {}, "prompts": {}},',
    '     "serverInfo": {"name": "crm-server"}}}',
    '→ {"jsonrpc": "2.0", "method": "notifications/initialized"}',
  ],
  [
    '→ {"jsonrpc": "2.0", "id": 2, "method": "tools/list"}',
    '← {"jsonrpc": "2.0", "id": 2, "result": {"tools": [{',
    '     "name": "get_order",',
    '     "description": "Look up one order by ID…",',
    '     "inputSchema": {"type": "object",',
    '       "properties": {"order_id": {"type": "string"}},',
    '       "required": ["order_id"]}}]}}',
  ],
  [
    "// the model emits a tool call; the host routes it",
    "// to the client connected to this server",
    '→ {"jsonrpc": "2.0", "id": 3, "method": "tools/call",',
    '   "params": {"name": "get_order",',
    '     "arguments": {"order_id": "A-1042"}}}',
  ],
  [
    '← {"jsonrpc": "2.0", "id": 3, "result": {',
    '     "content": [{"type": "text",',
    '       "text": "promised 2026-03-02, delivered 2026-03-12"}],',
    '     "isError": false}}',
    "",
    "// appended to the model's context: treat it as untrusted",
  ],
  [
    "// server → client: borrow the host's model",
    '← {"jsonrpc": "2.0", "id": 7, "method": "sampling/createMessage",',
    '   "params": {"messages": [{"role": "user", "content":',
    '     {"type": "text", "text": "Summarise this ticket…"}}],',
    '     "maxTokens": 200}}',
    "",
    '// or ask the user a question: "elicitation/create"',
  ],
];

export function mountSession() {
  const W = 640;
  const H = 720;
  const svg = svgIn("#session-viz", W, H, { label: "Sequence diagram of an MCP session" });
  const url = arrows(svg, "ag-ses", { ink: C.paper, hl: C.orange }, 6);

  svg
    .append("g")
    .selectAll("line")
    .data(LANES)
    .join("line")
    .attr("x1", (d) => d.x)
    .attr("x2", (d) => d.x)
    .attr("y1", 62)
    .attr("y2", 512)
    .attr("stroke", C.paper)
    .attr("stroke-width", 2)
    .attr("stroke-dasharray", "4 5")
    .attr("opacity", 0.35);
  const heads = svg
    .append("g")
    .selectAll("g")
    .data(LANES)
    .join("g")
    .attr("transform", (d) => `translate(${d.x},38)`);
  heads.append("rect").attr("x", -90).attr("y", -22).attr("width", 180).attr("height", 44).attr("rx", 3).attr("fill", (d) => d.fill).attr("stroke", C.paper).attr("stroke-width", 2.5);
  heads.append("text").attr("class", "viz-label").attr("text-anchor", "middle").attr("y", 5).style("font-size", "13.5px").style("fill", C.ink).text((d) => d.label);

  const msgs = svg
    .append("g")
    .selectAll("g")
    .data(MSGS)
    .join("g")
    .style("opacity", 0);
  msgs
    .append("path")
    .attr("d", (d) => {
      const dir = LX[d.to] > LX[d.from] ? 1 : -1;
      return `M${LX[d.from] + dir * 4},${d.y} H${LX[d.to] - dir * 6}`;
    })
    .attr("fill", "none")
    .attr("stroke-width", 2.5)
    .attr("stroke-dasharray", (d) => (d.dashed ? "6 4" : null));
  msgs
    .append("text")
    .attr("class", "viz-mono halo")
    .attr("x", (d) => (LX[d.from] + LX[d.to]) / 2)
    .attr("y", (d) => d.y - 8)
    .attr("text-anchor", "middle")
    .style("font-size", "12px")
    .style("fill", C.paper)
    .text((d) => d.label);

  /* ---- JSON panel ---- */
  const PY = 534;
  svg.append("rect").attr("x", 10).attr("y", PY).attr("width", W - 20).attr("height", H - PY - 8).attr("fill", "rgba(255,255,255,0.05)").attr("stroke", C.paper).attr("stroke-opacity", 0.4).attr("stroke-width", 1.5);
  const panelTitle = svg.append("text").attr("class", "viz-label").attr("x", 24).attr("y", PY + 22).style("font-size", "11px").style("fill", C.orange);
  const code = svg.append("text").attr("class", "viz-mono").attr("x", 24).attr("y", PY + 46).style("font-size", "12px").style("fill", C.paper);

  const TITLES = ["transport", "JSON-RPC · handshake", "JSON-RPC · discovery", "JSON-RPC · call", "JSON-RPC · result", "JSON-RPC · server → client"];

  function go(step) {
    msgs
      .transition("show")
      .duration(400)
      .style("opacity", (d) => (d.step === step ? 1 : d.step < step ? 0.4 : 0));
    msgs
      .select("path")
      .attr("stroke", (d) => (d.step === step ? C.orange : C.paper))
      .attr("stroke-width", (d) => (d.step === step ? 3.5 : 2.5))
      .attr("marker-end", (d) => url(d.step === step ? "hl" : "ink"));
    heads
      .select("rect")
      .transition("hl")
      .duration(300)
      .attr("stroke", (d) => (d.id === STEP_ACTOR[step] ? C.orange : C.paper))
      .attr("stroke-width", (d) => (d.id === STEP_ACTOR[step] ? 5 : 2.5));
    panelTitle.text(TITLES[step]);
    code.selectAll("tspan").remove();
    PAYLOADS[step].forEach((line, i) =>
      code
        .append("tspan")
        .attr("x", 24)
        .attr("dy", i ? 16 : 0)
        .style("opacity", line.startsWith("//") ? 0.6 : 1)
        .text(line || " ")
    );
  }

  scrolly(document.querySelector("#session-scrolly"), { onStep: go });
}
