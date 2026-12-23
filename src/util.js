import * as THREE from 'three';
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// slow-fast-slow with a long tail, like something heavy on good bearings
export const ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
tri.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 10);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export class Pass {
  constructor(fragmentShader, uniforms = {}, opts = {}) {
    this.material = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader, uniforms, depthTest: false, depthWrite: false, ...opts });
    this.u = this.material.uniforms;
    this.mesh = new THREE.Mesh(tri, this.material); this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh);
  }
  render(r, target) { r.setRenderTarget(target || null); r.render(this.scene, cam); }
}
export const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });

// text with [links](https://…) and blank lines between paragraphs, set into a node
export function prose(node, text) {
  node.replaceChildren(...text.split(/\n\s*\n/).map((t) => {
    const s = document.createElement('span'); s.className = 'para';
    t.split(/(\[[^\]]+\]\(https?:[^)\s]+\))/).forEach((x) => { const m = /^\[(.+)\]\((.+)\)$/.exec(x); if (!m) return s.append(x); const a = document.createElement('a'); a.href = m[2]; a.target = '_blank'; a.rel = 'noopener'; a.textContent = m[1]; s.append(a); });
    return s;
  }));
}
