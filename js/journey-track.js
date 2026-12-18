// ─── Journey: the circuit itself ─────────────────────────────────────────────
// Surface, paint, kerbs, walls, fencing, lights and trackside furniture.
// Everything is built along the centerline curve with lateral offsets.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const GOLD = 0xCFB991;

export function buildTrack(ctx) {
  const {
    scene, STOPS, LENGTH, W, RUNOFF, GROUND_Y, at, frameAt, mod1, hdr, renderer, MOBILE,
    LAST_DRIVEN, SECTOR_COLORS, sectorAt, racingOffset = () => 0
  } = ctx;
  const ANISO = renderer.capabilities.getMaxAnisotropy();
  const decal = (extra = {}) => ({
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, ...extra
  });

  // ── Geometry builder ──────────────────────────────────────────────────────
  // band(): a strip between two lateral offsets. Options:
  //   liftA/liftB  height at off0 / off1 (lets kerbs slope)
  //   quad(u)      colour for a whole quad, or false to skip it (stripes, dashes)
  //   vert(u, off) colour per vertex (smooth variation)
  //   across       subdivisions across the width
  //   uv           'track' (metres) or 'local' (0..1 over the band)
  class Builder {
    constructor() { this.pos = []; this.col = []; this.uv = []; }
    tri(a, b, c, ca, cb, cc, ua, ub, uc) {
      for (const [v, col, uv] of [[a, ca, ua], [b, cb, ub], [c, cc, uc]]) {
        this.pos.push(v.x, v.y, v.z);
        if (col) this.col.push(col.r, col.g, col.b);
        this.uv.push(uv[0], uv[1]);
      }
    }
    band(u0, u1, off0, off1, o = {}) {
      const { liftA = 0, liftB = liftA, quad, vert, step = 0.5, across = 1, uv = 'track', uvScale = W, shift = null } = o;
      const steps = Math.max(1, Math.ceil(Math.abs(u1 - u0) * LENGTH / step));
      for (let k = 0; k < steps; k++) {
        const ua = u0 + (u1 - u0) * k / steps, ub = u0 + (u1 - u0) * (k + 1) / steps;
        const qc = quad ? quad(ua, k) : null;
        if (qc === false) continue;
        for (let j = 0; j < across; j++) {
          const fa = j / across, fb = (j + 1) / across;
          const oa = off0 + (off1 - off0) * fa, ob = off0 + (off1 - off0) * fb;
          const la = liftA + (liftB - liftA) * fa, lb = liftA + (liftB - liftA) * fb;
          const sa = shift ? shift(ua) : 0, sb = shift ? shift(ub) : 0;   // lateral drift of the whole band
          const p00 = at(ua, oa + sa, la), p01 = at(ub, oa + sb, la), p11 = at(ub, ob + sb, lb), p10 = at(ua, ob + sa, lb);
          const c = (u, off) => qc || (vert ? vert(u, off) : null);
          const UV = (u, off, f) => (uv === 'local'
            ? [f, (u - u0) / (u1 - u0)]
            : [off / uvScale, (u * LENGTH) / uvScale]);
          const t00 = UV(ua, oa, fa), t01 = UV(ub, oa, fa), t11 = UV(ub, ob, fb), t10 = UV(ua, ob, fb);
          this.tri(p00, p01, p11, c(ua, oa), c(ub, oa), c(ub, ob), t00, t01, t11);
          this.tri(p00, p11, p10, c(ua, oa), c(ub, ob), c(ua, ob), t00, t11, t10);
        }
      }
      return this;
    }
    // Vertical face at a lateral offset from y0 to y1 above the track (y1 = null: down to the ground)
    fence(off, y0, y1, { step = 1, uLen = 1, flipU = false, skip = null } = {}) {
      const steps = Math.ceil(LENGTH / step);
      for (let k = 0; k < steps; k++) {
        if (skip && skip((k + 0.5) / steps)) continue;
        const a = at(k / steps, off, y0), b = at((k + 1) / steps, off, y0);
        const top = (p) => (y1 === null ? new THREE.Vector3(p.x, GROUND_Y, p.z) : p.clone().setY(p.y - y0 + y1));
        const a2 = top(a), b2 = top(b);
        let ua = (k * step) / uLen, ub = ((k + 1) * step) / uLen;
        if (flipU) { ua = -ua; ub = -ub; }
        this.tri(a, b, b2, null, null, null, [ua, 0], [ub, 0], [ub, 1]);
        this.tri(a, b2, a2, null, null, null, [ua, 0], [ub, 1], [ua, 1]);
      }
      return this;
    }
    mesh(mat, { receive = false, cast = false } = {}) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
      if (this.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = receive && !MOBILE;
      m.castShadow = cast && !MOBILE;
      scene.add(m);
      return m;
    }
  }

  // ── Procedural textures ───────────────────────────────────────────────────
  // The pixels come from js/asphalt-worker.js (started in the page head). The textures
  // exist now so the material compiles with them; their pixels land before first render.
  function asphaltMaps() {
    const make = linear => {
      const t = new THREE.DataTexture(new Uint8Array([40, 40, 41, 255]), 1, 1);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = ANISO;
      t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      t.needsUpdate = true;
      return t;
    };
    const out = { map: make(false), normalMap: make(true), roughMap: make(true) };
    const fill = r => {
      for (const k of ['map', 'normalMap', 'roughMap']) {
        out[k].image = { data: new Uint8Array(r[k].buffer), width: r.S, height: r.S };
        out[k].needsUpdate = true;
      }
    };
    out.ready = (window.asphaltPixels || Promise.reject()).then(fill).catch(() => {});
    return out;
  }

  function canvasTex(w, h, draw, { repeat = false, linear = false } = {}) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.anisotropy = ANISO;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  // smooth 1-D variation along the lap, for patches of newer/older tarmac
  const lapNoise = u => {
    const d = u * LENGTH;
    return Math.sin(d * 0.045) * 0.5 + Math.sin(d * 0.113 + 1.7) * 0.3 + Math.sin(d * 0.27 + 4.1) * 0.2;
  };
  const brakingZone = u => {
    let k = 0;
    STOPS.slice(1).forEach(st => {
      const d = (mod1(st.u - u) * LENGTH);      // distance before the apex
      if (d > 0 && d < 45) k = Math.max(k, Math.sin((d / 45) * Math.PI) * (d < 8 ? d / 8 : 1));
    });
    return k;
  };

  // ── Racing surface ────────────────────────────────────────────────────────
  const tex = asphaltMaps();
  const asphalt = new THREE.MeshStandardMaterial({
    map: tex.map, normalMap: tex.normalMap, normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: tex.roughMap, roughness: 1, metalness: 0, vertexColors: true, side: THREE.DoubleSide
  });
  // After rain: the whole surface is damp, and standing water collects in patches.
  // Puddles come from world-space noise (so they never repeat with the texture tile):
  // darker, near-mirror and flat, so they pick up the floodlights and the skyline.
  // Floodlight heads, filled in when the masts are built further down; the shader
  // reads them at compile time to paint each lamp's reflection into the wet surface.
  const lampHeads = [];
  asphalt.onBeforeCompile = sh => {
    sh.uniforms.wetLights = { value: lampHeads.length ? lampHeads : [new THREE.Vector3(0, -999, 0)] };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWetPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vWetPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
#define WET_N ${Math.max(lampHeads.length, 1)}
varying vec3 vWetPos;
uniform vec3 wetLights[WET_N];
float wetHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wetNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wetHash(i), wetHash(i + vec2(1.0, 0.0)), f.x),
             mix(wetHash(i + vec2(0.0, 1.0)), wetHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec2 wq = vWetPos.xz;
  float wn = wetNoise(wq * 0.11) * 0.55 + wetNoise(wq * 0.31 + 3.1) * 0.3 + wetNoise(wq * 1.3 + 7.7) * 0.15;
  float wet = smoothstep(0.56, 0.63, wn);
  diffuseColor.rgb *= mix(0.8, 0.42, wet);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor * 0.58, 0.04, wet);`)
      // each lamp's mirror image, stretched toward the viewer the way lights smear on a
      // wet road: sharp in the puddles, a long soft streak across the damp tarmac
      .replace('#include <opaque_fragment>', `
  vec3 wv = normalize(vWetPos - cameraPosition);
  vec3 wr = normalize(cross(wv, vec3(0.0, 1.0, 0.0)));
  float glint = 0.0;
  for (int i = 0; i < WET_N; i++) {
    vec3 L = wetLights[i];
    L.y = 2.0 * vWetPos.y - L.y;
    vec3 toL = L - cameraPosition;
    float dL = length(toL);
    vec3 dv = toL / dL - wv;
    float h = dot(dv, wr);
    float a = length(dv - wr * h);
    float w = mix(2.6, 0.7, wet) / dL;
    glint += exp(-(h * h) / (w * w) - (a * a) / (w * w * mix(60.0, 14.0, wet))) * exp(-dL / 260.0);
  }
  outgoingLight += vec3(1.0, 0.93, 0.8) * glint * mix(0.35, 2.4, wet);
#include <opaque_fragment>`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize(mix(normal, nonPerturbedNormal, wet));`);
  };
  asphalt.customProgramCacheKey = () => 'wet-asphalt';
  const wetMats = [asphalt];
  new Builder().band(0, 1, -W / 2, W / 2, {
    step: 1, across: 10, uvScale: 6,
    vert: (u, off) => {
      // rubber laid down along the racing line, darker where cars brake, dusty off-line
      const rubber = Math.exp(-(((off - racingOffset(u)) / 1.5) ** 2)) * (0.16 + 0.22 * brakingZone(u));
      const dust = THREE.MathUtils.smoothstep(Math.abs(off), 2.6, 3.9) * 0.18;
      const patch = lapNoise(u) * 0.07;
      const v = 0.62 - rubber * 0.6 + dust * 0.6 + patch * 0.6;
      return new THREE.Color(v, v, v * 1.02);
    }
  }).mesh(asphalt, { receive: true });

  // Skid marks into every braking zone
  {
    const skid = canvasTex(128, 512, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        let x = 10 + Math.random() * (w - 20);
        const a = 0.05 + Math.random() * 0.22;
        c.strokeStyle = `rgba(0,0,0,${a})`;
        c.lineWidth = 2 + Math.random() * 6;
        c.beginPath();
        const y0 = Math.random() * h * 0.4, y1 = h * (0.6 + Math.random() * 0.4);
        c.moveTo(x, y0);
        for (let y = y0; y < y1; y += 16) { x += (Math.random() - 0.5) * 2.2; c.lineTo(x, y); }
        c.stroke();
      }
      // fade at both ends
      c.globalCompositeOperation = 'destination-in';
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.25, 'rgba(0,0,0,1)');
      g.addColorStop(0.8, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    const mat = new THREE.MeshBasicMaterial(decal({ map: skid, transparent: true, depthWrite: false, opacity: 0.9 }));
    const b = new Builder();
    STOPS.slice(1).filter(st => !st.upcoming).forEach(st => {
      // one strip per tyre track, sliding across with the braking line
      for (const off of [-0.9, 0.9]) b.band(st.u - 40 / LENGTH, st.u - 4 / LENGTH, off - 0.45, off + 0.45, { liftA: 0.006, uv: 'local', step: 1, shift: racingOffset });
    });
    b.mesh(mat);
  }

  // ── Paint ─────────────────────────────────────────────────────────────────
  const whitePaint = new THREE.MeshStandardMaterial(decal({ color: 0xd8d8d2, roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.06 }));
  new Builder()
    .band(0, 1, W / 2 - 0.42, W / 2 - 0.18, { liftA: 0.01, step: 1 })
    .band(0, 1, -W / 2 + 0.18, -W / 2 + 0.42, { liftA: 0.01, step: 1 })
    .mesh(whitePaint, { receive: true });

  // Sector line: S1 red, S2 blue, S3 yellow, dashed and dim after the last corner driven
  {
    const solidEnd = LAST_DRIVEN === STOPS.length - 1 ? 1.01 : STOPS[LAST_DRIVEN].u + 0.02;
    new Builder().band(0, 1, -0.05, 0.05, {
      liftA: 0.02, step: 0.4,
      quad: ua => {
        const c = SECTOR_COLORS[sectorAt(ua)];
        if (ua <= solidEnd) return hdr(c, 0.7);
        return Math.floor(ua * LENGTH / 1.6) % 2 ? false : hdr(c, 0.28);
      }
    }).mesh(new THREE.MeshBasicMaterial(decal({ vertexColors: true })));
  }

  // Start line and the starting grid: there is no chequered finish on this circuit
  {
    const b = new Builder();
    b.band(-0.6 / LENGTH, 0, -W / 2, W / 2, { liftA: 0.015 });
    b.mesh(new THREE.MeshStandardMaterial(decal({ color: 0xe6e4dc, roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.08 })), { receive: true });

    const grid = new Builder();
    const slotNums = [];
    for (let i = 0; i < 6; i++) {
      const d = 9 + i * 8;                       // metres behind the line
      const off = i % 2 ? 1.9 : -1.9;
      const uf = -d / LENGTH, ub = -(d + 0.25) / LENGTH, ubox = -(d + 1.6) / LENGTH;
      grid.band(ub, uf, off - 0.85, off + 0.85, { liftA: 0.012 });               // front bar
      grid.band(ubox, uf, off - 0.85, off - 0.65, { liftA: 0.012 });             // sides
      grid.band(ubox, uf, off + 0.65, off + 0.85, { liftA: 0.012 });
      slotNums.push({ u: -(d + 0.9) / LENGTH, off: off + (off > 0 ? 1.35 : -1.35), n: i + 1 });
    }
    grid.mesh(whitePaint, { receive: true });
    slotNums.forEach(({ u, off, n }) => {
      const t = canvasTex(128, 128, (c) => {
        c.fillStyle = 'rgba(220,220,212,0.9)';
        c.font = '700 110px "Fira Code", monospace';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(n), 64, 70);
      });
      const { p, t: tan } = frameAt(u);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial(decal({ map: t, transparent: true, depthWrite: false, color: 0xaaaaaa })));
      m.position.copy(at(u, off, 0.013));
      m.rotation.order = 'YXZ';
      m.rotation.y = Math.atan2(tan.x, tan.z) + Math.PI;
      m.rotation.x = -Math.PI / 2;
      scene.add(m);
    });
  }

  // ── Kerbs: raised, sloped, striped ────────────────────────────────────────
  {
    const red = new THREE.Color(0xc4182a), white = new THREE.Color(0xe6e6e0);
    const dimRed = new THREE.Color(0x4a1a20), dimWhite = new THREE.Color(0x4a4a48);
    const b = new Builder();
    STOPS.slice(1).forEach(st => {
      const span = 17 / LENGTH;
      const [r, w] = st.upcoming ? [dimRed, dimWhite] : [red, white];
      const quad = ua => (Math.floor(mod1(ua) * LENGTH / 1.1) % 2 ? r : w);
      for (const s of [-1, 1]) {
        const e = W / 2;
        // inner slope, flat top, outer slope
        b.band(st.u - span, st.u + span, s * e, s * (e + 0.3), { liftA: 0.0, liftB: 0.075, quad, step: 0.275 });
        b.band(st.u - span, st.u + span, s * (e + 0.3), s * (e + 1.05), { liftA: 0.075, liftB: 0.075, quad, step: 0.275 });
        b.band(st.u - span, st.u + span, s * (e + 1.05), s * (e + 1.3), { liftA: 0.075, liftB: 0.0, quad, step: 0.275 });
      }
    });
    b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.0, side: THREE.DoubleSide }), { receive: true });
  }

  // ── Run-off: painted green band, then tarmac to the wall ──────────────────
  {
    const green = canvasTex(64, 256, (c, w, h) => {
      c.fillStyle = '#1d3f28'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 64) { c.fillStyle = '#183522'; c.fillRect(0, y, w, 32); }
      for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; c.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
    }, { repeat: true });
    new Builder()
      .band(0, 1, W / 2, W / 2 + 2.4, { liftA: -0.004, step: 1, uvScale: 4 })
      .band(0, 1, -W / 2 - 2.4, -W / 2, { liftA: -0.004, step: 1, uvScale: 4 })
      .mesh(new THREE.MeshStandardMaterial({ map: green, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1 }), { receive: true });

    // same shader as the racing surface, just darker and rougher-looking via vertex colour
    const runoff = asphalt.clone();
    runoff.onBeforeCompile = asphalt.onBeforeCompile;   // the rain falls on the run-off too
    runoff.customProgramCacheKey = asphalt.customProgramCacheKey;
    const dull = () => new THREE.Color(0.36, 0.36, 0.38);
    new Builder()
      .band(0, 1, W / 2 + 2.4, RUNOFF, { liftA: -0.01, step: 1, uvScale: 6, vert: dull })
      .band(0, 1, -RUNOFF, -W / 2 - 2.4, { liftA: -0.01, step: 1, uvScale: 6, vert: dull })
      .mesh(runoff, { receive: true });
    wetMats.push(runoff);
  }

  // The high stretch between T3 and T4 stands on an open viaduct instead of an embankment
  const BR0 = STOPS[3].u + 26 / LENGTH, BR1 = STOPS[4].u - 26 / LENGTH;
  const onBridge = u => u > BR0 && u < BR1;

  // ── Walls: concrete with trackside boards, catch fence on top ─────────────
  {
    // embankment under the elevated sections
    const bank = new THREE.MeshStandardMaterial({ color: 0x0c0d12, roughness: 1, side: THREE.DoubleSide });
    new Builder().fence(-RUNOFF - 0.35, -0.01, null, { skip: onBridge }).fence(RUNOFF + 0.35, -0.01, null, { skip: onBridge })
      .mesh(bank);

    // Trackside boards belong to the place, the way a street circuit brands by city:
    // each corner's stretch of wall carries its city and year, Purdue's start carries
    // Boiler Up, and the walls in between are plain, striped in that sector's colour.
    const PANEL = 6; // metres per board
    const CELL_W = 768, CELL_H = 128, COLS = 4, ROWS = 4;
    const hexOf = n => '#' + new THREE.Color(n).getHexString();
    const cells = [];   // { draw(c, x0, y0) }
    const cell = draw => cells.push(draw) - 1;
    const boardFont = (c, text, weight, max, start) => {
      let size = start;
      c.fontStretch = 'semi-condensed';
      do { c.font = `${weight} ${size}px "Archivo", "Inter", sans-serif`; size -= 2; } while (c.measureText(text).width > max && size > 20);
    };
    const chevron = {}, plain = {};
    for (const sec of [1, 2, 3]) {
      const col = hexOf(SECTOR_COLORS[sec]);
      chevron[sec] = cell((c, x0, y0) => {
        c.fillStyle = '#0b0b0d'; c.fillRect(x0, y0, CELL_W, CELL_H);
        c.fillStyle = col;
        for (let k = 0; k < 6; k++) {
          const x = x0 + 70 + k * 112;
          c.beginPath(); c.moveTo(x, y0 + 22); c.lineTo(x + 46, y0 + 22); c.lineTo(x + 92, y0 + 64);
          c.lineTo(x + 46, y0 + 106); c.lineTo(x, y0 + 106); c.lineTo(x + 46, y0 + 64); c.closePath(); c.fill();
        }
      });
      plain[sec] = cell((c, x0, y0) => {
        c.fillStyle = '#0b0b0d'; c.fillRect(x0, y0, CELL_W, CELL_H);
        c.fillStyle = col; c.fillRect(x0, y0 + CELL_H - 20, CELL_W, 8);
      });
    }
    // a place board: the city large, the year in the sector's colour
    const placeBoard = (city, year, sec, inverse = false) => cell((c, x0, y0) => {
      const col = sec ? hexOf(SECTOR_COLORS[sec]) : '#CFB991';
      c.fillStyle = inverse ? col : '#0b0b0d'; c.fillRect(x0, y0, CELL_W, CELL_H);
      c.textBaseline = 'middle';
      boardFont(c, city, 800, year ? 470 : 660, 84);
      const cw = c.measureText(city).width;
      let yw = 0;
      if (year) { boardFont(c, year, 700, 160, 56); yw = c.measureText(year).width + 30; }
      const start = x0 + (CELL_W - cw - yw) / 2;
      boardFont(c, city, 800, year ? 470 : 660, 84);
      c.textAlign = 'left';
      c.fillStyle = inverse ? '#0b0b0d' : '#f2f1ec';
      c.fillText(city, start, y0 + 68);
      if (year) {
        boardFont(c, year, 700, 160, 56);
        c.fillStyle = inverse ? '#0b0b0d' : col;
        c.fillText(year, start + cw + 30, y0 + 70);
      }
    });
    const purdue = [placeBoard('Boiler Up', '', 0), placeBoard('West Lafayette', '', 0, true)];
    // one place per corner, by stop index. Algoverse was remote, so its corner has no
    // place board: its wall keeps the sector's chevrons
    const CITY = { 1: ['Ho Chi Minh City', '2024'], 3: ['Ho Chi Minh City', '2025'], 4: ['Carmel', '2026'], 5: ['Chicago', '2026'], 6: ['Palo Alto', '2027'] };
    const cornerCells = {};
    STOPS.forEach((st, i) => { if (CITY[i]) cornerCells[i] = placeBoard(CITY[i][0], CITY[i][1], st.sector); });

    const boardTex = canvasTex(CELL_W * COLS, CELL_H * ROWS, (c) => {
      cells.forEach((draw, i) => {
        const x0 = (i % COLS) * CELL_W, y0 = Math.floor(i / COLS) * CELL_H;
        draw(c, x0, y0);
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x0, y0, 3, CELL_H); c.fillRect(x0 + CELL_W - 3, y0, 3, CELL_H);   // panel joints
        c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(x0, y0, CELL_W, 8);
        for (let k = 0; k < 400; k++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; c.fillRect(x0 + Math.random() * CELL_W, y0 + Math.random() * CELL_H, 2, 2); }
        const gr = c.createLinearGradient(0, y0 + 96, 0, y0 + CELL_H);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.4)');
        c.fillStyle = gr; c.fillRect(x0, y0 + 96, CELL_W, 32);
      });
    });

    // which board a panel shows, from where it sits on the lap
    const metresFrom = (u, at) => Math.abs(((u - at + 1.5) % 1) - 0.5) * LENGTH;
    function boardAt(p, nPanels) {
      const u = (p + 0.5) / nPanels;
      if (metresFrom(u, 0) < 42) return purdue[p % 2];
      for (const [i, c] of Object.entries(cornerCells)) {
        if (metresFrom(u, STOPS[i].u) < 30) return p % 3 === 1 ? chevron[STOPS[i].sector] : c;
      }
      const sec = sectorAt(u);
      return p % 4 === 0 ? chevron[sec] : plain[sec];
    }
    function boardWall(off, flip) {
      const b = new Builder();
      const nPanels = Math.round(LENGTH / PANEL), SEG = 6, steps = nPanels * SEG;
      for (let k = 0; k < steps; k++) {
        const p = Math.floor(k / SEG), f0 = (k % SEG) / SEG, f1 = (k % SEG + 1) / SEG;
        const id = boardAt(p, nPanels), col = id % COLS, row = Math.floor(id / COLS);
        const uA = (col + (flip ? 1 - f0 : f0)) / COLS, uB = (col + (flip ? 1 - f1 : f1)) / COLS;
        const v0 = 1 - (row + 1) / ROWS + 0.006, v1 = 1 - row / ROWS - 0.006;   // inset so mipmaps don't pick up the next row
        const a = at(k / steps, off, 0), bb = at((k + 1) / steps, off, 0);
        const a2 = a.clone().setY(a.y + 1.05), b2 = bb.clone().setY(bb.y + 1.05);
        b.tri(a, bb, b2, null, null, null, [uA, v0], [uB, v0], [uB, v1]);
        b.tri(a, b2, a2, null, null, null, [uA, v0], [uB, v1], [uA, v1]);
      }
      return b;
    }
    const wallMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.7, side: THREE.FrontSide });
    // one face per side, each wound so its front faces the track and text reads left to right
    boardWall(-RUNOFF, false).mesh(wallMat, { receive: true });
    boardWall(RUNOFF, true).mesh(wallMat, { receive: true });
    // backs and caps in plain concrete
    const concrete = new THREE.MeshStandardMaterial({ color: 0x55565a, roughness: 0.9, side: THREE.DoubleSide });
    new Builder()
      .fence(-RUNOFF - 0.35, 0, 1.05).fence(RUNOFF + 0.35, 0, 1.05)
      .band(0, 1, -RUNOFF - 0.35, -RUNOFF, { liftA: 1.05, step: 1 })
      .band(0, 1, RUNOFF, RUNOFF + 0.35, { liftA: 1.05, step: 1 })
      .mesh(concrete, { receive: true });
    // the board faces are single-sided, so make sure each side's front points inward
    wallMat.side = THREE.DoubleSide;

    // catch fence
    const mesh = canvasTex(128, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = 'rgba(190,195,200,1)'; c.lineWidth = 3;
      for (let i = -h; i < w + h; i += 32) {
        c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke();
        c.beginPath(); c.moveTo(i + h, 0); c.lineTo(i, h); c.stroke();
      }
    }, { repeat: true });
    mesh.repeat.set(1, 3.2);
    const fenceMat = new THREE.MeshStandardMaterial({
      map: mesh, alphaTest: 0.4, alphaToCoverage: true, transparent: false, color: 0x7d8288, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide
    });
    new Builder().fence(-RUNOFF - 0.18, 1.05, 4.2, { uLen: 1 }).fence(RUNOFF + 0.18, 1.05, 4.2, { uLen: 1 }).mesh(fenceMat);

    // posts and top cable
    const POST = 5;
    const n = Math.floor(LENGTH / POST);
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 6), new THREE.MeshStandardMaterial({ color: 0x6d7076, metalness: 0.8, roughness: 0.35 }), n * 2);
    const m4 = new THREE.Matrix4();
    let idx = 0;
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const p = at(i / n, s * (RUNOFF + 0.18), 1.05 + 1.7);
      m4.makeTranslation(p.x, p.y, p.z);
      posts.setMatrixAt(idx++, m4);
    }
    scene.add(posts);
  }

  // ── Floodlight masts and the pools of light they throw ────────────────────
  const lampMat = new THREE.MeshBasicMaterial({ color: hdr(0xfff3dd, 4.2) });
  const mastUs = [];
  // Masts and gantries are dozens of small parts each. Rather than add them as separate
  // meshes (hundreds of draw calls, doubled by the shadow pass), bake every part into
  // one merged mesh per material: a handful of draw calls for all of them.
  const buckets = new Map();
  const bake = (root) => {
    root.updateMatrixWorld(true);
    root.traverse(o => {
      if (!o.isMesh) return;
      if (!buckets.has(o.material)) buckets.set(o.material, []);
      buckets.get(o.material).push(o.geometry.clone().applyMatrix4(o.matrixWorld));
    });
  };
  const flushBuckets = () => {
    for (const [mat, geos] of buckets) {
      const m = new THREE.Mesh(mergeGeometries(geos), mat);
      m.castShadow = !MOBILE && !mat.transparent;   // light pools don't cast
      scene.add(m);
      geos.forEach(g => g.dispose());
    }
    buckets.clear();
  };
  const curveTurn = u => {
    const a = frameAt(u - 0.01).t, b = frameAt(u + 0.01).t;
    return (a.x * b.z - a.z * b.x) > 0 ? 1 : -1;
  };
  {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2c31, metalness: 0.7, roughness: 0.45 });
    const pool = canvasTex(128, 128, (c, w, h) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,240,215,0.55)'); g.addColorStop(0.5, 'rgba(255,240,215,0.18)'); g.addColorStop(1, 'rgba(255,240,215,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    const poolMat = new THREE.MeshBasicMaterial(decal({ map: pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.32 }));
    const SPACING = 38;
    const count = Math.floor(LENGTH / SPACING);
    mastUs.length = 0;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const s = i % 2 ? 1 : -1;
      // keep masts from standing in front of a corner board
      if (STOPS.some((st, k) => k > 0 && st.outer === s && Math.abs(((u - st.u + 1.5) % 1) - 0.5) * LENGTH < 16)) continue;
      const { t } = frameAt(u);
      mastUs.push(u);
      const base = at(u, s * (RUNOFF + 2.4));
      const g = new THREE.Group();
      g.position.set(base.x, GROUND_Y, base.z);
      const H = 15 + (base.y - GROUND_Y);
      lampHeads.push(new THREE.Vector3(base.x, GROUND_Y + H - 0.3, base.z));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, H, 8), poleMat);
      pole.position.y = H / 2;
      g.add(pole);
      // head frame leaning over the track
      const head = new THREE.Group();
      head.position.y = H;
      g.add(head);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 0.25), poleMat);
      head.add(frame);
      for (let k = 0; k < 4; k++) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.12), lampMat);
        lamp.position.set(-1.2 + k * 0.8, -0.3, 0.2);
        head.add(lamp);
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.3), poleMat);
        housing.position.set(-1.2 + k * 0.8, -0.3, 0.02);
        head.add(housing);
      }
      // face the track
      const target = at(u, 0);
      head.lookAt(target.x, g.position.y + H - 6, target.z);
      head.rotateY(0); // lamps on the +z face point at the track
      // align frame along the track direction
      g.rotation.y = 0;
      bake(g);
      // pool of light on the tarmac
      const poolMesh = new THREE.Mesh(new THREE.CircleGeometry(9, 32), poolMat);
      const pc = at(u, s * 1.5, 0.02);
      poolMesh.position.copy(pc);
      poolMesh.rotation.x = -Math.PI / 2;
      poolMesh.rotation.z = -Math.atan2(t.x, t.z);
      poolMesh.scale.set(0.8, 1.4, 1);
      bake(poolMesh);
    }
  }

  // ── 3-2-1 distance boards before every corner ─────────────────────────────
  {
    const tex123 = [1, 2, 3].map(nStripes => canvasTex(128, 192, (c, w, h) => {
      c.fillStyle = '#e9e6df'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#111';
      for (let i = 0; i < nStripes; i++) {
        c.save();
        c.translate(w / 2, (h / (nStripes + 1)) * (i + 1));
        c.rotate(-0.5);
        c.fillRect(-w, -9, w * 2, 18);
        c.restore();
      }
      c.strokeStyle = '#111'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
    }));
    const postMat = new THREE.MeshStandardMaterial({ color: 0x3a3c42, roughness: 0.6 });
    STOPS.slice(1).forEach(st => {
      [3, 2, 1].forEach((nS, i) => {
        const d = 30 - i * 9;
        const u = st.u - d / LENGTH;
        const { t } = frameAt(u);
        const base = at(u, st.outer * (W / 2 + 2.0));
        const g = new THREE.Group();
        g.position.copy(base);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), postMat);
        post.position.y = 0.7;
        g.add(post);
        const board = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.1), new THREE.MeshStandardMaterial({ map: tex123[nS - 1], roughness: 0.6, side: THREE.DoubleSide }));
        board.position.y = 1.65;
        g.add(board);
        // face oncoming cars
        g.rotation.y = Math.atan2(-t.x, -t.z);
        g.traverse(o => { o.castShadow = !MOBILE; });
        scene.add(g);
      });
    });
  }

  // ── The viaduct ───────────────────────────────────────────────────────────
  // A deck with a thick fascia, a line of gold light under each edge, abutments where
  // it meets the embankment, and pairs of round piers, each washed with light from its foot.
  {
    const concrete = new THREE.MeshStandardMaterial({ color: 0x3a3b40, roughness: 0.85, side: THREE.DoubleSide });
    const E = RUNOFF + 0.35, DEPTH = 1.1;
    const deck = new Builder()
      .band(BR0, BR1, -E, E, { liftA: -DEPTH, step: 1 })
      .fence(-E, 0, -DEPTH, { skip: u => !onBridge(u) }).fence(E, 0, -DEPTH, { skip: u => !onBridge(u) });
    // abutments: close the embankment off at both ends
    for (const u of [BR0, BR1]) {
      const a = at(u, -E, 0), b = at(u, E, 0);
      const a2 = new THREE.Vector3(a.x, GROUND_Y, a.z), b2 = new THREE.Vector3(b.x, GROUND_Y, b.z);
      deck.tri(a, b, b2, null, null, null, [0, 0], [1, 0], [1, 1]);
      deck.tri(a, b2, a2, null, null, null, [0, 0], [1, 1], [0, 1]);
    }
    deck.mesh(concrete, { receive: true, cast: true });
    // gold light along the underside of both edges
    new Builder()
      .fence(-E - 0.01, -DEPTH + 0.12, -DEPTH + 0.2, { skip: u => !onBridge(u) })
      .fence(E + 0.01, -DEPTH + 0.12, -DEPTH + 0.2, { skip: u => !onBridge(u) })
      .mesh(new THREE.MeshBasicMaterial({ color: hdr(0xCFB991, 2.2), side: THREE.DoubleSide }));

    const span = (BR1 - BR0) * LENGTH, nP = Math.max(2, Math.round(span / 13));
    const piers = [];
    for (let i = 0; i <= nP; i++) {
      const u = BR0 + (BR1 - BR0) * (0.06 + 0.88 * i / nP);
      for (const s of [-1, 1]) {
        const top = at(u, s * (RUNOFF - 1.6), -DEPTH);
        if (top.y - GROUND_Y < 2) continue;
        piers.push({ x: top.x, z: top.z, h: top.y - GROUND_Y });
      }
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    const pierMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.62, 0.72, 1, 20), concrete, piers.length);
    const washTex = canvasTex(8, 128, (c, w, h) => {
      const g = c.createLinearGradient(0, h, 0, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.5, 'rgba(255,255,255,0.15)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    const wash = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.66, 0.76, 1, 20, 1, true),
      new THREE.MeshBasicMaterial({ map: washTex, color: hdr(0xffc98a, 0.55), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), piers.length);
    const foot = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.12, 0.5), new THREE.MeshBasicMaterial({ color: hdr(0xffd9a0, 3) }), piers.length);
    piers.forEach((p, i) => {
      pierMesh.setMatrixAt(i, m4.compose(v.set(p.x, GROUND_Y + p.h / 2, p.z), q, sc.set(1, p.h, 1)));
      const wh = Math.min(p.h, 6);
      wash.setMatrixAt(i, m4.compose(v.set(p.x, GROUND_Y + wh / 2, p.z), q, sc.set(1, wh, 1)));
      foot.setMatrixAt(i, m4.compose(v.set(p.x, GROUND_Y + 0.06, p.z), q, sc.set(1, 1, 1)));
    });
    pierMesh.castShadow = pierMesh.receiveShadow = !MOBILE;
    scene.add(pierMesh, wash, foot);
  }

  // ── LED strips along the top of the barriers, in each sector's colour ─────
  {
    const gold = new THREE.Color(0xCFB991);
    const colourAt = ua => {
      const fromStart = Math.min(mod1(ua), 1 - mod1(ua)) * LENGTH;
      return hdr(fromStart < 42 ? gold.getHex() : SECTOR_COLORS[sectorAt(mod1(ua))], 1.9);
    };
    new Builder()
      .band(0, 1, -RUNOFF - 0.02, -RUNOFF + 0.05, { liftA: 1.07, liftB: 1.0, step: 1, quad: colourAt })
      .band(0, 1, RUNOFF - 0.05, RUNOFF + 0.02, { liftA: 1.0, liftB: 1.07, step: 1, quad: colourAt })
      .mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  }

  // ── Street-circuit gantries: light rigs spanning the straights ────────────
  // Kept away from the corners (and their cameras) and from the start, where the
  // starting lights already span the track. Each throws a bright white pool below it.
  {
    const steel = new THREE.MeshStandardMaterial({ color: 0x26282e, metalness: 0.75, roughness: 0.4 });
    const ledMat = new THREE.MeshBasicMaterial({ color: hdr(0xf4f7ff, 3.6) });
    const pool = canvasTex(128, 128, (c, w, h) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(235,242,255,0.6)'); g.addColorStop(0.55, 'rgba(235,242,255,0.18)'); g.addColorStop(1, 'rgba(235,242,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    const poolMat = new THREE.MeshBasicMaterial(decal({ map: pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.45 }));
    const SPAN = RUNOFF + 1.1, CLEAR = 7.6;
    const metresFrom = (u, at0) => Math.abs(((u - at0 + 1.5) % 1) - 0.5) * LENGTH;
    const spots = [];
    for (let m = 0; m < LENGTH; m += 2) {
      const u = m / LENGTH;
      if (metresFrom(u, 0) < 70) continue;                                  // the start straight and the pits
      if (STOPS.slice(1).some(st => metresFrom(u, st.u) < 38)) continue;     // corners and their cameras
      if (mastUs.some(mu => metresFrom(u, mu) < 5)) continue;                // the floodlight masts
      if (spots.length && (u - spots[spots.length - 1]) * LENGTH < 46) continue;
      spots.push(u);
    }
    spots.forEach(u => {
      const { t } = frameAt(u);
      const L = at(u, -SPAN), R = at(u, SPAN);
      const top = Math.max(L.y, R.y) + CLEAR;
      const g = new THREE.Group();
      const mid = L.clone().add(R).multiplyScalar(0.5);
      g.position.set(mid.x, 0, mid.z);
      g.rotation.y = Math.atan2(t.x, t.z);
      // posts, from wherever the ground or the embankment is
      for (const [s, p] of [[-1, L], [1, R]]) {
        const base = Math.min(p.y, GROUND_Y + 0.0);
        const h = top - base;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, h, 0.42), steel);
        post.position.set(-s * SPAN, base + h / 2, 0);
        g.add(post);
      }
      // a box truss: two chords and diagonals
      const len = SPAN * 2;
      for (const dz of [-0.35, 0.35]) for (const dy of [0, 0.9]) {
        const chord = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.1), steel);
        chord.position.set(0, top + dy, dz);
        g.add(chord);
      }
      for (let k = 0; k < 12; k++) {
        const x = -len / 2 + (k + 0.5) * (len / 12);
        const d = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 0.06), steel);
        d.position.set(x, top + 0.45, 0);
        d.rotation.z = k % 2 ? 0.75 : -0.75;
        g.add(d);
      }
      // the light bar, facing down
      for (let k = 0; k < 6; k++) {
        const x = -W / 2 - 0.5 + (k + 0.5) * ((W + 1) / 6);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.5), steel);
        head.position.set(x, top - 0.12, 0);
        g.add(head);
        const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.38), ledMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(x, top - 0.235, 0);
        g.add(lens);
      }
      bake(g);
      const pm = new THREE.Mesh(new THREE.CircleGeometry(1, 32), poolMat);
      pm.position.copy(at(u, 0, 0.025));
      pm.rotation.order = 'YXZ';
      pm.rotation.y = Math.atan2(t.x, t.z);
      pm.rotation.x = -Math.PI / 2;
      pm.scale.set(W * 0.75, 9, 1);
      bake(pm);
      lampHeads.push(new THREE.Vector3(mid.x, top, mid.z));
    });
    flushBuckets();
  }

  // ── Corner exits: striped run-off and marbles ─────────────────────────────
  // Outside each exit the green band is painted in the sector's colour, and the rubber
  // the tyres throw off the line ("marbles") collects just off the racing line.
  {
    const b = new Builder();
    const marbles = new Builder();
    STOPS.slice(1).forEach(st => {
      const a = curveTurn(st.u);                     // +1: the turn goes toward +side
      const out = -a;
      const col = new THREE.Color(SECTOR_COLORS[st.sector]).multiplyScalar(st.upcoming ? 0.35 : 0.8);
      const dark = new THREE.Color(0x1a1c20);
      const quad = ua => (Math.floor(mod1(ua) * LENGTH / 1.6) % 2 ? col : dark);
      const u0 = st.u - 2 / LENGTH, u1 = st.u + 32 / LENGTH;
      const e = W / 2 + 1.3, f = W / 2 + 2.4;
      b.band(u0, u1, out > 0 ? e : -f, out > 0 ? f : -e, { liftA: 0.004, quad, step: 0.4 });
      marbles.band(st.u + 4 / LENGTH, st.u + 36 / LENGTH, out > 0 ? W / 2 - 1.3 : -W / 2 + 0.25, out > 0 ? W / 2 - 0.25 : -W / 2 + 1.3, { liftA: 0.008, uv: 'local', step: 1 });
    });
    b.mesh(new THREE.MeshStandardMaterial(decal({ vertexColors: true, roughness: 0.7 })), { receive: true });
    const dots = canvasTex(128, 512, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      for (let i = 0; i < 2400; i++) {
        const y = Math.random() * h, x = Math.random() * w;
        const fade = Math.sin((y / h) * Math.PI);
        c.fillStyle = `rgba(8,8,8,${(0.25 + Math.random() * 0.6) * fade})`;
        c.beginPath(); c.arc(x, y, 0.8 + Math.random() * 1.6, 0, Math.PI * 2); c.fill();
      }
    });
    marbles.mesh(new THREE.MeshBasicMaterial(decal({ map: dots, transparent: true, depthWrite: false })));
  }

  return { lampMat, asphalt, wetMats, ready: tex.ready };
}
