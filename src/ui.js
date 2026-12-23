import { prose } from './util.js';
import * as THREE from 'three';
import { PROJECTS } from './projects.js';
import { ABOUT } from './about.js';
const ICONS = {
  github: '<path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>',
  app: '<rect x="3" y="4.5" width="18" height="14" rx="2"/><path d="M3 8.5h18"/><path d="M10 12l4 2.2-4 2.2z" fill="currentColor"/>',
  blog: '<path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M14.5 3.5V7.5h4M9 11.5h6.5M9 14.5h6.5M9 17.5h4"/>',
  site: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.8 2.6 14.2 0 17M12 3.5c-2.6 2.8-2.6 14.2 0 17"/>',
  wiki: '<circle cx="12" cy="12" r="8.5"/><path d="M7 9l2.4 6.5L12 9.5l2.6 6L17 9"/>',
};
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
export class UI {
  constructor(h) {
    this.h = h; const r = this.root = document.getElementById('ui');
    this.name = el('button', 'name', 'Hvidtfeldts.net'); this.name.setAttribute('aria-label', 'Hvidtfeldts.net, return to the clearing'); this.name.onclick = () => h.home();
    const nav = this.nav = el('nav', 'index'); nav.setAttribute('aria-label', 'Works'); this.toggle = el('button', 'toggle', 'Works'); this.toggle.setAttribute('aria-expanded', 'false'); this.toggle.onclick = () => this.list(!nav.classList.contains('open'));
    const ol = el('ul'), ab = el('li', 'first'); this.ab = el('button', '', 'About'); this.ab.onclick = () => { this.list(false); h.about(); }; ab.append(this.ab); ol.append(ab); this.items = PROJECTS.map((p, i) => { const li = el('li'), b = el('button', '', p.title); if (p.year) b.append(' ', el('span', 'year', String(p.year))); b.onpointerenter = (e) => e.pointerType === 'mouse' && h.hover(i); b.onpointerleave = () => h.hover(-1); b.onfocus = () => b.matches(':focus-visible') && h.hover(i); b.onblur = () => h.hover(-1); b.onclick = () => { this.list(false); h.select(i); }; li.append(b); li.dataset.group = p.group; return b; });
    for (const g of ['Projects', 'Explorations', 'Extras']) { const h = el('li', 'group', g); h.setAttribute('aria-hidden', 'true'); ol.append(h); const ORDER = ['structure-synth', 'fragmentarium', 'polytopes', 'attractors', 'mandelbulb', 'quaternion-julia', 'platonic-solids', 'kifs', 'pseudo-kleinian', 'knots', 'reaction-diffusion', 'physarum'], o = (i) => (ORDER.indexOf(PROJECTS[i].id) + 1 || 99); this.items.map((b, i) => i).filter(i => PROJECTS[i].group === g).sort((x, y) => o(x) - o(y)).forEach(i => ol.append(this.items[i].parentNode)); } // the menu is grouped; the works keep their own order and spheres
    nav.append(this.toggle, ol);
    const w = this.panel = el('section', 'panel'); w.hidden = true; w.tabIndex = -1; this.title = el('h1'); this.intro = el('p', 'intro'); this.text = el('p', 'text'); this.text.setAttribute('aria-live', 'polite'); this.chap = el('div', 'player'); this.cname = el('p', 'cname'); this.hint = el('p', 'hint'); this.badges = el('div', 'badges'); this.gal = el('button', 'galbtn'); this.gal.hidden = true; this.gal.onclick = () => h.gallery(true);
    this.pic = el('button', 'pic', 'See the picture'); this.pic.hidden = true; this.pic.onclick = () => this.pic.dataset.id && h.picture(this.pic.dataset.id);
    this.badges.append(this.gal); this.playing = true; this.prog = 0; this.k = 0; this.n = 0;
    this.more = el('button', 'more', 'Read more'); this.more.onclick = () => this.unfold(!w.classList.contains('open')); // a long introduction is folded where there is little room, see the style sheet
    const row = el('div', 'crow'); row.setAttribute('aria-live', 'polite'); row.append(this.cname, this.pic);
    w.append(this.title, this.intro, this.more, this.chap, row, this.text, this.badges, this.hint);
    let last = performance.now(); const run = (now) => { this.tick(Math.min(.5, (now - last) / 1000)); last = now; requestAnimationFrame(run); }; requestAnimationFrame(run);
    this.live = el('button', 'live', 'Back to the live view'); this.live.onclick = () => h.gallery(false);
    this.back = el('button', 'back', 'Return to the clearing'); this.back.hidden = true; this.back.onclick = () => h.home();
    // restart the opening, and fullscreen (left out where the browser has none, as on iPhone)
    const icon = (label, path) => { const b = el('button', 'tool'); b.setAttribute('aria-label', label); b.title = label; b.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`; return b; };
    const tools = el('div', 'tools'), again = icon('Restart', '<path d="M5.5 8.5A8 8 0 1 1 4 13"/><path d="M5 3.5v5h5"/>'), full = icon('Fullscreen', '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>');
    full.onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
    // sound: a speaker, with waves when on and a cross when off
    const snd = this.sound = icon('Sound', '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><g class="on"><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/><path d="M18 6.5a7.8 7.8 0 0 1 0 11"/></g><g class="off"><path d="M16 10l4 4M20 10l-4 4"/></g>');
    snd.classList.add('sound'); snd.setAttribute('aria-pressed', 'false'); snd.onclick = async () => { const on = await h.sound(); snd.setAttribute('aria-pressed', on); };
    again.onclick = () => h.restart();
    tools.append(again); if (document.documentElement.requestFullscreen) tools.append(full); tools.append(snd);
    // the text in the pool is a picture; the same words, for screen readers and the keyboard
    const s = this.words = el('section', 'words'); s.hidden = true; s.tabIndex = -1; s.setAttribute('aria-label', 'About'); s.append(el('h1', '', ABOUT.title), el('p', '', ABOUT.motto)); const line = (rs) => { const p = el('p'); for (const [t, u] of rs) { if (u) { const a = el('a', '', t); a.href = u; a.target = '_blank'; a.rel = 'noopener'; p.append(a); } else p.append(t); } return p; };
    s.append(...ABOUT.text.map(t => line(t)), el('p', '', ABOUT.contact));
    r.append(this.name, tools, nav, s, w, this.back, this.live);
  }
  about(on) { on ? this.ab.setAttribute('aria-current', 'page') : this.ab.removeAttribute('aria-current'); this.words.hidden = !on; if (on) this.words.focus({ preventScroll: true }); }
  list(o) { this.nav.classList.toggle('open', o); this.toggle.setAttribute('aria-expanded', o); }
  mark(i, cls = 'lit') { this.items.forEach((b, k) => b.classList.toggle(cls, k === i)); }
  current(i) { this.items.forEach((b, k) => k === i ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); }
  open(i) {
    const p = PROJECTS[i]; this.title.textContent = p.title; if (p.year) this.title.append(' ', el('span', 'year', String(p.year))); prose(this.intro, p.intro); const long = this.intro.textContent.length > 260; this.panel.classList.toggle('long', long); this.unfold(false); this.hint.textContent = matchMedia('(pointer: coarse)').matches ? p.hint.replace('Scroll', 'Pinch').replace('Click', 'Tap').replace('Draw with the pointer', 'Draw with a finger').replace('Move the pointer', 'Drag') : p.hint; this.badges.querySelectorAll('.lnk').forEach(a => a.remove()); for (const [kind, label, sub, url] of p.links || []) { const a = el('a', 'galbtn lnk'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.innerHTML = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[kind]}</svg>`; a.append(el('span', '', label), el('span', 'n', sub)); this.badges.append(a); }
    this.player(p); this.panel.hidden = this.back.hidden = false; this.chapter(i, 0); requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('inside'))); this.panel.focus({ preventScroll: true });
  }
  chapter(i, k) { this.k = k; this.prog = 0; this.dots?.forEach((b, n) => { b.classList.toggle('done', n <= k); b.classList.toggle('cur', n === k); b.setAttribute('aria-current', n === k ? 'step' : 'false'); }); this.cname.textContent = this.n > 1 ? PROJECTS[i].chapters[k][0] : ''; this.cname.hidden = this.n < 2; this.fill(); this.text.textContent = PROJECTS[i].chapters[k][1]; this.text.hidden = !PROJECTS[i].chapters[k][1]; const ph = PROJECTS[i].chapters[k][2]; this.pic.hidden = !ph; this.pic.dataset.id = ph || ''; }
  gallery(n) { this.gal.hidden = !n; this.gal.innerHTML = n ? `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="8" height="12" rx="1"/><rect x="13" y="4" width="8" height="16" rx="1"/></svg><span>Gallery</span><span class="n">${n} pictures</span>` : ''; }
  // the variations as a row of bullets that plays itself; hover a bullet for its name, click to go there
  player(p) {
    this.stay = p.chapters.map((c, k) => p.stay?.[k] || 14); /* seconds on each step */ const n = this.n = p.chapters.length, ic = (label, path) => { const b = el('button', 'pbtn'); b.setAttribute('aria-label', label); b.title = label; b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`; return b; };
    this.chap.hidden = n < 2; if (n < 2) { this.chap.replaceChildren(); this.dots = []; return; }
    this.playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pp = this.pp = ic('Pause', ''), track = el('div', 'track'), line = this.line = el('span', 'fillline'), again = ic('Start over', '<path d="M5.5 8.5A8 8 0 1 1 4 13"/><path d="M5 3.5v5h5"/>');
    this.dots = p.chapters.map(([name], k) => { const b = el('button', 'dot'); b.setAttribute('aria-label', name); b.append(el('span', 'tip', name)); b.onclick = () => this.h.chapter(k); return b; });
    track.append(line, ...this.dots); pp.onclick = () => this.setPlay(!this.playing); again.onclick = () => { this.h.chapter(0); this.setPlay(true); };
    this.chap.replaceChildren(pp, track, again); this.setPlay(this.playing);
  }
  setPlay(on) { this.playing = on; if (!this.pp) return; this.pp.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">${on ? '<path d="M8.5 5v14M15.5 5v14"/>' : '<path d="M7.5 5.5v13l11-6.5z" fill="currentColor" stroke-linejoin="round"/>'}</svg>`; this.pp.setAttribute('aria-label', on ? 'Pause' : 'Play'); this.pp.title = on ? 'Pause' : 'Play'; }
  fill() { if (this.line && this.n > 1) this.line.style.setProperty('--f', Math.min(1, (this.k + (this.k < this.n - 1 ? this.prog : 0)) / (this.n - 1))); }
  tick(dt) {
    if (this.n < 2 || !this.playing || this.panel.hidden || !document.body.classList.contains('inside') || document.body.classList.contains('gallery') || document.hidden) return;
    this.prog += dt / this.stay[this.k]; if (this.prog >= 1) this.h.chapter((this.k + 1) % this.n); else this.fill();
  }
  unfold(on) { this.panel.classList.toggle('open', on); this.more.textContent = on ? 'Show less' : 'Read more'; this.more.setAttribute('aria-expanded', on); }
  close() { document.body.classList.remove('inside'); clearTimeout(this.ct); this.ct = setTimeout(() => { if (!document.body.classList.contains('inside')) this.panel.hidden = this.back.hidden = true; }, 700); }
}
// the lettering that lies under the water
// Typefaces for the names written under the water; F steps through them and the choice is remembered.
export const FONTS = [
  ['Cormorant Garamond', 'italic 300', .02], ['Cinzel', '400', .14], ['Italiana', '400', .08], ['Marcellus', '400', .07],
  ['Bodoni Moda', 'italic 400', .01], ['Playfair Display', 'italic 400', .01], ['Forum', '400', .05],
];
export class WaterText {
  constructor() { const c = this.c = document.createElement('canvas'); c.width = 2048; c.height = 512; this.x = c.getContext('2d'); this.t = new THREE.CanvasTexture(c); this.t.anisotropy = 8; this.want = ''; this.cur = ''; this.a = 0; this.level = 1; this.fi = Math.max(0, FONTS.findIndex(f => f[0] === localStorage.getItem('waterFont'))); this.ready(); this.draw(''); }
  get font() { return FONTS[this.fi][0]; }
  ready() { const [n, w] = FONTS[this.fi]; return document.fonts.load(`${w} 200px "${n}"`).then(() => { this.cur = null; }).catch(() => {}); }
  cycle() { this.fi = (this.fi + 1) % FONTS.length; try { localStorage.setItem('waterFont', this.font); } catch { } this.ready(); this.cur = null; return this.font; }
  draw(s) { const x = this.x, [n, w, ls] = FONTS[this.fi]; x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 512); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = 420; const set = () => { x.font = `${w} ${f}px "${n}"`; if ('letterSpacing' in x) x.letterSpacing = `${f * ls}px`; }; set(); while (x.measureText(s).width > 1900) { f -= 8; set(); } x.fillText(s, 1024, 262); this.t.needsUpdate = true; this.cur = s; }
  update(dt) { if (this.want !== this.cur) { this.a -= dt * 1.9; if (this.a <= 0) { this.a = 0; this.draw(this.want); } } else if (this.cur) this.a = Math.min(1, this.a + dt * .65); } // out in half a second, in over a second and a half
}
