// Strange attractors as in Syntopia's StrangeAttractors (2018): the same systems, the same step sizes,
// and the same trick for a smooth tube frame (carry the previous normal along the flow, then orthogonalise).
export const SYSTEMS = {
  tsucs1: { dt: .02 / 100.1, f: (x, y, z) => [40 * (y - x) + .5 * x * z, 20 * y - x * z, .833 * z + x * y - .65 * x * x] },
  aizawa: { dt: .007, f: (x, y, z) => [(z - .7) * x - 3.5 * y, 3.5 * x + (z - .7) * y, .6 + .95 * z - z * z * z / 3 - (x * x + y * y) * (1 + .25 * z) + .1 * z * x * x * x] },
  halvorsen: { dt: .004, f: (x, y, z) => [-1.4 * x - 4 * y - 4 * z - y * y, -1.4 * y - 4 * z - 4 * x - z * z, -1.4 * z - 4 * x - 4 * y - x * x] },
};
const adv = (S, p, t) => { const d = S.f(p[0], p[1], p[2]); return [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t]; };
// Returns positions (n*3) centred and scaled to radius R, plus a unit normal per point.
export function trace(name, n, R) {
  const S = SYSTEMS[name], t = S.dt; let p = [0, 1, 1];
  for (let i = 0; i < 1000; i++) p = adv(S, p, t / 2);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let nx = 1, ny = 0, nz = 0;
  for (let i = 0; i < n; i++) {
    const o = p; p = adv(S, adv(S, p, t / 2), t / 2);
    let tx = p[0] - o[0], ty = p[1] - o[1], tz = p[2] - o[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    if (i) { const q = adv(S, [o[0] + nx * tl * 40, o[1] + ny * tl * 40, o[2] + nz * tl * 40], t); nx = q[0] - p[0]; ny = q[1] - p[1]; nz = q[2] - p[2]; }
    const d = nx * tx + ny * ty + nz * tz; nx -= d * tx; ny -= d * ty; nz -= d * tz; let l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) { nx = -ty; ny = tx; nz = 0; l = Math.hypot(nx, ny) || 1; nz = tx === 0 && ty === 0 ? 1 : 0; l = Math.hypot(nx, ny, nz); }
    nx /= l; ny /= l; nz /= l; P.set(p, i * 3); N[i * 3] = nx; N[i * 3 + 1] = ny; N[i * 3 + 2] = nz;
  }
  let cx = 0, cy = 0, cz = 0; for (let i = 0; i < n; i++) { cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2]; } cx /= n; cy /= n; cz /= n;
  let r = 0; for (let i = 0; i < n; i++) { P[i * 3] -= cx; P[i * 3 + 1] -= cy; P[i * 3 + 2] -= cz; r = Math.max(r, Math.hypot(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); }
  for (let i = 0; i < n * 3; i++) P[i] *= R / r; return { P, N };
}
