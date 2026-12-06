// Tiny isometric helpers for the stack figures. A slab is a diamond top face
// (centre cx,cy; half-width a; half-height b) with a dark front edge of
// thickness t. Points on the top face are addressed by (u, v) in [0,1]²:
// u runs from the back corner towards the right corner, v towards the left.

export function slabGeom(cx, cy, a, b, t) {
  const T = [cx, cy - b];
  const R = [cx + a, cy];
  const B = [cx, cy + b];
  const L = [cx - a, cy];
  const top = `M${T}L${R}L${B}L${L}Z`;
  const side = `M${L[0]},${L[1]}V${L[1] + t}L${B[0]},${B[1] + t}L${R[0]},${R[1] + t}V${R[1]}L${B[0]},${B[1]}Z`;
  const at = (u, v) => [T[0] + u * (R[0] - T[0]) + v * (L[0] - T[0]), T[1] + u * (R[1] - T[1]) + v * (L[1] - T[1])];
  const tile = (u, v, du, dv) => `M${at(u, v)}L${at(u + du, v)}L${at(u + du, v + dv)}L${at(u, v + dv)}Z`;
  return { T, R, B, L, top, side, at, tile };
}
