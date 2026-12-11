// Low-rank factorisation: W ≈ U·V with a rank slider.
// W is an illustrative 24 × 24 matrix (two smooth blobs, a diagonal ridge and a
// little noise). Its SVD is computed here (Jacobi on WᵀW); truncating to rank r
// gives the best rank-r approximation, whose relative error is exactly the
// energy of the dropped singular values. Parameters go from d·k to r(d + k).
import { d3, svgIn, C, slider, button, rng } from "../shared/js/viz.js";
import { divergingFill, normalFrom } from "./util.js";

const N = 24;
const CS = 9;

/** Eigen-decomposition of a symmetric matrix by cyclic Jacobi rotations. */
function jacobiEigen(A) {
  const n = A.length;
  const a = A.map((r) => r.slice());
  const V = d3.range(n).map((i) => d3.range(n).map((j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p][q] * a[p][q];
    if (off < 1e-20) break;
    for (let p = 0; p < n; p++)
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p][q]) < 1e-15) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = a[k][p];
          const akq = a[k][q];
          a[k][p] = c * akp - s * akq;
          a[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = a[p][k];
          const aqk = a[q][k];
          a[p][k] = c * apk - s * aqk;
          a[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = V[k][p];
          const vkq = V[k][q];
          V[k][p] = c * vkp - s * vkq;
          V[k][q] = s * vkp + c * vkq;
        }
      }
  }
  return { values: d3.range(n).map((i) => a[i][i]), vectors: V };
}

function buildMatrix() {
  const rand = rng(17);
  const normal = normalFrom(rand);
  // rotated, elongated Gaussian blobs: not separable, so they need several ranks
  const g = (x, y, cx, cy, sx, sy, rot) => {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const u = c * (x - cx) + s * (y - cy);
    const v = -s * (x - cx) + c * (y - cy);
    return Math.exp(-(u * u) / (2 * sx * sx) - (v * v) / (2 * sy * sy));
  };
  return d3.range(N).map((i) =>
    d3.range(N).map((j) => {
      const x = j / (N - 1);
      const y = i / (N - 1);
      return (
        1.0 * g(x, y, 0.3, 0.3, 0.22, 0.07, Math.PI / 4) -
        0.9 * g(x, y, 0.72, 0.7, 0.13, 0.13, 0) +
        0.7 * g(x, y, 0.78, 0.2, 0.06, 0.16, -0.5) -
        0.5 * g(x, y, 0.22, 0.8, 0.14, 0.05, -0.9) +
        0.03 * normal()
      );
    })
  );
}

function svd(Wm) {
  const n = Wm.length;
  const WtW = d3.range(n).map((i) => d3.range(n).map((j) => d3.sum(d3.range(n), (k) => Wm[k][i] * Wm[k][j])));
  const { values, vectors } = jacobiEigen(WtW);
  const order = d3.range(n).sort((a, b) => values[b] - values[a]);
  const sig = order.map((i) => Math.sqrt(Math.max(0, values[i])));
  const Vt = order.map((i) => d3.range(n).map((k) => vectors[k][i])); // rows = right singular vectors
  const U = order.map((i, idx) => d3.range(n).map((row) => (sig[idx] > 1e-12 ? d3.sum(d3.range(n), (k) => Wm[row][k] * vectors[k][i]) / sig[idx] : 0))); // U[idx] = column idx
  return { sig, U, Vt };
}

export function mountLowRank() {
  const W = 1100;
  const H = 510;
  const svg = svgIn("#cmp-lowrank", W, H, { label: "A matrix approximated by the product of two thin matrices, with parameter count and error by rank" });
  const Wm = buildMatrix();
  const { sig, U, Vt } = svd(Wm);
  const vmax = d3.max(Wm.flat(), Math.abs);
  const energy = d3.sum(sig, (s) => s * s);

  const top = 58;
  const side = N * CS;

  /* ---- original ---- */
  const ox = 40;
  svg.append("text").attr("class", "viz-label").attr("x", ox).attr("y", top - 14).text("W · original");
  svg
    .append("g")
    .selectAll("rect")
    .data(Wm.flat())
    .join("rect")
    .attr("x", (d, i) => ox + (i % N) * CS)
    .attr("y", (d, i) => top + Math.floor(i / N) * CS)
    .attr("width", CS)
    .attr("height", CS)
    .attr("fill", (d) => divergingFill(d, vmax));
  svg.append("rect").attr("x", ox).attr("y", top).attr("width", side).attr("height", side).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
  svg.append("text").attr("class", "viz-mono").attr("x", ox).attr("y", top + side + 20).style("font-size", "12px").text(`${N} × ${N} = ${N * N} numbers`);
  svg.append("text").attr("x", 285).attr("y", top + side / 2 + 10).attr("text-anchor", "middle").style("font", "900 30px var(--font-heavy)").style("fill", C.ink).text("≈");

  /* ---- U · V ---- */
  const ux = 316;
  const uG = svg.append("g");
  const vG = svg.append("g");
  const uFrame = svg.append("rect").attr("x", ux).attr("y", top).attr("height", side).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
  const vFrame = svg.append("rect").attr("y", top).attr("width", side).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
  const uLab = svg.append("text").attr("class", "viz-label").attr("x", ux).attr("y", top - 14).text("U");
  const uSub = svg.append("text").attr("class", "viz-mono").attr("x", ux).attr("y", top + side + 20).style("font-size", "12px");
  const vLab = svg.append("text").attr("class", "viz-label").attr("y", top - 14).text("V");
  const vSub = svg.append("text").attr("class", "viz-mono").style("font-size", "12px");

  /* ---- approximation ---- */
  const ax = 836;
  svg.append("text").attr("x", ax - 34).attr("y", top + side / 2 + 10).attr("text-anchor", "middle").style("font", "900 30px var(--font-heavy)").style("fill", C.ink).text("=");
  const aTitle = svg.append("text").attr("class", "viz-label").attr("x", ax).attr("y", top - 14);
  const aCells = svg
    .append("g")
    .selectAll("rect")
    .data(d3.range(N * N))
    .join("rect")
    .attr("x", (i) => ax + (i % N) * CS)
    .attr("y", (i) => top + Math.floor(i / N) * CS)
    .attr("width", CS)
    .attr("height", CS);
  svg.append("rect").attr("x", ax).attr("y", top).attr("width", side).attr("height", side).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 2.5);
  const aSub = svg.append("text").attr("class", "viz-mono").attr("x", ax).attr("y", top + side + 20).style("font-size", "12px");

  /* ---- spectrum ---- */
  const by0 = 470;
  const by1 = 360;
  const sx = d3.scaleBand().domain(d3.range(N)).range([40, 400]).padding(0.18);
  const sy = d3.scaleLinear().domain([0, sig[0]]).range([by0, by1]);
  svg.append("text").attr("class", "viz-label").attr("x", 40).attr("y", 330).text("singular values");
  svg.append("text").attr("class", "viz-text").attr("x", 40).attr("y", 346).style("font-size", "12px").text("σᵢ in orange are kept; grey ones are dropped (the error)");
  const sBars = svg
    .append("g")
    .selectAll("rect")
    .data(sig)
    .join("rect")
    .attr("x", (d, i) => sx(i))
    .attr("width", sx.bandwidth())
    .attr("y", (d) => sy(d))
    .attr("height", (d) => by0 - sy(d))
    .attr("stroke", C.ink)
    .attr("stroke-width", 1.2);
  svg.append("line").attr("x1", 40).attr("x2", 400).attr("y1", by0).attr("y2", by0).attr("stroke", C.ink).attr("stroke-width", 2);
  svg.append("text").attr("class", "viz-text").attr("x", 400).attr("y", by0 + 16).attr("text-anchor", "end").style("font-size", "11px").text("i = 1 … 24");

  /* ---- trade-off chart ---- */
  const tx0 = 520;
  const tx1 = 1060;
  const tx = d3.scaleLinear().domain([1, N]).range([tx0, tx1]);
  const ty = d3.scaleLinear().domain([0, 1.05]).range([by0, by1]);
  const errAt = (r) => Math.sqrt(d3.sum(sig.slice(r), (s) => s * s) / energy);
  const parAt = (r) => (r * 2 * N) / (N * N);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${by0})`).call(d3.axisBottom(tx).tickValues([1, 4, 8, 12, 16, 20, 24]));
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(${tx0},0)`)
    .call(d3.axisLeft(ty).tickValues([0, 0.25, 0.5, 0.75, 1]).tickFormat((v) => `${v * 100}%`));
  // r > 12: the factorised form is bigger than W
  const be = (N * N) / (2 * N);
  svg.append("rect").attr("x", tx(be)).attr("y", by1).attr("width", tx1 - tx(be)).attr("height", by0 - by1).attr("fill", C.salmon).attr("fill-opacity", 0.25);
  svg.append("text").attr("class", "viz-text").attr("x", (tx(be) + tx1) / 2).attr("y", by1 + 30).attr("text-anchor", "middle").style("font-size", "11.5px").style("font-weight", 700).style("fill", C.rose).text("bigger than W");
  svg.append("defs").append("clipPath").attr("id", "cmp-lr-clip").append("rect").attr("x", tx0).attr("y", by1).attr("width", tx1 - tx0 + 4).attr("height", by0 - by1);
  svg.append("line").attr("x1", tx0).attr("x2", tx1).attr("y1", ty(1)).attr("y2", ty(1)).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-dasharray", "5 4");
  svg.append("text").attr("class", "viz-text halo").attr("x", tx1).attr("y", ty(1) - 6).attr("text-anchor", "end").style("font-size", "11px").style("font-weight", 700).text("size of W");
  const rr = d3.range(1, N + 1);
  svg.append("path").attr("d", d3.line()(rr.map((r) => [tx(r), ty(parAt(r))]))).attr("fill", "none").attr("stroke", C.orange).attr("stroke-width", 3).attr("clip-path", "url(#cmp-lr-clip)");
  svg.append("path").attr("d", d3.line()(rr.map((r) => [tx(r), ty(errAt(r))]))).attr("fill", "none").attr("stroke", C.rose).attr("stroke-width", 3);
  svg.append("text").attr("class", "viz-label").attr("x", tx0).attr("y", 330).text("parameters vs error, by rank");
  const tRead = svg.append("text").attr("class", "viz-text").attr("x", tx0).attr("y", 346).style("font-size", "12px");
  const cursor = svg.append("line").attr("y1", by1 - 4).attr("y2", by0).attr("stroke", C.ink).attr("stroke-width", 1.5);
  const dotP = svg.append("circle").attr("r", 6).attr("fill", C.orange).attr("stroke", C.ink).attr("stroke-width", 2);
  const dotE = svg.append("circle").attr("r", 6).attr("fill", C.rose).attr("stroke", C.ink).attr("stroke-width", 2);
  // A wide halo so the curves never show through the gaps between words.
  const lP = svg.append("text").attr("class", "viz-mono halo").style("font-size", "11.5px").style("font-weight", 600).style("stroke-width", "8px");
  const lE = svg.append("text").attr("class", "viz-mono halo").style("font-size", "11.5px").style("font-weight", 600).style("stroke-width", "8px");

  let r = 3;
  function draw(dur = 400) {
    const s = Math.sqrt; // split σ evenly between U and V for display
    const uData = [];
    const vData = [];
    for (let row = 0; row < N; row++) for (let c = 0; c < r; c++) uData.push({ row, c, v: U[c][row] * s(sig[c]) });
    for (let c = 0; c < r; c++) for (let col = 0; col < N; col++) vData.push({ c, col, v: Vt[c][col] * s(sig[c]) });
    const umax = d3.max(uData, (d) => Math.abs(d.v)) || 1;
    const vmx = d3.max(vData, (d) => Math.abs(d.v)) || 1;
    const scale = Math.max(umax, vmx);
    uG.selectAll("rect")
      .data(uData)
      .join("rect")
      .attr("x", (d) => ux + d.c * CS)
      .attr("y", (d) => top + d.row * CS)
      .attr("width", CS)
      .attr("height", CS)
      .attr("fill", (d) => divergingFill(d.v, scale));
    const vx = ux + r * CS + 16;
    vG.selectAll("rect")
      .data(vData)
      .join("rect")
      .attr("x", (d) => vx + d.col * CS)
      .attr("y", (d) => top + d.c * CS)
      .attr("width", CS)
      .attr("height", CS)
      .attr("fill", (d) => divergingFill(d.v, scale));
    uFrame.attr("width", r * CS);
    vFrame.attr("x", vx).attr("height", r * CS);
    uLab.text("U");
    uSub.text(`${N} × ${r}`);
    vLab.attr("x", vx).text("V");
    vSub
      .attr("x", vx)
      .attr("y", top + r * CS + 20)
      .text(`${r} × ${N}`);

    // approximation
    const approx = d3.range(N * N).map((i) => {
      const row = Math.floor(i / N);
      const col = i % N;
      let v = 0;
      for (let c = 0; c < r; c++) v += sig[c] * U[c][row] * Vt[c][col];
      return v;
    });
    aCells.transition().duration(dur).attr("fill", (i) => divergingFill(approx[i], vmax));
    aTitle.text(`U·V · rank ${r}`);
    const params = r * 2 * N;
    const err = errAt(r);
    aSub.text(`${params} numbers · error ${(err * 100).toFixed(1)}%`);

    sBars.transition().duration(250).attr("fill", (d, i) => (i < r ? C.orange : C.stone));

    const P = parAt(r);
    const yP = ty(Math.min(1.05, P));
    const yE = ty(err);
    cursor.transition().duration(dur).attr("x1", tx(r)).attr("x2", tx(r));
    dotP.transition().duration(dur).attr("cx", tx(r)).attr("cy", yP).style("opacity", P > 1.05 ? 0 : 1);
    dotE.transition().duration(dur).attr("cx", tx(r)).attr("cy", yE);
    const right = tx(r) > tx1 - 170;
    [lP, lE].forEach((l) => l.attr("text-anchor", right ? "end" : "start"));
    const close = Math.abs(yE - yP) < 22;
    lP.text(P > 1.05 ? `params ${Math.round(P * 100)}% ↑` : `params ${Math.round(P * 100)}%`)
      .transition()
      .duration(dur)
      .attr("x", tx(r) + (right ? -12 : 12))
      .attr("y", P > 1.05 ? by1 + 14 : yP - 10)
      .style("fill", P > 1 ? C.rose : C.ink);
    lE.text(`error ${(err * 100).toFixed(1)}%`)
      .transition()
      .duration(dur)
      .attr("x", tx(r) + (right ? -12 : 12))
      .attr("y", !close ? yE - 10 : yE + 18 < by0 - 4 ? yE + 18 : Math.min(yP, yE) - 26);
    tRead.text(
      P > 1
        ? `r(d + k) = ${params} > d × k = ${N * N}: bigger than W, so factorising no longer saves anything`
        : `r(d + k) = ${r} × ${2 * N} = ${params} of ${N * N} numbers; the dropped σᵢ set the error`
    );
    tRead.style("fill", P > 1 ? C.rose : C.ink).style("font-weight", P > 1 ? 700 : 400);
  }

  const ctr = document.querySelector("#cmp-lowrank-controls");
  const sl = slider(ctr, {
    label: 'Rank <span class="var">r</span>',
    min: 1,
    max: N,
    value: r,
    format: (v) => `${v}`,
    onInput: (v) => {
      r = v;
      draw();
    },
  });
  button(
    ctr,
    "Break-even (r = 12)",
    () => {
      r = 12;
      sl.set(12);
      draw();
    },
    { small: true }
  );
  draw(0);
}
