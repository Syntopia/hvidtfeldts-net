// The frame pacing monitor behind the fps readout: one bar for every frame drawn, and what the last few seconds amount to.
const N = 300, W = 320, H = 116, TOP = 50; // frames kept, graph size, milliseconds at the top of the graph
const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s) e.textContent = s; return e; };

export class Pacing {
  constructor() {
    this.gap = new Float32Array(N); this.cpu = new Float32Array(N); this.goal = new Float32Array(N); this.mark = new Array(N).fill(null); this.i = 0; this.n = 0; this.q = null; this.R = 1000 / 60; this.hold = 1; this.on = this.still = false; this.textAt = 0;
    const p = this.panel = el('section', 'pace'); p.hidden = true; p.setAttribute('aria-label', 'Frame pacing');
    const head = el('header', '', 'Frame pacing'); this.pause = el('button', '', 'Pause'); const x = el('button', '', 'Close'); this.close = x; head.append(this.pause, x);
    this.pause.onclick = () => { this.still = !this.still; this.pause.textContent = this.still ? 'Resume' : 'Pause'; if (!this.still) this.clear(); };
    const c = this.c = el('canvas'), k = Math.min(2, devicePixelRatio || 1); c.width = W * k; c.height = H * k; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Time between frames, newest to the right'); this.g = c.getContext('2d'); this.g.scale(k, k);
    const key = el('p', 'key'); for (const [t, s] of [['ok', 'on time'], ['late', 'late'], ['early', 'early'], ['cpu', 'script time']]) key.append(el('i', t), s);
    const dl = el('dl'); this.v = {}; for (const [id, name, tip] of [['fps', 'Average', 'Frames a second over the graph'], ['goal', 'Aim', 'What the site is holding each frame for'], ['mid', 'Median'], ['p95', '95 % within'], ['max', 'Longest'], ['jit', 'Unevenness', 'Average change from one frame to the next; 0 is perfectly even'], ['late', 'Late frames', 'Frames shown at least one screen refresh later than aimed for'], ['cpu', 'Script', 'JavaScript time per frame: median / longest. Work on the graphics chip is not included'], ['held', 'Held for', 'Share of frames shown for 1, 2, 3… screen refreshes'], ['size', 'Picture']]) { const d = el('div'); if (tip) d.title = tip; d.append(el('dt', '', name), this.v[id] = el('dd', '', '–')); dl.append(d); }
    p.append(head, c, key, dl); document.body.append(p);
  }
  clear() { this.i = this.n = 0; this.mark.fill(null); }
  // called for every frame drawn, also while closed, so that the graph has a past to show when it opens
  add(gap, cpu, R, hold, q) {
    if (this.still) return; if (gap > 1000) { this.clear(); return; } // the page was hidden
    const i = this.i; this.gap[i] = gap; this.cpu[i] = cpu; this.goal[i] = R * hold; this.mark[i] = this.q !== null && q !== this.q ? q : null; this.q = q; this.R = R; this.hold = hold; this.i = (i + 1) % N; this.n = Math.min(N, this.n + 1);
  }
  show(on) { this.on = on; this.panel.hidden = !on; document.body.classList.toggle('pacing', on); this.textAt = 0; if (!on && this.still) this.pause.onclick(); }
  update(now, size) { if (!this.on || this.still || this.n < 2) return; this.draw(); if (now - this.textAt > 400) { this.textAt = now; this.stats(size); } }
  draw() {
    const g = this.g, y = (ms) => H - Math.min(ms, TOP) / TOP * (H - 12), w = W / N, first = this.i - this.n + N; g.clearRect(0, 0, W, H); g.font = '9px ui-monospace, Menlo, monospace'; g.textBaseline = 'bottom';
    const step = Math.max(1, Math.round(8 / this.R)); // a line for every refresh of the screen
    for (let k = step; k * this.R < TOP; k += step) { const Y = Math.round(y(k * this.R)) + .5; g.fillStyle = k === this.hold ? 'rgba(239,198,124,.6)' : 'rgba(220,232,228,.13)'; g.fillRect(0, Y, W, 1); }
    const bars = (col, test) => { g.fillStyle = col; for (let j = 0; j < this.n; j++) { const i = (first + j) % N, d = this.gap[i]; if (test(d - this.goal[i])) { const Y = y(d); g.fillRect((N - this.n + j) * w, Y, w * .82, H - Y); } } }, half = this.R * .5;
    bars('rgba(126,190,186,.72)', d => Math.abs(d) <= half); bars('#ff8a6a', d => d > half); bars('#8fb4ff', d => d < -half);
    g.strokeStyle = '#f6e3b8'; g.lineWidth = 1; g.beginPath(); for (let j = 0; j < this.n; j++) { const X = (N - this.n + j + .5) * w, Y = y(this.cpu[(first + j) % N]); j ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke();
    for (let j = 0; j < this.n; j++) { const m = this.mark[(first + j) % N]; if (m == null) continue; const X = (N - this.n + j) * w; g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(X, 0, 1, H); g.textAlign = X > W - 60 ? 'right' : 'left'; g.fillText(m, X + (X > W - 60 ? -3 : 3), 10); } // where the picture's quality changed
    const Y = y(this.hold * this.R); g.textAlign = 'left'; g.fillStyle = 'rgba(5,13,15,.85)'; g.fillRect(0, Y - 13, 46, 12); g.fillStyle = 'rgb(239,198,124)'; g.fillText(`${(this.hold * this.R).toFixed(1)} ms`, 3, Y - 2);
  }
  stats(size) {
    const first = this.i - this.n + N, G = [], C = []; let sum = 0, jit = 0, late = 0; const held = {};
    for (let j = 0; j < this.n; j++) { const i = (first + j) % N, d = this.gap[i]; G.push(d); C.push(this.cpu[i]); sum += d; if (j) jit += Math.abs(d - G[j - 1]); if (d - this.goal[i] > this.R * .5) late++; const h = Math.max(1, Math.round(d / this.R)); held[h] = (held[h] || 0) + 1; }
    const s = [...G].sort((a, b) => a - b), c = C.sort((a, b) => a - b), at = (a, f) => a[Math.min(a.length - 1, a.length * f | 0)], ms = (v) => `${v.toFixed(1)} ms`, v = this.v, hz = 1000 / this.R;
    v.fps.textContent = `${(1000 * this.n / sum).toFixed(1)} fps`; v.goal.textContent = `${(hz / this.hold).toFixed(0)} fps on ${hz.toFixed(0)} Hz`; v.mid.textContent = ms(at(s, .5)); v.p95.textContent = ms(at(s, .95)); v.max.textContent = ms(s.at(-1)); v.jit.textContent = ms(jit / (this.n - 1));
    v.late.textContent = `${late} of ${this.n}`; v.late.classList.toggle('bad', late > this.n * .05); v.cpu.textContent = `${at(c, .5).toFixed(1)} / ${c.at(-1).toFixed(1)} ms`; v.held.textContent = Object.entries(held).sort((a, b) => b[1] - a[1]).slice(0, 3).sort((a, b) => a[0] - b[0]).map(([k, n]) => `${k}× ${n / this.n < .01 ? '<1' : Math.round(n / this.n * 100)}%`).join('  '); v.size.textContent = size;
  }
}
