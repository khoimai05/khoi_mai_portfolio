// ─── Journey: the career circuit ─────────────────────────────────────────────
// A night-race circuit where every corner is a role. The car drives corner to
// corner with a braking/acceleration profile; the camera follows like a
// broadcast feed and settles into a slow orbit at each corner.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildScenes } from './journey-scenes.js';
import { buildTrack } from './journey-track.js';
import { buildCar } from './journey-car.js';

// Loader: the circuit outline fills as the page gets ready
const loaderEl = document.getElementById('circuit-loading');
function setLoad(p, step) {
  loaderEl.style.setProperty('--p', p);
  if (step) document.getElementById('loader-step').textContent = step;
}
setLoad(0.18, 'Laying the track');

// ─── Data ────────────────────────────────────────────────────────────────────
// apex: index into TRACK_POINTS where the corner sits. The start is point 0.
const STOPS = [
  {
    num: 'S', code: 'PUR', short: 'Purdue', year: '', apex: 0, sector: 0,
    company: 'Purdue', role: 'CS & Data Science', meta: 'West Lafayette, IN',
    note: 'Lights out. Every lap starts here.', img: './assets/images/uni.jpg',
    cam: { dist: 19, up: 5.5, toward: 0.5, lookUp: 9 },   // the tower is tall: stand back
    scene: 'the Bell Tower on the infield, bells lit from within, and the Block P by the plaza'
  },
  {
    num: 'T1', code: 'OCB', short: 'OCB', year: '2024', apex: 2, sector: 1,
    company: 'OCB', about: 'Orient Commercial Bank', role: 'Data Scientist Intern', meta: 'May 2024 – Aug 2024 · Ho Chi Minh City, VN',
    note: 'pharmacy scoring model ranking <strong>35K+</strong> prospects across <strong>20+</strong> provinces',
    img: './assets/images/ocb-websosc-heroimg555.webp',
    scene: 'a bank data desk in Saigon: a wall of screens ranking pharmacy prospects by province, under the OCB tower'
  },
  {
    num: 'T2', code: 'ALG', short: 'Algoverse', year: '2025', apex: 4, sector: 1,
    company: 'Algoverse', role: 'LLM Research Fellow', meta: 'Jun 2025 – Aug 2025 · Palo Alto, CA (Remote)',
    note: 'vlm context bias - <strong>8%</strong> accuracy drop on OKVQA',
    img: './assets/images/algoverse.png',
    scene: 'a vision-language model mid-thought: the image breaks into patches, they rise through a transformer as attention arcs between layers, and the answer comes out the top. Remote, so it floats'
  },
  {
    num: 'T3', code: 'ANT', short: 'Antsomi', year: '2025', apex: 6, sector: 2,
    cam: { dist: 11, up: 15, toward: 0.85, lookUp: -3 },   // a low, wide market: look down into it over the fence
    company: 'Antsomi', about: 'Marketing Technology Company', role: 'Data Scientist Intern', meta: 'Jun 2025 – Aug 2025 · Ho Chi Minh City, VN',
    note: '<strong>89%</strong> accuracy prospect model on <strong>3M+</strong> interactions',
    img: './assets/images/antsomi_new.jpg',
    scene: 'a Saigon night market: every stall a channel, threads tie each shopper’s visits into one profile, and the likely buyers turn gold'
  },
  {
    num: 'T4', code: 'ZOT', short: 'Zotec', year: '2026', apex: 8, sector: 2,
    company: 'Zotec', about: 'Revenue Cycle Management', role: 'Data Scientist Intern', meta: 'Jun 2026 – Aug 2026 · Carmel, IN',
    note: '<strong>13</strong>-day ML retraining across <strong>120M+</strong> claims',
    img: './assets/images/zotec.png',
    scene: 'Carmel, the roundabout capital: claims ride up the model at the centre and come out paid, while 13 lamps count the retraining days'
  },
  {
    num: 'T5', code: 'UBR', short: 'Uber Freight', year: '2026', apex: 10, sector: 3,
    cam: { dist: 15, up: 12, toward: 0.8, lookUp: 0 },   // look down on the interchange, the Post Office in frame
    company: 'Uber Freight', about: 'Carrier Pricing', role: 'Applied Science Intern', meta: 'Sep 2026 – Dec 2026 · Chicago, IL',
    note: 'carrier pricing and optimization for the brokerage marketplace',
    img: './assets/images/uber chicago.jpg',
    scene: 'a truck stop on I-80 west of Chicago: rigs parked under amber marker lights, the sign posting lane rates per mile, a rig pulling out when a load books, and the ‘L’ rattling past on its trestle'
  },
  {
    num: 'T6', code: 'TSL', short: 'Tesla', year: '2027', apex: 12, sector: 3,
    cam: { dist: 7, up: 4.6, toward: 0.85, lookUp: 2.4 },   // low, so you look in under the canopy
    company: 'Tesla', role: 'MLE Intern', meta: 'Jan 2027 · Palo Alto, CA',
    note: 'charging data modeling team',
    img: './assets/images/tesla.avif',
    scene: 'a Supercharger at night: cars backed into the stalls under a solar canopy, ports glowing green while they charge, one pulling out as another reverses in, and a screen mapping live sessions as the evening peak rolls from east to west'
  }
];
const TURNS = STOPS.length - 1;
const LAST_DRIVEN = STOPS.findLastIndex(s => !s.upcoming);

// Broadcast track-map sector colours
const SECTOR_COLORS = { 0: 0xCFB991, 1: 0xff2d3d, 2: 0x2f7bff, 3: 0xffd21f };

// Circuit centerline (x, elevation, z). Closed loop; climbs through T2–T4.
const TRACK_POINTS = [
  [-20, 0, -45], [40, 0, -45], [64, 0.5, -34], [66, 2, -10], [46, 3.5, 6],
  [54, 6, 26], [72, 8, 46], [50, 8, 64], [12, 5.5, 58], [-12, 3, 38],
  [-34, 2, 52], [-62, 1, 42], [-72, 0.5, 10], [-62, 0, -28], [-46, 0, -45]
];

const W = 8;                 // track width
const RUNOFF = W / 2 + 3.2;  // barrier offset from centerline
const GROUND_Y = -0.2;
const UP = new THREE.Vector3(0, 1, 0);
const GOLD = 0xCFB991;
const BG = 0x04050a;
const HAZE = 0x0a0c15;       // horizon: the fog and the bottom of the sky meet here

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOBILE = window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;

// ─── Renderer, scene, post ───────────────────────────────────────────────────
const canvas = document.getElementById('circuit-canvas');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  showNoWebGL();
  throw e;
}
// Starting resolution; adaptive quality below lowers it if the GPU can't keep up
const quality = { pr: Math.min(window.devicePixelRatio, MOBILE ? 1.75 : 2), min: 0.75, acc: 0, n: 0, since: 0, bloomOff: false };
renderer.setPixelRatio(quality.pr);
// If the browser drops the GPU context (another heavy tab, a driver reset), the canvas
// goes black and stays black. Reload once to get it back; never loop.
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  const last = +sessionStorage.getItem('circuitReloadAt') || 0;
  if (Date.now() - last < 20000) return;
  sessionStorage.setItem('circuitReloadAt', String(Date.now()));
  setTimeout(() => location.reload(), 600);
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
renderer.shadowMap.enabled = !MOBILE;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
scene.fog = new THREE.FogExp2(HAZE, 0.0036);

// Night sky: deep navy overhead, a warm band of city glow on the horizon, stars.
// In light mode the same sky turns to golden hour, with a low sun (see timeOfDay below).
const SUN_DIR = new THREE.Vector3(-0.78, 0.1, -0.62).normalize();
const MOON_DIR = new THREE.Vector3(0.925, 0.375, 0.062).normalize();   // up and to the left from the start line
let skyMat, starMat, cityMat, cityFarMat;   // kept for timeOfDay
let skylineTick = () => {};
{
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1300, 48, 24), skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      zenith: { value: new THREE.Color(0x020309) }, horizon: { value: new THREE.Color(HAZE) }, glow: { value: new THREE.Color(0x3a2418) },
      sunDir: { value: SUN_DIR }, sunCol: { value: new THREE.Color(0xffb46a) }, sunAmt: { value: 0 },
      moonDir: { value: MOON_DIR }, moonAmt: { value: 1 },
      cloudLit: { value: new THREE.Color(0x4a3a36) }, cloudDark: { value: new THREE.Color(0x05060a) }, cloudAmt: { value: 1 },
      uTime: { value: 0 }
    },
    vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 zenith; uniform vec3 horizon; uniform vec3 glow; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunAmt;
      uniform vec3 moonDir; uniform float moonAmt; uniform vec3 cloudLit; uniform vec3 cloudDark; uniform float cloudAmt; uniform float uTime;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }
      void main() {
        float h = max(vDir.y, 0.0);
        vec3 c = mix(horizon, zenith, pow(h, 0.45));
        c += glow * exp(-h * 14.0) * 0.55;          // sodium-orange light pollution, or the dusk band
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        c += sunCol * sunAmt * (pow(s, 900.0) * 9.0 + pow(s, 40.0) * 0.7 + pow(s, 5.0) * 0.22);   // disc, glare, the warm side of the sky
        // the moon: a soft disc with faint maria, and a halo in the haze
        vec3 d = normalize(vDir);
        float m = dot(d, moonDir);
        float disc = smoothstep(0.99965, 0.99978, m);
        vec3 mt = cross(moonDir, vec3(0.0, 1.0, 0.0));
        vec2 mp = vec2(dot(d - moonDir, normalize(mt)), dot(d - moonDir, normalize(cross(mt, moonDir)))) * 900.0;
        float maria = smoothstep(0.45, 0.8, fbm(mp * 0.9 + 3.0)) * 0.28;
        vec3 moon = vec3(1.0, 0.97, 0.9) * disc * (2.6 - maria * 4.0);
        float halo = pow(max(m, 0.0), 260.0) * 0.16 + pow(max(m, 0.0), 30.0) * 0.05;
        // clouds: a thin layer drifting slowly, its undersides lit by the city, its edges by the moon
        vec2 cuv = d.xz / (d.y + 0.08) * 1.6 + vec2(uTime * 0.006, uTime * 0.002);
        float dens = fbm(cuv) * 0.75 + fbm(cuv * 2.7 + 9.0) * 0.25;
        dens = smoothstep(0.4, 0.68, dens) * smoothstep(0.02, 0.16, d.y) * (1.0 - smoothstep(0.55, 0.95, d.y)) * cloudAmt;
        vec3 cloud = mix(cloudLit, cloudDark, smoothstep(0.05, 0.7, d.y));
        cloud += vec3(0.75, 0.78, 0.9) * (pow(max(m, 0.0), 40.0) * 0.6 + pow(max(m, 0.0), 6.0) * 0.08) * moonAmt;
        cloud += sunCol * pow(s, 8.0) * 0.6 * sunAmt;
        c += (moon + vec3(0.7, 0.75, 0.9) * halo) * moonAmt * (1.0 - dens * 0.85);
        c = mix(c, cloud, dens * 0.85);
        gl_FragColor = vec4(c, 1.0);
      }`
  }));
  sky.renderOrder = -1;
  scene.add(sky);

  const N = MOBILE ? 900 : 2200;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const y = 0.08 + Math.pow(Math.random(), 0.7) * 0.92;      // above the skyline
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r * 1200, y * 1200, Math.sin(a) * r * 1200], i * 3);
    const b = Math.pow(Math.random(), 6) * 2.2 + 0.25;          // mostly faint, a few bright
    const warm = Math.random();
    col.set([b * (0.85 + warm * 0.15), b * 0.9, b * (1.05 - warm * 0.2)], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(geo, starMat = new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, transparent: true }));
  stars.renderOrder = -1;
  scene.add(stars);
}

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.18;

const camera = new THREE.PerspectiveCamera(48, 1, 0.3, 1500);

const hemi = new THREE.HemisphereLight(0x8090b8, 0x050505, 0.25);
scene.add(hemi);
// The floodlight rig: one strong key light that rides along with the car so its shadow stays crisp
const flood = new THREE.DirectionalLight(0xfff1dc, 1.5);
flood.castShadow = !MOBILE;
flood.shadow.mapSize.set(2048, 2048);
Object.assign(flood.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 160 });
flood.shadow.bias = -0.0004;
flood.shadow.normalBias = 0.03;
scene.add(flood, flood.target);

let composer = null, bloom = null, outputPass = null, gradePass = null;
if (!MOBILE) {
  // The composer's own buffers have no antialiasing, which is what made every edge
  // jagged and shimmery: render into a multisampled HDR target instead.
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.32, 0.92);
  composer.addPass(bloom);
  // Grade: cool shadows, warm highlights, a touch more contrast, and a soft vignette
  gradePass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, aspect: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float aspect; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        vec3 shadowTint = vec3(0.92, 0.98, 1.12), highTint = vec3(1.06, 1.0, 0.9);
        c *= mix(shadowTint, highTint, smoothstep(0.02, 0.6, l));
        c = max(c - 0.004, 0.0) * 1.06;                         // deeper blacks
        vec2 d = (vUv - 0.5) * vec2(aspect, 1.0);
        c *= mix(1.0, 0.58, smoothstep(0.35, 1.05, length(d)));  // vignette
        gl_FragColor = vec4(c, 1.0);
      }`
  });
  composer.addPass(gradePass);
  outputPass = new OutputPass();
  composer.addPass(outputPass);
}

// ─── Track maths ─────────────────────────────────────────────────────────────
const curve = new THREE.CatmullRomCurve3(
  TRACK_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'centripetal'
);
const LENGTH = curve.getLength();
const mod1 = u => ((u % 1) + 1) % 1;

// Banking: the road tilts into every corner, more the tighter it turns, up to about 5°,
// and rolls in and out over the approach and exit. at() lifts each point by its lateral
// offset, so the surface, paint, kerbs, walls and the car's line all follow the tilt.
const BANK_N = 1024;
const BANK = new Float32Array(BANK_N);
{
  const raw = new Float32Array(BANK_N), D = 6 / LENGTH;
  for (let i = 0; i < BANK_N; i++) {
    const u = i / BANK_N;
    const a = curve.getTangentAt(mod1(u - D)), b = curve.getTangentAt(mod1(u + D));
    const k = (a.x * b.z - a.z * b.x) / 12;                 // signed 1/R
    raw[i] = THREE.MathUtils.clamp(-k * 3.2, -0.09, 0.09);  // the outside of the turn is higher
  }
  const R = Math.round((14 / LENGTH) * BANK_N);
  for (let i = 0; i < BANK_N; i++) {
    let s = 0;
    for (let j = -R; j <= R; j++) s += raw[(i + j + BANK_N) % BANK_N];
    const fromStart = Math.min(i, BANK_N - i) / BANK_N * LENGTH;   // flat across the grid and the line
    BANK[i] = (s / (2 * R + 1)) * THREE.MathUtils.smoothstep(fromStart, 40, 60);
  }
}
const bankAt = u => {
  const f = mod1(u) * BANK_N, i = Math.floor(f), t = f - i;
  return BANK[i % BANK_N] * (1 - t) + BANK[(i + 1) % BANK_N] * t;
};

function frameAt(u) {
  const uu = mod1(u);
  const p = curve.getPointAt(uu);
  const t = curve.getTangentAt(uu);
  const side = new THREE.Vector3(-t.z, 0, t.x).normalize();
  return { p, t, side };
}

function at(u, off, lift = 0) {
  const { p, side } = frameAt(u);
  return p.addScaledVector(side, off).add(new THREE.Vector3(0, lift + off * bankAt(u), 0));
}

(function locateStops() {
  const N = 4000;
  STOPS.forEach(stop => {
    const target = new THREE.Vector3(...TRACK_POINTS[stop.apex]);
    let best = 0, bestD = Infinity;
    for (let i = 0; i < N; i++) {
      const d = curve.getPointAt(i / N).distanceToSquared(target);
      if (d < bestD) { bestD = d; best = i / N; }
    }
    stop.u = stop.apex === 0 ? 0 : best;
    const a = curve.getTangentAt(mod1(best - 0.01));
    const b = curve.getTangentAt(mod1(best + 0.01));
    stop.outer = (a.x * b.z - a.z * b.x) > 0 ? -1 : 1;
  });
  STOPS[0].outer = -1; // grandstand side of the main straight
})();

// ─── Racing line ─────────────────────────────────────────────────────────────
// The car doesn't drive the centerline. Like a real driver it turns in from the
// outside, clips the inside kerb at the apex, and lets the car run out to the edge
// on exit. Each corner's apex is pinned to the inside kerb; everything between is
// the smoothest line the track allows (least squared curvature), solved by projected
// over-relaxation with every point sliding along the track normal, coarse to fine.
const CAR_HALF = 1.0;
const RL_EDGE = W / 2 - CAR_HALF - 0.15;   // wheels just inside the white line
const RL_KERB = W / 2 - CAR_HALF + 0.45;   // inside wheels up on the kerb at an apex
const RL_N = 512;
const rlOff = new Float32Array(RL_N);
{
  const apexes = STOPS.slice(1).map(st => {
    const a = curve.getTangentAt(mod1(st.u - 0.01)), b = curve.getTangentAt(mod1(st.u + 0.01));
    const inside = (a.x * b.z - a.z * b.x) > 0 ? 1 : -1;   // +side is toward the turn
    return { u: st.u, off: inside * RL_KERB };
  });
  const kerbZone = u => {
    let k = 0;
    apexes.forEach(ap => {
      const d = Math.abs(((u - ap.u + 1.5) % 1) - 0.5) * LENGTH;  // metres from the apex
      k = Math.max(k, 1 - THREE.MathUtils.smoothstep(d, 9, 17));
    });
    return k;
  };
  let prev = null;
  for (const [n, iters] of [[64, 1500], [128, 900], [256, 500], [RL_N, 300]]) {
    const cx = new Float64Array(n), cz = new Float64Array(n), nx = new Float64Array(n), nz = new Float64Array(n);
    const lim = new Float64Array(n), o = new Float64Array(n), X = new Float64Array(n), Z = new Float64Array(n);
    const pinned = new Int8Array(n);
    for (let i = 0; i < n; i++) {
      const { p, side } = frameAt(i / n);
      cx[i] = p.x; cz[i] = p.z; nx[i] = side.x; nz[i] = side.z;
      lim[i] = RL_EDGE + (RL_KERB - RL_EDGE) * kerbZone(i / n);
      if (prev) {
        const f = (i / n) * prev.length, j = Math.floor(f), t = f - j;
        o[i] = prev[j] * (1 - t) + prev[(j + 1) % prev.length] * t;
      }
    }
    apexes.forEach(ap => { const i = Math.round(ap.u * n) % n; o[i] = ap.off; pinned[i] = 1; });
    for (let i = 0; i < n; i++) { X[i] = cx[i] + nx[i] * o[i]; Z[i] = cz[i] + nz[i] * o[i]; }
    const OMEGA = 1.7;
    for (let it = 0; it < iters; it++) {
      for (let i = 0; i < n; i++) {
        if (pinned[i]) continue;
        const a = (i - 2 + n) % n, b = (i - 1 + n) % n, c = (i + 1) % n, d = (i + 2) % n;
        const tx = (4 * (X[b] + X[c]) - X[a] - X[d]) / 6;
        const tz = (4 * (Z[b] + Z[c]) - Z[a] - Z[d]) / 6;
        const v = (tx - cx[i]) * nx[i] + (tz - cz[i]) * nz[i];
        const ov = Math.max(-lim[i], Math.min(lim[i], o[i] + OMEGA * (v - o[i])));
        o[i] = ov; X[i] = cx[i] + nx[i] * ov; Z[i] = cz[i] + nz[i] * ov;
      }
    }
    prev = o;
  }
  rlOff.set(prev);
}
// Catmull-Rom through the solved offsets, so the heading has no kinks
function racingOffset(u) {
  const f = mod1(u) * RL_N, i = Math.floor(f), t = f - i;
  const p0 = rlOff[(i - 1 + RL_N) % RL_N], p1 = rlOff[i % RL_N], p2 = rlOff[(i + 1) % RL_N], p3 = rlOff[(i + 2) % RL_N];
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
}
const racingPoint = u => at(u, racingOffset(u));
// racing-line metres per centerline metre, so speeds stay true on the shorter line
const RL_STRETCH = new Float32Array(RL_N);
for (let i = 0; i < RL_N; i++) {
  RL_STRETCH[i] = racingPoint((i + 0.5) / RL_N).distanceTo(racingPoint((i - 0.5) / RL_N)) / (LENGTH / RL_N);
}
const stretchAt = u => RL_STRETCH[Math.floor(mod1(u) * RL_N) % RL_N];

// Sector boundaries sit halfway between corners of different sectors
const SECTOR_ENDS = [1, 2, 3].map(sec => {
  const lastIn = STOPS.findLastIndex(s => s.sector === sec);
  const nextStop = STOPS[lastIn + 1];
  return nextStop ? (STOPS[lastIn].u + nextStop.u) / 2 : 1;
});
const sectorAt = u => (u < SECTOR_ENDS[0] ? 1 : u < SECTOR_ENDS[1] ? 2 : 3);

const decal = (extra = {}) => ({
  side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, ...extra
});
const hdr = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

// ─── Textures ────────────────────────────────────────────────────────────────
function windowsTexture() {
  // A sheet of 64 windows across by 128 floors, one 8 px cell each, that tiles.
  // The skyline shader maps it in metres (1.8 m a window, 3.5 m a floor), so the
  // pattern never stretches. Floors are lit as offices are: some whole floors on,
  // most dark, some patchy, each floor with its own colour of light.
  const COLS = 64, ROWS = 128, CELL = 8;
  const c = document.createElement('canvas');
  c.width = COLS * CELL; c.height = ROWS * CELL;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, c.width, c.height);
  const tones = ['#ffd9a0', '#ffe9c4', '#cfe3ff', '#ffc77a', '#fff4e0'];
  for (let row = 0; row < ROWS; row++) {
    const r = Math.random();
    const mode = r < 0.13 ? 'full' : r < 0.6 ? 'dark' : 'patchy';
    const tone = tones[(Math.random() * tones.length) | 0];
    let run = 0;
    for (let col = 0; col < COLS; col++) {
      // patchy floors light in runs, like a few teams working late
      if (run <= 0) run = (Math.random() < (mode === 'patchy' ? 0.35 : 0) ? 1 : -1) * (2 + ((Math.random() * 7) | 0));
      const on = mode === 'full' ? Math.random() < 0.92 : mode === 'dark' ? Math.random() < 0.03 : run > 0;
      run += run > 0 ? -1 : 1;
      if (!on) continue;
      ctx.fillStyle = tone;
      ctx.globalAlpha = 0.45 + Math.random() * 0.55;
      ctx.fillRect(col * CELL + 1, row * CELL + 2, 6, 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

// ─── Circuit ─────────────────────────────────────────────────────────────────
const trackKit = buildTrack({
  scene, STOPS, LENGTH, W, RUNOFF, GROUND_Y, at, frameAt, mod1, hdr, renderer, MOBILE,
  LAST_DRIVEN, SECTOR_COLORS, sectorAt, racingOffset
});

const carbonMat = new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.4, metalness: 0.5 });
const goldPaint = new THREE.MeshPhysicalMaterial({
  color: GOLD, roughness: 0.28, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.12
});

// Start gantry with five lights that mirror the on-screen start sequence
const gantryLights = [];
const LIGHT_OFF = hdr(0x330606, 1), LIGHT_ON = hdr(0xff1a0a, 6);
{
  const { p, t, side } = frameAt(0);
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7, 0.4), carbonMat);
    post.position.set(s * (RUNOFF - 0.3), 3.5, 0);
    g.add(post);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(RUNOFF * 2, 1.1, 0.6), carbonMat);
  bar.position.y = 7;
  g.add(bar);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(RUNOFF * 2, 0.08, 0.62), new THREE.MeshBasicMaterial({ color: hdr(GOLD, 1.6) }));
  trim.position.y = 6.45;
  g.add(trim);
  const bulb = new THREE.CircleGeometry(0.28, 16);
  for (let i = 0; i < 5; i++) {
    for (const face of [-1, 1]) {
      const m = new THREE.Mesh(bulb, new THREE.MeshBasicMaterial({ color: LIGHT_OFF.clone(), side: THREE.DoubleSide }));
      m.position.set((i - 2) * 0.9, 7, face * 0.31);
      g.add(m);
      gantryLights[i] = gantryLights[i] || [];
      gantryLights[i].push(m);
    }
  }
  g.position.copy(p);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, UP, t.clone().negate()));
  scene.add(g);
}

function setGantry(n) {
  gantryLights.forEach((pair, i) => pair.forEach(m => m.material.color.copy(i < n ? LIGHT_ON : LIGHT_OFF)));
}

// ─── Corner boards: floating, camera-facing, clickable ───────────────────────
function boardTexture(stop) {
  const c = document.createElement('canvas');
  c.width = 1280; c.height = 480;
  const ctx = c.getContext('2d');
  ctx.scale(2, 2);   // drawn at 2x so the boards stay crisp up close and in map view
  const gold = '#CFB991';
  const sectorHex = '#' + new THREE.Color(SECTOR_COLORS[stop.sector]).getHexString();

  ctx.fillStyle = 'rgba(6, 7, 11, 0.86)';
  ctx.beginPath(); ctx.roundRect(4, 4, 632, 232, 18); ctx.fill();

  if (stop.upcoming) {
    ctx.setLineDash([16, 12]);
    ctx.strokeStyle = 'rgba(207, 185, 145, 0.7)';
  } else {
    ctx.strokeStyle = gold;
  }
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(4, 4, 632, 232, 18); ctx.stroke();
  ctx.setLineDash([]);

  // number block
  if (!stop.upcoming) {
    ctx.fillStyle = gold;
    ctx.beginPath(); ctx.roundRect(4, 4, 200, 232, [18, 0, 0, 18]); ctx.fill();
  }
  ctx.fillStyle = stop.upcoming ? gold : '#0a0a0a';
  ctx.font = `700 ${stop.num.length > 2 ? 78 : 104}px "Fira Code", monospace`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(stop.num, 104, 124);

  // sector tick
  ctx.fillStyle = sectorHex;
  ctx.fillRect(232, 44, 8, 152);

  // name, shrunk to fit
  ctx.textAlign = 'left';
  ctx.fillStyle = stop.upcoming ? 'rgba(245, 242, 235, 0.75)' : '#f5f2eb';
  let size = 66;
  do { ctx.font = `700 ${size}px "Fira Code", monospace`; size -= 2; } while (ctx.measureText(stop.short).width > 370 && size > 30);
  ctx.fillText(stop.short, 262, 106);

  ctx.font = '500 32px "Fira Code", monospace';
  ctx.fillStyle = stop.upcoming ? 'rgba(207, 185, 145, 0.7)' : gold;
  ctx.fillText(stop.upcoming ? (stop.tag || 'next') : (stop.year || 'start'), 264, 168);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

try {
  await Promise.race([
    Promise.all([document.fonts.load('700 80px "Fira Code"'), document.fonts.load('500 32px "Fira Code"'), document.fonts.load('800 76px "Archivo"')]),
    new Promise(r => setTimeout(r, 1500))
  ]);
} catch { /* fall back to the default monospace */ }

const boards = [];
{
  const poleMat = new THREE.MeshBasicMaterial({ color: hdr(GOLD, 1.4) });
  const poleDim = new THREE.MeshBasicMaterial({ color: hdr(GOLD, 0.35) });
  STOPS.forEach((stop, i) => {
    const base = i === 0 ? at(0, 0, 0) : at(stop.u, stop.outer * (RUNOFF + 3), 0);
    const height = i === 0 ? 10.4 : 6.2;
    if (i !== 0) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, height - 1.9, 6), stop.upcoming ? poleDim : poleMat);
      pole.position.copy(base).add(new THREE.Vector3(0, (height - 1.9) / 2, 0));
      scene.add(pole);
    }
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: boardTexture(stop), transparent: true, fog: true }));
    sprite.scale.set(8, 3, 1);
    sprite.position.copy(base).add(new THREE.Vector3(0, height, 0));
    sprite.userData = { index: i, baseY: sprite.position.y, phase: i * 1.3 };
    scene.add(sprite);
    boards.push(sprite);
    stop.board = sprite;
  });
}

// ─── Grandstands and skyline ─────────────────────────────────────────────────
{
  const standMat = new THREE.MeshStandardMaterial({ color: 0x15171f, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x0d0e13, roughness: 0.6, metalness: 0.4 });
  const crowd = [];
  const crowdColors = [];
  const tints = [0xffffff, 0xcfb991, 0xff4040, 0x6aa8ff].map(h => new THREE.Color(h));

  function grandstand(u, off, length) {
    const { p, t, side } = frameAt(u);
    const g = new THREE.Group();
    const away = Math.sign(off);
    const first = crowd.length;
    for (let tier = 0; tier < 6; tier++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(length, 0.8 * (tier + 1), 1.6), standMat);
      step.position.set(0, 0.4 * (tier + 1), away * tier * 1.6);
      g.add(step);
      for (let k = 0; k < length * 1.2; k++) {
        crowd.push(new THREE.Vector3((Math.random() - 0.5) * length, 0.8 * (tier + 1) + 0.25, away * (tier * 1.6 + (Math.random() - 0.5))));
        crowdColors.push(tints[(Math.random() * tints.length) | 0]);
      }
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(length + 2, 0.3, 11), roofMat);
    roof.position.set(0, 8.6, away * 4);
    g.add(roof);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(length + 2, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: hdr(0xffffff, 0.45) }));
    strip.position.set(0, 8.4, away * -1.4);
    g.add(strip);
    // world placement: local x along track, local z away from the track
    const basis = new THREE.Matrix4().makeBasis(t.clone().setY(0).normalize(), UP, side.clone());
    g.quaternion.setFromRotationMatrix(basis);
    g.position.copy(p).addScaledVector(side, off).setY(GROUND_Y);
    g.updateMatrixWorld(true);
    for (let i = first; i < crowd.length; i++) crowd[i].applyMatrix4(g.matrixWorld);
    scene.add(g);
  }
  grandstand(0.035, -(RUNOFF + 4), 34);
  grandstand(0.965, -(RUNOFF + 4), 20);

  const geo = new THREE.BufferGeometry().setFromPoints(crowd);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(crowdColors.flatMap(c => [c.r * 0.7, c.g * 0.7, c.b * 0.7]), 3));
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.22, vertexColors: true })));
}

{
  // ── The skyline ──
  // Every tower is a stack of boxes (a podium, a setback tower, sometimes a top tier),
  // drawn in one instanced batch. The windows are laid out in metres, not stretched
  // per box: the shader reads each box's size from its instance matrix, so every floor
  // is 3.5 m tall on every building, floors line up from podium to tower, each face
  // starts somewhere different in the pattern, and roofs stay dark. A second, farther
  // ring of dimmer silhouettes gives the city depth against the horizon glow.
  const NEAR = MOBILE ? 80 : 150, FAR = MOBILE ? 60 : 130;
  const winTex = windowsTexture();
  const skylineShader = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec2 vWinUv; varying float vRoof; varying float vLit;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          vec3 ip = instanceMatrix[3].xyz;
        #else
          vec3 sc = vec3(1.0); vec3 ip = vec3(0.0);
        #endif
        float h1 = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float h2 = fract(sin(dot(ip.xz, vec2(39.3468, 11.135))) * 24634.6345);
        vRoof = step(0.5, abs(normal.y));
        float across = abs(normal.x) > 0.5 ? sc.z : sc.x;
        float faceShift = normal.x * 0.37 + normal.z * 0.71;
        vWinUv = vec2(uv.x * across / 1.8 / 64.0 + h1 + faceShift,
                      (ip.y + position.y * sc.y) / 3.5 / 128.0 + h2);
        vLit = 0.55 + h2 * 0.9;
        vLit *= 1.0 - 0.6 * smoothstep(600.0, 820.0, length(ip.xz));   // the far ring: dimmer, sparser-looking
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vWinUv; varying float vRoof; varying float vLit;`)
      .replace('#include <emissivemap_fragment>', `
        #ifdef USE_EMISSIVEMAP
          totalEmissiveRadiance *= texture2D(emissiveMap, vWinUv).rgb * (1.0 - vRoof) * vLit;
        #endif`);
  };
  const makeMat = (o) => {
    const m = new THREE.MeshStandardMaterial({ color: 0x0a0c12, roughness: 0.7, metalness: 0.3, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.55, ...o });
    m.onBeforeCompile = skylineShader;
    m.customProgramCacheKey = () => 'skyline';
    return m;
  };
  cityMat = makeMat();
  // the far ring isn't fogged out: it stands as dark shapes against the horizon glow
  cityFarMat = makeMat({ color: 0x05070c, fog: false, emissiveIntensity: 0.42 });

  const near = [], far = [], crowns = [], spires = [], beacons = [];
  const TINTS = [[0.85, 0.95, 1.18], [1.15, 1.05, 0.92], [1, 1, 1], [0.75, 0.78, 0.85], [1.05, 1.0, 1.05]];
  const CROWNS = [[0xfff2dc, 1.7], [0xcfe6ff, 1.6], [0xffc46a, 1.8], [0xffffff, 1.5], [0xff3b3b, 1.4]];
  function building(list, x, z, rot, w, d, h, { details = true } = {}) {
    const tint = TINTS[(Math.random() * TINTS.length) | 0];
    const box = (bw, bd, y0, bh) => list.push({ x, z, rot, w: bw, d: bd, y: y0 + bh / 2, h: bh, tint });
    let tw = w, td = d, top = h;
    if (h > 55 && Math.random() < 0.65) {
      // a podium, then the tower set back from its edges
      const ph = h * (0.16 + Math.random() * 0.14);
      box(w, d, 0, ph);
      tw = w * (0.6 + Math.random() * 0.15); td = d * (0.6 + Math.random() * 0.15);
      if (h > 100 && Math.random() < 0.5) {
        const mid = ph + (h - ph) * (0.7 + Math.random() * 0.12);
        box(tw, td, ph, mid - ph);
        tw *= 0.62; td *= 0.62;
        box(tw, td, mid, h - mid);
      } else box(tw, td, ph, h - ph);
    } else box(w, d, 0, h);
    if (!details) { if (h > 110) beacons.push(new THREE.Vector3(x, GROUND_Y + h + 1, z)); return; }
    // a lit crown on some of the tall ones
    if (h > 70 && Math.random() < 0.55) {
      const [hex, k] = CROWNS[Math.random() < 0.08 ? 4 : (Math.random() * 4) | 0];
      crowns.push({ x, z, rot, w: tw + 0.3, d: td + 0.3, y: h - 0.9, h: 1.1 + Math.random() * 0.8, col: hdr(hex, k) });
    }
    // a spire, or just the aviation light on the roof
    if (h > 95 && Math.random() < 0.45) {
      const sh = 8 + Math.random() * 16;
      spires.push({ x, z, h: sh, y: h + sh / 2 });
      beacons.push(new THREE.Vector3(x, GROUND_Y + h + sh + 0.6, z));
    } else if (h > 80) beacons.push(new THREE.Vector3(x, GROUND_Y + h + 1, z));
  }
  for (let i = 0; i < NEAR; i++) {
    const a = Math.random() * Math.PI * 2, r = 300 + Math.random() * 260;
    building(near, Math.cos(a) * r, Math.sin(a) * r * 0.85, Math.random() * Math.PI,
      10 + Math.random() * 22, 10 + Math.random() * 20, 20 + Math.pow(Math.random(), 2.2) * 125);
  }
  for (let i = 0; i < FAR; i++) {
    const a = Math.random() * Math.PI * 2, r = 640 + Math.random() * 240;
    building(far, Math.cos(a) * r, Math.sin(a) * r * 0.9, Math.random() * Math.PI,
      14 + Math.random() * 30, 14 + Math.random() * 26, 30 + Math.pow(Math.random(), 1.8) * 170, { details: false });
  }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  function batch(list, mat, geo = boxGeo, color = b => c.setRGB(...b.tint)) {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((b, i) => {
      q.setFromAxisAngle(UP, b.rot || 0);
      m4.compose(p.set(b.x, GROUND_Y + b.y, b.z), q, s.set(b.w ?? 1, b.h, b.d ?? 1));
      mesh.setMatrixAt(i, m4);
      if (color) mesh.setColorAt(i, color(b));
    });
    scene.add(mesh);
    return mesh;
  }
  batch(near, cityMat);
  batch(far, cityFarMat);
  if (crowns.length) batch(crowns, new THREE.MeshBasicMaterial({ color: 0xffffff }), boxGeo, b => c.copy(b.col));
  if (spires.length) batch(spires.map(b => ({ ...b, w: 1, d: 1 })), new THREE.MeshStandardMaterial({ color: 0x15171d, roughness: 0.5, metalness: 0.7 }), new THREE.CylinderGeometry(0.3, 0.7, 1, 6), null);

  // aviation lights: slow red flashes, all in step the way a city's are
  const beaconMat = new THREE.PointsMaterial({ color: hdr(0xff2020, 3), size: 2.2, fog: false });
  scene.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(beacons), beaconMat));
  skylineTick = (t) => {
    const f = (t * 0.5) % 1;
    const k = REDUCED ? 0.8 : 0.12 + 0.88 * THREE.MathUtils.smoothstep(f, 0, 0.04) * (1 - THREE.MathUtils.smoothstep(f, 0.22, 0.42));
    beaconMat.color.setHex(0xff2020).multiplyScalar(3 * k);
  };
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(3000, 3000),
  new THREE.MeshStandardMaterial({ color: 0x06070b, roughness: 0.95 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = GROUND_Y - 0.02;
ground.receiveShadow = !MOBILE;
scene.add(ground);

setLoad(0.38, 'Building the corners');
const updateScenes = buildScenes({
  scene, stops: STOPS, curve, at, hdr, GROUND_Y, RUNOFF, renderer, MOBILE, REDUCED
});
STOPS.forEach(stop => { stop.pieceCenter = stop.piece.localToWorld(new THREE.Vector3(0, 8, -2)); });
trackKit.wetMats.push(...(updateScenes.wetMats || []));

// ─── Car ─────────────────────────────────────────────────────────────────────
const carKit = buildCar({ MOBILE, hdr, renderer });
const car = carKit.car;
scene.add(car);

// ─── Light trails (rear light + wingtips) ────────────────────────────────────
class Trail {
  constructor(local, width, color, n = 46) {
    this.local = local; this.width = width; this.color = new THREE.Color(color); this.n = n;
    this.pts = []; // {p, side, k}
    const geo = new THREE.BufferGeometry();
    this.posArr = new Float32Array(n * 2 * 3);
    this.colArr = new Float32Array(n * 2 * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(this.posArr, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colArr, 3));
    const idx = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    }));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  // ring buffer of preallocated samples: nothing is allocated per frame
  update(side, intensity) {
    const n = this.n;
    if (!this.ring) {
      this.ring = Array.from({ length: n }, () => ({ p: new THREE.Vector3(), side: new THREE.Vector3(), k: 0 }));
      this.head = 0; this.count = 0;
    }
    this.head = (this.head + n - 1) % n;
    const fresh = this.ring[this.head];
    car.localToWorld(fresh.p.copy(this.local));
    fresh.side.copy(side); fresh.k = intensity;
    this.count = Math.min(this.count + 1, n);
    const P = this.posArr, C = this.colArr, col = this.color;
    for (let i = 0; i < n; i++) {
      const pt = this.ring[(this.head + Math.min(i, this.count - 1)) % n];
      const f = 1 - i / (n - 1);
      const hw = this.width * (0.25 + 0.75 * f) / 2;
      const sx = pt.side.x * hw, sy = pt.side.y * hw, sz = pt.side.z * hw, o = i * 6;
      P[o] = pt.p.x + sx; P[o + 1] = pt.p.y + sy; P[o + 2] = pt.p.z + sz;
      P[o + 3] = pt.p.x - sx; P[o + 4] = pt.p.y - sy; P[o + 5] = pt.p.z - sz;
      const m = Math.pow(f, 1.6) * pt.k;
      C[o] = C[o + 3] = col.r * m; C[o + 1] = C[o + 4] = col.g * m; C[o + 2] = C[o + 5] = col.b * m;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}
const trails = [
  new Trail(carKit.trailMounts.center, 0.16, hdr(0xff2a1a, 0.7), 26),
  new Trail(carKit.trailMounts.left, 0.06, hdr(0xdfe8ff, 1.2), 30),
  new Trail(carKit.trailMounts.right, 0.06, hdr(0xdfe8ff, 1.2), 30)
];

// ─── Sparks off the skid block ───────────────────────────────────────────────
const SPARKS = MOBILE ? 80 : 220;
const spark = {
  pos: new Float32Array(SPARKS * 3), col: new Float32Array(SPARKS * 3),
  vel: Array.from({ length: SPARKS }, () => new THREE.Vector3()),
  life: new Float32Array(SPARKS), max: new Float32Array(SPARKS), floor: new Float32Array(SPARKS), next: 0
};
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(spark.pos, 3));
sparkGeo.setAttribute('color', new THREE.BufferAttribute(spark.col, 3));
const sparkPoints = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
  size: 0.16, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
}));
sparkPoints.frustumCulled = false;
scene.add(sparkPoints);

const sparkTmp = new THREE.Vector3();
function emitSparks(n, fwd) {
  for (let j = 0; j < n; j++) {
    const i = spark.next; spark.next = (spark.next + 1) % SPARKS;
    const p = car.localToWorld(sparkTmp.set((Math.random() - 0.5) * 0.9, 0.12, -1.2 - Math.random() * 0.9));
    spark.pos[i * 3] = p.x; spark.pos[i * 3 + 1] = p.y; spark.pos[i * 3 + 2] = p.z;
    spark.vel[i].copy(fwd).multiplyScalar(-(6 + Math.random() * 10));
    spark.vel[i].x += (Math.random() - 0.5) * 5;
    spark.vel[i].y += 1.5 + Math.random() * 4;
    spark.vel[i].z += (Math.random() - 0.5) * 5;
    spark.life[i] = spark.max[i] = 0.25 + Math.random() * 0.4;
    spark.floor[i] = p.y - 0.1;
  }
}

function updateSparks(dt) {
  for (let i = 0; i < SPARKS; i++) {
    const o = i * 3;
    if (spark.life[i] <= 0) { spark.col[o] = spark.col[o + 1] = spark.col[o + 2] = 0; continue; }
    spark.life[i] -= dt;
    const v = spark.vel[i];
    v.y -= 22 * dt;
    let x = spark.pos[i * 3] + v.x * dt, y = spark.pos[i * 3 + 1] + v.y * dt, z = spark.pos[i * 3 + 2] + v.z * dt;
    if (y < spark.floor[i]) { y = spark.floor[i]; v.y *= -0.35; v.x *= 0.6; v.z *= 0.6; }
    spark.pos[o] = x; spark.pos[o + 1] = y; spark.pos[o + 2] = z;
    const f = Math.max(spark.life[i] / spark.max[i], 0);
    spark.col[o] = 4 * f; spark.col[o + 1] = 2.2 * f * f; spark.col[o + 2] = 0.6 * f * f * f;
  }
  sparkGeo.attributes.position.needsUpdate = true;
  sparkGeo.attributes.color.needsUpdate = true;
}

// ─── Speed profile: brake into corners, flat out on the straights ────────────
const PROF_N = 2000;
const V_MAX = 78, V_MIN = 17, ACCEL = 26, DECEL = 48, LAT = 30;
const profFwd = new Float32Array(PROF_N), profBwd = new Float32Array(PROF_N);
{
  // curvature of the racing line, not the centerline: the car carries more speed through
  const ds = LENGTH / PROF_N;
  const corner = new Float32Array(PROF_N);
  const pts = Array.from({ length: PROF_N }, (_, i) => racingPoint(i / PROF_N).setY(0));
  for (let i = 0; i < PROF_N; i++) {
    const a = pts[(i - 3 + PROF_N) % PROF_N], b = pts[i], c = pts[(i + 3) % PROF_N];
    const t0 = b.clone().sub(a), t1 = c.clone().sub(b);
    const k = t0.angleTo(t1) / ((t0.length() + t1.length()) / 2);
    corner[i] = THREE.MathUtils.clamp(Math.sqrt(LAT / Math.max(k, 1e-4)), V_MIN, V_MAX);
  }
  profFwd.set(corner); profBwd.set(corner);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = PROF_N - 1; i >= 0; i--) {
      profFwd[i] = Math.min(profFwd[i], Math.sqrt(profFwd[(i + 1) % PROF_N] ** 2 + 2 * DECEL * ds * stretchAt(i / PROF_N)));
    }
    for (let i = 0; i < PROF_N; i++) {
      profBwd[i] = Math.min(profBwd[i], Math.sqrt(profBwd[(i - 1 + PROF_N) % PROF_N] ** 2 + 2 * DECEL * ds * stretchAt(i / PROF_N)));
    }
  }
}
const profileAt = (u, dir) => (dir > 0 ? profFwd : profBwd)[Math.floor(mod1(u) * PROF_N) % PROF_N];

let s = 0;          // unwrapped lap position (1 = one lap)
let target = 0;
let dir = 1;
let speed = 0;      // units / s
let accelState = 0; // +1 throttle, -1 brake, 0 coast
let arrivedAt = performance.now();
let driving = false;

function stepCar(dt) {
  const prevSpeed = speed;
  const rem = (target - s) * dir * LENGTH;
  if (rem <= 0.02) {
    s = target; speed = 0; accelState = 0;
    if (driving) { driving = false; arrivedAt = performance.now(); }
    return;
  }
  const limit = Math.min(profileAt(s, dir), Math.sqrt(2 * DECEL * rem) + 1.2);
  if (speed < limit) speed = Math.min(limit, speed + ACCEL * dt);
  else speed = Math.max(limit, speed - DECEL * 1.4 * dt);
  const k = stretchAt(s);
  const ds = Math.min(speed * dt / k, rem);  // centerline metres covered this step
  s += dir * ds / LENGTH;
  const dv = speed - prevSpeed;
  accelState = dv > 0.05 ? 1 : dv < -0.05 ? -1 : 0;
}

// ─── UI ──────────────────────────────────────────────────────────────────────
const panel = document.getElementById('corner-panel');
const els = {
  img: document.getElementById('corner-image'),
  num: document.getElementById('corner-num'),
  company: document.getElementById('corner-company'),
  role: document.getElementById('corner-role'),
  meta: document.getElementById('corner-meta'),
  note: document.getElementById('corner-note'),
  scene: document.getElementById('corner-scene'),
  more: document.getElementById('corner-more')
};
const tower = document.getElementById('timing-tower');
const hint = document.getElementById('circuit-hint');
const viewBtn = document.getElementById('btn-view');
const tele = {
  speed: document.getElementById('tele-speed'),
  gear: document.getElementById('tele-gear'),
  thr: document.getElementById('tele-throttle'),
  brk: document.getElementById('tele-brake'),
  sec: document.getElementById('tele-sector')
};
const cssHex = n => '#' + new THREE.Color(n).getHexString();

const towerBtns = STOPS.map((stop, i) => {
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button';
  if (stop.upcoming) btn.classList.add('is-upcoming');
  btn.style.setProperty('--sector', cssHex(SECTOR_COLORS[stop.sector]));
  btn.innerHTML = `<span class="tt-pos">${i === 0 ? '·' : i}</span><span class="tt-bar"></span>` +
    `<span class="tt-code">${stop.code}</span><span class="tt-year">${stop.year || (i === 0 ? 'Start' : '')}</span>`;
  btn.setAttribute('aria-label', `${stop.num} ${stop.company}`);
  btn.addEventListener('click', () => { userActed(); goTo(i, 0); });
  li.appendChild(btn);
  tower.appendChild(li);
  return btn;
});

let current = 0;
let swapTimer = null;

function showStop(i, instant) {
  const stop = STOPS[i];
  towerBtns.forEach((b, j) => b.setAttribute('aria-current', j === i ? 'true' : 'false'));

  const fill = () => {
    // the flag carries the corner number in its sector's colour; the start flies gold
    els.num.textContent = i === 0 ? 'S' : String(i);
    els.num.setAttribute('aria-label', i === 0 ? 'Start' : `Turn ${i} of ${TURNS}, sector ${stop.sector}`);
    panel.style.setProperty('--sector', stop.sector ? cssHex(SECTOR_COLORS[stop.sector]) : '#CFB991');
    panel.classList.toggle('is-start', i === 0);
    els.company.textContent = stop.company;
    els.role.textContent = stop.role;
    // who the company is (or the team) on one line; dates and place side by side below it
    const lines = [];
    if (stop.about) {
      const about = document.createElement('span');
      about.className = 'corner-about';
      about.textContent = stop.about;
      lines.push(about);
    }
    if (stop.meta) {
      const when = document.createElement('span');
      when.className = 'corner-when';
      stop.meta.split(' · ').forEach(part => {
        const span = document.createElement('span');
        span.textContent = part;
        when.appendChild(span);
      });
      lines.push(when);
    }
    els.meta.replaceChildren(...lines);
    els.note.innerHTML = stop.note;
    els.scene.textContent = stop.scene || '';
    els.more.hidden = !stop.scene;
    setExpanded(false);
    els.img.hidden = !stop.img;
    if (stop.img) { els.img.src = stop.img; els.img.alt = stop.company; }
    panel.classList.toggle('is-upcoming', !!stop.upcoming);
    panel.classList.remove('is-out');
    panel.classList.add('is-in');
  };

  clearTimeout(swapTimer);
  if (instant || REDUCED) { fill(); return; }
  panel.classList.remove('is-in');
  panel.classList.add('is-out');
  swapTimer = setTimeout(fill, 260);
}

// The card opens to describe the corner's set piece; on phones it also shows the full note
function setExpanded(open) {
  panel.classList.toggle('is-expanded', open);
  els.scene.hidden = !open;
  els.more.setAttribute('aria-expanded', String(open));
  els.more.textContent = open ? "Hide what's here" : "Show what's here";
}
els.more.addEventListener('click', () => setExpanded(!panel.classList.contains('is-expanded')));

function goTo(i, wanted) {
  if (i === current && !driving) return;
  current = i;
  showStop(i);
  history.replaceState(null, '', i === 0 ? location.pathname : `#t${i}`);
  const d = mod1(STOPS[i].u - s);
  let delta;
  if (wanted > 0) delta = d;
  else if (wanted < 0) delta = d === 0 ? 0 : d - 1;
  else delta = d <= 0.5 ? d : d - 1;
  if (Math.abs(delta) < 1e-6) return;
  const newDir = Math.sign(delta);
  if (newDir !== dir) speed = 0;
  dir = newDir;
  target = s + delta;
  if (REDUCED) { s = target; speed = 0; arrivedAt = performance.now(); return; }
  driving = true;
}

const next = () => goTo((current + 1) % STOPS.length, 1);
const prev = () => goTo((current - 1 + STOPS.length) % STOPS.length, -1);

// ─── Camera ──────────────────────────────────────────────────────────────────
let mapView = false;
// Frame the track and every corner's set piece
const trackBox = new THREE.Box3().setFromPoints([
  ...TRACK_POINTS.map(p => new THREE.Vector3(...p)),
  ...STOPS.slice(1).map(st => st.pieceCenter)
]);
const center = trackBox.getCenter(new THREE.Vector3());
const MAP_DIR = new THREE.Vector3(0, 125, 45).normalize();

function mapRig() {
  const size = trackBox.getSize(new THREE.Vector3());
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const halfH = size.z * 0.62 + 14;
  const halfW = size.x / 2 + 14;
  const wide = camera.aspect > 1.25;
  const fitW = wide ? 0.72 : 1;
  const dist = Math.max(halfH / tanHalf, halfW / (tanHalf * camera.aspect * fitW));
  const look = center.clone();
  if (wide) look.x -= dist * tanHalf * camera.aspect * (1 - fitW);
  return { pos: look.clone().addScaledVector(MAP_DIR, dist), look };
}

// Low chase cam while driving
function chaseRig(p, flat, side) {
  return {
    pos: p.clone().addScaledVector(flat, -10.5).addScaledVector(side, 1.6).add(new THREE.Vector3(0, 3.6, 0)),
    look: p.clone().addScaledVector(flat, 7).add(new THREE.Vector3(0, 1, 0))
  };
}

// Parked at a corner: the camera stands on the far side of the car from the corner's
// set piece and shoots across it, so car, board and set piece line up, with a slow sway.
function heroRig(p, flat, side, stop, time) {
  const toPiece = stop.pieceCenter.clone().sub(p).setY(0).normalize();
  const v = toPiece.negate().applyAxisAngle(UP, 0.3 * Math.sin(time * 0.12) + 0.22);
  // aim mostly at the set piece, with the car low in the foreground
  const cam = { dist: 12.5, up: 8.5, toward: 0.62, lookUp: 4.2, ...stop.cam };
  const look = p.clone().lerp(stop.pieceCenter, cam.toward);
  look.y = Math.max(p.y, stop.pieceCenter.y - 8) + cam.lookUp;
  const pos = p.clone().addScaledVector(v, cam.dist);
  // stay inside the walls: trade any sideways reach past the barrier for distance down the road
  // (measured from the centerline: the car itself may be sitting out on a kerb)
  const lateral = pos.clone().sub(frameAt(s).p).dot(side);
  const limit = RUNOFF - 1.2;
  if (Math.abs(lateral) > limit) {
    const excess = Math.abs(lateral) - limit;
    pos.addScaledVector(side, -Math.sign(lateral) * excess);
    const along = Math.sign(pos.clone().sub(p).dot(flat)) || -1;
    pos.addScaledVector(flat, along * excess * 0.7);
  }
  pos.y += cam.up;   // high enough to see over the catch fence
  // on wide screens the info panel covers the left, so put the subject right of centre
  if (camera.aspect > 1.25) {
    const fwd = look.clone().sub(pos).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
    look.addScaledVector(right, -look.distanceTo(pos) * 0.16);
  }
  return { pos, look };
}

function setMapView(on) {
  mapView = on;
  viewBtn.setAttribute('aria-pressed', String(on));
  viewBtn.textContent = on ? 'chase' : 'map';
  document.body.classList.toggle('map-view', on);
}

const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();

const INTRO_MS = REDUCED ? 0 : 4200;
let introStart = performance.now();
let introDone = REDUCED;
const introFrom = center.clone().add(new THREE.Vector3(40, 260, 210));

// ─── Input ───────────────────────────────────────────────────────────────────
let introCancelled = false;
function userActed() {
  hint.classList.add('is-gone');
  introDone = true;
  if (!introCancelled) { introCancelled = true; endLights(); }
}

document.getElementById('btn-next').addEventListener('click', () => { userActed(); next(); });
document.getElementById('btn-prev').addEventListener('click', () => { userActed(); prev(); });
viewBtn.addEventListener('click', () => { userActed(); setMapView(!mapView); });

window.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && e.target === document.body)) {
    e.preventDefault(); userActed(); next();
  } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) {
    e.preventDefault(); userActed(); prev();
  } else if (e.key === 'm' || e.key === 'M') {
    userActed(); setMapView(!mapView);
  }
});

let wheelAcc = 0, wheelLock = 0;
window.addEventListener('wheel', e => {
  e.preventDefault();
  const now = performance.now();
  if (now < wheelLock) return;
  wheelAcc += e.deltaY;
  if (Math.abs(wheelAcc) > 50) {
    userActed();
    wheelAcc > 0 ? next() : prev();
    wheelAcc = 0;
    wheelLock = now + 650;
  }
}, { passive: false });

let touchStart = null;
canvas.addEventListener('touchstart', e => {
  const t = e.touches[0];
  touchStart = { x: t.clientX, y: t.clientY };
}, { passive: true });
canvas.addEventListener('touchend', e => {
  if (!touchStart) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.x, dy = t.clientY - touchStart.y;
  touchStart = null;
  const d = Math.abs(dx) > Math.abs(dy) ? -dx : -dy;
  if (Math.abs(d) < 40) { pick(t.clientX, t.clientY, true); return; }
  userActed();
  d > 0 ? next() : prev();
});

// Boards are clickable
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let hovered = null;
function pick(x, y, click) {
  pointer.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(boards)[0];
  hovered = hit ? hit.object : null;
  document.body.classList.toggle('board-hover', !!hovered);
  if (click && hovered) { userActed(); goTo(hovered.userData.index, 0); }
}
canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') pick(e.clientX, e.clientY, false); });
canvas.addEventListener('click', e => pick(e.clientX, e.clientY, true));

// ─── Start lights ────────────────────────────────────────────────────────────
const lightsEl = document.getElementById('start-lights');
const lightTimers = [];
function endLights() {
  lightTimers.forEach(clearTimeout);
  lightsEl.querySelectorAll('span').forEach(l => l.classList.remove('lit'));
  lightsEl.classList.remove('is-on');
  setGantry(0);
}
function runLights() {
  if (REDUCED) { introCancelled = true; return; }
  const bulbs = lightsEl.querySelectorAll('span');
  const t0 = INTRO_MS - 600;
  lightTimers.push(setTimeout(() => lightsEl.classList.add('is-on'), t0));
  bulbs.forEach((b, i) => lightTimers.push(setTimeout(() => { b.classList.add('lit'); setGantry(i + 1); }, t0 + 500 + i * 650)));
  const out = t0 + 500 + 4 * 650 + 700 + Math.random() * 800;
  lightTimers.push(setTimeout(() => {
    bulbs.forEach(b => b.classList.remove('lit'));
    setGantry(0);
    introCancelled = true;
    goTo(1, 1);
  }, out));
  lightTimers.push(setTimeout(() => lightsEl.classList.remove('is-on'), out + 1100));
}

// ─── Loop ────────────────────────────────────────────────────────────────────
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  if (composer) {
    composer.setSize(w, h);
    composer.setPixelRatio(renderer.getPixelRatio());
  }
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (gradePass) gradePass.uniforms.aspect.value = w / h;
}
window.addEventListener('resize', resize);
resize();

const easeInOut = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
let last = performance.now();
let teleTick = 0;
let baseFov = 48;
let boardScale = 1;

function adaptQuality(rawDt) {
  if (!introDone || document.hidden || rawDt > 0.5) return;
  quality.acc += rawDt; quality.n++;
  if (quality.acc < 1.5) return;
  const avg = quality.acc / quality.n;
  quality.acc = 0; quality.n = 0;
  if (avg < 1 / 48) return;                      // fine: keep going
  if (quality.pr > quality.min + 0.01) {
    quality.pr = Math.max(quality.min, quality.pr - 0.2);
    renderer.setPixelRatio(quality.pr);
    resize();
  } else if (bloom && !quality.bloomOff) {
    quality.bloomOff = true;
    bloom.enabled = false;
  }
}

function frame(now) {
  adaptQuality((now - last) / 1000);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  const time = now / 1000;

  // Car: fixed substeps keep the braking maths stable at low frame rates
  if (driving) {
    const sub = Math.ceil(dt / (1 / 120));
    for (let i = 0; i < sub; i++) stepCar(dt / sub);
  }

  // the car rides the racing line; heading comes from the line itself
  const p = racingPoint(s);
  const fwdPt = racingPoint(s + 0.002), backPt = racingPoint(s - 0.002);
  const heading = fwdPt.clone().sub(backPt).normalize();       // lap direction
  const side = new THREE.Vector3(-heading.z, 0, heading.x).normalize();
  // up on the inside kerb at an apex: lift a touch so the wheels sit on it
  const kerbLift = THREE.MathUtils.smoothstep(Math.abs(racingOffset(s)), W / 2 - CAR_HALF + 0.1, RL_KERB) * 0.05;
  car.position.copy(p).setY(p.y + kerbLift);
  car.lookAt(car.position.clone().addScaledVector(heading, dir));
  car.rotateZ(-dir * Math.atan(bankAt(s)));   // sit level on the banked road
  car.updateMatrixWorld();
  // steer toward a point down the line; the body pitches and rolls on its own
  const aim = car.worldToLocal(racingPoint(s + dir * 0.014));
  const steerTarget = THREE.MathUtils.clamp(Math.atan2(aim.x, aim.z) * 2.2, -0.42, 0.42);
  carKit.update(dt, { speed, dir, steerTarget, braking: accelState < 0, accelerating: accelState > 0 });

  const flat = new THREE.Vector3(heading.x, 0, heading.z).normalize().multiplyScalar(dir);
  const speedK = THREE.MathUtils.clamp(speed / V_MAX, 0, 1);
  trails[0].update(side, 0.15 + 0.85 * speedK);
  trails[1].update(side, speedK * speedK);
  trails[2].update(side, speedK * speedK);

  if (!REDUCED) {
    if (speed > 45) emitSparks(Math.random() < (speed - 45) / 40 ? 2 : 0, flat);
    if (accelState < 0 && speed > 25) emitSparks(1, flat);
  }
  updateSparks(dt);
  updateScenes(time, dt, driving ? -1 : current);

  // keep the key light (and its shadow) on the car
  timeOfDay.step(dt);
  if (!REDUCED) skyMat.uniforms.uTime.value = time;
  skylineTick(time);
  flood.position.copy(p).add(timeOfDay.lightOffset);
  flood.target.position.copy(p);

  // Boards bob gently; the active one is brighter. They grow in map view so they stay readable.
  boardScale += ((mapView ? 2.4 : 1) - boardScale) * (1 - Math.exp(-dt * 4));
  boards.forEach((b, i) => {
    b.position.y = b.userData.baseY + (REDUCED ? 0 : Math.sin(time * 1.1 + b.userData.phase) * 0.25);
    const k = i === current ? 1.2 : STOPS[i].upcoming ? 0.55 : 0.92;
    const hk = b === hovered ? 1.12 : 1;
    b.material.color.setScalar(k * hk);
    // parked at a corner, its own board steps aside: the panel already says it
    const hide = i === current && !driving && !mapView && introDone;
    b.material.opacity += ((hide ? 0 : 1) - b.material.opacity) * (1 - Math.exp(-dt * 5));
    b.visible = b.material.opacity > 0.02;
    const sc = (b === hovered ? 8.6 : 8) * boardScale;
    b.scale.set(sc, sc * 0.375, 1);
  });

  // Camera
  let rig;
  if (mapView) rig = mapRig();
  else if (driving) rig = chaseRig(p, flat, side);
  else rig = heroRig(p, flat.clone().multiplyScalar(dir), side, STOPS[current], time - arrivedAt / 1000);

  if (!introDone) {
    const x = Math.min((now - introStart) / INTRO_MS, 1);
    const e = easeInOut(x);
    const from = introFrom.clone().sub(center).applyAxisAngle(UP, (1 - e) * 0.9).add(center);
    camPos.lerpVectors(from, rig.pos, e);
    camPos.y += Math.sin(e * Math.PI) * 18;
    camLook.lerpVectors(center, rig.look, e);
    if (x >= 1) introDone = true;
  } else {
    const kPos = REDUCED ? 1 : 1 - Math.exp(-dt * (driving ? 3.4 : 1.8));
    const kLook = REDUCED ? 1 : 1 - Math.exp(-dt * (driving ? 5 : 2.4));
    camPos.lerp(rig.pos, kPos);
    camLook.lerp(rig.look, kLook);
  }
  // never let the camera swing through the car on its way between angles
  if (!mapView) {
    const fromCar = camPos.clone().sub(p);
    const MIN = 4.2;
    if (fromCar.length() < MIN) camPos.copy(p).add(fromCar.setLength(MIN).setY(Math.max(fromCar.y, 1.8)));
  }
  camera.position.copy(camPos);
  // shake on the straights
  if (!REDUCED && !mapView && speed > 50) {
    const a = (speed - 50) / 30 * 0.07;
    camera.position.x += Math.sin(time * 37) * a;
    camera.position.y += Math.sin(time * 53 + 1) * a * 0.7;
  }
  camera.lookAt(camLook);
  const wantFov = mapView ? 48 : 48 + speedK * 10;
  baseFov += (wantFov - baseFov) * (1 - Math.exp(-dt * 3));
  if (Math.abs(camera.fov - baseFov) > 0.01) {
    camera.fov = baseFov;
    camera.updateProjectionMatrix();
  }

  if (composer) composer.render();
  else renderer.render(scene, camera);

  // Telemetry at ~12 Hz
  if (now - teleTick > 80) {
    teleTick = now;
    const kmh = Math.round(speed * 4.1);
    tele.speed.textContent = kmh;
    const gears = [0, 6, 16, 26, 36, 47, 58, 68];
    tele.gear.textContent = speed < 0.5 ? 'N' : String(gears.findLastIndex(g => speed >= g) + 1);
    tele.thr.style.transform = `scaleX(${accelState > 0 ? 1 : accelState === 0 && speed > 1 ? 0.35 : 0})`;
    tele.brk.style.transform = `scaleX(${accelState < 0 ? 1 : 0})`;
    const sec = sectorAt(mod1(s));
    tele.sec.textContent = `S${sec}`;
    tele.sec.style.color = cssHex(SECTOR_COLORS[sec]);
  }

  requestAnimationFrame(frame);
}

showStop(0, true);
hint.textContent = '';
// Compile every shader up front (in parallel where the browser allows) so the first
// frames don't stall. Compile for the post-processing target, which is where the scene renders.
// ─── Time of day ─────────────────────────────────────────────────────────────
// Dark mode is the night race; light mode is golden hour: a low sun, a warm sky,
// long shadows, and the city's windows only just coming on. One value, dusk (0 = night,
// 1 = golden hour), blends every setting, so the theme toggle sweeps the light across.
const timeOfDay = (() => {
  const C = h => new THREE.Color(h);
  const NIGHT = {
    zenith: C(0x020309), horizon: C(HAZE), glow: C(0x3a2418), sun: 0, stars: 1,
    moon: 1, cloudLit: C(0x4a3832), cloudDark: C(0x0e1018), beams: 1,
    fog: C(HAZE), fogD: 0.0036, hemiSky: C(0x8090b8), hemiGround: C(0x050505), hemiI: 0.25,
    keyCol: C(0xfff1dc), keyI: 1.5, env: 0.18, exposure: 0.9, city: C(0x0a0c12), cityGlow: 0.55, cityFar: C(0x05070c), cityFarGlow: 0.42, ground: C(0x06070b), bloom: 0.55
  };
  const GOLD_HR = {
    zenith: C(0x1d2c52), horizon: C(0xd98a4e), glow: C(0xff8a3c), sun: 1, stars: 0,
    moon: 0, cloudLit: C(0xe0905a), cloudDark: C(0x6a6478), beams: 0.08,
    fog: C(0x8f6248), fogD: 0.0024, hemiSky: C(0xffc58e), hemiGround: C(0x2e2019), hemiI: 0.85,
    keyCol: C(0xffa65a), keyI: 3.1, env: 0.42, exposure: 1.02, city: C(0x3a3a44), cityGlow: 0.32, cityFar: C(0x6a4a3d), cityFarGlow: 0.1, ground: C(0x1c1714), bloom: 0.42
  };
  const NIGHT_KEY = new THREE.Vector3(26, 60, 18), SUN_KEY = SUN_DIR.clone().multiplyScalar(80);
  const lightOffset = NIGHT_KEY.clone();
  const tmpC = new THREE.Color();
  let dusk = document.body.classList.contains('light-mode') ? 1 : 0, target = dusk, settled = true;
  const mixC = (out, a, b, k) => out.copy(a).lerp(b, k);
  const mixN = (a, b, k) => a + (b - a) * k;
  function apply(k) {
    const A = NIGHT, B = GOLD_HR;
    const u = skyMat.uniforms;
    mixC(u.zenith.value, A.zenith, B.zenith, k);
    mixC(u.horizon.value, A.horizon, B.horizon, k);
    mixC(u.glow.value, A.glow, B.glow, k);
    u.sunAmt.value = mixN(A.sun, B.sun, k);
    u.moonAmt.value = mixN(A.moon, B.moon, k);
    mixC(u.cloudLit.value, A.cloudLit, B.cloudLit, k);
    mixC(u.cloudDark.value, A.cloudDark, B.cloudDark, k);
    carKit.setBeams(mixN(A.beams, B.beams, k));
    starMat.opacity = mixN(A.stars, B.stars, k);
    starMat.visible = starMat.opacity > 0.01;
    mixC(scene.fog.color, A.fog, B.fog, k);
    scene.fog.density = mixN(A.fogD, B.fogD, k);
    mixC(hemi.color, A.hemiSky, B.hemiSky, k);
    mixC(hemi.groundColor, A.hemiGround, B.hemiGround, k);
    hemi.intensity = mixN(A.hemiI, B.hemiI, k);
    mixC(flood.color, A.keyCol, B.keyCol, k);
    flood.intensity = mixN(A.keyI, B.keyI, k);
    lightOffset.lerpVectors(NIGHT_KEY, SUN_KEY, k);
    scene.environmentIntensity = mixN(A.env, B.env, k);
    renderer.toneMappingExposure = mixN(A.exposure, B.exposure, k);
    if (cityMat) { mixC(cityMat.color, A.city, B.city, k); cityMat.emissiveIntensity = mixN(A.cityGlow, B.cityGlow, k); }
    if (cityFarMat) { mixC(cityFarMat.color, A.cityFar, B.cityFar, k); cityFarMat.emissiveIntensity = mixN(A.cityFarGlow, B.cityFarGlow, k); }
    mixC(ground.material.color, A.ground, B.ground, k);
    if (bloom) bloom.strength = mixN(A.bloom, B.bloom, k);
    void tmpC;
  }
  apply(dusk);
  new MutationObserver(() => {
    const want = document.body.classList.contains('light-mode') ? 1 : 0;
    if (want !== target) { target = want; settled = false; }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  return {
    lightOffset,
    step(dt) {
      if (settled) return;
      const speed = REDUCED ? 100 : 1 / 2.4;           // a 2.4 second sweep
      dusk += Math.sign(target - dusk) * Math.min(Math.abs(target - dusk), dt * speed);
      apply(dusk * dusk * (3 - 2 * dusk));
      if (dusk === target) { settled = true; captureReflections(); }   // the wet track reflects the new sky
    }
  };
})();

// The wet track reflects the real night: one HDR snapshot of the finished scene
// (floodlights, skyline, set pieces) taken from the infield at startup, prefiltered
// so the damp asphalt blurs it and the puddles show it almost sharp.
function captureReflections() {
  try {
    const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
    const cube = new THREE.CubeCamera(0.5, 3000, rt);
    cube.position.set(center.x, GROUND_Y + 2.5, center.z);
    const carWas = car.visible;
    car.visible = false;
    cube.update(renderer, scene);
    car.visible = carWas;
    const env = pmrem.fromCubemap(rt.texture).texture;
    rt.dispose();
    const old = trackKit.wetMats[0] && trackKit.wetMats[0].envMap;
    trackKit.wetMats.forEach(m => { m.envMap = env; m.envMapIntensity = 1.1; m.needsUpdate = true; });
    if (old && old !== env && old !== scene.environment) old.dispose();
  } catch { /* stays a dry track */ }
}

(async () => {
  try {
    // Fewer shader variants: one-sided vs double-sided compiles twice, so make every lit
    // and unlit surface material double-sided (the closed meshes hide their backs anyway).
    scene.traverse(o => {
      if (!o.material) return;
      [].concat(o.material).forEach(m => {
        if ((m.isMeshStandardMaterial || m.isMeshBasicMaterial) && m.side !== THREE.DoubleSide) {
          m.side = THREE.DoubleSide;
          m.needsUpdate = true;
        }
      });
    });
    setLoad(0.6, 'Lighting it up');
    await trackKit.ready;
    // upload every texture now rather than on the frame that first sees it
    const seen = new Set();
    scene.traverse(o => {
      if (!o.material) return;
      [].concat(o.material).forEach(m => {
        ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap'].forEach(k => {
          const t = m[k];
          if (t && !seen.has(t)) { seen.add(t); renderer.initTexture(t); }
        });
      });
    });
    if (composer) renderer.setRenderTarget(composer.readBuffer);
    await renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    setLoad(0.86);
    // the post-processing passes have their own shaders; warm those too
    if (composer) {
      const quad = new THREE.PlaneGeometry(2, 2);
      const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      // bloom works in off-screen buffers (linear)…
      const offscreen = new THREE.Scene();
      [bloom.materialHighPassFilter, ...(bloom.separableBlurMaterials || []), bloom.compositeMaterial,
        bloom.blendMaterial, bloom.copyMaterial, gradePass.material]
        .filter(Boolean)
        .forEach(m => offscreen.add(new THREE.Mesh(quad, m)));
      renderer.setRenderTarget(composer.readBuffer);
      await renderer.compileAsync(offscreen, ortho);
      renderer.setRenderTarget(null);
      // …and the output pass draws to the screen with tone mapping + sRGB, set the way it sets them itself
      const om = outputPass.material;
      om.defines = { SRGB_TRANSFER: '', ACES_FILMIC_TONE_MAPPING: '' };
      om.needsUpdate = true;
      outputPass._outputColorSpace = renderer.outputColorSpace;
      outputPass._toneMapping = renderer.toneMapping;
      const onscreen = new THREE.Scene();
      onscreen.add(new THREE.Mesh(quad, om));
      await renderer.compileAsync(onscreen, ortho);
    }
  } catch { /* fall through and compile lazily */ }
  renderer.setRenderTarget(null);
  // one real frame behind the loading bar: compiles the shadow pass and settles the GPU
  // before the start lights begin, so the countdown never hitches
  try {
    if (composer) composer.render(); else renderer.render(scene, camera);
  } catch { /* first frame in the loop will try again */ }
  await new Promise(r => requestAnimationFrame(r));
  setLoad(1, 'Ready');
  document.body.classList.add('circuit-ready');
  // the reflection snapshot is taken once the circuit is showing, not behind the loader:
  // the wet track starts out reflecting the room light and gains the real night a moment later
  const snap = () => captureReflections();
  if ('requestIdleCallback' in window) requestIdleCallback(snap, { timeout: 1200 }); else setTimeout(snap, 400);
  hint.textContent = 'scroll, arrow keys or click a board';
  introStart = performance.now();
  last = performance.now();
  requestAnimationFrame(frame);
  // journey.html#t3 opens parked at turn 3 (shareable, and skips the start sequence)
  const deep = /^#t(\d)$/.exec(location.hash);
  const deepIdx = deep ? Number(deep[1]) : 0;
  if (deep && deepIdx < STOPS.length) {
    userActed();
    current = deepIdx;
    s = target = STOPS[deepIdx].u;
    arrivedAt = performance.now();
    showStop(deepIdx, true);
    STOPS[deepIdx].board.material.opacity = 0;
    const { t: tan, side: sd } = frameAt(s);
    const rig = heroRig(racingPoint(s), tan.clone().setY(0).normalize(), sd, STOPS[deepIdx], 0);
    camPos.copy(rig.pos); camLook.copy(rig.look);
  } else {
    runLights();
  }
})();

function showNoWebGL() {
  document.getElementById('corner-company').textContent = 'No 3D here';
  document.getElementById('corner-note').innerHTML =
    'Your browser couldn\'t start WebGL. The full list of roles is on the <a href="./index.html#work-experience-section">home page</a>.';
}
