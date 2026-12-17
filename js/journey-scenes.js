// ─── Journey: corner set pieces ──────────────────────────────────────────────
// One small scene per corner, about the company and the city it was in.
// Each piece is placed on the outside of its corner, clear of the track, and
// faces the track (local +z points at the racing surface).

import * as THREE from 'three';

const GOLD = 0xCFB991;
const CYAN = 0x4fe3ff;

export function buildScenes({ scene, stops, curve, at, hdr, GROUND_Y, RUNOFF, renderer, MOBILE, REDUCED }) {
  const updaters = [];
  const ALONG = 14 / curve.getLength(); // set pieces sit a little past the apex, beside the board
  renderer.localClippingEnabled = true;

  // ── helpers ────────────────────────────────────────────────────────────────
  const samples = Array.from({ length: 900 }, (_, i) => curve.getPointAt(i / 900));
  const clearance = (x, z) => Math.sqrt(Math.min(...samples.map(p => (p.x - x) ** 2 + (p.z - z) ** 2)));

  // Walk outward from the corner until the piece clears the track and every piece placed so far
  const occupied = [];
  function place(u, sideSign, startOff, radius) {
    let pos = at(u, sideSign * startOff);
    for (let off = startOff; off < startOff + 160; off += 2) {
      pos = at(u, sideSign * off);
      const clearTrack = clearance(pos.x, pos.z) > RUNOFF + radius + 1.5;
      const clearOthers = occupied.every(o => Math.hypot(o.x - pos.x, o.z - pos.z) > o.r + radius + 3);
      if (clearTrack && clearOthers) break;
    }
    occupied.push({ x: pos.x, z: pos.z, r: radius });
    const g = new THREE.Group();
    g.position.set(pos.x, GROUND_Y, pos.z);
    const tp = curve.getPointAt(((u % 1) + 1) % 1);
    g.lookAt(tp.x, GROUND_Y, tp.z);
    scene.add(g);
    return g;
  }

  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
  const glow = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: hdr(hex, k), ...o });
  const additive = (hex, k, opacity = 1) => new THREE.MeshBasicMaterial({
    color: hdr(hex, k), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  function add(parent, geo, mat, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function pad(g, r, ringHex = GOLD, k = 0.6) {
    add(g, new THREE.CircleGeometry(r, 48), std(0x0d0e13, { roughness: 0.95 }), 0, 0.03, 0).rotation.x = -Math.PI / 2;
    add(g, new THREE.RingGeometry(r - 0.18, r, 64), glow(ringHex, k, { side: THREE.DoubleSide }), 0, 0.05, 0).rotation.x = -Math.PI / 2;
  }
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    draw(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return { tex, ctx, canvas: c };
  }
  // Office floors at night: whole floors lit or dark, mullions, a few blinds half down.
  // Reads as architecture rather than random noise.
  function officeWindows(rep = [2, 1], lit = 0.55, FLOORS = 12) {
    const W = 512, H = 1024, BAYS = 24;
    const { tex } = canvasTex(W, H, (ctx) => {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      const fh = H / FLOORS, bw = W / BAYS;
      const tones = ['#ffe3b5', '#fff0d6', '#d6e6ff', '#ffd59a'];
      for (let f = 0; f < FLOORS; f++) {
        const floorOn = Math.random() < lit;
        const tone = tones[(Math.random() * tones.length) | 0];
        for (let b = 0; b < BAYS; b++) {
          const on = floorOn ? Math.random() < 0.9 : Math.random() < 0.08;
          if (!on) continue;
          ctx.globalAlpha = 0.5 + Math.random() * 0.5;
          ctx.fillStyle = tone;
          const blind = Math.random() < 0.18 ? fh * (0.2 + Math.random() * 0.4) : 0;
          ctx.fillRect(b * bw + 2, f * fh + fh * 0.12 + blind, bw - 4, fh * 0.8 - blind);
        }
      }
      ctx.globalAlpha = 1;
      // slab edges catch a little light
      ctx.fillStyle = 'rgba(160,170,190,0.18)';
      for (let f = 0; f <= FLOORS; f++) ctx.fillRect(0, f * fh - 2, W, 3);
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(...rep);
    return tex;
  }
  // Becomes true for one frame when this stop is arrived at / selected
  function arrival(index) {
    let was = false;
    return current => { const now = current === index; const fired = now && !was; was = now; return fired; };
  }
  const ease = x => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);
  const n = (full, lite) => (MOBILE ? lite : full);

  // ── S/F · Purdue: the Bell Tower on the infield, lit like a game night ─────
  {
    // infield side of the main straight, so nothing stands between it and the camera
    const g = place(0.012, 1, 22, 9.5);
    const brickTex = canvasTex(256, 512, (c, w, h) => {
      c.fillStyle = '#4a2a24'; c.fillRect(0, 0, w, h);                  // mortar
      const bh = 16, bw = 48;
      for (let row = 0; row * bh < h; row++) {
        const off = row % 2 ? bw / 2 : 0;
        for (let x = -bw; x < w + bw; x += bw) {
          const v = 0.85 + Math.random() * 0.3;
          c.fillStyle = `rgb(${Math.round(128 * v)},${Math.round(52 * v)},${Math.round(38 * v)})`;
          c.fillRect(x + off + 2, row * bh + 2, bw - 4, bh - 4);
        }
      }
      for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    }).tex;
    brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping;
    brickTex.repeat.set(1.4, 6);
    const brick = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88 });
    const stone = std(0xd6cdb9, { roughness: 0.62 });
    const goldM = new THREE.MeshStandardMaterial({ color: 0xd9b86a, metalness: 1, roughness: 0.24, emissive: 0x3a2a08, emissiveIntensity: 0.5 });

    // plaza: limestone ring, dark pavers, a gold inlay
    add(g, new THREE.CylinderGeometry(9.5, 9.7, 0.3, 64), std(0x1c1d22, { roughness: 0.4, metalness: 0.2 }), 0, 0.15, 0);
    add(g, new THREE.TorusGeometry(9.5, 0.12, 8, 96), stone, 0, 0.3, 0).rotation.x = Math.PI / 2;
    add(g, new THREE.RingGeometry(5.0, 5.12, 96), glow(GOLD, 0.8, { side: THREE.DoubleSide }), 0, 0.32, 0).rotation.x = -Math.PI / 2;

    // tower: limestone plinth, brick shaft with stone bands
    const T = new THREE.Group();
    T.position.set(0, 0.3, -1.5);
    g.add(T);
    const S = 3.4, SHAFT = 15;
    add(T, new THREE.BoxGeometry(S + 1.2, 0.6, S + 1.2), stone, 0, 0.3, 0);
    add(T, new THREE.BoxGeometry(S + 0.7, 0.8, S + 0.7), stone, 0, 1.0, 0);
    add(T, new THREE.BoxGeometry(S, SHAFT, S), brick, 0, 1.4 + SHAFT / 2, 0);
    for (const y of [5.2, 10.8]) add(T, new THREE.BoxGeometry(S + 0.18, 0.28, S + 0.18), stone, 0, y, 0);
    // tall recessed panels on each face
    for (let f = 0; f < 4; f++) {
      const a = (f * Math.PI) / 2;
      const p = add(T, new THREE.BoxGeometry(1.0, 8.2, 0.1), std(0x3a1d18, { roughness: 0.9 }), Math.sin(a) * (S / 2 + 0.01), 9.6, Math.cos(a) * (S / 2 + 0.01));
      p.rotation.y = a;
    }
    // belfry: four arched faces
    const BELL_Y = 1.4 + SHAFT, BELL_H = 5;
    const arch = new THREE.Shape();
    arch.moveTo(-S / 2, 0); arch.lineTo(S / 2, 0); arch.lineTo(S / 2, BELL_H); arch.lineTo(-S / 2, BELL_H); arch.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-0.95, 0.5); hole.lineTo(0.95, 0.5); hole.lineTo(0.95, 3.1);
    hole.absarc(0, 3.1, 0.95, 0, Math.PI, false);
    hole.lineTo(-0.95, 0.5);
    arch.holes.push(hole);
    const archGeo = new THREE.ExtrudeGeometry(arch, { depth: 0.45, bevelEnabled: false, curveSegments: 16 });
    archGeo.translate(0, 0, -0.225);
    for (let f = 0; f < 4; f++) {
      const a = (f * Math.PI) / 2;
      const m = add(T, archGeo, brick, Math.sin(a) * (S / 2 - 0.225), BELL_Y, Math.cos(a) * (S / 2 - 0.225));
      m.rotation.y = a;
      // limestone surround on the arch
      const rim = add(T, new THREE.TorusGeometry(0.98, 0.09, 8, 24, Math.PI), stone, Math.sin(a) * (S / 2 + 0.02), BELL_Y + 3.1, Math.cos(a) * (S / 2 + 0.02));
      rim.rotation.y = a;
    }
    add(T, new THREE.BoxGeometry(S + 0.5, 0.45, S + 0.5), stone, 0, BELL_Y + BELL_H + 0.22, 0);
    add(T, new THREE.BoxGeometry(S + 0.2, 0.7, S + 0.2), brick, 0, BELL_Y + BELL_H + 0.8, 0);
    add(T, new THREE.BoxGeometry(S + 0.4, 0.2, S + 0.4), stone, 0, BELL_Y + BELL_H + 1.25, 0);
    const roof = add(T, new THREE.ConeGeometry(S * 0.62, 2.4, 4), std(0x2c3a36, { metalness: 0.4, roughness: 0.5 }), 0, BELL_Y + BELL_H + 2.55, 0);
    roof.rotation.y = Math.PI / 4;
    add(T, new THREE.SphereGeometry(0.2, 12, 10), goldM, 0, BELL_Y + BELL_H + 3.9, 0);
    // bells, warmly lit from within
    const bellGeo = new THREE.LatheGeometry([[0.05, 0.95], [0.3, 0.9], [0.38, 0.6], [0.45, 0.2], [0.62, 0.0], [0.58, -0.03]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
    const bells = [[-0.6, 2.6, 0.75], [0.6, 2.6, 0.75], [0, 1.1, 1.1]].map(([x, y, sc]) => {
      const b = add(T, bellGeo, new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 1, roughness: 0.28, side: THREE.DoubleSide }), x, BELL_Y + y, 0);
      b.scale.setScalar(sc);
      return b;
    });
    add(T, new THREE.SphereGeometry(0.45, 14, 10), glow(0xffcf8a, 2.2), 0, BELL_Y + 0.7, 0);
    // ground-set floodlights at the foot of each face
    for (let f = 0; f < 4; f++) {
      const a = (f * Math.PI) / 2;
      const fl = add(T, new THREE.BoxGeometry(1.6, 0.16, 0.3), glow(0xffe2b0, 2.4), Math.sin(a) * (S / 2 + 0.75), 1.5, Math.cos(a) * (S / 2 + 0.75));
      fl.rotation.y = a;
    }

    // Purdue-style lamp posts around the plaza
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = Math.cos(a) * 8.3, z = Math.sin(a) * 8.3;
      add(g, new THREE.CylinderGeometry(0.07, 0.11, 3.6, 10), std(0x111216, { metalness: 0.6, roughness: 0.4 }), x, 2.1, z);
      add(g, new THREE.CylinderGeometry(0.22, 0.16, 0.18, 10), std(0x111216, { metalness: 0.6 }), x, 3.95, z);
      add(g, new THREE.SphereGeometry(0.3, 16, 12), glow(0xffe6bf, 2.0), x, 4.3, z);
    }

    // the Block P, gold, facing the track
    const P = new THREE.Shape();
    P.moveTo(0, 0); P.lineTo(1.0, 0); P.lineTo(1.0, 1.1); P.lineTo(1.7, 1.1);
    P.absarc(1.7, 2.05, 0.95, -Math.PI / 2, Math.PI / 2, false);
    P.lineTo(0, 3.0); P.closePath();
    const counter = new THREE.Path();
    counter.moveTo(1.0, 1.6); counter.lineTo(1.65, 1.6); counter.absarc(1.65, 2.05, 0.45, -Math.PI / 2, Math.PI / 2, false); counter.lineTo(1.0, 2.5); counter.closePath();
    P.holes.push(counter);
    const pGeo = new THREE.ExtrudeGeometry(P, { depth: 0.5, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 18 });
    pGeo.translate(-1.3, 0, -0.25);
    add(g, new THREE.BoxGeometry(3.4, 0.6, 1.4), stone, 5.2, 0.6, 4.6).rotation.y = -0.35;
    const blockP = add(g, pGeo, goldM, 5.2, 0.9, 4.6);
    blockP.rotation.y = -0.35;

    // two slim searchlights, sweeping slowly
    const beams = [-1, 1].map(s => {
      const geo = new THREE.ConeGeometry(1.6, 110, 24, 1, true);
      geo.translate(0, -55, 0);
      geo.rotateX(Math.PI);
      const m = add(g, geo, additive(0xfff0d0, 0.6, 0.022), s * 7, 0.5, -6);
      m.userData.phase = s;
      return m;
    });
    updaters.push(t => {
      bells.forEach((b, i) => { b.rotation.z = REDUCED ? 0 : Math.sin(t * 1.2 + i) * 0.1; });
      beams.forEach(b => {
        b.rotation.z = Math.sin(t * 0.22 + b.userData.phase) * 0.35;
        b.rotation.x = Math.cos(t * 0.17 + b.userData.phase) * 0.2 - 0.12;
      });
    });
    stops[0].piece = g;
  }

  // ── T1 · OCB, Saigon: a bank HQ, its vault, and provinces ranked in gold ───
  {
    const idx = 1, stop = stops[idx];
    const g = place(stop.u + ALONG, stop.outer, 18, 15);
    const marble = new THREE.MeshStandardMaterial({ color: 0xe9e3d6, roughness: 0.38, metalness: 0.0 });
    const marbleDark = new THREE.MeshStandardMaterial({ color: 0x8f877a, roughness: 0.5 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xb9bec6, metalness: 1, roughness: 0.28 });
    const goldM = new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 1, roughness: 0.22, emissive: 0x3a2806, emissiveIntensity: 0.6 });
    const OCB_GREEN = 0x1fbf6a;

    // plaza: polished stone with gold inlay
    add(g, new THREE.BoxGeometry(30, 0.3, 27), new THREE.MeshStandardMaterial({ color: 0x24252b, roughness: 0.22, metalness: 0.3 }), 0, 0.15, -1.5);
    for (const z of [-6.8, 4.5]) add(g, new THREE.BoxGeometry(30, 0.02, 0.08), glow(GOLD, 0.9), 0, 0.31, z);

    // headquarters tower: tapered glass with gold fins and a lit crown
    {
      const tw = new THREE.Group();
      tw.position.set(0, 0.3, -11.5);
      g.add(tw);
      const H = 40;
      const glass = new THREE.MeshStandardMaterial({
        color: 0x0a1420, metalness: 0.85, roughness: 0.12, emissive: 0xffffff,
        emissiveMap: officeWindows([2, 1], 0.55, 11), emissiveIntensity: 0.75, envMapIntensity: 1.4
      });
      const body = new THREE.CylinderGeometry(3.4 * Math.SQRT2, 4.6 * Math.SQRT2, H, 4, 1, true);
      body.rotateY(Math.PI / 4);
      add(tw, body, glass, 0, H / 2, 0);
      add(tw, new THREE.BoxGeometry(6.8, 0.4, 6.8), std(0x15161b, { metalness: 0.6, roughness: 0.4 }), 0, H + 0.2, 0);
      // corner fins
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.28, H, 0.28), goldM);
        fin.position.set(sx * 4.0, H / 2, sz * 4.0);
        // lean with the taper
        fin.rotation.z = -sx * Math.atan(1.2 / H);
        fin.rotation.x = sz * Math.atan(1.2 / H);
        tw.add(fin);
      }
      // crown: green light band and the bank's name facing the track
      add(tw, new THREE.BoxGeometry(6.9, 0.35, 6.9), glow(OCB_GREEN, 2.2), 0, H - 1.6, 0);
      const name = canvasTex(1024, 256, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.fillStyle = '#ffffff';
        c.font = '700 170px "Fira Code", monospace';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('OCB', w / 2, h / 2 + 8);
      }).tex;
      add(tw, new THREE.PlaneGeometry(5.6, 1.4), new THREE.MeshBasicMaterial({ map: name, transparent: true, color: hdr(0xe9fff1, 1.6), depthWrite: false }), 0, H - 4, 3.48);
      add(tw, new THREE.ConeGeometry(0.2, 6, 6), std(0xcccccc, { metalness: 0.8 }), 0, H + 3.4, 0);
      add(tw, new THREE.SphereGeometry(0.2, 8, 6), glow(0xff2020, 3), 0, H + 6.5, 0);
    }

    // banking hall: marble steps, six columns, entablature and pediment
    {
      const hall = new THREE.Group();
      hall.position.set(0, 0.3, -4.2);
      g.add(hall);
      const Wd = 13;
      for (let k = 0; k < 3; k++) add(hall, new THREE.BoxGeometry(Wd + 2 - k * 0.8, 0.32, 6.2 - k * 0.7), marble, 0, 0.16 + k * 0.32, 0.4 - k * 0.35);
      const base = 0.96;
      // back wall with a warm, open doorway
      add(hall, new THREE.BoxGeometry(Wd - 1, 6.4, 0.5), marbleDark, 0, base + 3.2, -2.2);
      add(hall, new THREE.PlaneGeometry(2.4, 4.2), glow(0xffcf8a, 1.6), 0, base + 2.1, -1.94);
      for (const x of [-3.6, 3.6]) add(hall, new THREE.PlaneGeometry(1.6, 2.6), glow(0xffd9a0, 0.9), x, base + 3.1, -1.94);
      // fluted columns
      const colGeo = new THREE.CylinderGeometry(0.36, 0.42, 5.6, 20);
      {
        const p = colGeo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x);
          const k = 1 - 0.06 * Math.max(0, Math.cos(a * 10));   // shallow fluting
          p.setX(i, x * k); p.setZ(i, z * k);
        }
        colGeo.computeVertexNormals();
      }
      for (let i = 0; i < 6; i++) {
        const x = -Wd / 2 + 1.3 + i * ((Wd - 2.6) / 5);
        add(hall, new THREE.BoxGeometry(1.05, 0.28, 1.05), marble, x, base + 0.14, 1.2);
        add(hall, colGeo, marble, x, base + 0.28 + 2.8, 1.2);
        add(hall, new THREE.BoxGeometry(1.1, 0.3, 1.1), marble, x, base + 0.28 + 5.6 + 0.15, 1.2);
        // uplight washing each column
        add(hall, new THREE.ConeGeometry(0.9, 5.6, 16, 1, true), additive(0xffd9a0, 0.5, 0.08), x, base + 3.0, 1.6).rotation.x = Math.PI;
      }
      // entablature with the engraved name
      const frieze = canvasTex(2048, 160, (c, w, h) => {
        c.fillStyle = '#ded6c6'; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(0,0,0,0.08)';
        for (let i = 0; i < 2200; i++) c.fillRect(Math.random() * w, Math.random() * h, 2, 2);
        c.fillStyle = '#5c5242';
        c.font = '600 84px Georgia, "Times New Roman", serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('O R I E N T   C O M M E R C I A L   B A N K', w / 2, h / 2 + 6);
      }).tex;
      const entY = base + 6.2;
      add(hall, new THREE.BoxGeometry(Wd, 1.1, 3.4), marble, 0, entY + 0.55, -0.3);
      add(hall, new THREE.PlaneGeometry(Wd - 0.4, 0.8), new THREE.MeshStandardMaterial({ map: frieze, roughness: 0.5 }), 0, entY + 0.55, 1.41);
      add(hall, new THREE.BoxGeometry(Wd + 0.4, 0.18, 3.7), marble, 0, entY + 1.19, -0.3);
      const ped = new THREE.Shape();
      ped.moveTo(-Wd / 2 - 0.2, 0); ped.lineTo(Wd / 2 + 0.2, 0); ped.lineTo(0, 1.9); ped.closePath();
      const pedGeo = new THREE.ExtrudeGeometry(ped, { depth: 3.4, bevelEnabled: false });
      pedGeo.translate(0, 0, -2.0);
      add(hall, pedGeo, marble, 0, entY + 1.28, 0);
      // gold roundel in the pediment
      add(hall, new THREE.TorusGeometry(0.42, 0.07, 10, 36), goldM, 0, entY + 1.95, 1.42);
    }

    // the vault: round steel door that swings open when you arrive
    let vaultDoor, vaultWheel, vaultGlow;
    {
      const v = new THREE.Group();
      v.position.set(10.5, 0.3, 2.5);
      v.rotation.y = -0.55;
      g.add(v);
      const R = 2.6, cy = R + 0.5;
      // wall block with a frame
      add(v, new THREE.BoxGeometry(7.4, 7.0, 1.2), std(0x1b1c21, { roughness: 0.55, metalness: 0.4 }), 0, 3.5, -0.75);
      add(v, new THREE.TorusGeometry(R + 0.12, 0.2, 16, 64), goldM, 0, cy, -0.1);
      vaultGlow = add(v, new THREE.CircleGeometry(R, 48), glow(0xffc46a, 0.0), 0, cy, -0.13);
      // gold bars stacked inside, seen once the door is open
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - r; k++) {
        add(v, new THREE.BoxGeometry(0.9, 0.3, 0.42), goldM, (k - (3 - r) / 2) * 0.95, cy - 1.3 + r * 0.31, -0.25);
      }
      // door on its hinge
      const hinge = new THREE.Group();
      hinge.position.set(-R, cy, 0);
      v.add(hinge);
      vaultDoor = new THREE.Group();
      vaultDoor.position.set(R, 0, 0);
      hinge.add(vaultDoor);
      const disc = new THREE.CylinderGeometry(R, R, 0.7, 64);
      disc.rotateX(Math.PI / 2);
      add(vaultDoor, disc, steel, 0, 0, 0.3);
      for (const [r, t] of [[R * 0.82, 0.05], [R * 0.55, 0.04]]) add(vaultDoor, new THREE.TorusGeometry(r, t, 8, 64), std(0x7d838c, { metalness: 1, roughness: 0.35 }), 0, 0, 0.66);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const b = new THREE.CylinderGeometry(0.1, 0.1, 0.12, 10);
        b.rotateX(Math.PI / 2);
        add(vaultDoor, b, goldM, Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92, 0.68);
      }
      vaultWheel = new THREE.Group();
      vaultWheel.position.z = 0.95;
      vaultDoor.add(vaultWheel);
      add(vaultWheel, new THREE.TorusGeometry(0.9, 0.08, 10, 40), steel);
      for (let i = 0; i < 3; i++) {
        const sp = add(vaultWheel, new THREE.BoxGeometry(2.4, 0.1, 0.1), steel);
        sp.rotation.z = (i / 3) * Math.PI;
      }
      add(vaultWheel, new THREE.CylinderGeometry(0.28, 0.28, 0.2, 20), goldM).rotation.x = Math.PI / 2;
      vaultDoor.userData.hinge = hinge;
    }

    // 20 provinces ranked as stacks of gold coins, laid out along Vietnam's S (north away from track)
    const COIN_H = 0.13, MAX_COINS = 13;
    const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, COIN_H * 0.86, 24);
    const coins = new THREE.InstancedMesh(coinGeo, goldM, 20 * MAX_COINS);
    coins.count = 0;
    g.add(coins);
    const scores = Array.from({ length: 20 }, () => Math.random()).sort((a, b) => b - a);
    const order = scores.map((sc, i) => ({ sc, rank: i })).sort(() => Math.random() - 0.5);
    const stacks = [];
    const markers = [];
    for (let i = 0; i < 20; i++) {
      const t = i / 19;
      const x = -11 + Math.sin(t * Math.PI * 2.1 + 0.4) * 2.4 * (t < 0.35 ? 1.25 : t < 0.7 ? 0.55 : 1);
      const z = -7 + t * 17;
      const { sc, rank } = order[i];
      stacks.push({ x, z, n: 2 + Math.round(sc * (MAX_COINS - 2)), rank });
      if (rank < 3) {
        const m = add(g, new THREE.OctahedronGeometry(0.28), glow(OCB_GREEN, 2.6), x, 0, z);
        m.userData = { top: 0.3 + (2 + Math.round(sc * (MAX_COINS - 2))) * COIN_H + 0.7, phase: i };
        markers.push(m);
      }
    }
    // a small engraved dish under each stack
    stacks.forEach(st => add(g, new THREE.CylinderGeometry(0.58, 0.62, 0.06, 24), marbleDark, st.x, 0.33, st.z));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(1, 1, 1), pv = new THREE.Vector3();
    function layCoins(f) {
      let k = 0;
      stacks.forEach((st, i) => {
        const shown = Math.round(st.n * ease(f * 1.4 - i * 0.025));
        for (let c = 0; c < shown; c++) {
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), c * 0.7 + i);
          pv.set(st.x + Math.sin(c * 2.1 + i) * 0.03, 0.36 + COIN_H / 2 + c * COIN_H, st.z + Math.cos(c * 1.7 + i) * 0.03);
          coins.setMatrixAt(k++, m4.compose(pv, q, sv));
        }
      });
      coins.count = k;
      coins.instanceMatrix.needsUpdate = true;
    }
    layCoins(1);

    // the pharmacies being scored: a small green cross on a pole by the vault
    add(g, new THREE.CylinderGeometry(0.1, 0.12, 6, 10), std(0x2a2c33, { metalness: 0.7, roughness: 0.4 }), 13.5, 3.3, -6);
    const cross = new THREE.Group();
    cross.position.set(13.5, 7.2, -6);
    const green = glow(0x22e07a, 1.7);
    add(cross, new THREE.BoxGeometry(2.0, 0.66, 0.24), green);
    add(cross, new THREE.BoxGeometry(0.66, 2.0, 0.24), green);
    add(cross, new THREE.BoxGeometry(2.3, 0.9, 0.16), std(0x0b1a12, { metalness: 0.5, roughness: 0.4 }), 0, 0, -0.1);
    g.add(cross);

    const arrived = arrival(idx);
    let growT = 1, openT = 1;
    updaters.push((t, dt, current) => {
      cross.rotation.y = t * 0.6;
      if (arrived(current) && !REDUCED) { growT = 0; openT = 0; }
      if (growT < 1) { growT = Math.min(1, growT + dt / 2.2); layCoins(growT); }
      if (openT < 1) openT = Math.min(1, openT + dt / 3.2);
      // wheel spins, then the door swings
      vaultWheel.rotation.z = -ease(openT / 0.4) * Math.PI * 1.5;
      const swing = ease((openT - 0.35) / 0.65);
      vaultDoor.userData.hinge.rotation.y = -swing * 1.25;
      vaultGlow.material.color.copy(hdr(0xffc46a, 0.25 + swing * 1.6));
      markers.forEach(m => {
        m.position.y = m.userData.top + Math.sin(t * 1.6 + m.userData.phase) * 0.15;
        m.rotation.y = t * 1.2;
      });
    });
    stop.piece = g;
  }

  // ── T2 · Algoverse, remote: a vision-language model, mid-thought ───────────
  // An image is cut into patches, the patches rise as tokens into a glass
  // transformer stack, attention arcs between layers, and the answer comes out
  // the top. Beside it: the attention map and the paper. Remote, so it floats.
  let netAnchor;
  {
    const idx = 2, stop = stops[idx];
    const g = place(stop.u + ALONG, stop.outer, 16, 14);
    const hover = new THREE.Group();
    hover.position.y = 4;
    hover.scale.setScalar(1.22);
    g.add(hover);
    add(g, new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }), 0, 0.04, 0)
      .rotation.x = -Math.PI / 2;
    add(g, new THREE.RingGeometry(8.85, 9, 96), additive(CYAN, 0.5, 0.45), 0, 0.06, 0).rotation.x = -Math.PI / 2;
    add(g, new THREE.RingGeometry(6.2, 6.26, 96), additive(GOLD, 0.6, 0.3), 0, 0.06, 0).rotation.x = -Math.PI / 2;

    const frameMat = new THREE.LineBasicMaterial({ color: hdr(CYAN, 1.1), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
    const goldLine = new THREE.LineBasicMaterial({ color: hdr(GOLD, 1.2), transparent: true, opacity: 0.8 });
    const outline = (parent, w, h, mat, x, y, z) => {
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, h)), mat);
      l.position.set(x, y, z);
      parent.add(l);
      return l;
    };

    // ── the input image, cut into a 4×4 grid of patches ──
    const IMG = canvasTex(512, 512, (c, w, h) => {
      const sky = c.createLinearGradient(0, 0, 0, h * 0.62);
      sky.addColorStop(0, '#1b2a55'); sky.addColorStop(0.55, '#c0587a'); sky.addColorStop(1, '#f6b26b');
      c.fillStyle = sky; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffe2a8'; c.beginPath(); c.arc(w * 0.68, h * 0.5, 46, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#4a2f52';
      c.beginPath(); c.moveTo(0, h * 0.62); c.lineTo(w * 0.22, h * 0.36); c.lineTo(w * 0.42, h * 0.58); c.lineTo(w * 0.6, h * 0.42); c.lineTo(w, h * 0.66); c.lineTo(w, h); c.lineTo(0, h); c.fill();
      c.fillStyle = '#1f1a2e'; c.fillRect(0, h * 0.7, w, h * 0.3);
      // a giraffe, because outside-knowledge VQA loves asking about them
      c.fillStyle = '#d99a3e';
      c.fillRect(w * 0.2, h * 0.58, w * 0.2, h * 0.1);
      c.save(); c.translate(w * 0.37, h * 0.6); c.rotate(-0.45); c.fillRect(0, -h * 0.26, w * 0.05, h * 0.27); c.restore();
      c.beginPath(); c.ellipse(w * 0.47, h * 0.36, 22, 12, -0.3, 0, Math.PI * 2); c.fill();
      for (const x of [0.21, 0.26, 0.34, 0.38]) c.fillRect(w * x, h * 0.67, 8, h * 0.12);
      c.fillStyle = '#7a4a1c';
      for (let i = 0; i < 9; i++) c.fillRect(w * (0.22 + (i % 3) * 0.055), h * (0.595 + Math.floor(i / 3) * 0.028), 9, 7);
      c.fillStyle = '#16301f';
      c.beginPath(); c.arc(w * 0.85, h * 0.62, 40, 0, Math.PI * 2); c.fill();
      c.fillRect(w * 0.84, h * 0.62, 10, h * 0.12);
    });
    const patchCols = [];
    {
      const img = IMG.ctx.getImageData(0, 0, 512, 512).data;
      for (let r = 0; r < 4; r++) for (let cI = 0; cI < 4; cI++) {
        let R = 0, G = 0, B = 0, N = 0;
        for (let y = r * 128; y < (r + 1) * 128; y += 8) for (let x = cI * 128; x < (cI + 1) * 128; x += 8) {
          const i = (y * 512 + x) * 4; R += img[i]; G += img[i + 1]; B += img[i + 2]; N++;
        }
        patchCols.push(new THREE.Color(R / N / 255, G / N / 255, B / N / 255).convertSRGBToLinear());
      }
    }
    const imgGroup = new THREE.Group();
    imgGroup.position.set(-8.2, 2.2, 0.5);
    imgGroup.rotation.y = 0.32;
    hover.add(imgGroup);
    const PS = 1.15, GAP = 0.09;
    const patches = [];
    const patchMat = new THREE.MeshBasicMaterial({ map: IMG.tex, color: hdr(0xffffff, 1.05) });
    for (let r = 0; r < 4; r++) for (let cI = 0; cI < 4; cI++) {
      const geo = new THREE.PlaneGeometry(PS, PS);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (cI + uv.getX(i)) / 4, 1 - (r + 1 - uv.getY(i)) / 4);
      const m = add(imgGroup, geo, patchMat, (cI - 1.5) * (PS + GAP), (1.5 - r) * (PS + GAP), 0);
      m.userData.home = m.position.clone();
      patches.push(m);
    }
    outline(imgGroup, 4 * (PS + GAP) + 0.25, 4 * (PS + GAP) + 0.25, goldLine, 0, 0, -0.02);

    // ── the transformer: six glass layers, eight token slots each ──
    const stack = new THREE.Group();
    stack.position.set(0, 0, -1.5);
    hover.add(stack);
    const LAYERS = 6, TOK = 8, GAPY = 1.55;
    const slabMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a3a66, emissive: 0x0b1f3d, emissiveIntensity: 1, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.5,
      clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6
    });
    const slabGeo = new THREE.BoxGeometry(7.2, 0.14, 3.0);
    const slabEdges = new THREE.EdgesGeometry(slabGeo);
    const tokX = k => (k - (TOK - 1) / 2) * 0.82;
    for (let L = 0; L < LAYERS; L++) {
      const y = 0.6 + L * GAPY;
      add(stack, slabGeo, slabMat, 0, y, 0);
      const e = new THREE.LineSegments(slabEdges, L === LAYERS - 1 ? goldLine : frameMat);
      e.position.y = y;
      stack.add(e);
    }
    const cells = new THREE.InstancedMesh(new THREE.BoxGeometry(0.56, 0.12, 0.56), new THREE.MeshBasicMaterial({ color: 0xffffff }), LAYERS * TOK);
    const cellCol = new THREE.Color();
    for (let L = 0; L < LAYERS; L++) for (let k = 0; k < TOK; k++) {
      cells.setMatrixAt(L * TOK + k, new THREE.Matrix4().makeTranslation(tokX(k), 0.6 + L * GAPY + 0.13, 0));
      cells.setColorAt(L * TOK + k, cellCol.setRGB(0, 0, 0));
    }
    stack.add(cells);

    // attention arcs between consecutive layers
    const ARCS = n(22, 10), ARC_PTS = 14;
    const arcs = Array.from({ length: ARCS }, () => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARC_PTS * 3), 3));
      const mat = new THREE.LineBasicMaterial({ color: hdr(CYAN, 1.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      stack.add(line);
      return { line, age: Math.random() * 2, life: 1.4 + Math.random() };
    });
    function retarget(a) {
      const L = (Math.random() * (LAYERS - 1)) | 0;
      const i = (Math.random() * TOK) | 0, j = Math.max(0, Math.min(TOK - 1, i + Math.round((Math.random() - 0.5) * 6)));
      const p0 = new THREE.Vector3(tokX(i), 0.6 + L * GAPY + 0.2, 0.1);
      const p2 = new THREE.Vector3(tokX(j), 0.6 + (L + 1) * GAPY - 0.08, 0.1);
      const p1 = p0.clone().lerp(p2, 0.5).add(new THREE.Vector3(0, 0, 1.1 + Math.random() * 0.8));
      const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
      const arr = a.line.geometry.attributes.position.array;
      curve.getPoints(ARC_PTS - 1).forEach((p, k) => arr.set([p.x, p.y, p.z], k * 3));
      a.line.geometry.attributes.position.needsUpdate = true;
      a.age = 0; a.life = 1.2 + Math.random() * 1.2;
      a.line.material.color.copy(hdr(Math.random() < 0.25 ? GOLD : CYAN, 1.6));
    }
    arcs.forEach(retarget);

    // patch tokens flying from the image into the bottom layer
    const flyers = Array.from({ length: n(10, 6) }, (_, i) => {
      const m = add(stack, new THREE.BoxGeometry(0.42, 0.42, 0.06), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      m.visible = false;
      return { m, t: -i * 0.35, patch: 0, k: 0 };
    });
    const imgWorld = new THREE.Vector3();

    // the answer, above the stack
    const answer = canvasTex(1024, 300, (c, w, h) => {
      c.fillStyle = 'rgba(6,9,16,0.88)'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 22); c.fill();
      c.strokeStyle = 'rgba(79,227,255,0.55)'; c.lineWidth = 3; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 22); c.stroke();
      c.font = '500 40px "Fira Code", monospace';
      c.fillStyle = 'rgba(245,242,235,0.55)'; c.fillText('Q', 48, 96);
      c.fillStyle = '#f5f2eb'; c.fillText('what is this animal known for?', 110, 96);
      c.fillStyle = 'rgba(245,242,235,0.55)'; c.fillText('A', 48, 196);
      c.fillStyle = '#4fe3ff'; c.fillText('its long neck', 110, 196);
      c.fillStyle = '#CFB991'; c.font = '500 30px "Fira Code", monospace';
      c.fillText('p = 0.91', 760, 196);
      c.fillStyle = 'rgba(245,242,235,0.35)'; c.font = '400 26px "Fira Code", monospace';
      c.fillText('OK-VQA · outside knowledge', 48, 262);
    }).tex;
    const answerCard = add(stack, new THREE.PlaneGeometry(6.2, 1.82), new THREE.MeshBasicMaterial({ map: answer, transparent: true, depthWrite: false, color: hdr(0xffffff, 1.1) }),
      0, 0.6 + LAYERS * GAPY + 1.0, 0.2);

    // ── attention map: 10×10, rows softmaxed, magma colours ──
    const HM = 10;
    const heat = new THREE.Group();
    heat.position.set(8.4, 3.6, 0.2);
    heat.rotation.y = -0.34;
    hover.add(heat);
    add(heat, new THREE.PlaneGeometry(5.2, 5.2), new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.85 }), 0, 0, -0.03);
    outline(heat, 5.2, 5.2, goldLine, 0, 0, -0.02);
    const hm = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ color: 0xffffff }), HM * HM);
    for (let r = 0; r < HM; r++) for (let cI = 0; cI < HM; cI++) {
      hm.setMatrixAt(r * HM + cI, new THREE.Matrix4().makeTranslation((cI - 4.5) * 0.46, (4.5 - r) * 0.46, 0));
      hm.setColorAt(r * HM + cI, cellCol.setRGB(0, 0, 0));
    }
    heat.add(hm);
    const magma = [[0.001, 0.0, 0.015], [0.11, 0.03, 0.27], [0.42, 0.06, 0.38], [0.85, 0.2, 0.25], [1.0, 0.55, 0.15], [1.0, 0.92, 0.55]]
      .map(([r, gg, b]) => new THREE.Color(r, gg, b));
    const ramp = (x, out) => {
      const f = Math.min(Math.max(x, 0), 0.999) * (magma.length - 1), i = Math.floor(f);
      return out.copy(magma[i]).lerp(magma[i + 1], f - i);
    };

    // ── the paper ──
    const paper = canvasTex(600, 800, (c, w, h) => {
      c.fillStyle = '#f3f1ec'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#1a1a1a'; c.textAlign = 'center';
      c.font = '700 26px Georgia, serif';
      c.fillText('Context Bias in', w / 2, 62); c.fillText('Vision-Language Models', w / 2, 94);
      c.font = 'italic 16px Georgia, serif'; c.fillStyle = '#555';
      c.fillText('Khoi Mai et al. · Algoverse AI Research', w / 2, 124);
      c.textAlign = 'left';
      const lines = (x, y0, y1, colW) => {
        for (let y = y0; y < y1; y += 11) { c.fillStyle = '#9a978f'; c.fillRect(x, y, colW * (0.75 + Math.random() * 0.25), 4); }
      };
      c.font = '700 14px Georgia, serif'; c.fillStyle = '#222'; c.fillText('Abstract', 40, 160);
      lines(40, 172, 250, w - 80);
      // figure: accuracy with and without misleading context
      c.strokeStyle = '#333'; c.lineWidth = 1.5; c.strokeRect(40, 272, 250, 190);
      const bars = [[0.78, '#2f7bff'], [0.70, '#ff2d3d'], [0.66, '#2f7bff'], [0.58, '#ff2d3d']];
      bars.forEach(([v, col], i) => { c.fillStyle = col; c.fillRect(66 + i * 52, 452 - v * 160, 34, v * 160); });
      c.font = '12px Georgia, serif'; c.fillStyle = '#444'; c.fillText('Fig. 2  accuracy, clean vs. biased ctx', 40, 482);
      lines(310, 272, 480, w - 350);
      lines(40, 500, 760, (w - 100) / 2);
      lines(w / 2 + 10, 500, 760, (w - 100) / 2);
      c.font = '12px Georgia, serif'; c.fillStyle = '#777'; c.textAlign = 'center'; c.fillText('1', w / 2, 785);
    }).tex;
    const paperMesh = add(hover, new THREE.PlaneGeometry(3.6, 4.8), new THREE.MeshStandardMaterial({ map: paper, roughness: 0.9, emissive: 0xffffff, emissiveMap: paper, emissiveIntensity: 0.55, side: THREE.DoubleSide }),
      -7.6, 7.6, -2.6);
    paperMesh.rotation.set(-0.05, 0.38, 0.04);

    const heatTick = { t: 0 };
    function drawHeat(t) {
      for (let r = 0; r < HM; r++) {
        const w = [];
        let sum = 0;
        for (let cI = 0; cI < HM; cI++) {
          const focus = Math.exp(-((cI - ((r * 3 + Math.floor(t * 0.5)) % HM)) ** 2) / 3);
          const v = Math.exp(3 * (focus + 0.35 * Math.sin(t * 0.7 + r * 1.3 + cI * 0.9) + (cI === r ? 0.6 : 0)));
          w.push(v); sum += v;
        }
        w.forEach((v, cI) => hm.setColorAt(r * HM + cI, ramp(Math.pow(v / sum, 0.55) * 1.6, cellCol)));
      }
      hm.instanceColor.needsUpdate = true;
    }
    drawHeat(0);

    updaters.push((t, dt) => {
      hover.position.y = 4 + (REDUCED ? 0 : Math.sin(t * 0.8) * 0.45);
      // a wave of activation travelling up the layers
      for (let L = 0; L < LAYERS; L++) for (let k = 0; k < TOK; k++) {
        const phase = t * 1.6 - L * 0.55 + k * 0.13;
        const a = Math.pow(0.5 + 0.5 * Math.sin(phase), 3) * (0.5 + 0.5 * Math.sin(k * 2.3 + L));
        const base = L === LAYERS - 1 ? new THREE.Color(GOLD) : new THREE.Color(CYAN);
        cells.setColorAt(L * TOK + k, cellCol.copy(base).multiplyScalar(0.12 + a * 2.2));
      }
      cells.instanceColor.needsUpdate = true;
      arcs.forEach(a => {
        a.age += dt;
        if (a.age > a.life) retarget(a);
        const f = a.age / a.life;
        a.line.material.opacity = Math.sin(f * Math.PI) * 0.75;
      });
      // patches leave the image one after another and land in the first layer
      flyers.forEach(fl => {
        fl.t += dt * 0.55;
        if (fl.t < 0) return;
        if (fl.t >= 1) { fl.t = 0; fl.patch = (fl.patch + 7) % 16; fl.k = (fl.k + 3) % TOK; }
        if (fl.t === 0 || !fl.m.visible) {
          fl.m.material.color.copy(patchCols[fl.patch]).multiplyScalar(2.2);
          fl.m.visible = true;
        }
        const from = stack.worldToLocal(patches[fl.patch].getWorldPosition(imgWorld));
        const to = new THREE.Vector3(tokX(fl.k), 0.6 + 0.3, 0);
        const mid = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, 2.4, 1.2));
        const e = ease(fl.t);
        const p = from.clone().multiplyScalar((1 - e) ** 2).addScaledVector(mid, 2 * (1 - e) * e).addScaledVector(to, e * e);
        fl.m.position.copy(p);
        fl.m.rotation.set(0, (1 - e) * 0.32, 0);
        fl.m.scale.setScalar(1 - e * 0.35);
      });
      // the patch being read lifts out of the image a little
      patches.forEach((m, i) => {
        const active = flyers.some(fl => fl.patch === i && fl.t > 0 && fl.t < 0.3);
        m.position.z += ((active ? 0.35 : 0) - m.position.z) * (1 - Math.exp(-dt * 6));
      });
      answerCard.position.y = 0.6 + LAYERS * GAPY + 1.0 + Math.sin(t * 1.1) * 0.08;
      if (t - heatTick.t > 0.12) { heatTick.t = t; drawHeat(t); }
    });
    netAnchor = answerCard;
    stop.piece = g;
  }

  // ── T3 · Antsomi, Saigon: a customer data platform, under the lanterns ─────
  // Six channels stream interactions into a glass funnel; each tier is a stage of
  // the pipeline, and the few that come out the bottom are the scored prospects.
  {
    const idx = 3, stop = stops[idx];
    const g = place(stop.u + ALONG, stop.outer, 16, 13);
    const MAG = 0xff4fd8;
    add(g, new THREE.CylinderGeometry(12.5, 12.7, 0.25, 72), std(0x16151c, { roughness: 0.35, metalness: 0.25 }), 0, 0.125, 0);
    add(g, new THREE.RingGeometry(9.3, 9.4, 96), additive(MAG, 0.5, 0.35), 0, 0.27, 0).rotation.x = -Math.PI / 2;

    // the funnel: a glass shell with five lit stages
    const F = new THREE.Group();
    F.position.set(0, 0, -1.5);
    g.add(F);
    const tiers = [[12.6, 6.2], [10.3, 4.8], [8.1, 3.6], [6.1, 2.5], [4.3, 1.5]];
    const funnelR = y => {
      if (y >= tiers[0][0]) return tiers[0][1];
      for (let i = 0; i < tiers.length - 1; i++) {
        const [y0, r0] = tiers[i], [y1, r1] = tiers[i + 1];
        if (y <= y0 && y >= y1) return r1 + (r0 - r1) * (y - y1) / (y0 - y1);
      }
      return 1.1;
    };
    const shellPts = [[1.1, 2.6], [1.5, 4.3], [2.5, 6.1], [3.6, 8.1], [4.8, 10.3], [6.2, 12.6]].map(([r, y]) => new THREE.Vector2(r, y));
    add(F, new THREE.LatheGeometry(shellPts, 64), new THREE.MeshPhysicalMaterial({
      color: 0x2a1030, emissive: 0x1a0620, metalness: 0.1, roughness: 0.06, transparent: true, opacity: 0.22,
      clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.8
    }));
    add(F, new THREE.CylinderGeometry(1.1, 1.3, 2.6, 32), std(0x1c1b22, { metalness: 0.7, roughness: 0.3 }), 0, 1.3, 0);
    const stageNames = ['3M+ interactions', 'unified profiles', 'segments', 'scored', 'prospects'];
    tiers.forEach(([y, r], i) => {
      const col = new THREE.Color(MAG).lerp(new THREE.Color(GOLD), i / (tiers.length - 1));
      add(F, new THREE.TorusGeometry(r, 0.07, 10, 96), glow(col.getHex(), 1.8), 0, y, 0).rotation.x = Math.PI / 2;
      const tag = canvasTex(512, 96, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.fillStyle = '#' + col.getHexString(); c.fillRect(0, h / 2 - 2, 46, 4);
        c.font = '500 40px "Fira Code", monospace'; c.fillStyle = '#f5f2eb'; c.textBaseline = 'middle';
        c.fillText(stageNames[i], 62, h / 2 + 2);
      }).tex;
      add(F, new THREE.PlaneGeometry(5.0, 0.94), new THREE.MeshBasicMaterial({ map: tag, transparent: true, depthWrite: false, color: hdr(0xffffff, 1.1) }), r + 2.75, y, 0.2);
    });

    // six channels on pedestals, arranged behind the funnel
    const icons = ['mail', 'app', 'web', 'store', 'chat', 'ads'];
    const sources = icons.map((kind, i) => {
      const a = Math.PI + 0.35 + (i / (icons.length - 1)) * (Math.PI - 0.7);
      const x = Math.cos(a) * 9.6, z = Math.sin(a) * 7.2 - 1.5;
      add(g, new THREE.CylinderGeometry(0.75, 0.9, 3.2, 24), std(0x232229, { metalness: 0.6, roughness: 0.35 }), x, 1.6, z);
      add(g, new THREE.TorusGeometry(0.76, 0.04, 8, 40), glow(MAG, 1.2), x, 3.2, z).rotation.x = Math.PI / 2;
      const tex = canvasTex(256, 256, (c, w, h) => {
        c.fillStyle = 'rgba(12,10,18,0.92)'; c.beginPath(); c.roundRect(8, 8, w - 16, h - 16, 40); c.fill();
        c.strokeStyle = '#ff8ae6'; c.lineWidth = 10; c.lineJoin = c.lineCap = 'round';
        c.beginPath();
        if (kind === 'mail') { c.rect(58, 78, 140, 100); c.moveTo(58, 78); c.lineTo(128, 136); c.lineTo(198, 78); }
        if (kind === 'app') { c.roundRect(88, 50, 80, 156, 16); c.moveTo(118, 186); c.lineTo(138, 186); }
        if (kind === 'web') { c.arc(128, 128, 70, 0, Math.PI * 2); c.moveTo(58, 128); c.lineTo(198, 128); c.ellipse(128, 128, 32, 70, 0, 0, Math.PI * 2); }
        if (kind === 'store') { c.moveTo(70, 104); c.lineTo(186, 104); c.lineTo(174, 196); c.lineTo(82, 196); c.closePath(); c.moveTo(102, 104); c.arc(128, 104, 26, Math.PI, 0); }
        if (kind === 'chat') { c.roundRect(56, 66, 144, 98, 22); c.moveTo(92, 164); c.lineTo(80, 198); c.lineTo(120, 164); }
        if (kind === 'ads') { c.moveTo(64, 108); c.lineTo(64, 148); c.lineTo(100, 148); c.lineTo(178, 190); c.lineTo(178, 66); c.lineTo(100, 108); c.closePath(); c.moveTo(196, 128); c.lineTo(214, 128); }
        c.stroke();
      }).tex;
      const panel = add(g, new THREE.PlaneGeometry(2.0, 2.0), new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: hdr(0xffffff, 1.15) }), x, 4.5, z);
      panel.rotation.set(0, Math.atan2(-x * 0.35, 6), 0);
      return new THREE.Vector3(x, 4.5, z);
    });

    // prospect-model card, where the winners land
    const card = canvasTex(640, 400, (c, w, h) => {
      c.fillStyle = 'rgba(8,8,12,0.9)'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 26); c.fill();
      c.strokeStyle = 'rgba(207,185,145,0.6)'; c.lineWidth = 3; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 26); c.stroke();
      c.font = '500 30px "Fira Code", monospace'; c.fillStyle = 'rgba(245,242,235,0.6)';
      c.fillText('prospect model', 40, 64);
      c.lineWidth = 22; c.lineCap = 'round';
      c.strokeStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.arc(170, 236, 98, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = '#CFB991'; c.beginPath(); c.arc(170, 236, 98, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.89); c.stroke();
      c.fillStyle = '#f5f2eb'; c.font = '700 64px "Fira Code", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('89%', 170, 240);
      c.textAlign = 'left'; c.font = '500 30px "Fira Code", monospace';
      c.fillStyle = '#CFB991'; c.fillText('accuracy', 320, 200);
      c.fillStyle = 'rgba(245,242,235,0.6)'; c.fillText('on 3M+', 320, 250); c.fillText('interactions', 320, 290);
    }).tex;
    const cardPos = new THREE.Vector3(8.6, 4.2, 3.2);
    const cardMesh = add(g, new THREE.PlaneGeometry(4.2, 2.62), new THREE.MeshBasicMaterial({ map: card, transparent: true, color: hdr(0xffffff, 1.08), depthWrite: false }), cardPos.x, cardPos.y, cardPos.z);
    cardMesh.rotation.y = -0.45;
    add(g, new THREE.CylinderGeometry(0.06, 0.06, 2.9, 8), std(0x2a2c33, { metalness: 0.7 }), cardPos.x, 1.45, cardPos.z - 0.1);

    // the interactions
    const P = n(420, 180);
    const pos = new Float32Array(P * 3), col = new Float32Array(P * 3);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.2, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.frustumCulled = false;
    g.add(pts);
    const raw = [new THREE.Color(0xff8ae6), new THREE.Color(0xc9a6ff), new THREE.Color(0xffffff)].map(c => c.multiplyScalar(1.3));
    const win = new THREE.Color(GOLD).multiplyScalar(2.6);
    const funnelTop = F.position.y + 12.6;
    const spawn = p => {
      p.stage = 0; p.t = Math.random(); p.src = (Math.random() * sources.length) | 0;
      p.a = Math.random() * Math.PI * 2; p.s = 0.6 + Math.random() * 0.7; p.win = Math.random() < 0.28; p.c = (Math.random() * raw.length) | 0;
    };
    const parts = Array.from({ length: P }, () => { const p = {}; spawn(p); p.stage = (Math.random() * 2) | 0; p.y = 4 + Math.random() * 8; return p; });
    const cc = new THREE.Color();
    const tmp = new THREE.Vector3(), q0 = new THREE.Vector3(), q1 = new THREE.Vector3();

    // lanterns: a canopy strung across the back
    const lanterns = [];
    const lanternCols = [0xff3020, 0xff7a10, 0xffc21f, 0xff3020];
    const poleMat = std(0x2a2420);
    const poleX = [-13, -4.4, 4.4, 13];
    poleX.forEach(x => add(g, new THREE.CylinderGeometry(0.12, 0.16, 12, 8), poleMat, x, 6, -9.5));
    for (let span = 0; span < poleX.length - 1; span++) {
      const x0 = poleX[span], x1 = poleX[span + 1];
      const wire = [];
      for (let k = 0; k <= 20; k++) {
        const f = k / 20;
        wire.push(new THREE.Vector3(x0 + (x1 - x0) * f, 11.8 - Math.sin(f * Math.PI) * 1.6, -9.5));
      }
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: 0x3a3028 })));
      for (let k = 1; k <= 4; k++) {
        const f = k / 5;
        const holder = new THREE.Group();
        holder.position.set(x0 + (x1 - x0) * f, 11.8 - Math.sin(f * Math.PI) * 1.6, -9.5);
        g.add(holder);
        const l = add(holder, new THREE.SphereGeometry(0.55, 16, 12), glow(lanternCols[(span + k) % 4], 1.6), 0, -0.9, 0);
        l.scale.set(1, 1.3, 1);
        add(holder, new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12), std(0x8a6a20, { metalness: 0.7 }), 0, -0.2, 0);
        add(holder, new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12), std(0x8a6a20, { metalness: 0.7 }), 0, -1.6, 0);
        holder.userData.phase = Math.random() * 6;
        lanterns.push(holder);
      }
    }

    updaters.push((t, dt) => {
      parts.forEach((p, i) => {
        let c;
        if (p.stage === 0) {
          // channel → funnel mouth
          p.t += dt * p.s * 0.55;
          const src = sources[p.src];
          q1.set(Math.cos(p.a) * 6, funnelTop, Math.sin(p.a) * 6 + F.position.z);
          q0.copy(src).lerp(q1, 0.5).y += 5;
          const e = Math.min(p.t, 1);
          tmp.copy(src).multiplyScalar((1 - e) ** 2).addScaledVector(q0, 2 * (1 - e) * e).addScaledVector(q1, e * e);
          c = raw[p.c];
          if (p.t >= 1) { p.stage = 1; p.y = 12.6; }
        } else if (p.stage === 1) {
          // spiralling down through the stages
          p.y -= dt * p.s * 2.0;
          p.a += dt * (1.0 + 5 / (p.y + 1));
          const r = funnelR(p.y) * 0.82;
          tmp.set(Math.cos(p.a) * r, p.y, Math.sin(p.a) * r + F.position.z);
          c = cc.copy(raw[p.c]).lerp(win, THREE.MathUtils.smoothstep(p.y, 9, 4) * (p.win ? 1 : 0.3));
          if (p.y < 3.0) { if (p.win) { p.stage = 2; p.t = 0; } else spawn(p); }
        } else {
          // a scored prospect lands on the card
          p.t += dt * 0.7;
          q0.set(0, 2.8, F.position.z + 1.2);
          q1.set(cardPos.x - 1.2 + Math.cos(p.a) * 0.6, cardPos.y - 0.4 + Math.sin(p.a) * 0.6, cardPos.z);
          const e = ease(p.t);
          tmp.copy(q0).lerp(q1, e); tmp.y += Math.sin(e * Math.PI) * 1.5;
          c = cc.copy(win).multiplyScalar(1 - Math.max(0, p.t - 0.8) * 5);
          if (p.t >= 1) spawn(p);
        }
        pos[i * 3] = tmp.x; pos[i * 3 + 1] = tmp.y; pos[i * 3 + 2] = tmp.z;
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      });
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.color.needsUpdate = true;
      if (!REDUCED) lanterns.forEach(h => { h.rotation.z = Math.sin(t * 1.3 + h.userData.phase) * 0.08; });
    });
    stop.piece = g;
  }

  // ── T4 · Zotec, Carmel IN: claims through the roundabout, 13 days to retrain ─
  // Carmel is the roundabout capital, so the island holds the model: claims ride a
  // spiral up a glass column and come out processed. Thirteen lamps count the days.
  {
    const idx = 4, stop = stops[idx];
    // just before the apex, so it keeps clear of Chicago at the next corner
    const g = place(stop.u - ALONG * 0.6, stop.outer, 18, 15.5);
    const C = new THREE.Vector3(0, 0, -3);
    const TEAL = 0x3fe0c5;
    add(g, new THREE.RingGeometry(9, 14, 96), std(0x232329, { roughness: 0.75 }), C.x, 0.04, C.z).rotation.x = -Math.PI / 2;
    add(g, new THREE.RingGeometry(11.42, 11.52, 96), glow(0xffffff, 0.3, { side: THREE.DoubleSide }), C.x, 0.06, C.z).rotation.x = -Math.PI / 2;
    add(g, new THREE.CircleGeometry(8.8, 64), std(0x16261b, { roughness: 1 }), C.x, 0.05, C.z).rotation.x = -Math.PI / 2;
    add(g, new THREE.TorusGeometry(8.8, 0.18, 8, 96), std(0xa9a7a0, { roughness: 0.6 }), C.x, 0.12, C.z).rotation.x = Math.PI / 2;
    add(g, new THREE.RingGeometry(3.4, 3.5, 64), glow(TEAL, 0.9, { side: THREE.DoubleSide }), C.x, 0.08, C.z).rotation.x = -Math.PI / 2;

    // the model: a glass column with a scanning ring
    const COL_H = 13;
    add(g, new THREE.CylinderGeometry(1.5, 1.7, 0.5, 48), std(0x1b1c22, { metalness: 0.8, roughness: 0.3 }), C.x, 0.3, C.z);
    add(g, new THREE.CylinderGeometry(1.05, 1.05, COL_H, 48, 1, true), new THREE.MeshPhysicalMaterial({
      color: 0x0f3a36, emissive: 0x06302a, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.35,
      clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.8
    }), C.x, 0.55 + COL_H / 2, C.z);
    add(g, new THREE.CylinderGeometry(0.12, 0.12, COL_H, 12), glow(TEAL, 1.6), C.x, 0.55 + COL_H / 2, C.z);
    add(g, new THREE.CylinderGeometry(1.25, 1.25, 0.3, 48), std(0x1b1c22, { metalness: 0.8, roughness: 0.3 }), C.x, 0.55 + COL_H + 0.15, C.z);
    const scan = add(g, new THREE.TorusGeometry(1.3, 0.07, 10, 64), glow(TEAL, 2.4), C.x, 2, C.z);
    scan.rotation.x = Math.PI / 2;
    const scanDisc = add(g, new THREE.CircleGeometry(1.3, 48), additive(TEAL, 0.8, 0.18), C.x, 2, C.z);
    scanDisc.rotation.x = -Math.PI / 2;
    // medical cross on top, softly lit
    const cross = new THREE.Group();
    cross.position.set(C.x, 0.55 + COL_H + 1.6, C.z);
    const crossMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: TEAL, emissiveIntensity: 1.4, roughness: 0.3 });
    add(cross, new THREE.BoxGeometry(1.8, 0.6, 0.4), crossMat);
    add(cross, new THREE.BoxGeometry(0.6, 1.8, 0.4), crossMat);
    g.add(cross);

    // claims riding the spiral; above the scan ring they're stamped approved
    const claimTex = ok => canvasTex(192, 256, (ctx, w, h) => {
      ctx.fillStyle = '#f4f6f8'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1f4f8f'; ctx.fillRect(0, 0, w, 30);
      ctx.fillStyle = '#ffffff'; ctx.font = '700 18px "Fira Code", monospace'; ctx.fillText('CMS-1500', 12, 21);
      ctx.fillStyle = '#a3adbb';
      for (let y = 50; y < 200; y += 16) ctx.fillRect(14, y, 60 + Math.random() * 100, 5);
      if (ok) {
        ctx.strokeStyle = '#21a366'; ctx.lineWidth = 8; ctx.strokeRect(96, 196, 82, 46);
        ctx.fillStyle = '#21a366'; ctx.font = '700 22px "Fira Code", monospace'; ctx.fillText('PAID', 108, 228);
      }
    }).tex;
    const mats = [false, true].map(ok => { const t = claimTex(ok); return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.5, side: THREE.DoubleSide, roughness: 0.8 }); });
    const SHEETS = n(42, 20);
    const sheetGeo = new THREE.PlaneGeometry(0.62, 0.82);
    const sheets = Array.from({ length: SHEETS }, (_, i) => {
      const m = add(g, sheetGeo, mats[0]);
      m.userData.f = i / SHEETS;
      return m;
    });

    // cars going round (counter-clockwise, US style)
    const cars = [0, 1, 2, 3].map(i => {
      const c = new THREE.Group();
      add(c, new THREE.BoxGeometry(1.2, 0.55, 2.3), std([0x8a1c1c, 0xd8d8d8, 0x1f3f7a, 0x222222][i], { metalness: 0.6, roughness: 0.3 }), 0, 0.45, 0);
      add(c, new THREE.BoxGeometry(1.0, 0.4, 1.1), std(0x10141a, { metalness: 0.6, roughness: 0.2 }), 0, 0.9, -0.15);
      for (const s of [-1, 1]) {
        add(c, new THREE.BoxGeometry(0.25, 0.12, 0.05), glow(0xffffff, 3), s * 0.4, 0.5, 1.16);
        add(c, new THREE.BoxGeometry(0.25, 0.12, 0.05), glow(0xff1a1a, 2.5), s * 0.4, 0.5, -1.16);
      }
      c.userData.a = (i / 4) * Math.PI * 2;
      c.userData.r = i % 2 ? 10.2 : 12.7;
      g.add(c);
      return c;
    });

    // 13 lamps: the 13-day retraining run, one day at a time
    const lamps = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 13) * Math.PI * 2 + Math.PI / 2;
      const x = C.x + Math.cos(a) * 15, z = C.z + Math.sin(a) * 15;
      add(g, new THREE.CylinderGeometry(0.07, 0.1, 4, 8), std(0x2a2c33, { metalness: 0.6 }), x, 2, z);
      return add(g, new THREE.SphereGeometry(0.32, 12, 10), glow(0xffd28a, 0.15), x, 4.15, z);
    });

    // status display at the back of the island
    const disp = canvasTex(1024, 320, () => {});
    let shown = 0, lastDay = -1;
    function drawDisplay(day, claims) {
      const c = disp.ctx, w = 1024, h = 320;
      c.fillStyle = '#05080a'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(63,224,197,0.5)'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12);
      c.font = '500 34px "Fira Code", monospace'; c.fillStyle = 'rgba(245,242,235,0.6)';
      c.fillText('claims processed', 44, 74);
      c.font = '700 96px "Fira Code", monospace'; c.fillStyle = '#f5f2eb';
      c.fillText(Math.floor(claims).toLocaleString('en-US'), 44, 176);
      c.font = '500 34px "Fira Code", monospace'; c.fillStyle = 'rgba(245,242,235,0.6)';
      c.fillText('retraining', 44, 262);
      for (let d = 0; d < 13; d++) {
        c.fillStyle = d < day ? '#3fe0c5' : 'rgba(255,255,255,0.12)';
        c.fillRect(270 + d * 52, 236, 40, 34);
      }
      c.fillStyle = '#CFB991'; c.fillText(`day ${Math.min(day, 13)}/13`, 960 - c.measureText(`day ${Math.min(day, 13)}/13`).width, 262);
      disp.tex.needsUpdate = true;
    }
    const sign = new THREE.Group();
    sign.position.set(C.x, 0, C.z - 7.2);
    g.add(sign);
    for (const s of [-1, 1]) add(sign, new THREE.BoxGeometry(0.22, 7.2, 0.22), std(0x2a2c33, { metalness: 0.7 }), s * 4.2, 3.6, 0);
    add(sign, new THREE.BoxGeometry(8.9, 2.95, 0.3), std(0x111216, { metalness: 0.5 }), 0, 6.1, -0.05);
    add(sign, new THREE.PlaneGeometry(8.6, 2.69), new THREE.MeshBasicMaterial({ map: disp.tex, color: hdr(0xffffff, 1.15) }), 0, 6.1, 0.11);
    drawDisplay(0, 0);

    let dispTick = 0;
    const arrived = arrival(idx);
    updaters.push((t, dt, current) => {
      if (arrived(current) && !REDUCED) shown = 0;   // count up again on arrival
      cars.forEach(c => {
        c.userData.a += dt * (c.userData.r < 11 ? 0.5 : 0.4);
        const a = c.userData.a;
        c.position.set(C.x + Math.cos(a) * c.userData.r, 0.05, C.z - Math.sin(a) * c.userData.r);
        c.rotation.y = a + Math.PI;
      });
      const cyc = (t * 1.6) % 16;            // 13 days lit, then a short pause before the next run
      const day = Math.min(13, Math.floor(cyc));
      lamps.forEach((l, i) => l.material.color.copy(hdr(0xffd28a, i < day ? 2.4 : 0.15)));
      const scanY = 0.8 + ((t * 0.18) % 1) * COL_H * 0.6;
      scan.position.y = scanDisc.position.y = scanY + COL_H * 0.15;
      cross.rotation.y = t * 0.4;
      const stampAt = 0.55 + COL_H * 0.5;
      sheets.forEach(sh => {
        const f = (sh.userData.f + t * 0.025) % 1;
        const a = f * Math.PI * 2 * 3.2;
        const y = 0.9 + f * COL_H;
        sh.position.set(C.x + Math.cos(a) * 2.3, y, C.z + Math.sin(a) * 2.3);
        sh.rotation.set(0, -a + Math.PI / 2, 0);
        sh.material = y > stampAt ? mats[1] : mats[0];
      });
      shown += (120e6 - shown) * (1 - Math.exp(-dt * 0.35));
      if (t - dispTick > 0.1 || day !== lastDay) { dispTick = t; lastDay = day; drawDisplay(day, shown); }
    });
    stop.piece = g;
  }

  // ── T5 · Uber Freight, Chicago: Willis, the Bean, trucks, lane prices ──────
  {
    const idx = 5, stop = stops[idx];
    const g = place(stop.u + ALONG, stop.outer, 18, 15);
    pad(g, 16, GOLD, 0.4);

    // bundled-tube tower
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x0b0c10, metalness: 0.5, roughness: 0.35, emissive: 0xffffff, emissiveMap: officeWindows([0.5, 1], 0.6, 14), emissiveIntensity: 0.6
    });
    const H = 52, heights = [[0.6, 0.82, 1], [0.6, 1, 0.82], [0.42, 0.6, 0.6]];
    const blinkers = [];
    heights.forEach((row, i) => row.forEach((f, j) => {
      const h = H * f;
      add(g, new THREE.BoxGeometry(3.1, h, 3.1), towerMat, -8 + (j - 1) * 3.1, h / 2, -9 + (i - 1) * 3.1);
      if (f === 1) {
        const x = -8 + (j - 1) * 3.1, z = -9 + (i - 1) * 3.1;
        add(g, new THREE.CylinderGeometry(0.1, 0.14, 9, 6), std(0xdddddd, { metalness: 0.8 }), x, h + 4.5, z);
        blinkers.push(add(g, new THREE.SphereGeometry(0.25, 8, 6), glow(0xff2020, 3), x, h + 9.1, z));
      }
    }));

    // the Bean
    const bean = add(g, new THREE.SphereGeometry(3, 48, 32), new THREE.MeshStandardMaterial({
      color: 0xe8e8ea, metalness: 1, roughness: 0.05, envMapIntensity: 1.6
    }), 3, 2.3, -3);
    bean.scale.set(1.7, 0.78, 1.05);
    add(g, new THREE.BoxGeometry(14, 0.3, 9), std(0x2a2a2e), 3, 0.15, -3);

    // container stacks
    const boxCols = [GOLD, 0x8a1c1c, 0x1f4f7a, 0x245a3a, 0x6b6f78];
    for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) for (let lvl = 0; lvl < 1 + ((i + k) % 3); lvl++) {
      const m = add(g, new THREE.BoxGeometry(6, 2.5, 2.4), std(boxCols[(i * 2 + k + lvl) % 5], { roughness: 0.6, metalness: 0.3 }),
        6, 1.25 + lvl * 2.55, -12 + i * 2.6);
      m.position.x += k * 6.2;
    }

    // road and trucks along the front
    add(g, new THREE.BoxGeometry(30, 0.06, 5), std(0x1c1c20), 0, 0.06, 8);
    add(g, new THREE.BoxGeometry(30, 0.02, 0.12), glow(0xffd21f, 0.6), 0, 0.1, 8);
    // trailers: ribbed aluminium sides
    const ribs = canvasTex(512, 128, (c, w, h) => {
      c.fillStyle = '#c9ccd2'; c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) { c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(x, 0, 3, h); c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(x + 4, 0, 2, h); }
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, h - 10, w, 10);
    }).tex;
    const trailerMat = new THREE.MeshStandardMaterial({ map: ribs, metalness: 0.6, roughness: 0.35 });
    const trucks = [-1, 1].map((d, i) => {
      const tr = new THREE.Group();
      add(tr, new THREE.BoxGeometry(2.3, 2.5, 2.4), std(i ? 0x1a1a1a : 0x9a1b1b, { metalness: 0.5, roughness: 0.4 }), 0, 1.45, 4.7);
      add(tr, new THREE.BoxGeometry(2.5, 3, 8.4), trailerMat, 0, 1.9, -0.4);
      add(tr, new THREE.BoxGeometry(2.52, 0.18, 8.42), glow(GOLD, 1.4), 0, 3.3, -0.4);
      for (const s of [-1, 1]) {
        add(tr, new THREE.BoxGeometry(0.4, 0.2, 0.05), glow(0xffffff, 3.5), s * 0.85, 0.75, 5.92);
        add(tr, new THREE.BoxGeometry(0.3, 0.2, 0.05), glow(0xff1a1a, 2.5), s * 1.0, 0.75, -4.62);
      }
      tr.userData = { d, x: i ? 12 : -8 };
      tr.rotation.y = d * Math.PI / 2;
      g.add(tr);
      return tr;
    });

    // live lane-price board
    const board = canvasTex(768, 256, () => {});
    const lanes = ['CHI → DAL', 'CHI → ATL', 'CHI → LAX', 'IND → CHI', 'CHI → NYC', 'MEM → CHI'];
    const prices = lanes.map(() => 1.8 + Math.random() * 1.4);
    let laneOffset = 0;
    function drawBoard() {
      const { ctx } = board;
      ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, 768, 256);
      ctx.font = '700 22px "Fira Code", monospace';
      ctx.fillStyle = '#CFB991';
      ctx.fillText('SPOT RATES  $/mi', 28, 38);
      ctx.font = '700 40px "Fira Code", monospace';
      for (let r = 0; r < 3; r++) {
        const li = (laneOffset + r) % lanes.length;
        const delta = (Math.random() - 0.5) * 0.12;
        prices[li] = Math.max(1.2, prices[li] + delta);
        const y = 96 + r * 60;
        ctx.fillStyle = '#ffb000';
        ctx.fillText(lanes[li], 28, y);
        ctx.fillText(prices[li].toFixed(2), 470, y);
        ctx.fillStyle = delta >= 0 ? '#2bd86a' : '#ff3b3b';
        ctx.fillText(`${delta >= 0 ? '▲' : '▼'}${Math.abs(delta).toFixed(2)}`, 600, y);
      }
      board.tex.needsUpdate = true;
    }
    drawBoard();
    const sign = new THREE.Group();
    sign.position.set(11, 0, -15.5);
    g.add(sign);
    for (const s of [-1, 1]) add(sign, new THREE.BoxGeometry(0.3, 9, 0.3), std(0x2a2c33), s * 5.6, 4.5, 0);
    add(sign, new THREE.BoxGeometry(12, 4.2, 0.4), std(0x111216), 0, 10.5, -0.05);
    add(sign, new THREE.PlaneGeometry(11.6, 3.86), new THREE.MeshBasicMaterial({ map: board.tex, color: hdr(0xffffff, 1.3) }), 0, 10.5, 0.17);

    // lanes out of Chicago: a map plate with live loads moving along each lane
    {
      const map = new THREE.Group();
      map.position.set(9.2, 0.9, 3.4);
      map.rotation.set(-Math.PI / 2 + 0.42, -0.3, 0, 'YXZ');
      g.add(map);
      const MW = 9.5, MH = 5.4;
      add(map, new THREE.BoxGeometry(MW + 0.4, MH + 0.4, 0.2), std(0x111216, { metalness: 0.6, roughness: 0.35 }), 0, 0, -0.12);
      const plate = canvasTex(1024, 584, (c, w, h) => {
        c.fillStyle = '#07080c'; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(207,185,145,0.16)';
        for (let y = 12; y < h; y += 18) for (let x = 12; x < w; x += 18) c.fillRect(x, y, 3, 3);
        c.font = '500 26px "Fira Code", monospace'; c.fillStyle = 'rgba(245,242,235,0.55)';
        c.fillText('carrier lanes · out of CHI', 28, 44);
      }).tex;
      add(map, new THREE.PlaneGeometry(MW, MH), new THREE.MeshBasicMaterial({ map: plate, color: hdr(0xffffff, 1.0) }), 0, 0, 0);
      const cities = { CHI: [0.63, 0.34], SEA: [0.1, 0.14], LAX: [0.1, 0.66], DEN: [0.36, 0.44], DAL: [0.5, 0.78], ATL: [0.73, 0.7], NYC: [0.9, 0.3], MEM: [0.62, 0.62] };
      const P = ([u, v]) => new THREE.Vector3((u - 0.5) * MW * 0.92, (0.5 - v) * MH * 0.85, 0.02);
      const hub = P(cities.CHI);
      add(map, new THREE.CylinderGeometry(0.2, 0.2, 0.05, 20), glow(0xffb000, 2.6), hub.x, hub.y, 0.05).rotation.x = Math.PI / 2;
      const lanes = Object.entries(cities).filter(([k]) => k !== 'CHI').map(([k, uv], i) => {
        const end = P(uv);
        add(map, new THREE.CylinderGeometry(0.11, 0.11, 0.05, 16), glow(0xf5f2eb, 1.6), end.x, end.y, 0.05).rotation.x = Math.PI / 2;
        const mid = hub.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0, 0.5 + hub.distanceTo(end) * 0.18));
        const curve = new THREE.QuadraticBezierCurve3(hub, mid, end);
        map.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(40)), new THREE.LineBasicMaterial({
          color: hdr(i % 2 ? 0xffb000 : GOLD, 1.1), transparent: true, opacity: 0.55
        })));
        const tag = canvasTex(128, 48, (c, w, h) => {
          c.font = '700 30px "Fira Code", monospace'; c.fillStyle = '#f5f2eb'; c.textBaseline = 'middle'; c.fillText(k, 6, h / 2 + 2);
        }).tex;
        add(map, new THREE.PlaneGeometry(0.75, 0.28), new THREE.MeshBasicMaterial({ map: tag, transparent: true, depthWrite: false }), end.x, end.y - 0.32, 0.04);
        const load = add(map, new THREE.SphereGeometry(0.09, 10, 8), glow(0xffd28a, 3), hub.x, hub.y, hub.z);
        return { curve, load, speed: 0.18 + Math.random() * 0.12, off: Math.random() };
      });
      updaters.push(t => lanes.forEach(l => l.load.position.copy(l.curve.getPoint((t * l.speed + l.off) % 1))));
    }

    let boardTick = 0;
    updaters.push((t, dt) => {
      trucks.forEach(tr => {
        tr.userData.x += tr.userData.d * dt * 6;
        if (tr.userData.x > 15) tr.userData.x = -15;
        if (tr.userData.x < -15) tr.userData.x = 15;
        tr.position.set(tr.userData.x, 0, tr.userData.d > 0 ? 9.3 : 6.7);
      });
      const on = Math.sin(t * 3) > 0.6;
      blinkers.forEach(b => b.material.color.copy(hdr(0xff2020, on ? 3.5 : 0.2)));
      if (t - boardTick > 1.4) { boardTick = t; laneOffset = (laneOffset + 1) % lanes.length; drawBoard(); }
    });
    stop.piece = g;
  }

  // ── T6 · Tesla, Palo Alto: a blueprint that keeps drawing itself ───────────
  let teslaAnchor;
  {
    const idx = 6, stop = stops[idx];
    const g = place(stop.u + ALONG, stop.outer, 16, 16);
    const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    const line = new THREE.LineBasicMaterial({ color: hdr(GOLD, 1.15), transparent: true, opacity: 0.9, clippingPlanes: [clip] });
    const faint = new THREE.LineBasicMaterial({ color: hdr(GOLD, 0.6), transparent: true, opacity: 0.22 });
    const wire = (geo, x, y, z, mat = line) => {
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), mat);
      l.position.set(x, y, z);
      g.add(l);
      return l;
    };
    function gridGeo(w, d, nx, nz) {
      const pts = [];
      for (let i = 0; i <= nx; i++) { const x = -w / 2 + (w * i) / nx; pts.push(new THREE.Vector3(x, 0, -d / 2), new THREE.Vector3(x, 0, d / 2)); }
      for (let k = 0; k <= nz; k++) { const z = -d / 2 + (d * k) / nz; pts.push(new THREE.Vector3(-w / 2, 0, z), new THREE.Vector3(w / 2, 0, z)); }
      return new THREE.BufferGeometry().setFromPoints(pts);
    }

    const floor = new THREE.LineSegments(gridGeo(36, 24, 18, 12), faint);
    floor.position.y = 0.06;
    g.add(floor);

    // stalls, each with a parking bay
    for (let i = 0; i < 6; i++) {
      const x = -7.5 + i * 3;
      const stall = new THREE.CapsuleGeometry(0.35, 1.9, 3, 8);
      stall.scale(1, 1, 0.6);
      wire(stall, x, 1.3, -3);
      const bay = new THREE.LineSegments(gridGeo(2.6, 5, 1, 1), line);
      bay.position.set(x, 0.08, 0);
      g.add(bay);
    }
    // solar canopy
    wire(new THREE.BoxGeometry(20, 0.3, 8), 0, 5.6, -1);
    const solar = new THREE.LineSegments(gridGeo(20, 8, 10, 4), line);
    solar.position.set(0, 5.8, -1);
    g.add(solar);
    for (const x of [-9, 9]) for (const z of [-4.5, 2.5]) wire(new THREE.BoxGeometry(0.3, 5.5, 0.3), x, 2.75, z);
    // battery
    wire(new THREE.BoxGeometry(4, 2.4, 2), 13, 1.2, -5);
    // El Palo Alto: a slender coast redwood, crown starting high up a straight trunk
    wire(new THREE.CylinderGeometry(0.35, 1.15, 27, 9), -15, 13.5, -8);
    for (let k = 0; k < 9; k++) {
      const r = 3.4 - k * 0.32, y = 9.5 + k * 2.15;
      const cone = new THREE.ConeGeometry(r, 3.4, 7, 1, true);
      const m = wire(cone, -15 + Math.sin(k * 2.3) * 0.35, y, -8 + Math.cos(k * 1.7) * 0.35);
      m.rotation.y = k * 0.9;
      m.rotation.z = Math.sin(k * 1.3) * 0.06;
    }
    // the car on charge, drawn like the rest: an outline in bay three
    {
      const prof = [[-2.35, 0.32], [-2.35, 0.78], [-2.05, 0.96], [-1.25, 1.04], [-0.55, 1.42], [0.35, 1.45], [1.05, 1.04], [2.1, 0.86], [2.35, 0.62], [2.35, 0.32]];
      const shape = new THREE.Shape(prof.map(([x, y]) => new THREE.Vector2(x, y)));
      const body = new THREE.ExtrudeGeometry(shape, { depth: 1.86, bevelEnabled: false });
      body.translate(0, 0, -0.93);
      body.rotateY(Math.PI / 2);
      const bayX = -7.5 + 2 * 3;
      wire(body, bayX, 0, 0.2);
      for (const sx of [-1, 1]) for (const sz of [-1.45, 1.45]) {
        const w = new THREE.TorusGeometry(0.36, 0.07, 6, 18);
        w.rotateY(Math.PI / 2);
        wire(w, bayX + sx * 0.94, 0.36, 0.2 + sz);
      }
      // cable from the stall to the charge port
      const cable = new THREE.CatmullRomCurve3([
        new THREE.Vector3(bayX, 1.1, -3), new THREE.Vector3(bayX - 0.4, 0.4, -2.2), new THREE.Vector3(bayX - 0.9, 0.5, 1.6), new THREE.Vector3(bayX - 0.94, 0.8, 2.3)
      ]);
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(cable.getPoints(30)), line));
    }
    // a dimension line along the front, and the drawing's title block
    {
      const dz = 13.2, x0 = -18, x1 = 18;
      const pts = [new THREE.Vector3(x0, 0.08, dz), new THREE.Vector3(x1, 0.08, dz)];
      for (const x of [x0, x1]) pts.push(new THREE.Vector3(x, 0.08, dz - 0.6), new THREE.Vector3(x, 0.08, dz + 0.6));
      g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), faint));
      const dim = canvasTex(256, 64, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.font = '500 34px "Fira Code", monospace'; c.fillStyle = '#CFB991'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('36.0 m', w / 2, h / 2);
      }).tex;
      add(g, new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: dim, transparent: true, depthWrite: false, color: hdr(0xffffff, 0.9) }), 0, 0.1, dz - 0.6)
        .rotation.x = -Math.PI / 2;
      const title = canvasTex(768, 384, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.strokeStyle = '#CFB991'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8);
        c.beginPath(); c.moveTo(4, 130); c.lineTo(w - 4, 130); c.moveTo(4, 250); c.lineTo(w - 4, 250); c.moveTo(400, 250); c.lineTo(400, h - 4); c.stroke();
        c.fillStyle = '#CFB991'; c.textBaseline = 'middle';
        c.font = '700 44px "Fira Code", monospace'; c.fillText('SUPERCHARGER SITE', 28, 52);
        c.font = '500 30px "Fira Code", monospace'; c.fillText('Palo Alto, CA · charging data', 28, 100);
        c.font = '500 28px "Fira Code", monospace';
        c.fillText('DWG  T6-2027', 28, 190); c.fillText('REV  A · not built', 400, 190);
        c.fillText('SCALE 1:100', 28, 316); c.fillText('DRAWN  K. MAI', 428, 316);
      }).tex;
      add(g, new THREE.PlaneGeometry(6.4, 3.2), new THREE.MeshBasicMaterial({ map: title, transparent: true, depthWrite: false, color: hdr(0xffffff, 0.85) }), 13.5, 0.1, 9.6)
        .rotation.x = -Math.PI / 2;
    }

    // charge flowing from the stalls into the battery
    const flow = new THREE.CatmullRomCurve3([
      new THREE.Vector3(7.5, 0.2, -3), new THREE.Vector3(10, 0.2, -3.5), new THREE.Vector3(11.5, 0.2, -5), new THREE.Vector3(13, 1.2, -5)
    ]);
    const FP = 10;
    const fPos = new Float32Array(FP * 3);
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    g.add(new THREE.Points(fGeo, new THREE.PointsMaterial({
      color: hdr(GOLD, 3), size: 0.4, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    })));

    // the scan line drawing it
    const scanPts = [[-18, -12], [18, -12], [18, 12], [-18, 12], [-18, -12]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    const scan = new THREE.Line(new THREE.BufferGeometry().setFromPoints(scanPts), new THREE.LineBasicMaterial({ color: hdr(GOLD, 3) }));
    g.add(scan);

    const TOP = 30;
    const arrived = arrival(idx);
    let buildStart = -100;
    updaters.push((t, dt, current) => {
      if (arrived(current)) buildStart = t;
      // keeps redrawing on a slow loop; restarts from the ground when you arrive
      const cycle = 11;
      const local = REDUCED ? 99 : (t - buildStart < cycle ? t - buildStart : (t % cycle));
      const h = REDUCED ? TOP : TOP * ease(local / 6.5);
      clip.constant = g.position.y + h;
      scan.position.y = h;
      scan.visible = h < TOP - 0.5;
      for (let i = 0; i < FP; i++) {
        const p = flow.getPointAt((t * 0.4 + i / FP) % 1);
        fPos.set([p.x, p.y, p.z], i * 3);
      }
      fGeo.attributes.position.needsUpdate = true;
    });
    teslaAnchor = new THREE.Object3D();
    teslaAnchor.position.set(0, 6, -1);
    g.add(teslaAnchor);
    stop.piece = g;
  }

  // ── Remote link: Algoverse → Palo Alto, packets arcing over the circuit ────
  {
    scene.updateMatrixWorld(true);
    const a = netAnchor.getWorldPosition(new THREE.Vector3());
    const b = teslaAnchor.getWorldPosition(new THREE.Vector3());
    const mid = a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, 70, 0));
    const arc = new THREE.QuadraticBezierCurve3(a, mid, b);
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(arc.getPoints(120)), new THREE.LineBasicMaterial({
      color: hdr(CYAN, 0.8), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false
    })));
    const K = n(28, 14);
    const kPos = new Float32Array(K * 3);
    const kGeo = new THREE.BufferGeometry();
    kGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3));
    const packets = new THREE.Points(kGeo, new THREE.PointsMaterial({
      color: hdr(CYAN, 2.6), size: 0.9, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    packets.frustumCulled = false;
    scene.add(packets);
    updaters.push(t => {
      for (let i = 0; i < K; i++) {
        const p = arc.getPoint((t * 0.06 + i / K) % 1);
        kPos.set([p.x, p.y, p.z], i * 3);
      }
      kGeo.attributes.position.needsUpdate = true;
    });
  }

  return (time, dt, current) => updaters.forEach(fn => fn(time, dt, current));
}
