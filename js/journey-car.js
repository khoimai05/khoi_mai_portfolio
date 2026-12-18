// ─── Journey: the car ────────────────────────────────────────────────────────
// A closed-cockpit prototype in the spirit of an IMSA GTP / hypercar.
// The body is lofted from cross-sections (width, deck height, fender humps,
// wheel-arch cut-outs) so it reads as one sculpted surface rather than boxes.
// Origin: on the ground, centred between the axles. +z is forward, +x is left.

import * as THREE from 'three';

const GOLD = 0xCFB991;

// Catmull-Rom through [z, value] keys (z descending, front to rear)
function keyed(keys) {
  return z => {
    if (z >= keys[0][0]) return keys[0][1];
    if (z <= keys[keys.length - 1][0]) return keys[keys.length - 1][1];
    let i = 0;
    while (z < keys[i + 1][0]) i++;
    const p0 = keys[Math.max(i - 1, 0)][1], p1 = keys[i][1], p2 = keys[i + 1][1], p3 = keys[Math.min(i + 2, keys.length - 1)][1];
    const t = (keys[i][0] - z) / (keys[i][0] - keys[i + 1][0]);
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
}
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export function buildCar({ MOBILE, hdr, renderer }) {
  const car = new THREE.Group();
  const body = new THREE.Group();   // pitches and rolls on its "springs"
  car.add(body);
  const ANISO = renderer.capabilities.getMaxAnisotropy();

  const FRONT = 2.5, REAR = -2.5;
  const AX_F = 1.56, AX_R = -1.52;
  const BASE = 0.11;

  const halfW = keyed([[2.5, 0.6], [2.38, 0.84], [2.1, 0.95], [1.56, 1.0], [0.95, 0.97], [0.3, 0.88], [-0.5, 0.87], [-1.1, 0.96], [-1.52, 1.0], [-2.1, 0.99], [-2.42, 0.95], [-2.5, 0.92]]);
  const deck = keyed([[2.5, 0.1], [2.38, 0.2], [2.0, 0.27], [1.5, 0.3], [1.0, 0.33], [0.4, 0.36], [-0.4, 0.42], [-1.2, 0.48], [-1.9, 0.52], [-2.38, 0.5], [-2.5, 0.42]]);
  const fender = z => 0.36 * Math.exp(-(((z - AX_F) / 0.6) ** 2)) + 0.3 * Math.exp(-(((z - AX_R) / 0.68) ** 2));
  const arch = z => Math.exp(-(((z - AX_F) / 0.44) ** 2)) + Math.exp(-(((z - AX_R) / 0.46) ** 2));

  // Surface point for station z and angle phi (0 = right/-x bottom ... PI = left/+x bottom)
  function surface(z, phi) {
    const W = halfW(z);
    const n = 3.2;
    const c = Math.cos(phi), s = Math.sin(phi);
    const xn = Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    const yn = Math.pow(Math.abs(s), 2 / n);
    let x = W * xn;
    const hump = fender(z) * Math.exp(-(((Math.abs(x) - 0.74) / 0.24) ** 2));
    const y = BASE + (deck(z) + hump) * yn;
    // carve the wheel arches out of the lower flanks
    const low = 1 - smooth(0.5, 0.82, y);
    x *= 1 - 0.19 * arch(z) * low;
    return new THREE.Vector3(-x, y, z);
  }
  // highest point of the bodywork at a given (x, z), for placing details on top
  function topAt(x, z) {
    let best = 0;
    for (let i = 0; i <= 64; i++) {
      const p = surface(z, (i / 64) * Math.PI);
      if (Math.abs(p.x - x) < 0.06) best = Math.max(best, p.y);
    }
    return best;
  }

  function loft(fn, zFront, zRear, NS, NA, { capFront = true, capRear = true } = {}) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= NS; i++) {
      const z = zFront + (zRear - zFront) * (i / NS);
      for (let j = 0; j <= NA; j++) {
        const p = fn(z, (j / NA) * Math.PI);
        pos.push(p.x, p.y, p.z);
        uv.push(i / NS, j / NA);
      }
    }
    for (let i = 0; i < NS; i++) for (let j = 0; j < NA; j++) {
      const a = i * (NA + 1) + j, b = a + NA + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const geo = new THREE.BufferGeometry();
    const groups = [];
    const addCap = (ring, flip) => {
      // fan from the ring's centroid
      const start = pos.length / 3;
      let cx = 0, cy = 0, cz = 0;
      for (let j = 0; j <= NA; j++) { cx += pos[(ring + j) * 3]; cy += pos[(ring + j) * 3 + 1]; cz += pos[(ring + j) * 3 + 2]; }
      pos.push(cx / (NA + 1), BASE, cz / (NA + 1)); uv.push(flip ? 1 : 0, 0.5);
      const capIdxStart = idx.length;
      for (let j = 0; j < NA; j++) {
        if (flip) idx.push(start, ring + j + 1, ring + j); else idx.push(start, ring + j, ring + j + 1);
      }
      groups.push([capIdxStart, idx.length - capIdxStart]);
    };
    if (capFront) addCap(0, true);
    if (capRear) addCap(NS * (NA + 1), false);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const shellCount = NS * NA * 6;
    geo.addGroup(0, shellCount, 0);
    groups.forEach(([s, c], k) => geo.addGroup(s, c, capFront && k === 0 ? 0 : 1));
    return geo;
  }

  // ── Materials ─────────────────────────────────────────────────────────────
  function canvasTex(w, h, draw, opts = {}) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.anisotropy = ANISO;
    t.flipY = opts.flipY ?? true;
    if (opts.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  // Livery, painted in (u = front→rear, v = right sill → roof → left sill) space.
  // Symmetric, so it reads the same from both sides.
  const livery = canvasTex(2048, 1024, (c, w, h) => {
    const gold = '#c9b27f', black = '#0d0d0f', white = '#ecebe6';
    c.fillStyle = gold; c.fillRect(0, 0, w, h);
    // lower body in black with a split line that rises toward the tail
    const split = u => 0.215 + 0.07 * smooth(0.15, 0.95, u);
    c.fillStyle = black;
    for (const mirror of [false, true]) {
      c.beginPath();
      c.moveTo(0, mirror ? h : 0);
      for (let x = 0; x <= w; x += 8) {
        const v = split(x / w);
        c.lineTo(x, (mirror ? 1 - v : v) * h);
      }
      c.lineTo(w, mirror ? h : 0);
      c.closePath(); c.fill();
      // pinstripe just above the split
      c.strokeStyle = white; c.lineWidth = 5;
      c.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const v = split(x / w) + 0.012;
        const y = (mirror ? 1 - v : v) * h;
        if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }
    // twin centre stripes, nose to tail, with a gap
    c.fillStyle = black;
    c.fillRect(0, h * 0.455, w, h * 0.03);
    c.fillRect(0, h * 0.515, w, h * 0.03);
    c.fillStyle = white;
    c.fillRect(0, h * 0.452, w, 3); c.fillRect(0, h * 0.545, w, 3);
    // black nose tip and tail panel edge
    c.fillStyle = black;
    c.fillRect(0, 0, w * 0.025, h);
    c.fillRect(w * 0.985, 0, w * 0.015, h);
    // panel shut lines (doors, bonnet, engine cover)
    c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 3;
    for (const x of [0.32, 0.56]) { c.beginPath(); c.moveTo(w * x, h * 0.12); c.lineTo(w * x, h * 0.34); c.stroke(); c.beginPath(); c.moveTo(w * x, h * 0.66); c.lineTo(w * x, h * 0.88); c.stroke(); }
    c.beginPath(); c.moveTo(w * 0.27, h * 0.36); c.lineTo(w * 0.27, h * 0.64); c.stroke();
    c.beginPath(); c.moveTo(w * 0.7, h * 0.3); c.lineTo(w * 0.7, h * 0.7); c.stroke();
    // subtle metallic flake
    for (let i = 0; i < 18000; i++) {
      c.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
      c.fillRect(Math.random() * w, Math.random() * h, 1, 1);
    }
  });
  const paint = new THREE.MeshPhysicalMaterial({
    map: livery, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05
  });
  const weave = canvasTex(64, 64, (c) => {
    for (let y = 0; y < 64; y += 8) for (let x = 0; x < 64; x += 8) {
      const g = ((x + y) / 8) % 2;
      c.fillStyle = g ? '#1b1c20' : '#101114';
      c.fillRect(x, y, 8, 8);
      c.fillStyle = 'rgba(255,255,255,0.05)';
      c.fillRect(x, y, g ? 8 : 2, g ? 2 : 8);
    }
  }, { repeat: true });
  weave.repeat.set(8, 8);
  const carbon = new THREE.MeshStandardMaterial({ map: weave, color: 0xffffff, roughness: 0.3, metalness: 0.35 });
  paint.side = THREE.DoubleSide;
  carbon.side = THREE.DoubleSide;
  const satinBlack = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.55, metalness: 0.3 });
  const goldMetal = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.3, metalness: 0.9 });

  const shadowed = m => { m.castShadow = !MOBILE; m.receiveShadow = !MOBILE; return m; };
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
    const m = shadowed(new THREE.Mesh(geo, mat));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // ── Body shell ────────────────────────────────────────────────────────────
  add(body, loft(surface, FRONT, REAR, MOBILE ? 60 : 110, MOBILE ? 32 : 56), [paint, carbon]);

  // Floor, splitter, side skirts
  {
    const outline = [];
    for (let i = 0; i <= 40; i++) { const z = FRONT - 0.05 - (FRONT - REAR - 0.1) * i / 40; outline.push(new THREE.Vector2(-halfW(z) * 0.97, z)); }
    for (let i = 40; i >= 0; i--) { const z = FRONT - 0.05 - (FRONT - REAR - 0.1) * i / 40; outline.push(new THREE.Vector2(halfW(z) * 0.97, z)); }
    const floor = new THREE.ShapeGeometry(new THREE.Shape(outline));
    floor.rotateX(Math.PI / 2);
    add(body, floor, satinBlack, 0, BASE + 0.005, 0).material.side = THREE.DoubleSide;
  }
  const splitter = new THREE.Shape();
  splitter.moveTo(-0.96, 0); splitter.lineTo(0.96, 0); splitter.lineTo(0.84, 0.14); splitter.lineTo(-0.84, 0.14); splitter.closePath();
  const spGeo = new THREE.ExtrudeGeometry(splitter, { depth: 0.025, bevelEnabled: false });
  spGeo.rotateX(Math.PI / 2);
  add(body, spGeo, carbon, 0, 0.075, 2.42);
  for (const s of [-1, 1]) {
    add(body, new THREE.BoxGeometry(0.06, 0.07, 2.2), carbon, s * 0.93, 0.1, 0.0);          // skirts
    // dive planes on the nose corners
    for (let k = 0; k < 2; k++) {
      const dp = add(body, new THREE.BoxGeometry(0.22, 0.015, 0.16), carbon, s * (0.74 + k * 0.02), 0.2 + k * 0.08, 2.32 - k * 0.06);
      dp.rotation.z = s * 0.25; dp.rotation.x = -0.18;
    }
  }

  // ── Canopy: closed cockpit, glasshouse with gold frame ────────────────────
  {
    const cw = keyed([[1.15, 0.04], [0.95, 0.36], [0.55, 0.52], [0.0, 0.55], [-0.5, 0.5], [-1.0, 0.36], [-1.45, 0.12]]);
    const ch = keyed([[1.15, 0.0], [0.95, 0.12], [0.55, 0.33], [0.05, 0.43], [-0.5, 0.41], [-1.0, 0.29], [-1.45, 0.1]]);
    const canopy = (z, phi) => {
      const n = 2.6, c = Math.cos(phi), s = Math.sin(phi);
      const x = cw(z) * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
      const y = BASE + deck(z) - 0.04 + ch(z) * Math.pow(Math.abs(s), 2 / n);
      return new THREE.Vector3(-x, y, z);
    };
    const glassTex = canvasTex(512, 256, (c, w, h) => {
      c.fillStyle = '#c9b27f'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#060709';
      // windscreen
      c.beginPath(); c.roundRect(w * 0.06, h * 0.2, w * 0.36, h * 0.6, 14); c.fill();
      // side windows
      c.beginPath(); c.roundRect(w * 0.36, h * 0.06, w * 0.24, h * 0.22, 10); c.fill();
      c.beginPath(); c.roundRect(w * 0.36, h * 0.72, w * 0.24, h * 0.22, 10); c.fill();
      // roof scoop and stripes
      c.fillStyle = '#0d0d0f';
      c.fillRect(w * 0.42, h * 0.455, w * 0.58, h * 0.03); c.fillRect(w * 0.42, h * 0.515, w * 0.58, h * 0.03);
      c.fillRect(w * 0.94, 0, w * 0.06, h);
    });
    const glassRough = canvasTex(512, 256, (c, w, h) => {
      c.fillStyle = '#555'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#0a0a0a';
      c.beginPath(); c.roundRect(w * 0.06, h * 0.2, w * 0.36, h * 0.6, 14); c.fill();
      c.beginPath(); c.roundRect(w * 0.36, h * 0.06, w * 0.24, h * 0.22, 10); c.fill();
      c.beginPath(); c.roundRect(w * 0.36, h * 0.72, w * 0.24, h * 0.22, 10); c.fill();
    }, { linear: true });
    const canopyMat = new THREE.MeshStandardMaterial({
      map: glassTex, roughness: 0.14, metalness: 0.5, envMapIntensity: 1.6
    });
    add(body, loft(canopy, 1.15, -1.45, 60, 32, { capFront: false, capRear: false }), canopyMat);
    // roof intake
    add(body, new THREE.BoxGeometry(0.26, 0.09, 0.4), carbon, 0, BASE + deck(-0.25) + 0.42, -0.25);
    add(body, new THREE.BoxGeometry(0.2, 0.06, 0.02), satinBlack, 0, BASE + deck(-0.05) + 0.44, -0.05);
  }

  // ── Fender louvres, mirrors ───────────────────────────────────────────────
  for (const s of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      const z = 1.18 + k * 0.1, x = s * 0.73;
      const y = topAt(x, z);
      const l = add(body, new THREE.BoxGeometry(0.4, 0.018, 0.035), satinBlack, x, y + 0.004, z);
      l.rotation.x = -0.35;
    }
    // mirror: a slim aero pod on a blade stalk, outboard of the canopy
    const mz = 0.78, mx = s * 0.66;
    const my = topAt(mx, mz);
    const stalk = add(body, new THREE.BoxGeometry(0.16, 0.012, 0.07), carbon, mx + s * 0.08, my + 0.06, mz);
    stalk.rotation.z = s * 0.5;
    const pod = add(body, new THREE.SphereGeometry(1, 18, 10), carbon, mx + s * 0.16, my + 0.12, mz);
    pod.scale.set(0.11, 0.05, 0.1);
    add(body, new THREE.PlaneGeometry(0.17, 0.07), new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 1, roughness: 0.05 }), mx + s * 0.16, my + 0.12, mz - 0.095)
      .rotation.y = Math.PI;
  }

  // ── Lights ────────────────────────────────────────────────────────────────
  const headMat = new THREE.MeshBasicMaterial({ color: hdr(0xf2f6ff, 4.5) });
  const drlMat = new THREE.MeshBasicMaterial({ color: hdr(0xffffff, 2.2) });
  for (const s of [-1, 1]) {
    // recessed light pod, then two slim LED bars swept back along the fender
    const z0 = 2.2;
    const x0 = s * 0.66;
    const y0 = topAt(x0, z0) - 0.06;
    const podMat = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.1, metalness: 0.4 });
    const recess = add(body, new THREE.BoxGeometry(0.34, 0.07, 0.22), podMat, x0, y0, z0);
    recess.rotation.x = -0.35;
    for (let k = 0; k < 2; k++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.014, 0.02), k ? drlMat : headMat);
      bar.position.set(x0 + s * 0.01, y0 + 0.02 - k * 0.028, z0 + 0.1 - k * 0.03);
      bar.rotation.set(-0.35, 0, s * 0.12);
      body.add(bar);
    }
  }
  // Headlight beams: a faint cone from each lens, brightest at the lens and edge-soft,
  // fading out before it would reach the road; and the pool they throw on the road ahead.
  // The cones start just in front of the lenses and ride on the body, so they pitch and
  // roll with it; the pool rides on the car's ground plane. Neither writes depth, so they
  // can never cut into the bodywork or flicker against the asphalt.
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0xdde6ff) }, uK: { value: 0.3 } },
    vertexShader: `
      varying float vAlong; varying vec3 vN; varying vec3 vView; varying vec3 vAxis;
      void main() {
        vAlong = position.z;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = -mv.xyz; vN = normalize(normalMatrix * normal); vAxis = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uK; varying float vAlong; varying vec3 vN; varying vec3 vView; varying vec3 vAxis;
      void main() {
        vec3 v = normalize(vView);
        float facing = abs(dot(normalize(vN), v));
        // clamp before pow: a hair past the tip, pow of a negative is NaN on some GPUs, and
        // the bloom pass smears one NaN pixel into a black block across the screen
        float a = clamp(vAlong, 0.0, 1.0);
        float fade = pow(1.0 - a, 2.5) * smoothstep(0.0, 0.08, a);
        // a beam reads from the side; seen end-on (the chase camera) it would only be a flat
        // wedge over the road, so it fades away as the view lines up with it
        float side = 1.0 - abs(dot(v, vAxis));
        gl_FragColor = vec4(uColor * uK * pow(facing, 2.0) * fade * side * side, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
  const beamGeo = new THREE.CylinderGeometry(0.04, 1, 1, 28, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  for (const s of [-1, 1]) {
    const x0 = s * 0.66, z0 = 2.2, y0 = topAt(x0, z0) - 0.06;
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(x0 + s * 0.01, y0 + 0.01, z0 + 0.17);
    beam.rotation.set(0.012, s * 0.05, 0);          // a touch down, toed out
    beam.scale.set(1.3, Math.max(0.2, y0 - 0.12), 10);
    beam.renderOrder = 2;
    body.add(beam);
  }
  const roadLight = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: (() => {
      // a fan of light that widens away from the nose and fades to nothing at every edge
      const W = 64, H = 128;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d');
      const img = x.createImageData(W, H);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const v = 1 - (j + 0.5) / H;                 // 0 at the nose (bottom row), 1 far ahead
        const u = ((i + 0.5) / W) * 2 - 1;
        const half = 0.3 + 0.7 * v;                  // the fan's half-width here
        const across = Math.max(0, 1 - (u / half) ** 2);
        const a = across * across * Math.min(1, v / 0.12) * Math.pow(1 - v, 1.6);
        const k = (j * W + i) * 4;
        img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
        img.data[k + 3] = Math.round(a * 255);
      }
      x.putImageData(img, 0, 0);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })(),
    color: hdr(0xdde6ff, 0.3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4
  }));
  roadLight.position.set(0, 0.07, 2.3 + 6.5);
  roadLight.scale.set(4.4, 1, 13);
  car.add(roadLight);
  const roadBase = roadLight.material.color.clone();
  // night 1, golden hour about 0.1
  const setBeams = k => {
    beamMat.uniforms.uK.value = 0.22 * k;
    roadLight.material.color.copy(roadBase).multiplyScalar(k);
    roadLight.visible = k > 0.02;
  };

  const tailMat = new THREE.MeshBasicMaterial({ color: hdr(0xff1414, 2.4) });
  const tailY = BASE + deck(-2.45) * 0.86;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.03, 0.03), tailMat);
  tail.position.set(0, tailY, REAR - 0.005);
  body.add(tail);
  for (const s of [-1, 1]) {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.03), tailMat);
    v.position.set(s * 0.86, tailY - 0.05, REAR + 0.01);
    body.add(v);
  }
  const rain = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.03), tailMat);
  rain.position.set(0, 0.24, REAR - 0.12);
  body.add(rain);

  // ── Diffuser ──────────────────────────────────────────────────────────────
  {
    // ramp rising toward the tail, with strakes hanging from it
    const diff = add(body, new THREE.BoxGeometry(1.6, 0.02, 0.8), carbon, 0, 0.2, REAR + 0.42);
    diff.rotation.x = 0.3;
    for (let k = -2; k <= 2; k++) {
      const fin = add(body, new THREE.BoxGeometry(0.015, 0.12, 0.7), carbon, k * 0.34, 0.15, REAR + 0.42);
      fin.rotation.x = 0.3;
    }
  }

  // ── Shark fin ─────────────────────────────────────────────────────────────
  {
    const sh = new THREE.Shape();
    const pts = [[-0.9, BASE + deck(-0.9) + 0.28], [-2.15, 1.18], [-2.42, 1.12], [-2.42, BASE + deck(-2.42) - 0.02], [-1.0, BASE + deck(-1.0) - 0.02]];
    sh.moveTo(pts[0][0], pts[0][1]);
    pts.slice(1).forEach(([x, y]) => sh.lineTo(x, y));
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: false });
    g.translate(0, 0, -0.011);
    g.rotateY(-Math.PI / 2);
    const finMat = new THREE.MeshStandardMaterial({ map: canvasTex(512, 128, (c, w, h) => {
      c.fillStyle = '#0d0d0f'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#c9b27f'; c.fillRect(0, h * 0.78, w, h * 0.06);
      c.font = '700 54px "Fira Code", monospace';
      c.fillStyle = '#ecebe6'; c.textBaseline = 'middle';
      c.fillText('BOILER UP', 26, h * 0.46);
    }), metalness: 0.3, roughness: 0.35 });
    // planar UVs for the fin so the text lands on it
    const posA = g.attributes.position;
    const uvs = new Float32Array(posA.count * 2);
    for (let i = 0; i < posA.count; i++) {
      uvs[i * 2] = (posA.getZ(i) + 0.9) / -1.52;
      uvs[i * 2 + 1] = (posA.getY(i) - 0.55) / 0.65;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    add(body, g, finMat);
  }

  // ── Rear wing on swan-neck mounts ─────────────────────────────────────────
  {
    const airfoil = (chord, thick, camber) => {
      const s = new THREE.Shape();
      const N = 24;
      const upper = [], lower = [];
      for (let i = 0; i <= N; i++) {
        const x = (1 - Math.cos((i / N) * Math.PI)) / 2;
        const t = 5 * thick * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4);
        const yc = camber * 4 * x * (1 - x);
        upper.push([x * chord, (yc + t) * chord]);
        lower.push([x * chord, (yc - t) * chord]);
      }
      s.moveTo(upper[0][0], upper[0][1]);
      upper.slice(1).forEach(([x, y]) => s.lineTo(x, y));
      lower.reverse().forEach(([x, y]) => s.lineTo(x, y));
      s.closePath();
      return s;
    };
    const SPAN = 1.9;
    const wingGeo = (chord, thick, camber) => {
      const g = new THREE.ExtrudeGeometry(airfoil(chord, thick, -camber), { depth: SPAN, bevelEnabled: false, curveSegments: 4 });
      g.translate(0, 0, -SPAN / 2);
      g.rotateY(Math.PI / 2);   // span along x, chord running back along -z
      return g;
    };
    const wing = new THREE.Group();
    wing.position.set(0, 1.12, -2.02);
    wing.rotation.x = -0.1;
    body.add(wing);
    add(wing, wingGeo(0.5, 0.1, 0.06), carbon);
    const flap = add(wing, wingGeo(0.22, 0.09, 0.05), paint, 0, 0.07, -0.46);
    flap.rotation.x = -0.45;
    // gold trailing-edge strip (gurney)
    add(wing, new THREE.BoxGeometry(SPAN, 0.025, 0.012), goldMetal, 0, 0.13, -0.66);
    // endplates
    const ep = new THREE.Shape();
    ep.moveTo(0.08, -0.2); ep.lineTo(-0.7, -0.16); ep.lineTo(-0.74, 0.16); ep.lineTo(0.0, 0.1); ep.closePath();
    const epGeo = new THREE.ExtrudeGeometry(ep, { depth: 0.022, bevelEnabled: false });
    epGeo.rotateY(-Math.PI / 2);
    for (const s of [-1, 1]) {
      const plate = add(wing, epGeo, carbon, s * (SPAN / 2 + 0.011), 0, 0);
      plate.position.x += s > 0 ? 0.022 : 0;
    }
    // swan necks: from the deck, up and over, gripping the wing from above
    for (const s of [-1, 1]) {
      const path = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.32, BASE + deck(-1.75), -1.75),
        new THREE.Vector3(s * 0.32, 0.95, -1.82),
        new THREE.Vector3(s * 0.32, 1.32, -1.92),
        new THREE.Vector3(s * 0.32, 1.27, -2.1)
      ]);
      add(body, new THREE.TubeGeometry(path, 20, 0.022, 6), carbon);
    }
  }

  // ── Door decals: number panel and driver name ─────────────────────────────
  {
    const panelTex = canvasTex(512, 300, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = '#ecebe6';
      c.beginPath(); c.roundRect(10, 10, w - 20, 200, 18); c.fill();
      c.fillStyle = '#0d0d0f';
      c.font = '400 150px "Lost Vietnam", "Fira Code", serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('KM', w / 2, 118);
      // driver name with a small flag
      c.fillStyle = '#da251d'; c.fillRect(120, 232, 54, 36);
      c.fillStyle = '#ffcd00';
      c.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 6 : 14, a = -Math.PI / 2 + (k * Math.PI) / 5;
        c.lineTo(147 + Math.cos(a) * r, 250 + Math.sin(a) * r);
      }
      c.fill();
      c.fillStyle = '#ecebe6';
      c.font = '700 38px "Fira Code", monospace';
      c.textAlign = 'left';
      c.fillText('K. MAI', 190, 252);
    });
    const decalMat = new THREE.MeshStandardMaterial({
      map: panelTex, transparent: true, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false
    });
    for (const s of [-1, 1]) {
      const z = 0.1;
      // find the flank at mid-height
      let flank = null;
      for (let i = 0; i <= 64; i++) {
        const p = surface(z, (i / 64) * Math.PI);
        if (Math.abs(p.y - 0.34) < 0.03 && Math.sign(p.x) === s) flank = p;
      }
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.36), decalMat);
      m.position.set((flank ? flank.x : s * 0.88) + s * 0.012, 0.34, z);
      m.rotation.y = s * Math.PI / 2;
      body.add(m);
    }
  }

  // ── Wheels ────────────────────────────────────────────────────────────────
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3e, metalness: 0.8, roughness: 0.35, emissive: 0xff4a10, emissiveIntensity: 0 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x121213, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x1c1d21, metalness: 0.9, roughness: 0.28 });
  const wheels = [];
  const fronts = [];
  function wheel(x, z, r, w) {
    const side = Math.sign(x);
    const pivot = new THREE.Group();
    pivot.position.set(x, r, z);
    car.add(pivot);
    const spin = new THREE.Group();
    pivot.add(spin);
    // tyre: lathe profile with rounded shoulders
    const prof = [
      [r * 0.74, -w / 2], [r * 0.95, -w / 2], [r * 0.985, -w / 2 + 0.02], [r, -w / 2 + 0.05],
      [r, w / 2 - 0.05], [r * 0.985, w / 2 - 0.02], [r * 0.95, w / 2], [r * 0.74, w / 2]
    ].map(([a, b]) => new THREE.Vector2(a, b));
    const tyre = new THREE.LatheGeometry(prof, MOBILE ? 24 : 40);
    tyre.rotateZ(Math.PI / 2);
    shadowed(spin.add(new THREE.Mesh(tyre, tyreMat)) && spin.children[spin.children.length - 1]);
    // compound band on the outer sidewall
    const band = new THREE.Mesh(new THREE.RingGeometry(r * 0.84, r * 0.86, 40), new THREE.MeshStandardMaterial({ color: 0xd8c25a, roughness: 0.6, side: THREE.DoubleSide }));
    band.rotation.y = side * Math.PI / 2;
    band.position.x = side * (w / 2 + 0.002);
    spin.add(band);
    // rim barrel, spokes, centre lock
    const barrel = new THREE.CylinderGeometry(r * 0.74, r * 0.74, w * 0.9, 28, 1, true);
    barrel.rotateZ(Math.PI / 2);
    spin.add(new THREE.Mesh(barrel, rimMat));
    const face = side * (w / 2 - 0.05);
    const dish = new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.05, 16);
    dish.rotateZ(Math.PI / 2);
    add(spin, dish, rimMat, face, 0, 0);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const sp = add(spin, new THREE.BoxGeometry(0.025, r * 0.56, 0.035), rimMat, face, Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45);
      sp.rotation.x = a;
    }
    const lip = new THREE.TorusGeometry(r * 0.74, 0.012, 6, 40);
    lip.rotateY(Math.PI / 2);
    add(spin, lip, goldMetal, face + side * 0.02, 0, 0);
    const nut = new THREE.CylinderGeometry(0.05, 0.05, 0.06, 6);
    nut.rotateZ(Math.PI / 2);
    add(spin, nut, new THREE.MeshStandardMaterial({ color: 0xb8222a, metalness: 0.7, roughness: 0.3 }), face + side * 0.03, 0, 0);
    // brake disc spins, caliper doesn't
    const disc = new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.035, 28);
    disc.rotateZ(Math.PI / 2);
    add(spin, disc, brakeMat, side * 0.02, 0, 0);
    const cal = add(pivot, new THREE.BoxGeometry(0.06, 0.14, 0.2), goldMetal, side * 0.06, r * 0.4, -r * 0.25);
    cal.rotation.x = 0.6;
    wheels.push({ spin, r });
    return pivot;
  }
  for (const s of [-1, 1]) {
    fronts.push(wheel(s * 0.84, AX_F, 0.355, 0.31));
    wheel(s * 0.82, AX_R, 0.37, 0.37);
  }

  // soft contact shadow
  const blob = canvasTex(128, 256, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.7, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.save(); c.scale(1, 2); c.fillRect(0, 0, w, h / 2); c.restore();
  });
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.8), new THREE.MeshBasicMaterial({
    map: blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3
  }));
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.03;
  car.add(contact);

  // ── Per-frame ─────────────────────────────────────────────────────────────
  let steer = 0, heat = 0, pitch = 0, roll = 0;
  function update(dt, { speed, dir, steerTarget, braking, accelerating }) {
    wheels.forEach(w => { w.spin.rotation.x += (dir * speed * dt) / w.r; });
    steer += (steerTarget - steer) * (1 - Math.exp(-dt * 8));
    fronts.forEach(f => { f.rotation.y = steer; });
    const sk = Math.min(speed / 60, 1);
    const wantPitch = braking ? 0.016 * sk : accelerating ? -0.01 * sk : 0;
    pitch += (wantPitch - pitch) * (1 - Math.exp(-dt * 6));
    const wantRoll = -steer * sk * 0.09;
    roll += (wantRoll - roll) * (1 - Math.exp(-dt * 5));
    body.rotation.set(pitch, 0, roll);
    body.position.y = -Math.abs(pitch) * 0.6;
    heat = Math.min(1, Math.max(0, heat + (braking && speed > 15 ? dt * 1.6 : -dt * 0.3)));
    brakeMat.emissiveIntensity = heat * heat * 3.2;
    tailMat.color.setHex(0xff1414).multiplyScalar(braking ? 5 : 2.4);
  }

  const trailMounts = {
    center: new THREE.Vector3(0, tailY, REAR - 0.05),
    left: new THREE.Vector3(1.0, 1.15, -2.4),
    right: new THREE.Vector3(-1.0, 1.15, -2.4)
  };


  return { car, update, trailMounts, setBeams };
}
