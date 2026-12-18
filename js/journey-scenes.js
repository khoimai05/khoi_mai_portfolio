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
    // keep the canvas in main memory: the live screens redraw many times a second, and
    // copying a GPU-backed canvas into a texture stalls integrated GPUs (~45 ms a frame
    // on an Intel UHD 620 for the OCB wall alone)
    const ctx = c.getContext('2d', { willReadFrequently: true });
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

  // ── T1 · OCB, Saigon: data science at a bank ──────────────────────────────
  // The bank's analyst desk at night under the OCB tower: a curved wall of
  // screens working the pharmacy-prospect model. Arriving re-runs it: the score
  // distribution fills, the gains curve draws, provinces rank in and light up
  // on the map in rank order. Province ranking is illustrative.
  {
    const idx = 1, stop = stops[idx];
    const g = place(stop.u + ALONG, stop.outer, 18, 15);
    const OCB_GREEN = 0x1fbf6a;
    const FONT = '"Archivo", "Inter", system-ui, sans-serif';
    const dark = std(0x15161b, { roughness: 0.4, metalness: 0.6 });

    // floor: polished stone, a green line toward the track
    add(g, new THREE.BoxGeometry(30, 0.12, 17), std(0x101216, { roughness: 0.22, metalness: 0.2 }), 0, 0.06, -1);
    add(g, new THREE.BoxGeometry(30, 0.02, 0.1), glow(OCB_GREEN, 1.0), 0, 0.13, 7.5);

    // the OCB tower behind: tapered glass, green crown, name on top
    let beacon;
    {
      const towerMat = new THREE.MeshStandardMaterial({
        color: 0x0c1310, metalness: 0.6, roughness: 0.25, emissive: 0xffffff, emissiveMap: officeWindows([1, 1], 0.55, 16), emissiveIntensity: 0.55
      });
      add(g, new THREE.CylinderGeometry(4.2, 5.4, 40, 4, 1), towerMat, 8, 20, -14).rotation.y = Math.PI / 4;
      add(g, new THREE.CylinderGeometry(4.32, 4.32, 0.7, 4, 1, true), glow(OCB_GREEN, 1.8, { side: THREE.DoubleSide }), 8, 38.4, -14).rotation.y = Math.PI / 4;
      const name = canvasTex(512, 256, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.font = `800 200px ${FONT}`; c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('OCB', w / 2, h / 2 + 12);
      }).tex;
      add(g, new THREE.PlaneGeometry(4.6, 2.3), new THREE.MeshBasicMaterial({ map: name, transparent: true, depthWrite: false, color: hdr(0xffffff, 1.7) }), 8, 35.2, -14 + 3.12);
      beacon = add(g, new THREE.SphereGeometry(0.3, 10, 8), glow(0xff2020, 3), 8, 40.4, -14);
    }

    // ── the screen wall ──
    const scr = (w, h) => canvasTex(Math.round(w * 128), Math.round(h * 128), () => {});
    const specs = [
      { kind: 'hist', w: 6.2, h: 3.7, y: 3.6 },
      { kind: 'map', w: 4.4, h: 6.6, y: 4.9 },
      { kind: 'rank', w: 5.2, h: 6.6, y: 4.9 },
      { kind: 'gains', w: 6.2, h: 3.7, y: 3.6 }
    ];
    const wall = new THREE.Group();
    wall.position.set(-1.5, 0, -3.2);
    wall.scale.setScalar(1.32);
    g.add(wall);
    const R = 17, GAP = 0.32;
    const total = specs.reduce((a, s) => a + s.w, 0) + GAP * (specs.length - 1);
    let cursor = -total / 2;
    specs.forEach(sp => {
      const x = cursor + sp.w / 2;
      cursor += sp.w + GAP;
      const a = x / R;
      const holder = new THREE.Group();
      holder.position.set(Math.sin(a) * R, 0, R - Math.cos(a) * R);
      holder.rotation.y = -a;
      wall.add(holder);
      add(holder, new THREE.BoxGeometry(sp.w + 0.22, sp.h + 0.22, 0.2), dark, 0, sp.y, -0.12);
      add(holder, new THREE.BoxGeometry(0.24, sp.y - sp.h / 2, 0.24), dark, 0, (sp.y - sp.h / 2) / 2, -0.2);
      sp.c = scr(sp.w, sp.h);
      sp.W = sp.c.canvas.width; sp.H = sp.c.canvas.height;
      add(holder, new THREE.PlaneGeometry(sp.w, sp.h), new THREE.MeshBasicMaterial({ map: sp.c.tex, color: hdr(0xffffff, 1.1) }), 0, sp.y, 0.0);
    });
    const S = Object.fromEntries(specs.map(s => [s.kind, s]));

    // ticker across the top of the wall
    const ticker = canvasTex(2048, 96, () => {});
    {
      const tk = new THREE.Group();
      tk.position.set(0, 8.85, 0.3);
      wall.add(tk);
      add(tk, new THREE.BoxGeometry(12.6, 0.82, 0.16), dark, 0, 0, -0.1);
      add(tk, new THREE.PlaneGeometry(12.4, 0.62), new THREE.MeshBasicMaterial({ map: ticker.tex, color: hdr(0xffffff, 1.2) }), 0, 0, 0);
    }

    // analysts' desks in front, monitors facing their chairs (and us)
    {
      const mon = canvasTex(256, 160, (c, w, h) => {
        c.fillStyle = '#06100b'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#1fbf6a'; c.lineWidth = 4; c.beginPath();
        for (let x = 0; x <= w; x += 8) { const y = h * 0.7 - Math.sin(x * 0.05) * 22 - x * 0.18; x ? c.lineTo(x, y) : c.moveTo(x, y); }
        c.stroke();
        c.fillStyle = 'rgba(242,241,236,0.35)';
        for (let r = 0; r < 4; r++) c.fillRect(14, 16 + r * 12, 60 + r * 14, 5);
      }).tex;
      const monMat = new THREE.MeshBasicMaterial({ map: mon, color: hdr(0xffffff, 0.9) });
      const top = std(0x2a2620, { roughness: 0.5 });
      [-7.5, 0, 7.5].forEach(x => {
        const d = new THREE.Group();
        d.position.set(x - 1.5, 0, 4.6);
        g.add(d);
        add(d, new THREE.BoxGeometry(3.6, 0.08, 1.3), top, 0, 0.78, 0);
        for (const s of [-1, 1]) add(d, new THREE.BoxGeometry(0.06, 0.74, 1.2), dark, s * 1.7, 0.37, 0);
        [-0.62, 0.62].forEach((mx, k) => {
          add(d, new THREE.BoxGeometry(0.06, 0.34, 0.06), dark, mx, 0.98, -0.32);
          const m = add(d, new THREE.PlaneGeometry(1.05, 0.64), monMat, mx, 1.34, -0.3);
          m.rotation.y = k ? -0.18 : 0.18;
          add(d, new THREE.BoxGeometry(1.1, 0.69, 0.04), dark, mx, 1.34, -0.33).rotation.y = m.rotation.y;
        });
        add(d, new THREE.SphereGeometry(0.07, 8, 6), glow(0xffe1b0, 2.5), 1.45, 1.1, -0.4);
        // chair
        add(d, new THREE.BoxGeometry(0.6, 0.08, 0.6), dark, 0, 0.5, 0.95);
        add(d, new THREE.BoxGeometry(0.6, 0.62, 0.07), dark, 0, 0.86, 1.26);
        add(d, new THREE.CylinderGeometry(0.04, 0.04, 0.46, 6), dark, 0, 0.25, 0.95);
      });
    }

    // ── what the screens show ──
    const PROV = [
      // name, lon, lat, score: the eight ranked, then the rest as plain dots
      ['TP. Hồ Chí Minh', 106.7, 10.78, 0.94], ['Hà Nội', 105.85, 21.03, 0.91], ['Đồng Nai', 107.0, 11.05, 0.86],
      ['Bình Dương', 106.65, 11.2, 0.83], ['Hải Phòng', 106.68, 20.86, 0.78], ['Cần Thơ', 105.78, 10.03, 0.74],
      ['Đà Nẵng', 108.2, 16.05, 0.7], ['Khánh Hòa', 109.19, 12.25, 0.65],
      ['', 105.2, 10.5], ['', 106.3, 10.35], ['', 105.97, 9.6], ['', 107.6, 16.46], ['', 108.45, 11.94], ['', 105.7, 18.7],
      ['', 105.8, 19.8], ['', 106.2, 20.4], ['', 105.4, 21.3], ['', 108.9, 13.8], ['', 106.0, 11.6], ['', 104.9, 21.8], ['', 107.1, 10.4]
    ];
    const VN = [[102.1, 22.4], [103, 22.8], [104, 22.8], [105.3, 23.3], [106.5, 22.9], [107.3, 22.5], [108, 21.6], [106.8, 20.7], [106.1, 19.9],
      [105.8, 19], [106.5, 18], [107.2, 17], [108.2, 16.1], [108.9, 15.2], [109.3, 13.8], [109.2, 12.4], [109.1, 11.4], [108, 10.7], [107, 10.4],
      [106.7, 9.7], [105.2, 8.6], [104.8, 9.6], [104.6, 10.4], [105.1, 10.9], [106.2, 11.6], [107.5, 12.3], [107.6, 14.5], [107.4, 15],
      [106.6, 16], [105.6, 17.4], [104.8, 18.2], [104, 19], [103.2, 19.8], [104, 20.4], [103, 21.2], [102.2, 21.9]];
    const gauss = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));
    const head = (c, w, text) => {
      c.font = `600 ${Math.round(w * 0.048)}px ${FONT}`; c.fillStyle = 'rgba(242,241,236,0.62)'; c.textBaseline = 'alphabetic';
      c.fillText(text, w * 0.05, w * 0.085);
    };
    function drawHist(p) {
      const { ctx: c } = S.hist.c, w = S.hist.W, h = S.hist.H;
      c.fillStyle = '#050a08'; c.fillRect(0, 0, w, h);
      head(c, w, 'Model score: prospects vs the rest');
      const X0 = w * 0.06, X1 = w * 0.95, Y0 = h * 0.86, Y1 = h * 0.22, B = 26, bw = (X1 - X0) / B;
      const grow = ease(p / 1.4);
      for (let b = 0; b < B; b++) {
        const x = (b + 0.5) / B;
        const rest = gauss(x, 0.3, 0.17), pro = gauss(x, 0.74, 0.12) * 0.62;
        c.fillStyle = 'rgba(242,241,236,0.28)';
        c.fillRect(X0 + b * bw + 2, Y0 - (Y0 - Y1) * rest * grow, bw - 4, (Y0 - Y1) * rest * grow);
        c.fillStyle = '#1fbf6a';
        c.fillRect(X0 + b * bw + 2, Y0 - (Y0 - Y1) * pro * grow, bw - 4, (Y0 - Y1) * pro * grow);
      }
      const th = 0.2 + 0.42 * ease((p - 1) / 1.2);
      c.strokeStyle = '#CFB991'; c.lineWidth = 4; c.setLineDash([10, 8]);
      c.beginPath(); c.moveTo(X0 + (X1 - X0) * th, Y1 - 10); c.lineTo(X0 + (X1 - X0) * th, Y0); c.stroke(); c.setLineDash([]);
      c.fillStyle = 'rgba(242,241,236,0.2)'; c.fillRect(X0, Y0, X1 - X0, 2);
    }
    function drawGains(p) {
      const { ctx: c } = S.gains.c, w = S.gains.W, h = S.gains.H;
      c.fillStyle = '#050a08'; c.fillRect(0, 0, w, h);
      head(c, w, 'Who to call first: model vs random');
      const X0 = w * 0.07, X1 = w * 0.95, Y0 = h * 0.88, Y1 = h * 0.2;
      c.strokeStyle = 'rgba(242,241,236,0.14)'; c.lineWidth = 2;
      for (let k = 0; k <= 4; k++) { const y = Y0 + (Y1 - Y0) * k / 4; c.beginPath(); c.moveTo(X0, y); c.lineTo(X1, y); c.stroke(); }
      c.setLineDash([10, 8]); c.strokeStyle = 'rgba(242,241,236,0.45)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(X0, Y0); c.lineTo(X1, Y1); c.stroke(); c.setLineDash([]);
      const end = ease(p / 2.2);
      c.strokeStyle = '#1fbf6a'; c.lineWidth = 6; c.beginPath();
      for (let k = 0; k <= 60 * end; k++) {
        const x = k / 60, y = 1 - Math.pow(1 - x, 3.2);
        const px = X0 + (X1 - X0) * x, py = Y0 + (Y1 - Y0) * y;
        k ? c.lineTo(px, py) : c.moveTo(px, py);
      }
      c.stroke();
    }
    function drawMap(p, t) {
      const { ctx: c } = S.map.c, w = S.map.W, h = S.map.H;
      c.fillStyle = '#050a08'; c.fillRect(0, 0, w, h);
      head(c, w * 1.25, 'Prospects by province');
      const mx = lon => w * 0.1 + (lon - 102) / 8 * w * 0.8, my = lat => h * 0.12 + (23.6 - lat) / 15.2 * h * 0.84;
      c.beginPath();
      VN.forEach(([lo, la], k) => (k ? c.lineTo(mx(lo), my(la)) : c.moveTo(mx(lo), my(la))));
      c.closePath();
      c.fillStyle = 'rgba(31,191,106,0.1)'; c.fill();
      c.strokeStyle = 'rgba(242,241,236,0.4)'; c.lineWidth = 3; c.stroke();
      PROV.forEach(([name, lo, la], k) => {
        const x = mx(lo), y = my(la);
        const ranked = k < 8, on = ranked && p > 0.6 + k * 0.35;
        if (on) {
          const pulse = 0.5 + 0.5 * Math.sin(t * 3 - k);
          c.fillStyle = `rgba(207,185,145,${0.18 + 0.2 * pulse})`;
          c.beginPath(); c.arc(x, y, 18 + 10 * pulse, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#CFB991'; c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fill();
          c.font = `700 22px ${FONT}`; c.fillStyle = '#050a08'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(String(k + 1), x, y + 1); c.textAlign = 'left';
        } else {
          c.fillStyle = 'rgba(242,241,236,0.35)'; c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2); c.fill();
        }
      });
    }
    function drawRank(p) {
      const { ctx: c } = S.rank.c, w = S.rank.W, h = S.rank.H;
      c.fillStyle = '#050a08'; c.fillRect(0, 0, w, h);
      head(c, w * 1.1, 'Ranked by model score');
      const rowH = h * 0.1, top = h * 0.13;
      for (let k = 0; k < 8; k++) {
        const e = ease((p - 0.4 - k * 0.35) / 0.5);
        if (e <= 0) continue;
        const [name, , , score] = PROV[k];
        const y = top + k * rowH, slide = (1 - e) * w * 0.3;
        c.globalAlpha = e;
        c.font = `800 ${Math.round(rowH * 0.42)}px ${FONT}`; c.fillStyle = '#CFB991'; c.textBaseline = 'middle';
        c.fillText(String(k + 1), w * 0.06 + slide, y + rowH * 0.32);
        c.font = `600 ${Math.round(rowH * 0.3)}px ${FONT}`; c.fillStyle = '#F2F1EC';
        c.fillText(name, w * 0.16 + slide, y + rowH * 0.3);
        c.fillStyle = 'rgba(242,241,236,0.12)'; c.fillRect(w * 0.16 + slide, y + rowH * 0.6, w * 0.76, rowH * 0.14);
        c.fillStyle = '#1fbf6a'; c.fillRect(w * 0.16 + slide, y + rowH * 0.6, w * 0.76 * score * e, rowH * 0.14);
        c.globalAlpha = 1;
      }
      c.font = `500 ${Math.round(rowH * 0.24)}px ${FONT}`; c.fillStyle = 'rgba(242,241,236,0.5)';
      c.fillText('and 12 more provinces', w * 0.16, top + 8 * rowH + rowH * 0.35);
    }
    const TICK = '35K+ pharmacy prospects ranked across 20+ provinces';
    function drawTicker(t) {
      const { ctx: c } = ticker, w = 2048, h = 96;
      c.fillStyle = '#04120a'; c.fillRect(0, 0, w, h);
      c.font = `600 52px ${FONT}`; c.textBaseline = 'middle';
      const span = c.measureText(TICK).width + 260;
      const off = -((t * 90) % span);
      for (let x = off; x < w; x += span) {
        c.fillStyle = '#1fbf6a'; c.fillRect(x, h / 2 - 7, 14, 14);
        c.fillStyle = '#F2F1EC'; c.fillText(TICK, x + 40, h / 2 + 3);
      }
      ticker.tex.needsUpdate = true;
    }
    function drawAll(p, t) {
      drawHist(p); drawGains(p); drawMap(p, t); drawRank(p);
      specs.forEach(s => { s.c.tex.needsUpdate = true; });
    }
    drawAll(99, 0);
    drawTicker(0);

    const arrived = arrival(idx);
    let runStart = -100, tick = 0, mapTick = 0, settled = false;
    updaters.push((t, dt, current) => {
      if (arrived(current)) { runStart = t; settled = false; }
      beacon.visible = Math.sin(t * 2.2) > 0.4;
      if (current !== idx || REDUCED) return;          // nobody is looking: leave the screens as they are
      if (t - tick < 0.07) return;
      tick = t;
      const p = t - runStart;
      // every canvas redraw is a texture upload, so only redraw what is moving: all four
      // screens while the charts build, then just the map's pulses and the ticker
      if (p < 4) drawAll(p, t);
      else {
        if (!settled) { settled = true; drawAll(99, t); }
        if (t - mapTick > 0.15) { mapTick = t; drawMap(99, t); S.map.c.tex.needsUpdate = true; }
      }
      drawTicker(t);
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

    const cellGold = new THREE.Color(GOLD), cellCyan = new THREE.Color(CYAN);
    const flyTo = new THREE.Vector3(), flyMid = new THREE.Vector3();
    updaters.push((t, dt) => {
      hover.position.y = 4 + (REDUCED ? 0 : Math.sin(t * 0.8) * 0.45);
      // a wave of activation travelling up the layers
      for (let L = 0; L < LAYERS; L++) for (let k = 0; k < TOK; k++) {
        const phase = t * 1.6 - L * 0.55 + k * 0.13;
        const a = Math.pow(0.5 + 0.5 * Math.sin(phase), 3) * (0.5 + 0.5 * Math.sin(k * 2.3 + L));
        const base = L === LAYERS - 1 ? cellGold : cellCyan;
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
        const to = flyTo.set(tokX(fl.k), 0.6 + 0.3, 0);
        const mid = flyMid.copy(from).lerp(to, 0.5);
        mid.y += 2.4; mid.z += 1.2;
        const e = ease(fl.t);
        // quadratic bezier; from is the scratch vector imgWorld, so it can be consumed here
        fl.m.position.copy(from).multiplyScalar((1 - e) ** 2).addScaledVector(mid, 2 * (1 - e) * e).addScaledVector(to, e * e);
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

  // ── T3 · Antsomi, Saigon: a night market as a customer data platform ──────
  // Each stall is a channel. Shoppers wander between them; a thread ties one
  // shopper's visits together into a single profile. The ones the model scores
  // as likely buyers turn gold and leave through the market gate.
  {
    const idx = 3, stop = stops[idx];
    // the market runs alongside the track, so it only needs depth clearance
    const g = place(stop.u + ALONG * 0.3, stop.outer, 13, 9);
    g.scale.setScalar(1.2);
    // face the stopping point, so the camera sees the length of the market, not its end
    {
      const cp = curve.getPointAt(((stop.u % 1) + 1) % 1);
      g.lookAt(cp.x, GROUND_Y, cp.z);
    }
    const MAG = 0xff4fd8;
    const FONT = '"Archivo", "Inter", system-ui, sans-serif';
    add(g, new THREE.BoxGeometry(34, 0.12, 15), std(0x1b1715, { roughness: 0.62 }), 0, 0.06, -1.5);

    // ── stalls ──
    const CH = [['Email', 0x4fa3ff], ['App', 0xff4fd8], ['Web', 0x4fe3ff], ['Store', 0xffb000], ['Chat', 0x2bd86a], ['Ads', 0xff6a3d]];
    const stripes = canvasTex(256, 256, (c, w, h) => {
      for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#8d8d8d'; c.fillRect(i * w / 8, 0, w / 8, h); }
    }).tex;
    const wood = std(0x3a2418, { roughness: 0.8 });
    const stallFront = [];
    CH.forEach(([label, col], i) => {
      const s = new THREE.Group();
      s.position.set(-10 + i * 4, 0, -5);
      g.add(s);
      add(s, new THREE.BoxGeometry(3.3, 1.0, 1.1), wood, 0, 0.5, 0.6);
      add(s, new THREE.BoxGeometry(3.5, 3.2, 0.15), std(0x211915, { roughness: 0.9 }), 0, 1.6, -0.6);
      for (const x of [-1.65, 1.65]) add(s, new THREE.BoxGeometry(0.1, 2.8, 0.1), wood, x, 1.4, 1.25);
      const awning = add(s, new THREE.PlaneGeometry(3.7, 2.2), std(col, { map: stripes, roughness: 0.7 }), 0, 3.0, 0.35);
      awning.rotation.x = -Math.PI / 2 + 0.42;
      for (let k = 0; k < 5; k++) {
        const hk = 0.24 + ((k * 7) % 3) * 0.12;
        add(s, new THREE.BoxGeometry(0.42, hk, 0.32), std([0xd9c7a0, 0x8a3b2a, col, 0xe8e2d4, 0x4b6b3a][k], { roughness: 0.6 }), -1.2 + k * 0.6, 1.0 + hk / 2, 0.6);
      }
      add(s, new THREE.SphereGeometry(0.13, 10, 8), glow(0xffd9a0, 3), 0, 2.5, 0.9);
      const sign = canvasTex(512, 160, (c, w, h) => {
        c.fillStyle = '#0b0a0a'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#' + new THREE.Color(col).getHexString(); c.fillRect(0, h - 12, w, 12);
        c.font = `700 88px ${FONT}`; c.fillStyle = '#F2F1EC'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(label, w / 2, h / 2 - 6);
      }).tex;
      add(s, new THREE.PlaneGeometry(2.4, 0.75), new THREE.MeshBasicMaterial({ map: sign, color: hdr(0xffffff, 1.25) }), 0, 3.95, -0.5);
      stallFront.push(new THREE.Vector3(s.position.x, 0, -3.2));
    });

    // ── lanterns strung over the aisle ──
    {
      const poleMat = std(0x2a211c, { roughness: 0.8 });
      const lanternCols = [0xff3b2a, 0xffb000, 0xff6a3d, 0xffd24a];
      const lanternGeo = new THREE.SphereGeometry(0.32, 14, 10);
      lanternGeo.scale(1, 1.25, 1);
      const cable = new THREE.LineBasicMaterial({ color: 0x3a3330 });
      for (const x of [-13.5, 13.5]) for (const z of [-7.2, 3.6]) add(g, new THREE.BoxGeometry(0.16, 6.2, 0.16), poleMat, x, 3.1, z);
      [[-7.2, 3.6], [3.6, -7.2], [-1.8, -1.8]].forEach(([z0, z1], r) => {
        const a = new THREE.Vector3(-13.5, 6.1, z0), b = new THREE.Vector3(13.5, 6.1, z1);
        const pts = [];
        for (let k = 0; k <= 40; k++) {
          const f = k / 40;
          pts.push(a.clone().lerp(b, f).setY(6.1 - Math.sin(f * Math.PI) * 1.1 - r * 0.25));
        }
        g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cable));
        for (let k = 2; k < 40; k += 3) {
          const p = pts[k];
          const m = add(g, lanternGeo, new THREE.MeshStandardMaterial({
            color: lanternCols[(k + r) % 4], emissive: lanternCols[(k + r) % 4], emissiveIntensity: 1.5, roughness: 0.6
          }), p.x, p.y - 0.45, p.z);
          m.userData.phase = k * 0.7 + r;
        }
      });
    }

    // ── the gate: a Ben Thanh-style clock gate, where the likely buyers leave ──
    const GATE = new THREE.Vector3(-15.2, 0, -0.6);
    {
      const gate = new THREE.Group();
      gate.position.copy(GATE);
      gate.rotation.y = 0.9;
      g.add(gate);
      const stone = std(0xe6dcc6, { roughness: 0.7 });
      for (const s of [-1, 1]) add(gate, new THREE.BoxGeometry(1.1, 5.2, 1.1), stone, s * 2.6, 2.6, 0);
      add(gate, new THREE.BoxGeometry(6.4, 1.1, 1.2), stone, 0, 5.75, 0);
      add(gate, new THREE.BoxGeometry(2.2, 2.6, 1.4), stone, 0, 7.6, 0);
      add(gate, new THREE.ConeGeometry(1.75, 1.3, 4), std(0x8a3b2a, { roughness: 0.6 }), 0, 9.55, 0).rotation.y = Math.PI / 4;
      const clock = canvasTex(256, 256, (c, w, h) => {
        c.fillStyle = '#fff4dc'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.46, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#2a1d14'; c.lineWidth = 10; c.stroke();
        c.lineCap = 'round'; c.lineWidth = 12;
        c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2, h * 0.2); c.stroke();
        c.lineWidth = 9; c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w * 0.72, h * 0.6); c.stroke();
      }).tex;
      add(gate, new THREE.CircleGeometry(0.8, 32), new THREE.MeshBasicMaterial({ map: clock, color: hdr(0xffffff, 1.4) }), 0, 7.7, 0.72);
      const banner = canvasTex(1024, 192, (c, w, h) => {
        c.fillStyle = '#0b0a0a'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#CFB991'; c.fillRect(0, 0, w, 8); c.fillRect(0, h - 8, w, 8);
        c.font = `800 78px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#CFB991'; c.fillText('89% accurate on 3M+ interactions', w / 2, h / 2 + 2);
      }).tex;
      add(gate, new THREE.PlaneGeometry(3.9, 0.73), new THREE.MeshBasicMaterial({ map: banner, color: hdr(0xffffff, 1.3) }), 0, 4.7, 0.62);
    }

    // ── shoppers ──
    const ENTRY_X = 15.5, AISLE = [-2.6, 1.8];
    const body = std(0x2d2e37, { roughness: 0.7 });
    const goldBody = std(0x5b4c2e, { roughness: 0.5, emissive: GOLD, emissiveIntensity: 0.7 });
    const bodyGeo = new THREE.CapsuleGeometry(0.2, 0.75, 3, 8), headGeo = new THREE.SphereGeometry(0.17, 10, 8);
    const ringGeo = new THREE.RingGeometry(0.28, 0.37, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const thread = new THREE.LineBasicMaterial({ color: hdr(MAG, 1.5), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    const goldThread = new THREE.LineBasicMaterial({ color: hdr(GOLD, 2), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
    const HIST = 5;
    const shoppers = Array.from({ length: n(24, 12) }, (_, i) => {
      const s = new THREE.Group();
      g.add(s);
      const b = add(s, bodyGeo, body, 0, 0.6, 0);
      const hd = add(s, headGeo, body, 0, 1.33, 0);
      const ring = add(s, ringGeo, glow(MAG, 1.2, { transparent: true, opacity: 0.8 }), 0, 0.14, 0);
      const pos = new Float32Array((HIST + 1) * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setDrawRange(0, 0);
      const line = new THREE.Line(geo, thread);
      line.frustumCulled = false;
      g.add(line);
      const sh = {
        s, b, hd, ring, line, pos, hist: Array.from({ length: HIST }, () => new THREE.Vector3()), nHist: 0,
        target: new THREE.Vector3(), state: 'walk', wait: 0, visits: 0, need: 3, speed: 0.9 + Math.random() * 0.5, phase: i * 1.7
      };
      reset(sh, true);
      return sh;
    });
    function pickStall(sh) {
      const f = stallFront[(Math.random() * stallFront.length) | 0];
      sh.target.set(f.x + (Math.random() - 0.5) * 2, 0, f.z + Math.random() * 0.4);
      sh.state = 'walk';
    }
    function reset(sh, scatter) {
      sh.s.position.set(scatter ? -12 + Math.random() * 26 : ENTRY_X, 0, AISLE[0] + Math.random() * (AISLE[1] - AISLE[0]));
      sh.nHist = 0; sh.visits = 0; sh.need = 2 + ((Math.random() * 3) | 0);
      sh.b.material = sh.hd.material = body;
      sh.ring.material.color.setHex(MAG).multiplyScalar(1.2);
      sh.line.material = thread;
      sh.line.geometry.setDrawRange(0, 0);
      pickStall(sh);
    }
    const dir = new THREE.Vector3();
    const arrived = arrival(idx);
    updaters.push((t, dt, current) => {
      if (arrived(current)) shoppers.forEach(sh => reset(sh, true));   // the market fills again as you arrive
      shoppers.forEach(sh => {
        const p = sh.s.position;
        if (sh.state === 'browse') {
          sh.wait -= dt;
          if (sh.wait <= 0) {
            if (sh.visits >= sh.need) {
              const buyer = Math.random() < 0.35;
              if (buyer) {
                sh.state = 'buy';
                sh.target.copy(GATE);
                sh.b.material = sh.hd.material = goldBody;
                sh.ring.material.color.setHex(GOLD).multiplyScalar(2);
                sh.line.material = goldThread;
              } else {
                sh.state = 'leave';
                sh.target.set(ENTRY_X, 0, p.z);
              }
            } else pickStall(sh);
          }
        } else {
          dir.subVectors(sh.target, p).setY(0);
          const d = dir.length();
          const step = Math.min(d, sh.speed * dt);
          if (d > 0.05) {
            p.addScaledVector(dir, step / d);
            sh.s.rotation.y = Math.atan2(dir.x, dir.z);
          }
          if (d < 0.15) {
            if (sh.state === 'walk') {
              sh.state = 'browse';
              sh.wait = 1 + Math.random() * 1.8;
              sh.visits++;
              // the stall visit joins this shopper's profile
              if (sh.nHist === HIST) { for (let k = 1; k < HIST; k++) sh.hist[k - 1].copy(sh.hist[k]); sh.nHist--; }
              sh.hist[sh.nHist++].set(p.x, 2.3, p.z - 0.4);
            } else reset(sh, false);
          }
        }
        sh.b.position.y = 0.6 + (sh.state === 'browse' ? 0 : Math.abs(Math.sin(t * 7 + sh.phase)) * 0.04);
        // thread: past visits, then up to the shopper's head
        if (sh.nHist > 0) {
          for (let k = 0; k < sh.nHist; k++) sh.hist[k].toArray(sh.pos, k * 3);
          sh.pos[sh.nHist * 3] = p.x; sh.pos[sh.nHist * 3 + 1] = 1.7; sh.pos[sh.nHist * 3 + 2] = p.z;
          sh.line.geometry.setDrawRange(0, sh.nHist + 1);
          sh.line.geometry.attributes.position.needsUpdate = true;
        }
      });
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
      lamps.forEach((l, i) => l.material.color.setHex(0xffd28a).multiplyScalar(i < day ? 2.4 : 0.15));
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

  // ── T5 · Uber Freight: a truck stop on I-80, west of Chicago ─────────────
  // Carrier pricing seen from where the carriers are: a fuel canopy, rigs
  // parked for the night under amber marker lights, the interstate streaming
  // past, and a roadside sign that posts lane rates per mile. When a load
  // books, its rate turns gold and a rig pulls out onto the highway.
  {
    const idx = 5, stop = stops[idx];
    const g = place(stop.u + ALONG, stop.outer, 20, 18);
    const FONT = '"Archivo", "Inter", system-ui, sans-serif';
    const asphalt = std(0x121214, { roughness: 0.85 });
    add(g, new THREE.BoxGeometry(56, 0.1, 40), asphalt, 0, 0.05, -6);
    const paint = glow(0xd9d6cc, 0.35);
    const sodium = 0xffa24a;

    // ── I-80 along the back: a dark band with dashed lanes, a median barrier ──
    const HWY_Z = -19;
    add(g, new THREE.BoxGeometry(70, 0.06, 13), std(0x0c0c0d, { roughness: 0.7 }), 0, 0.12, HWY_Z);
    add(g, new THREE.BoxGeometry(70, 0.5, 0.35), std(0x3a3a3c, { roughness: 0.8 }), 0, 0.37, HWY_Z);
    for (const z of [HWY_Z - 3.2, HWY_Z + 3.2]) for (let x = -34; x < 34; x += 3) add(g, new THREE.BoxGeometry(1.4, 0.02, 0.1), paint, x, 0.16, z);
    for (const z of [HWY_Z - 6.2, HWY_Z + 6.2]) add(g, new THREE.BoxGeometry(70, 0.02, 0.12), paint, 0, 0.16, z);

    // traffic: short streaks of light, white heading one way, red the other
    const SEG = 10, LEN = 9;
    function streakGeo(color) {
      const pos = [], col = [], index = [];
      for (let s = 0; s <= SEG; s++) {
        const x = -(s / SEG) * LEN, f = Math.pow(1 - s / SEG, 1.7);
        pos.push(x, 0, -0.22, x, 0, 0.22);
        col.push(color.r * f, color.g * f, color.b * f, color.r * f, color.g * f, color.b * f);
        if (s < SEG) { const k = s * 2; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(index);
      return geo;
    }
    const streakMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const whiteGeo = streakGeo(new THREE.Color(0xfff2dc).multiplyScalar(2.4));
    const redGeo = streakGeo(new THREE.Color(0xff2412).multiplyScalar(2.6));
    const streams = [];
    for (const [dir, lanes] of [[1, [HWY_Z + 1.6, HWY_Z + 4.8]], [-1, [HWY_Z - 1.6, HWY_Z - 4.8]]]) {
      lanes.forEach(z => {
        for (let i = 0, k = n(4, 2); i < k; i++) {
          const m = new THREE.Mesh(dir > 0 ? whiteGeo : redGeo, streakMat);
          m.rotation.y = dir > 0 ? 0 : Math.PI;
          m.position.set(-36 + Math.random() * 72, 0.6, z);
          g.add(m);
          streams.push({ m, dir, v: 16 + Math.random() * 7 });
        }
      });
    }

    // ── the interstate shield by the on-ramp ──
    {
      const shield = canvasTex(256, 256, (c, w, h) => {
        const path = () => {
          c.beginPath();
          c.moveTo(18, 30); c.quadraticCurveTo(70, 46, 128, 14); c.quadraticCurveTo(186, 46, 238, 30);
          c.bezierCurveTo(252, 130, 210, 210, 128, 248); c.bezierCurveTo(46, 210, 4, 130, 18, 30); c.closePath();
        };
        path(); c.fillStyle = '#f2f1ec'; c.fill();
        c.save(); path(); c.clip();
        c.fillStyle = '#c8102e'; c.fillRect(0, 0, w, 84);
        c.fillStyle = '#0b3d91'; c.fillRect(0, 92, w, h);
        c.restore();
        c.fillStyle = '#f2f1ec'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = `700 30px ${FONT}`; c.fillText('INTERSTATE', 128, 60);
        c.font = `800 118px ${FONT}`; c.fillText('80', 128, 166);
      }).tex;
      const post = std(0x6b6e74, { metalness: 0.7, roughness: 0.4 });
      add(g, new THREE.BoxGeometry(0.14, 4.2, 0.14), post, 22, 2.1, -10.6);
      add(g, new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: shield, transparent: true, color: hdr(0xffffff, 0.9) }), 22, 4.6, -10.5);
    }

    // ── the fuel canopy: the brightest thing on the lot ──
    {
      const cx = -9, cz = 1;
      const canopy = new THREE.Group();
      canopy.position.set(cx, 0, cz);
      g.add(canopy);
      add(canopy, new THREE.BoxGeometry(17, 0.9, 9), std(0x1b1b1e, { roughness: 0.5 }), 0, 6, 0);
      add(canopy, new THREE.BoxGeometry(17.1, 0.5, 9.1), glow(0xf2f1ec, 1.1), 0, 6.15, 0);
      const under = add(canopy, new THREE.PlaneGeometry(16.4, 8.4), glow(0xfff8ee, 1.6), 0, 5.54, 0);
      under.rotation.x = Math.PI / 2;
      const pool = add(canopy, new THREE.PlaneGeometry(22, 13), additive(0xfff2dc, 1, 0.11), 0, 0.13, 0);
      pool.rotation.x = -Math.PI / 2;
      const col = std(0x8a8d93, { metalness: 0.6, roughness: 0.35 });
      for (const x of [-6, 0, 6]) {
        add(canopy, new THREE.BoxGeometry(0.4, 5.6, 0.4), col, x, 2.8, 0);
        add(canopy, new THREE.BoxGeometry(3.4, 0.3, 1.2), std(0x6a6c70, { roughness: 0.6 }), x, 0.25, 0);   // island
        for (const s of [-1, 1]) {
          add(canopy, new THREE.BoxGeometry(0.9, 1.7, 0.55), std(0xd8d8d6, { roughness: 0.4 }), x + s * 1.1, 1.25, 0);
          add(canopy, new THREE.PlaneGeometry(0.5, 0.32), glow(0x7dffb0, 1.4), x + s * 1.1, 1.65, s * 0.28 + (s > 0 ? 0.01 : -0.01)).rotation.y = s > 0 ? 0 : Math.PI;
        }
      }
      // two rigs at the pumps
      canopy.userData.slots = [[-3, 2.5], [3, -2.5]];
    }

    // ── the diner: low, warm windows ──
    {
      const d = new THREE.Group();
      d.position.set(-21, 0, -6);
      d.rotation.y = 0.35;
      g.add(d);
      add(d, new THREE.BoxGeometry(11, 3.6, 6), std(0x2a2522, { roughness: 0.8 }), 0, 1.8, 0);
      add(d, new THREE.BoxGeometry(11.4, 0.35, 6.4), std(0x6e1414, { roughness: 0.5 }), 0, 3.7, 0);
      add(d, new THREE.PlaneGeometry(9.4, 1.3), glow(0xffc47a, 1.5), 0, 1.75, 3.01);
      for (let x = -4.2; x <= 4.2; x += 1.4) add(d, new THREE.BoxGeometry(0.1, 1.35, 0.06), std(0x2a2522), x, 1.75, 3.03);
      const pool = add(d, new THREE.PlaneGeometry(12, 4), additive(0xffb060, 1, 0.04), 0, 0.12, 5);
      pool.rotation.x = -Math.PI / 2;
    }

    // ── a rig, lit the way rigs are at night ──
    const amber = glow(0xffa21a, 3.2), redL = glow(0xff1a1a, 2.8), headL = glow(0xfff6e6, 3.6);
    const trailerMats = [0xc9c9c6, 0x9ea3a8, 0xb8b2a6].map(c => std(c, { roughness: 0.55, metalness: 0.2 }));
    const cabMats = [0x7a1414, 0x1d1d20, 0x1c3566, 0xd6d3cc, 0x2f4a2a].map(c => std(c, { metalness: 0.55, roughness: 0.32 }));
    const tyre = std(0x0c0c0c, { roughness: 0.8 });
    function rig(i, lit = false) {
      const r = new THREE.Group(), b = new THREE.Group();
      b.scale.setScalar(0.6);
      r.add(b);
      add(b, new THREE.BoxGeometry(2.6, 3.2, 10.5), trailerMats[i % 3], 0, 2.4, -1);
      add(b, new THREE.BoxGeometry(2.4, 2.4, 2.4), cabMats[i % 5], 0, 1.75, 5.6);
      add(b, new THREE.BoxGeometry(2.4, 1.2, 1.4), cabMats[i % 5], 0, 1.05, 7.2);
      add(b, new THREE.PlaneGeometry(2.1, 0.9), std(0x0a0b0d, { metalness: 0.9, roughness: 0.1 }), 0, 2.35, 6.81);
      for (const z of [-5.2, -3.8, 4.4, 7.2]) for (const s of [-1, 1]) {
        const w = add(b, new THREE.CylinderGeometry(0.55, 0.55, 0.5, 14), tyre, s * 1.1, 0.55, z);
        w.rotation.z = Math.PI / 2;
      }
      // marker lights: along the top edges, a row of five on the cab roof
      for (let k = 0; k < 6; k++) for (const s of [-1, 1]) add(b, new THREE.BoxGeometry(0.08, 0.14, 0.22), amber, s * 1.33, 3.95, -5.8 + k * 1.9);
      for (let k = -2; k <= 2; k++) add(b, new THREE.BoxGeometry(0.14, 0.1, 0.1), amber, k * 0.32, 3.02, 6.75);
      for (const s of [-1, 1]) {
        add(b, new THREE.BoxGeometry(0.34, 0.2, 0.05), redL, s * 1.0, 1.0, -6.27);
        add(b, new THREE.BoxGeometry(0.12, 0.14, 0.05), redL, s * 1.2, 3.85, -6.27);
      }
      const heads = [-1, 1].map(s => add(b, new THREE.BoxGeometry(0.4, 0.2, 0.05), lit ? headL : std(0x2a2a2a), s * 0.85, 1.25, 7.92));
      g.add(r);
      return { r, heads };
    }

    // the lot: two rows of angled bays, one rig per bay
    const bays = [];
    for (let row = 0; row < 2; row++) for (let k = 0; k < 6; k++) {
      const x = 2 + k * 3.2, z = row ? -10.5 : -3.6;
      for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.09, 0.02, 7.6), paint, x + s * 1.6, 0.11, z).rotation.y = 0.5;
      bays.push({ x, z, yaw: 0.5 + (row ? Math.PI : 0) });
    }
    const parked = [];
    bays.forEach((b, i) => {
      if (i === 4 || i === 9) return;        // a couple of empty bays read as a real lot
      const t = rig(i);
      t.r.position.set(b.x, 0.1, b.z);
      t.r.rotation.y = b.yaw;
      parked.push(t);
    });
    // two at the pumps
    [[-12, 3.5, -Math.PI / 2], [-6, -1.5, Math.PI / 2]].forEach(([x, z, yaw], i) => {
      const t = rig(i + 7, true);
      t.r.position.set(x, 0.1, z); t.r.rotation.y = yaw;
    });

    // sodium lamps over the lot
    {
      const pole = std(0x4a4c50, { metalness: 0.6, roughness: 0.5 });
      for (const [x, z] of [[1, -7], [11, -7], [20, -7], [-16, 7], [16, 3]]) {
        add(g, new THREE.CylinderGeometry(0.1, 0.14, 9, 8), pole, x, 4.5, z);
        add(g, new THREE.BoxGeometry(0.9, 0.2, 0.5), glow(sodium, 3.4), x, 9, z);
        const p = add(g, new THREE.CircleGeometry(5, 28), additive(sodium, 1, 0.025), x, 0.12, z);
        p.rotation.x = -Math.PI / 2;
      }
    }

    // ── the roadside sign: diesel on top, lane rates below ──
    const LANES = [['Chicago', 'Dallas', 2.1], ['Chicago', 'Atlanta', 2.35], ['Chicago', 'Los Angeles', 2.65]];
    const rates = LANES.map(([a, b, p]) => ({ a, b, p, lock: 0 }));
    const signC = canvasTex(640, 820, () => {});
    function drawSign() {
      const c = signC.ctx, w = 640, h = 820;
      c.fillStyle = '#f2f1ec'; c.fillRect(0, 0, w, 250);
      c.fillStyle = '#1a1a1a'; c.textBaseline = 'middle';
      c.font = `700 56px ${FONT}`; c.fillText('Diesel', 40, 80);
      c.fillStyle = '#c8102e'; c.font = `800 128px ${FONT}`; c.fillText('$3.89', 40, 180);
      c.fillStyle = '#121212'; c.fillRect(0, 250, w, h - 250);
      c.fillStyle = '#cfb991'; c.font = `600 40px ${FONT}`; c.fillText('Loads out of Chicago, per mile', 40, 305);
      rates.forEach((r, k) => {
        const y = 400 + k * 140, booked = r.lock > 0;
        if (booked) { c.fillStyle = '#cfb991'; c.fillRect(24, y - 58, w - 48, 120); }
        c.fillStyle = booked ? '#0a0a0a' : '#f2f1ec';
        c.font = `700 52px ${FONT}`; c.fillText(r.b, 40, y - 12);
        c.font = `500 32px ${FONT}`; c.fillStyle = booked ? '#0a0a0a' : 'rgba(242,241,236,0.6)';
        c.fillText(booked ? 'Booked' : 'Taking bids', 40, y + 34);
        c.font = `800 72px ${FONT}`; c.fillStyle = booked ? '#0a0a0a' : '#ffb020';
        c.textAlign = 'right'; c.fillText(`$${r.p.toFixed(2)}`, w - 40, y);
        c.textAlign = 'left';
      });
      signC.tex.needsUpdate = true;
    }
    drawSign();
    {
      const s = new THREE.Group();
      s.position.set(5, 0, 9);
      s.rotation.y = -0.15;
      s.scale.setScalar(1.2);
      g.add(s);
      const steel = std(0x55585e, { metalness: 0.7, roughness: 0.4 });
      for (const x of [-1.6, 1.6]) add(s, new THREE.BoxGeometry(0.35, 5.4, 0.35), steel, x, 2.7, -0.2);
      add(s, new THREE.BoxGeometry(5.4, 7, 0.4), std(0x111111, { roughness: 0.6 }), 0, 8.6, -0.2);
      add(s, new THREE.PlaneGeometry(5, 6.4), new THREE.MeshBasicMaterial({ map: signC.tex, color: hdr(0xffffff, 1.1) }), 0, 8.6, 0.01);
    }

    // ── the rig that leaves: lights up, pulls out of its bay and onto I-80 ──
    const leaver = rig(11, true);
    const exitPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(18, 0.1, -3.6), new THREE.Vector3(21, 0.1, -1), new THREE.Vector3(26, 0.1, -6),
      new THREE.Vector3(27, 0.1, -13), new THREE.Vector3(22, 0.1, HWY_Z + 3.2), new THREE.Vector3(8, 0.1, HWY_Z + 3.2),
      new THREE.Vector3(-40, 0.1, HWY_Z + 3.2)
    ], false, 'centripetal');
    const EXIT_L = exitPath.getLength();
    let leaveT = -1, nextLeave = 9;
    const lp = new THREE.Vector3(), lt = new THREE.Vector3();
    function park() { leaver.r.position.set(18, 0.1, -3.6); leaver.r.rotation.y = 0.5; leaver.r.visible = true; leaveT = -1; }
    park();
    function book() {
      if (leaveT >= 0) return;
      const r = rates[(Math.random() * 3) | 0];
      r.lock = 3.5;
      leaveT = 0;
    }

    const arrived = arrival(idx);
    let tick = 0;
    updaters.push((t, dt, current) => {
      for (const s of streams) {
        s.m.position.x += s.dir * s.v * dt;
        if (s.m.position.x > 36) s.m.position.x -= 72 + Math.random() * 6;
        if (s.m.position.x < -36) s.m.position.x += 72 + Math.random() * 6;
      }
      if (arrived(current)) book();
      if (t > nextLeave) { nextLeave = t + 14 + Math.random() * 8; book(); }
      if (leaveT >= 0) {
        leaveT += dt;
        const d = Math.max(0, leaveT - 0.8) * Math.min(12, 2 + leaveT * 2.2);
        if (d >= EXIT_L) { leaver.r.visible = false; if (leaveT > 12) park(); }
        else {
          const u = d / EXIT_L;
          exitPath.getPointAt(u, lp); exitPath.getTangentAt(u, lt);
          leaver.r.position.copy(lp);
          leaver.r.rotation.y = Math.atan2(lt.x, lt.z);
        }
      }
      rates.forEach(r => { if (r.lock > 0) { r.lock -= dt; if (r.lock <= 0) { r.lock = 0; r.p = 1.8 + Math.random() * 1.1; } } });
      if (t - tick > 0.4) {
        tick = t;
        rates.forEach(r => { if (r.lock === 0 && !REDUCED) r.p = Math.max(1.4, r.p + (Math.random() - 0.52) * 0.04); });
        drawSign();
      }
    });

    // ── the 'L': an elevated line on a steel trestle beyond the interstate ──
    {
      const L_Z = -27.5, L_Y = 7.4, SPAN = 130;
      const steel = std(0x2c3532, { metalness: 0.6, roughness: 0.55 });
      const deck = new THREE.Group();
      deck.position.set(0, 0, L_Z);
      g.add(deck);
      for (const s of [-1, 1]) add(deck, new THREE.BoxGeometry(SPAN, 0.7, 0.32), steel, 0, L_Y - 0.35, s * 1.5);
      for (let x = -SPAN / 2; x <= SPAN / 2; x += 1.2) add(deck, new THREE.BoxGeometry(0.22, 0.12, 3.6), steel, x, L_Y + 0.06, 0);
      for (const s of [-0.72, 0.72]) add(deck, new THREE.BoxGeometry(SPAN, 0.08, 0.08), std(0x8e9196, { metalness: 0.9, roughness: 0.25 }), 0, L_Y + 0.16, s);
      // bents: paired columns with cross-bracing, the way the Loop's structure looks from the street
      for (let x = -SPAN / 2 + 4; x < SPAN / 2; x += 9) {
        for (const s of [-1, 1]) add(deck, new THREE.BoxGeometry(0.34, L_Y - 0.7, 0.34), steel, x, (L_Y - 0.7) / 2, s * 1.5);
        add(deck, new THREE.BoxGeometry(0.2, 0.3, 3.3), steel, x, L_Y - 0.85, 0);
        // a lamp hung under the deck at every bent, so the structure reads at night
        add(deck, new THREE.BoxGeometry(0.5, 0.12, 0.3), glow(0xffb45a, 2.6), x + 4.5, L_Y - 0.78, 0);
        const pl = add(deck, new THREE.CircleGeometry(3.4, 20), additive(0xffa040, 1, 0.018), x + 4.5, 0.15, 0);
        pl.rotation.x = -Math.PI / 2;
        for (const d of [-1, 1]) {
          const br = add(deck, new THREE.BoxGeometry(0.1, Math.hypot(L_Y - 1.4, 3), 0.1), steel, x, (L_Y - 1.4) / 2 + 0.2, 0);
          br.rotation.x = d * Math.atan2(3, L_Y - 1.4);
        }
      }

      // the train: four stainless cars, a lit band of windows down each side
      const body = std(0xb9bcc2, { metalness: 0.85, roughness: 0.32 });
      const winMat = glow(0xfff0d6, 1.15);
      const blueS = glow(0x2f6fd6, 0.7), redS = glow(0xd4203a, 0.7);
      const sign = canvasTex(256, 64, (c, w, h) => {
        c.fillStyle = '#120c04'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#ffb53a'; c.font = `700 40px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('Loop', w / 2, h / 2 + 2);
      }).tex;
      const train = new THREE.Group();
      deck.add(train);
      const CAR = 10.5, GAP = 0.5, CARS = 4;
      for (let k = 0; k < CARS; k++) {
        const car = new THREE.Group();
        car.position.x = -k * (CAR + GAP);
        train.add(car);
        add(car, new THREE.BoxGeometry(CAR, 2.5, 2.7), body, 0, L_Y + 1.65, 0);
        add(car, new THREE.BoxGeometry(CAR - 0.4, 0.2, 2.5), std(0x8f9297, { metalness: 0.8, roughness: 0.4 }), 0, L_Y + 3.0, 0);
        for (const s of [-1, 1]) {
          for (let w = 0; w < 6; w++) add(car, new THREE.BoxGeometry(1.15, 0.7, 0.04), winMat, -CAR / 2 + 1.35 + w * 1.56, L_Y + 2.05, s * 1.37);
          add(car, new THREE.BoxGeometry(CAR - 0.1, 0.08, 0.04), blueS, 0, L_Y + 1.45, s * 1.37);
          add(car, new THREE.BoxGeometry(CAR - 0.1, 0.08, 0.04), redS, 0, L_Y + 1.33, s * 1.37);
        }
        for (const bx of [-CAR / 2 + 1.6, CAR / 2 - 1.6]) add(car, new THREE.BoxGeometry(2.2, 0.5, 2.2), std(0x16181b, { roughness: 0.7 }), bx, L_Y + 0.42, 0);
      }
      // the front: headlights and the destination sign; the back: tail lights
      const head = train.children[0], tail = train.children[CARS - 1];
      add(head, new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: sign, color: hdr(0xffffff, 1.4) }), CAR / 2 + 0.01, L_Y + 2.45, 0).rotation.y = Math.PI / 2;
      for (const s of [-0.75, 0.75]) {
        add(head, new THREE.BoxGeometry(0.06, 0.22, 0.3), glow(0xffffff, 4), CAR / 2 + 0.03, L_Y + 1.0, s);
        add(tail, new THREE.BoxGeometry(0.06, 0.22, 0.3), glow(0xff1a1a, 3), -CAR / 2 - 0.03, L_Y + 1.0, s);
      }
      // third-rail sparks: brief blue-white flashes under the bogies
      const sparkMat = additive(0xbfe0ff, 4, 0);
      const sparks = [0, 1, 2, 3].map(k => add(train.children[k], new THREE.SphereGeometry(0.35, 10, 8), sparkMat.clone(), -CAR / 2 + 1.6, L_Y + 0.2, 1.3));

      const TRAIN_L = CARS * (CAR + GAP), V = 15;
      let x = -SPAN / 2 - 10, wait = 2;
      const arrivedL = arrival(idx);
      updaters.push((t, dt, current) => {
        if (arrivedL(current) && x > -SPAN / 2 + 30) { x = -SPAN / 2 - 4; wait = 0; }
        if (wait > 0) { wait -= dt; train.visible = false; return; }
        train.visible = true;
        x += V * dt;
        train.position.x = x;
        if (x - TRAIN_L > SPAN / 2) { x = -SPAN / 2 - 4; wait = 4 + Math.random() * 3; }
        sparks.forEach(sp => { sp.material.opacity = !REDUCED && Math.random() < 0.035 ? 0.9 : sp.material.opacity * 0.6; });
      });
    }
    stop.piece = g;
  }

  // ── T6 · Tesla, Palo Alto: a Supercharger at night ─────────────────────────
  // Two rows of stalls back to back under a solar canopy, cars backed in with
  // their charge ports glowing green. When a car fills it pulls out and drives
  // off; another comes in off the road and reverses into the free stall. Behind
  // the site, a screen maps live sessions across the country, with the evening
  // peak rolling from east to west.
  {
    const idx = 6, stop = stops[idx];
    const g = place(stop.u + ALONG, stop.outer, 14, 12);
    const BAYS = MOBILE ? 6 : 8, PITCH = 3.1;
    const X0 = -((BAYS - 1) * PITCH) / 2;
    const ZM = -2;                       // the stall spine
    const PARK = 3.05;                   // car centre from the spine
    const AISLE = 7.7;                   // drive aisle from the spine, clear of the noses
    const CAN_Y = 4.9;                   // canopy underside
    const SITE_W = BAYS * PITCH + 12, SITE_D = 2 * AISLE + 4.4;
    const TESLA_RED = 0xe31937;

    // ── the lot: dark, damp asphalt with painted bays ──
    {
      const lotTex = canvasTex(1024, 512, (c, w, h) => {
        c.fillStyle = '#16171a'; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
        const sx = w / SITE_W, sz = h / SITE_D;
        const X = x => (x + SITE_W / 2) * sx, Z = z => (z - ZM + SITE_D / 2) * sz;
        c.fillStyle = 'rgba(235,235,230,0.75)';
        for (const side of [-1, 1]) {
          const zA = ZM + side * 0.5, zB = ZM + side * (PARK + 2.6);
          for (let i = 0; i <= BAYS; i++) {
            const x = X0 - PITCH / 2 + i * PITCH;
            c.fillRect(X(x) - 2, Math.min(Z(zA), Z(zB)), 4, Math.abs(Z(zB) - Z(zA)));
          }
          // the arrows down each aisle: one way, left to right
          c.fillStyle = 'rgba(235,235,230,0.45)';
          for (const ax of [-SITE_W / 2 + 4, SITE_W / 2 - 6]) {
            const y = Z(ZM + side * AISLE);
            c.beginPath(); c.moveTo(X(ax), y - 4); c.lineTo(X(ax + 1.6), y - 4); c.lineTo(X(ax + 1.6), y - 12);
            c.lineTo(X(ax + 2.6), y); c.lineTo(X(ax + 1.6), y + 12); c.lineTo(X(ax + 1.6), y + 4); c.lineTo(X(ax), y + 4); c.fill();
          }
          c.fillStyle = 'rgba(235,235,230,0.75)';
        }
        // the spine kerb
        c.fillStyle = '#2a2b2f'; c.fillRect(X(X0 - PITCH / 2), Z(ZM - 0.45), X(-X0 + PITCH / 2) - X(X0 - PITCH / 2), Z(ZM + 0.45) - Z(ZM - 0.45));
      });
      const lot = add(g, new THREE.PlaneGeometry(SITE_W, SITE_D), std(0xffffff, { map: lotTex.tex, roughness: 0.32, metalness: 0.25 }), 0, 0.07, ZM);
      lot.rotation.x = -Math.PI / 2;
    }

    // ── the canopy: steel spine on columns, solar panels on top, light strips beneath ──
    const steel = std(0x2b2d32, { metalness: 0.75, roughness: 0.35 });
    const SPAN = BAYS * PITCH + 1.6;
    {
      for (let i = 0; i <= BAYS; i += 2) {
        const x = X0 - PITCH / 2 + i * PITCH;
        add(g, new THREE.BoxGeometry(0.28, CAN_Y, 0.28), steel, x, CAN_Y / 2, ZM);
      }
      add(g, new THREE.BoxGeometry(SPAN, 0.42, 0.5), steel, 0, CAN_Y + 0.1, ZM);
      const solar = canvasTex(1024, 256, (c, w, h) => {
        c.fillStyle = '#0d1420'; c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(150,170,200,0.28)'; c.lineWidth = 2;
        for (let x = 0; x <= w; x += w / 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
        for (let y = 0; y <= h; y += h / 4) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      });
      const panelMat = std(0xffffff, { map: solar.tex, metalness: 0.6, roughness: 0.22 });
      const under = std(0x1c1d21, { roughness: 0.6 });
      const strip = glow(0xffffff, 1.5);
      for (const side of [-1, 1]) {
        const wing = new THREE.Group();
        wing.position.set(0, CAN_Y + 0.25, ZM);
        wing.rotation.x = -side * 0.07;           // a shallow butterfly: edges up, draining to the spine
        g.add(wing);
        add(wing, new THREE.BoxGeometry(SPAN, 0.08, 6.4), panelMat, 0, 0.06, side * 3.2);
        add(wing, new THREE.BoxGeometry(SPAN, 0.12, 6.4), under, 0, -0.04, side * 3.2);
        add(wing, new THREE.BoxGeometry(SPAN, 0.22, 0.12), steel, 0, -0.02, side * 6.4);   // the fascia
        // light strips over each row of cars
        for (const dz of [1.6, 3.6]) add(wing, new THREE.BoxGeometry(SPAN - 1.4, 0.03, 0.14), strip, 0, -0.115, side * dz);
        // the fascia's red line, Tesla's one accent on the canopy
        add(wing, new THREE.BoxGeometry(SPAN, 0.04, 0.02), glow(TESLA_RED, 2.2), 0, -0.02, side * 6.47);
      }
      // the strips' light on the wet lot
      const pool = canvasTex(256, 256, (c, w, h) => {
        const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = gr; c.fillRect(0, 0, w, h);
      });
      const poolMat = new THREE.MeshBasicMaterial({ map: pool.tex, color: hdr(0xf4f6ff, 0.45), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      for (const side of [-1, 1]) {
        const p = add(g, new THREE.PlaneGeometry(SPAN + 2, 9), poolMat, 0, 0.1, ZM + side * 3);
        p.rotation.x = -Math.PI / 2;
      }
      const light = new THREE.PointLight(0xf2f4ff, 90, 26, 1.5);
      light.position.set(0, CAN_Y - 2.2, ZM + 3);
      g.add(light);
    }

    // ── the stalls: slim white posts, back to back along the spine ──
    const stallBody = std(0xe4e5e7, { metalness: 0.15, roughness: 0.32 });
    const stallFace = std(0x15161a, { metalness: 0.3, roughness: 0.4 });
    const cableMat = std(0x101113, { roughness: 0.55 });
    const stallGeo = new THREE.CylinderGeometry(0.13, 0.2, 1.7, 4, 1);
    stallGeo.rotateY(Math.PI / 4);
    stallGeo.scale(1.25, 1, 0.9);
    const bays = [];
    for (const side of [-1, 1]) for (let i = 0; i < BAYS; i++) {
      const bx = X0 + i * PITCH;
      // a car backed in faces away from the spine; its port is rear left, so the stall sits to that side
      const sx = bx + side * 0.95;
      const sz = ZM + side * 0.42;
      const st = new THREE.Group();
      st.position.set(sx, 0, sz);
      st.rotation.y = side > 0 ? 0 : Math.PI;
      g.add(st);
      add(st, stallGeo, stallBody, 0, 0.85, 0);
      add(st, new THREE.BoxGeometry(0.2, 0.9, 0.02), stallFace, 0, 0.95, 0.16);
      const lamp = add(st, new THREE.BoxGeometry(0.16, 0.05, 0.02), glow(TESLA_RED, 2.4), 0, 1.55, 0.165);
      // the cable, from the stall's side down and across to the port
      const yaw = side > 0 ? 0 : Math.PI;
      const carZ = ZM + side * PARK;
      const port = new THREE.Vector3(bx + side * 0.93, 0.84, carZ - side * 1.95);
      const from = new THREE.Vector3(sx, 1.12, sz + side * 0.12);
      const curve3 = new THREE.CatmullRomCurve3([from, new THREE.Vector3((from.x + port.x) / 2, 0.42, (from.z + port.z) / 2), port]);
      const cable = add(g, new THREE.TubeGeometry(curve3, 20, 0.035, 6), cableMat);
      bays.push({ side, bx, carZ, yaw, lamp, cable, car: null });
    }

    // ── the cars: a low fastback sedan and a taller crossover ──
    const PAINTS = [0xe9e9e6, 0xe9e9e6, 0x0d0d0f, 0x0d0d0f, 0x4b4e54, 0x1f3a70, 0x9a1018, 0x8e9196];
    const paintMats = PAINTS.map(c => std(c, { metalness: 0.55, roughness: 0.22 }));
    const glass = std(0x08090c, { metalness: 0.9, roughness: 0.06 });
    const tyre = std(0x0b0b0c, { roughness: 0.85 });
    const wheelFace = std(0x2a2c30, { metalness: 0.8, roughness: 0.3 });
    const headM = glow(0xffffff, 3.2), tailM = glow(0xff1b1b, 2.4);
    const portIdle = glow(0x2f6cff, 1.6);
    const extrude = (pts, width, bevel) => {
      const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
      const geo = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 4, curveSegments: 12 });
      geo.translate(0, 0, -(width - bevel * 2) / 2);
      geo.rotateY(-Math.PI / 2);
      return geo;
    };
    // side profiles, nose at +z
    const MODELS = [
      {   // the sedan: short nose, glass roof sweeping down to a short deck
        body: [[2.3, 0.34], [2.37, 0.52], [2.2, 0.68], [1.3, 0.8], [0.85, 0.84], [-1.3, 0.9], [-2.2, 0.9], [-2.36, 0.72], [-2.3, 0.38], [-1.9, 0.28], [1.9, 0.28]],
        glass: [[0.9, 0.82], [0.15, 1.3], [-0.55, 1.38], [-1.35, 1.24], [-2.05, 0.92], [-1.0, 0.86]],
        width: 1.86, glassW: 1.5, wz: 1.42, r: 0.35
      },
      {   // the crossover: same face, taller glass and a higher tail
        body: [[2.3, 0.38], [2.38, 0.6], [2.2, 0.78], [1.3, 0.9], [0.85, 0.95], [-1.3, 1.02], [-2.2, 1.02], [-2.36, 0.8], [-2.3, 0.42], [-1.9, 0.32], [1.9, 0.32]],
        glass: [[0.9, 0.94], [0.1, 1.48], [-0.6, 1.56], [-1.6, 1.5], [-2.15, 1.04], [-1.0, 0.98]],
        width: 1.92, glassW: 1.56, wz: 1.45, r: 0.38
      }
    ].map(m => ({ ...m, bodyGeo: extrude(m.body, m.width, 0.14), glassGeo: extrude(m.glass, m.glassW, 0.1) }));
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false });
    const shadowGeo = new THREE.CircleGeometry(1, 28);
    MODELS.forEach(m => { m.tyreGeo = new THREE.CylinderGeometry(m.r, m.r, 0.24, 20); m.faceGeo = new THREE.CircleGeometry(m.r * 0.78, 20); });
    const headGeo = new THREE.BoxGeometry(0.42, 0.05, 0.05), tailGeo = new THREE.BoxGeometry(0.46, 0.07, 0.04), portGeo = new THREE.BoxGeometry(0.02, 0.09, 0.14);
    function car(k) {
      const m = MODELS[k % 2];
      const c = new THREE.Group();
      const sh = add(c, shadowGeo, shadowMat, 0, 0.02, 0);
      sh.rotation.x = -Math.PI / 2; sh.scale.set(1.1, 2.5, 1);
      add(c, m.bodyGeo, paintMats[(k * 5 + 3) % paintMats.length]);
      add(c, m.glassGeo, glass);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const w = add(c, m.tyreGeo, tyre, sx * (m.width / 2 - 0.12), m.r, sz * m.wz);
        w.rotation.z = Math.PI / 2;
        const face = add(c, m.faceGeo, wheelFace, sx * (m.width / 2 + 0.005), m.r, sz * m.wz);
        face.rotation.y = sx * Math.PI / 2;
      }
      const hy = m.body[2][1] - 0.04;
      for (const sx of [-1, 1]) {
        add(c, headGeo, headM, sx * 0.6, hy, 2.27).rotation.y = sx * 0.25;
        add(c, tailGeo, tailM, sx * 0.58, m.body[7][1] - 0.06, -2.36);
      }
      // the charge port, behind the rear left wheel arch
      const port = add(c, portGeo, portIdle, 0.94, m.body[7][1] - 0.06, -1.95);
      g.add(c);
      c.visible = false;
      return { g: c, port, portMat: glow(0x22e06b, 2.4) };
    }

    // ── the screen behind the site: live sessions across the country ──
    const screen = new THREE.Group();
    screen.position.set(0, 0, ZM - AISLE - 4.5);
    g.add(screen);
    const SW = 17, SH = 8.5, SY = 4.2;
    {
      for (const sx of [-1, 1]) add(screen, new THREE.BoxGeometry(0.3, SY, 0.3), steel, sx * (SW / 2 - 2), SY / 2, -0.25);
      add(screen, new THREE.BoxGeometry(SW + 0.4, SH + 0.4, 0.3), std(0x0e0f12, { metalness: 0.6, roughness: 0.4 }), 0, SY + SH / 2, -0.2);
      // sites: cities across the US and southern Canada, by longitude and latitude
      const CITIES = [
        [-122.4, 37.8], [-122.0, 37.4], [-121.9, 37.3], [-121.5, 38.6], [-118.2, 34.0], [-117.9, 33.7], [-117.2, 32.7], [-116.5, 33.8], [-119.8, 36.7], [-120.7, 35.3],
        [-122.3, 47.6], [-122.7, 45.5], [-123.0, 44.9], [-117.4, 47.7], [-123.1, 49.3], [-114.1, 51.0], [-113.5, 53.5], [-115.1, 36.2], [-111.9, 33.4], [-110.9, 32.2],
        [-112.0, 40.8], [-116.2, 43.6], [-111.0, 45.7], [-104.9, 39.7], [-104.8, 38.8], [-106.6, 35.1], [-106.5, 31.8], [-105.9, 35.7], [-108.6, 45.8], [-106.3, 42.9],
        [-97.7, 30.3], [-96.8, 32.8], [-95.4, 29.8], [-98.5, 29.4], [-97.3, 32.8], [-101.8, 35.2], [-97.5, 35.5], [-95.9, 36.2], [-96.7, 40.8], [-94.6, 39.1],
        [-90.2, 38.6], [-93.3, 45.0], [-92.1, 46.8], [-96.8, 43.5], [-100.8, 46.8], [-97.1, 49.9], [-87.6, 41.9], [-88.0, 43.0], [-89.4, 43.1], [-86.2, 39.8],
        [-86.9, 40.4], [-83.0, 40.0], [-84.5, 39.1], [-81.7, 41.5], [-83.0, 42.3], [-85.7, 42.9], [-79.4, 43.7], [-75.7, 45.4], [-73.6, 45.5], [-71.2, 46.8],
        [-80.0, 40.4], [-75.2, 39.9], [-74.0, 40.7], [-73.8, 42.7], [-76.6, 39.3], [-77.0, 38.9], [-77.4, 37.5], [-76.3, 36.9], [-71.1, 42.4], [-71.4, 41.8],
        [-72.7, 41.8], [-70.3, 43.7], [-73.2, 44.5], [-78.6, 35.8], [-80.8, 35.2], [-79.9, 32.8], [-84.4, 33.7], [-81.1, 32.1], [-86.8, 33.5], [-86.8, 36.2],
        [-85.8, 38.3], [-83.9, 36.0], [-90.0, 35.1], [-90.1, 30.0], [-91.2, 30.5], [-89.0, 30.4], [-87.2, 30.4], [-84.3, 30.4], [-81.7, 30.3], [-81.4, 28.5],
        [-82.5, 27.9], [-80.2, 25.8], [-80.1, 26.7], [-92.3, 34.7], [-93.7, 32.5], [-94.1, 30.1], [-99.7, 32.4], [-101.9, 33.6], [-102.1, 32.0], [-103.2, 44.1]
      ];
      const MAP_W = SW - 3.2, MAP_H = SH - 3.2;
      const proj = (lon, lat) => [((lon + 95) / 58) * MAP_W, ((lat - 40.5) / 26) * MAP_H * 1.1];
      const pts = [];
      for (const [lon, lat] of CITIES) {
        const k = 1 + Math.floor(Math.random() * 3);
        for (let j = 0; j < k; j++) pts.push([lon + (Math.random() - 0.5) * 1.6 * (j > 0), lat + (Math.random() - 0.5) * 1.1 * (j > 0)]);
      }
      const face = canvasTex(1360, 680, (c, w, h) => {
        const bg = c.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#11141b'); bg.addColorStop(1, '#0a0c10');
        c.fillStyle = bg; c.fillRect(0, 0, w, h);
        // the land, faintly: a soft disc under every site adds up to the map
        const px = w / SW;
        for (const [lon, lat] of CITIES) {
          const [x, y] = proj(lon, lat);
          const cx = w / 2 + x * px, cy = h / 2 - (y - 0.9) * px;
          const gr = c.createRadialGradient(cx, cy, 0, cx, cy, 70);
          gr.addColorStop(0, 'rgba(120,135,160,0.16)'); gr.addColorStop(1, 'rgba(120,135,160,0)');
          c.fillStyle = gr; c.fillRect(cx - 70, cy - 70, 140, 140);
        }
        c.strokeStyle = 'rgba(242,241,236,0.18)'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, w - 3, h - 3);
        c.fillStyle = '#f2f1ec'; c.font = '700 40px "Archivo", "Inter", sans-serif'; c.textBaseline = 'alphabetic';
        c.fillText('Supercharging now', 54, 82);
        c.fillStyle = 'rgba(242,241,236,0.55)'; c.font = '400 26px "Archivo", "Inter", sans-serif';
        c.fillText('Sessions by site, North America', 54, 122);
        c.fillStyle = '#e31937'; c.fillRect(54, 140, 60, 4);
      });
      add(screen, new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: face.tex, color: hdr(0xffffff, 1.1) }), 0, SY + SH / 2, -0.04);
      // the live count, top right
      const cnt = canvasTex(512, 128, () => {});
      const cntMesh = add(screen, new THREE.PlaneGeometry(4.6, 1.15), new THREE.MeshBasicMaterial({ map: cnt.tex, color: hdr(0xffffff, 1.15), transparent: true }), SW / 2 - 2.8, SY + SH - 1.1, -0.02);
      let shown = -1;
      const drawCount = v => {
        if (v === shown) return;
        shown = v;
        const c = cnt.ctx, w = cnt.canvas.width, h = cnt.canvas.height;
        c.clearRect(0, 0, w, h);
        c.textAlign = 'right'; c.textBaseline = 'middle';
        c.fillStyle = '#f2f1ec'; c.font = '800 76px "Archivo", "Inter", sans-serif';
        c.fillText(v.toLocaleString('en-US'), w - 150, h / 2 + 4);
        c.fillStyle = 'rgba(242,241,236,0.55)'; c.font = '400 30px "Archivo", "Inter", sans-serif';
        c.fillText('cars', w - 70, h / 2 + 10);
        cnt.tex.needsUpdate = true;
      };

      const dotGeo = new THREE.CircleGeometry(0.085, 10);
      const dots = new THREE.InstancedMesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), pts.length);
      const m4 = new THREE.Matrix4();
      pts.forEach(([lon, lat], i) => {
        const [x, y] = proj(lon, lat);
        m4.makeTranslation(x, SY + SH / 2 - 0.9 + y, 0.02);
        dots.setMatrixAt(i, m4);
        dots.setColorAt(i, new THREE.Color(0x000000));
      });
      screen.add(dots);
      const seeds = pts.map(() => Math.random() * 6.28);
      const col = new THREE.Color();
      let acc = 0;
      updaters.push((t, dt) => {
        acc += dt;
        if (acc < 1 / 20) return;
        acc = 0;
        // the evening peak sweeps westward: east coast first, then the west
        const peak = -66 - ((REDUCED ? 0.5 : (t / 16) % 1) * 64);
        let total = 0;
        pts.forEach(([lon], i) => {
          const d = (lon - peak) / 9;
          const load = 0.18 + 0.82 * Math.exp(-d * d) + (REDUCED ? 0 : Math.sin(t * 1.7 + seeds[i]) * 0.06);
          total += load;
          // quiet sites are dim red; busy ones run hot to white
          col.setRGB(0.89, 0.1, 0.22).lerp(col.clone().setRGB(1, 0.96, 0.9), Math.max(0, load - 0.4) / 0.6).multiplyScalar(0.2 + load * 2.2);
          dots.setColorAt(i, col);
        });
        dots.instanceColor.needsUpdate = true;
        drawCount(Math.round(total * 61));
      });
    }

    // ── the foothills behind: Palo Alto sits at the edge of the hills ──
    {
      const hills = new THREE.Shape();
      const W = 170, Z = -52;
      hills.moveTo(-W / 2, 0);
      for (let i = 0; i <= 60; i++) {
        const x = -W / 2 + (i / 60) * W;
        hills.lineTo(x, 9 + Math.sin(i * 0.23) * 3.5 + Math.sin(i * 0.61 + 1.3) * 1.6 + Math.sin(i * 1.7) * 0.5);
      }
      hills.lineTo(W / 2, 0);
      add(g, new THREE.ShapeGeometry(hills), new THREE.MeshBasicMaterial({ color: 0x07080c }), 0, -0.1, Z);
      const houses = glow(0xffc27a, 2.2);
      for (let i = 0; i < n(46, 24); i++) {
        const x = -W / 2 + 8 + Math.random() * (W - 16);
        const ix = (x + W / 2) / W * 60;
        const top = 9 + Math.sin(ix * 0.23) * 3.5 + Math.sin(ix * 0.61 + 1.3) * 1.6;
        add(g, new THREE.BoxGeometry(0.35, 0.22, 0.1), houses, x, 0.8 + Math.random() * (top - 2), Z + 0.3);
      }
    }

    // ── traffic in the lot ──
    // A car's trip is a chain of quadratic curves; `rev` legs are driven backwards.
    const FWD = 5.2, REV = 1.7, ENTRY_X = -SITE_W / 2 - 4, EXIT_X = SITE_W / 2 + 4;
    const fleet = Array.from({ length: BAYS * 2 + 3 }, (_, k) => ({ ...car(k), mode: 'off', legs: [], leg: 0, s: 0, soc: 0, target: 0.9, bay: null, yaw: 0 }));
    const V3 = (x, z) => new THREE.Vector3(x, 0.02, z);
    const legLen = l => l.p0.distanceTo(l.p1) + l.p1.distanceTo(l.p2);
    function park(f, b, soc) {
      f.mode = 'pad'; f.bay = b; b.car = f; f.soc = soc; f.target = 0.8 + Math.random() * 0.15;
      f.g.visible = true; f.g.position.set(b.bx, 0.02, b.carZ); f.yaw = b.yaw; f.g.rotation.y = f.yaw;
      f.port.material = f.portMat;
    }
    function arrive(f, b) {
      const az = ZM + b.side * AISLE, turn = V3(b.bx + 4.6, az + b.side * 1.3);
      f.mode = 'drive'; f.bay = b; b.car = f; f.leg = 0; f.s = 0;
      f.legs = [
        { p0: V3(ENTRY_X, az), p1: V3(b.bx + 2.4, az), p2: turn, rev: false },
        { p0: turn, p1: V3(b.bx, az), p2: V3(b.bx, b.carZ), rev: true }
      ];
      f.legs.forEach(l => (l.len = legLen(l)));
      f.g.visible = true; f.g.position.copy(f.legs[0].p0); f.yaw = Math.PI / 2;
      f.port.material = portIdle;
    }
    function leave(f) {
      const b = f.bay, az = ZM + b.side * AISLE;
      f.mode = 'drive'; f.leg = 0; f.s = 0; f.port.material = portIdle;
      f.legs = [
        { p0: V3(b.bx, b.carZ), p1: V3(b.bx, az), p2: V3(b.bx + 4.5, az), rev: false },
        { p0: V3(b.bx + 4.5, az), p1: V3((b.bx + EXIT_X) / 2, az), p2: V3(EXIT_X, az), rev: false, last: true }
      ];
      f.legs.forEach(l => (l.len = legLen(l)));
      b.car = null; f.bay = null;
    }
    // start with most stalls taken
    const order = bays.map((b, i) => i).sort(() => Math.random() - 0.5);
    order.slice(0, Math.round(bays.length * 0.75)).forEach((bi, k) => park(fleet[k], bays[bi], 0.15 + Math.random() * 0.6));

    const tmp = new THREE.Vector3(), vel = new THREE.Vector3();
    const bezAt = (l, s, out) => {
      const u = 1 - s;
      return out.set(0, 0, 0).addScaledVector(l.p0, u * u).addScaledVector(l.p1, 2 * u * s).addScaledVector(l.p2, s * s);
    };
    let nextArrival = 2;
    const arrived = arrival(idx);
    updaters.push((t, dt, current) => {
      // when you pull up, one car finishes and another comes in
      if (arrived(current)) {
        const done = fleet.filter(f => f.mode === 'pad').sort((a, b) => b.soc - a.soc)[0];
        if (done) done.soc = done.target;
        nextArrival = Math.min(nextArrival, 1.2);
      }
      nextArrival -= dt;
      if (nextArrival <= 0) {
        const free = bays.filter(b => !b.car), idle = fleet.find(f => f.mode === 'off');
        if (free.length && idle) arrive(idle, free[Math.floor(Math.random() * free.length)]);
        nextArrival = 5 + Math.random() * 6;
      }
      for (const f of fleet) {
        if (f.mode === 'pad') {
          f.soc = Math.min(1, f.soc + dt * 0.012);
          const pulse = REDUCED ? 1 : 0.65 + 0.35 * Math.sin(t * 3.2 + f.bay.bx);
          f.portMat.color.setHex(0x22e06b).multiplyScalar(2.6 * pulse);
          if (f.soc >= f.target) leave(f);
          continue;
        }
        if (f.mode !== 'drive') continue;
        const l = f.legs[f.leg];
        tmp.copy(f.g.position);
        f.s = Math.min(1, f.s + dt * (l.rev ? REV : FWD) / l.len);
        const e = l.rev ? f.s * f.s * (3 - 2 * f.s) : f.s;     // ease into the stall
        bezAt(l, e, f.g.position);
        vel.subVectors(f.g.position, tmp);
        if (vel.lengthSq() > 1e-8) {
          const target = Math.atan2(vel.x, vel.z) + (l.rev ? Math.PI : 0);
          let d = target - f.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
          f.yaw += d * Math.min(1, dt * 6);
        }
        f.g.rotation.y = f.yaw;
        if (f.s >= 1) {
          if (f.leg < f.legs.length - 1) { f.leg++; f.s = 0; }
          else if (l.last) { f.mode = 'off'; f.g.visible = false; }
          else park(f, f.bay, 0.1 + Math.random() * 0.2);
        }
      }
      for (const b of bays) {
        const on = !!(b.car && b.car.mode === 'pad');
        b.cable.visible = on;
      }
    });

    stop.piece = g;
  }

  // ── The pits ───────────────────────────────────────────────────────────────
  // Behind the pit wall on the start straight, on the infield past the Bell Tower:
  // a pit lane with its boxes painted in, a row of lit garages under a Purdue-gold
  // fascia, a glazed floor above, tyres stacked at each box, and the timing stand
  // on the pit wall. Built before the park, so the trees keep clear of it.
  {
    const L = curve.getLength();
    const uA = 22 / L, uB = 58 / L, uM = (uA + uB) / 2;
    const A = at(uA, 0), B = at(uB, 0);
    const t = B.clone().sub(A).setY(0).normalize();
    const len = A.clone().setY(0).distanceTo(B.clone().setY(0));
    const mid = at(uM, 0);
    const g = new THREE.Group();
    g.position.set(mid.x, mid.y, mid.z);
    g.rotation.y = Math.atan2(t.x, t.z);     // local z runs down the straight; -x is the infield
    scene.add(g);
    const LANE0 = RUNOFF + 0.4, LANE_W = 6, GAR0 = LANE0 + LANE_W, GAR_D = 9, GAR_H = 6.6;
    const BAYS = 6, BAY = len / BAYS;

    // the lane, with the fast lane line, the boxes and the speed limit painted on
    const laneTex = canvasTex(256, Math.round(256 * len / LANE_W), (c, w, h) => {
      const pxm = w / LANE_W;
      c.fillStyle = '#2a2b2f'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.06})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      c.fillStyle = '#d8d8d2'; c.fillRect(2.6 * pxm, 0, 0.14 * pxm, h);              // fast lane | working lane
      c.strokeStyle = '#CFB991'; c.lineWidth = 0.12 * pxm;
      for (let b = 0; b < BAYS; b++) {                                              // each team's box
        const y0 = (b + 0.2) * BAY * pxm, y1 = (b + 0.8) * BAY * pxm;
        c.strokeRect(3.0 * pxm, y0, 2.6 * pxm, y1 - y0);
      }
      c.save();
      c.translate(1.3 * pxm, h - 3 * pxm); c.rotate(-Math.PI / 2);
      c.fillStyle = 'rgba(216,216,210,0.85)';
      c.font = `800 ${1.4 * pxm}px "Archivo", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('60', 0, 0);
      c.restore();
    });
    const lane = add(g, new THREE.PlaneGeometry(LANE_W, len), std(0xffffff, { map: laneTex.tex, roughness: 0.75 }), -(LANE0 + LANE_W / 2), -0.005, 0);
    lane.rotation.x = -Math.PI / 2;
    lane.rotation.z = Math.PI;          // the painted line sits on the wall side
    lane.receiveShadow = !MOBILE;

    // the building
    const shell = std(0x24262d, { roughness: 0.8 });
    add(g, new THREE.BoxGeometry(GAR_D, GAR_H, len + 0.6), shell, -(GAR0 + GAR_D / 2), GAR_H / 2 - 0.2, 0).receiveShadow = !MOBILE;
    // the ends: concrete panels, the gold band and the glazed floor carried round the
    // corner, and a lit stair core, so the end facing the start line reads as a building
    const endTex = canvasTex(512, 376, (c, w, h) => {
      const pxm = w / GAR_D, y = m => h - (m + 0.2) * pxm;     // metres above the lane to canvas rows
      c.fillStyle = '#3b3d44'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,0.25)';
      for (let x = 0; x < w; x += pxm * 1.5) c.fillRect(x, 0, 2, h);           // panel joints
      for (let m = 0; m < 7; m += 1.2) c.fillRect(0, y(m), w, 2);
      c.fillStyle = '#CFB991'; c.fillRect(0, y(4.2), w, 0.7 * pxm);            // the fascia, round the corner
      const gr = c.createLinearGradient(0, y(6.2), 0, y(4.4));
      gr.addColorStop(0, '#ffe2b8'); gr.addColorStop(1, '#b98a5c');
      for (let i = 0; i < 6; i++) { c.fillStyle = gr; c.fillRect(i * w / 6 + 4, y(6.2), w / 6 - 8, 1.5 * pxm); }
      // the stair core on the lane side: a tall lit slot with landings
      const sx = w - 2.2 * pxm;
      const g2 = c.createLinearGradient(sx, 0, w, 0);
      g2.addColorStop(0, '#d9dde6'); g2.addColorStop(1, '#a7adb9');
      c.fillStyle = g2; c.fillRect(sx, y(3.4), 1.6 * pxm, 3.2 * pxm);
      c.fillStyle = '#2a2c33';
      for (let m = 0.4; m < 3.4; m += 0.8) c.fillRect(sx, y(m), 1.6 * pxm, 3);
      // a door and a pit lane sign at ground level
      c.fillStyle = '#16171c'; c.fillRect(1.2 * pxm, y(2.2), 1.1 * pxm, 2.2 * pxm);
      c.fillStyle = '#e9e6df'; c.font = `700 ${0.42 * pxm}px "Archivo", sans-serif`; c.textBaseline = 'middle';
      c.fillText('Pit lane', 2.8 * pxm, y(2.9));
    });
    const endMat = new THREE.MeshStandardMaterial({
      map: endTex.tex, roughness: 0.8, emissiveMap: endTex.tex, emissive: 0xffffff, emissiveIntensity: 0.35
    });
    for (const sgn of [-1, 1]) {
      const end = add(g, new THREE.PlaneGeometry(GAR_D, GAR_H), endMat, -(GAR0 + GAR_D / 2), GAR_H / 2 - 0.2, sgn * (len / 2 + 0.31));
      end.rotation.y = sgn > 0 ? 0 : Math.PI;
      if (sgn > 0) end.scale.x = -1;     // keep the stair core on the lane side at both ends
    }
    // roof slab reaching out over the lane, lit along its edge
    add(g, new THREE.BoxGeometry(GAR_D + 2.4, 0.35, len + 1.2), std(0x0e0f13), -(GAR0 + GAR_D / 2 - 1.2), GAR_H - 0.05, 0).castShadow = !MOBILE;
    add(g, new THREE.BoxGeometry(0.08, 0.08, len + 1.2), glow(0xf4f7ff, 2.4), -(GAR0 - 2.4 + 0.05), GAR_H - 0.25, 0);
    // the glazed floor above: lit, with mullions
    const glass = canvasTex(1024, 128, (c, w, h) => {
      c.fillStyle = '#0a0b0e'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        const x = i * (w / 40);
        const lit = Math.random() < 0.7;
        const gr = c.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, lit ? '#ffe2b8' : '#20232b'); gr.addColorStop(1, lit ? '#b98a5c' : '#101218');
        c.fillStyle = gr; c.fillRect(x + 3, 6, w / 40 - 6, h - 12);
      }
    });
    const upper = add(g, new THREE.PlaneGeometry(len, 1.5), new THREE.MeshBasicMaterial({ map: glass.tex, color: hdr(0xffffff, 0.9) }), -GAR0 + 0.02, 4.9, 0);
    upper.rotation.y = Math.PI / 2;
    // the gold fascia over the garage doors, with the box numbers
    const fascia = canvasTex(2048, 96, (c, w, h) => {
      c.fillStyle = '#CFB991'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#121212'; c.font = '800 56px "Archivo", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let b = 0; b < BAYS; b++) c.fillText(String(b + 1), (b + 0.5) * (w / BAYS), h / 2 + 3);
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, h - 6, w, 6);
    });
    const fas = add(g, new THREE.PlaneGeometry(len, 0.7), std(0xffffff, { map: fascia.tex, roughness: 0.5, emissive: 0xCFB991, emissiveIntensity: 0.25 }), -GAR0 + 0.03, 3.85, 0);
    fas.rotation.y = Math.PI / 2;
    // the garages: an open door into a lit bay, a car under covers, tool trolleys and screens
    const bayTex = canvasTex(512, 320, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#f2efe8'); gr.addColorStop(0.55, '#cfcac0'); gr.addColorStop(1, '#8a857c');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,0.12)';
      for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 3, h * 0.6);            // wall panels
      c.fillStyle = '#e8e4da'; c.fillRect(0, 10, w, 10);                         // strip lights
      c.fillStyle = '#26272b'; c.fillRect(30, h * 0.42, 90, h * 0.4);            // tool trolley
      c.fillStyle = '#c4182a'; c.fillRect(30, h * 0.42, 90, 10);
      c.fillStyle = '#0d0e12'; c.fillRect(w - 140, h * 0.25, 100, 60);           // screens
      c.fillStyle = '#3aa86a'; c.fillRect(w - 132, h * 0.25 + 10, 84, 6);
      c.fillStyle = '#CFB991'; c.fillRect(w - 132, h * 0.25 + 22, 60, 6);
      c.fillStyle = '#1a1b20';                                                   // car under covers
      c.beginPath(); c.moveTo(140, h - 18); c.quadraticCurveTo(160, h - 90, 250, h - 100);
      c.quadraticCurveTo(340, h - 104, 380, h - 70); c.lineTo(400, h - 18); c.closePath(); c.fill();
      c.fillStyle = '#0a0a0c'; c.fillRect(0, h - 18, w, 18);
    });
    const bayMat = new THREE.MeshBasicMaterial({ map: bayTex.tex, color: hdr(0xffffff, 1.05) });
    const doorFrame = std(0x0c0d10);
    for (let b = 0; b < BAYS; b++) {
      const z = -len / 2 + (b + 0.5) * BAY;
      const bay = add(g, new THREE.PlaneGeometry(BAY - 1.2, 3.3), bayMat, -GAR0 + 0.02, 1.45, z);
      bay.rotation.y = Math.PI / 2;
      add(g, new THREE.BoxGeometry(0.25, 3.5, 0.5), doorFrame, -GAR0 + 0.1, 1.55, z - BAY / 2);
    }
    // light spilling out of the bays onto the lane
    const spillTex = canvasTex(64, 64, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, 'rgba(255,248,235,0.75)'); gr.addColorStop(1, 'rgba(255,248,235,0)');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    });
    const spill = add(g, new THREE.PlaneGeometry(4.5, len - 1), new THREE.MeshBasicMaterial({ map: spillTex.tex, color: hdr(0xffffff, 0.35), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), -GAR0 + 2.25, 0.02, 0);
    spill.rotation.x = -Math.PI / 2;

    // tyres stacked at every box: four high, two stacks, a coloured band on each set
    const per = 2 * 4, tyres = new THREE.InstancedMesh(new THREE.TorusGeometry(0.3, 0.13, 8, 18).rotateX(Math.PI / 2), std(0xffffff, { roughness: 0.9 }), BAYS * per);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), tc = new THREE.Color();
    const bands = [0xc4182a, 0xffd21f, 0xe6e6e0];
    let ti = 0;
    for (let b = 0; b < BAYS; b++) {
      const z = -len / 2 + (b + 0.5) * BAY;
      for (let k = 0; k < 2; k++) for (let h = 0; h < 4; h++) {
        tyres.setMatrixAt(ti, m4.compose(v.set(-GAR0 + 0.9, 0.13 + h * 0.27, z - BAY / 2 + 0.9 + k * 0.75), q, one));
        tyres.setColorAt(ti++, h === 3 ? tc.setHex(bands[(b + k) % 3]).multiplyScalar(0.35) : tc.setRGB(0.05, 0.05, 0.055));
      }
    }
    tyres.castShadow = !MOBILE;
    g.add(tyres);

    // the timing stand on the pit wall: a short canopy over the wall with screens facing the track
    const standLen = 9;
    add(g, new THREE.BoxGeometry(2.2, 0.15, standLen), std(0x101116), -(RUNOFF + 0.2), 3.0, len / 2 - 8);
    for (const dz of [-standLen / 2 + 0.3, standLen / 2 - 0.3]) add(g, new THREE.BoxGeometry(0.12, 3, 0.12), std(0x2a2c31, { metalness: 0.6 }), -(RUNOFF + 1.1), 1.5, len / 2 - 8 + dz);
    const timing = canvasTex(512, 256, (c, w, h) => {
      c.fillStyle = '#07080b'; c.fillRect(0, 0, w, h);
      c.font = '600 30px "Fira Code", monospace'; c.textBaseline = 'middle';
      [['S1', '#ff2d3d', 0.82], ['S2', '#2f7bff', 0.64], ['S3', '#ffd21f', 0.73]].forEach(([n, col, f], i) => {
        const y = 52 + i * 70;
        c.fillStyle = '#9a9aa2'; c.fillText(n, 24, y);
        c.fillStyle = '#1b1c22'; c.fillRect(90, y - 14, 390, 28);
        c.fillStyle = col; c.fillRect(90, y - 14, 390 * f, 28);
      });
    });
    const scrMat = new THREE.MeshBasicMaterial({ map: timing.tex, color: hdr(0xffffff, 1.3) });
    for (let k = 0; k < 3; k++) {
      const s = add(g, new THREE.PlaneGeometry(1.5, 0.75), scrMat, -(RUNOFF + 0.55), 2.35, len / 2 - 8 - 2.6 + k * 2.6);
      s.rotation.y = Math.PI / 2 + 0.0;
      add(g, new THREE.BoxGeometry(0.08, 0.82, 1.58), std(0x0b0c0f), -(RUNOFF + 0.6), 2.35, len / 2 - 8 - 2.6 + k * 2.6);
    }

    // keep the park and everything else clear of it
    for (let k = 0; k <= 3; k++) {
      const u = uA + (uB - uA) * (k / 3);
      const p = at(u, GAR0 - 2);
      occupied.push({ x: p.x, z: p.z, r: 10 });
    }
  }

  // ── The start straight's paint: the circuit's name, in gold, past the line ──
  {
    const L = curve.getLength();
    const u = 17 / L;
    const t = curve.getTangentAt(u);
    const name = canvasTex(1024, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = '#CFB991';
      c.font = 'italic 800 190px "Archivo", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('Khoi Mai', w / 2, h / 2 + 8);
      // worn: rubbed through where the tyres run
      c.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.5})`; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.5), new THREE.MeshStandardMaterial({
      map: name.tex, transparent: true, depthWrite: false, roughness: 0.55, opacity: 0.8,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2
    }));
    m.position.copy(at(u, 0, 0.018));
    m.rotation.order = 'YXZ';
    m.rotation.y = Math.atan2(t.z, -t.x) + Math.PI;   // reads the right way up from the map
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = !MOBILE;
    scene.add(m);
  }

  // ── The infield park ───────────────────────────────────────────────────────
  // Built last, so it can keep clear of every set piece. Lawn fills the inside of
  // the loop (the track itself is cut out of it), gravel paths wander from a pond
  // out toward the corners, lamps line the paths, and low trees cluster in the
  // open ground. Trees stay short and well back from the pieces so they never
  // block a corner's camera. Everything repeated is one instanced batch.
  const park = (() => {
    const poly = samples.map(p => [p.x, p.z]);
    const inside = (x, z) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, zi] = poly[i], [xj, zj] = poly[j];
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
      }
      return c;
    };
    const clearOfPieces = (x, z, margin) => occupied.every(o => Math.hypot(o.x - x, o.z - z) > o.r + margin);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of poly) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
    const PAD = 6;
    minX -= PAD; maxX += PAD; minZ -= PAD; maxZ += PAD;
    const SX = maxX - minX, SZ = maxZ - minZ;

    // the pond: the most open spot in the infield
    let pond = null;
    for (let x = minX; x < maxX; x += 4) for (let z = minZ; z < maxZ; z += 4) {
      if (!inside(x, z)) continue;
      const room = Math.min(clearance(x, z) - RUNOFF - 8, ...occupied.map(o => Math.hypot(o.x - x, o.z - z) - o.r - 6));
      if (!pond || room > pond.room) pond = { x, z, room };
    }
    const POND_R = pond && pond.room > 8 ? Math.min(16, pond.room * 0.55) : 0;

    // paths: from the pond's edge out toward the corners of the infield, and a ring round the pond
    const paths = [];
    if (POND_R) {
      const ring = [];
      for (let k = 0; k <= 48; k++) {
        const a = (k / 48) * Math.PI * 2;
        ring.push([pond.x + Math.cos(a) * (POND_R + 3), pond.z + Math.sin(a) * (POND_R + 3) * 0.8]);
      }
      paths.push(ring);
      const spokes = 5;
      for (let k = 0; k < spokes; k++) {
        const a = (k / spokes) * Math.PI * 2 + 0.4;
        const pts = [];
        let x = pond.x + Math.cos(a) * (POND_R + 3), z = pond.z + Math.sin(a) * (POND_R + 3) * 0.8;
        let dir = a;
        for (let step = 0; step < 60; step++) {
          pts.push([x, z]);
          dir += Math.sin(step * 0.35 + k) * 0.08;               // a gentle wander
          const nx = x + Math.cos(dir) * 2.5, nz = z + Math.sin(dir) * 2.5;
          if (!inside(nx, nz) || clearance(nx, nz) < RUNOFF + 9 || !clearOfPieces(nx, nz, 4)) break;
          x = nx; z = nz;
        }
        if (pts.length > 6) paths.push(pts);
      }
    }
    const nearPath = (x, z, d) => paths.some(pts => pts.some(([px, pz]) => Math.abs(px - x) < d && Math.abs(pz - z) < d && Math.hypot(px - x, pz - z) < d));

    // the lawn, with the track and its run-off carved out and the paths drawn in
    const W = 1024, H = Math.round(1024 * SZ / SX);
    const toC = (x, z) => [((x - minX) / SX) * W, ((z - minZ) / SZ) * H];
    const pxPerM = W / SX;
    const lawn = canvasTex(W, H, (c) => {
      c.clearRect(0, 0, W, H);
      c.beginPath();
      poly.forEach(([x, z], i) => { const [cx, cz] = toC(x, z); i ? c.lineTo(cx, cz) : c.moveTo(cx, cz); });
      c.closePath();
      c.fillStyle = '#0e1a10';
      c.fill();
      // mowing stripes and texture
      c.save(); c.clip();
      for (let y = 0; y < H; y += 14) { c.fillStyle = (y / 14) % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)'; c.fillRect(0, y, W, 14); }
      for (let i = 0; i < 14000; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '120,160,100'},${Math.random() * 0.08})`; c.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.strokeStyle = '#3a3630'; c.lineWidth = 2.4 * pxPerM;
      for (const pts of paths) {
        c.beginPath();
        pts.forEach(([x, z], i) => { const [cx, cz] = toC(x, z); i ? c.lineTo(cx, cz) : c.moveTo(cx, cz); });
        c.stroke();
      }
      c.restore();
      // the track and its run-off are not lawn
      c.globalCompositeOperation = 'destination-out';
      c.lineWidth = (RUNOFF + 2.5) * 2 * pxPerM;
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath();
      poly.forEach(([x, z], i) => { const [cx, cz] = toC(x, z); i ? c.lineTo(cx, cz) : c.moveTo(cx, cz); });
      c.closePath();
      c.stroke();
      c.globalCompositeOperation = 'source-over';
    });
    const lawnMesh = add(scene, new THREE.PlaneGeometry(SX, SZ), std(0xffffff, { map: lawn.tex, alphaTest: 0.5, roughness: 0.95 }),
      minX + SX / 2, GROUND_Y + 0.03, minZ + SZ / 2);
    lawnMesh.rotation.x = -Math.PI / 2;

    // the pond: still, dark water that mirrors the city (its reflections arrive with the track's)
    let pondMat = null;
    if (POND_R) {
      pondMat = std(0x0a1a1e, { roughness: 0.05, metalness: 0.85 });
      const water = add(scene, new THREE.CircleGeometry(POND_R, 64), pondMat, pond.x, GROUND_Y + 0.06, pond.z);
      water.rotation.x = -Math.PI / 2; water.scale.set(1, 0.8, 1);
      const edge = add(scene, new THREE.RingGeometry(POND_R, POND_R + 0.8, 64), std(0x2a2824, { roughness: 0.8 }), pond.x, GROUND_Y + 0.07, pond.z);
      edge.rotation.x = -Math.PI / 2; edge.scale.set(1, 0.8, 1);
    }

    // lamps along the paths
    const lamps = [];
    for (const pts of paths) {
      let acc = 0;
      for (let i = 1; i < pts.length; i++) {
        acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (acc < 13) continue;
        acc = 0;
        const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dz) || 1;
        const side = lamps.length % 2 ? 1 : -1;
        lamps.push([pts[i][0] - (dz / l) * 1.9 * side, pts[i][1] + (dx / l) * 1.9 * side]);
      }
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), col = new THREE.Color();
    if (lamps.length) {
      const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.08, 3.2, 6), std(0x18191c, { metalness: 0.6, roughness: 0.4 }), lamps.length);
      const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 10, 8), glow(0xffc98a, 3.2), lamps.length);
      const poolTex = canvasTex(128, 128, (c, w, h) => {
        const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = gr; c.fillRect(0, 0, w, h);
      });
      const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: poolTex.tex, color: hdr(0xffb46a, 0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), lamps.length);
      lamps.forEach(([x, z], i) => {
        posts.setMatrixAt(i, m4.makeTranslation(x, GROUND_Y + 1.6, z));
        heads.setMatrixAt(i, m4.makeTranslation(x, GROUND_Y + 3.3, z));
        pools.setMatrixAt(i, m4.compose(pv.set(x, GROUND_Y + 0.08, z), q.identity(), sv.set(9, 1, 9)));
      });
      scene.add(posts, heads, pools);
    }

    // trees: clustered in the open ground, low, never crowding a piece or the track
    const trees = [];
    const want = n(190, 90);
    const clump = (x, z) => Math.sin(x * 0.06) * Math.cos(z * 0.05) + Math.sin(x * 0.021 + z * 0.033) * 0.8;
    for (let tries = 0; trees.length < want && tries < want * 40; tries++) {
      const x = minX + Math.random() * SX, z = minZ + Math.random() * SZ;
      if (!inside(x, z) || clump(x, z) < -0.35) continue;
      if (clearance(x, z) < RUNOFF + 14 || !clearOfPieces(x, z, 10)) continue;
      if (POND_R && Math.hypot(x - pond.x, (z - pond.z) / 0.8) < POND_R + 4) continue;
      if (nearPath(x, z, 2.6)) continue;
      if (trees.some(t => Math.hypot(t[0] - x, t[1] - z) < 4.2)) continue;
      trees.push([x, z]);
    }
    if (trees.length) {
      const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 1, 6), std(0x231a14, { roughness: 0.9 }), trees.length);
      const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std(0xffffff, { roughness: 0.85 }), trees.length);
      trees.forEach(([x, z], i) => {
        const th = 1.2 + Math.random() * 1.0, r = 1.2 + Math.random() * 1.1, ch = r * (1.1 + Math.random() * 0.5);
        trunks.setMatrixAt(i, m4.compose(pv.set(x, GROUND_Y + th / 2, z), q.identity(), sv.set(1, th, 1)));
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.28);
        crowns.setMatrixAt(i, m4.compose(pv.set(x, GROUND_Y + th + ch * 0.75, z), q, sv.set(r, ch, r * (0.85 + Math.random() * 0.3))));
        crowns.setColorAt(i, col.setHSL(0.26 + Math.random() * 0.1, 0.2 + Math.random() * 0.15, 0.05 + Math.random() * 0.05));
      });
      crowns.castShadow = trunks.castShadow = !MOBILE;
      scene.add(trunks, crowns);
    }
    return { pondMat };
  })();

  const tick = (time, dt, current) => updaters.forEach(fn => fn(time, dt, current));
  tick.wetMats = park.pondMat ? [park.pondMat] : [];   // the pond reflects the city along with the wet track
  return tick;
}
