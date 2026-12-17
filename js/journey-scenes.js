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
    let runStart = -100, tick = 0;
    updaters.push((t, dt, current) => {
      if (arrived(current)) runStart = t;
      beacon.visible = Math.sin(t * 2.2) > 0.4;
      const here = current === idx;
      if (t - tick < (here ? 0.07 : 1)) return;
      tick = t;
      drawAll(REDUCED ? 99 : t - runStart, t);
      drawTicker(REDUCED ? 0 : t);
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

  // ── T5 · Uber Freight, Chicago: the Jane Byrne Interchange ───────────────
  // Where the office was: the Old Post Office straddling the Eisenhower, with
  // the interchange's stacked ramps in front. Trucks run every road; gantry
  // signs over the expressway show lane prices that tick, then lock in as a
  // carrier takes the load. The Sears Tower stands behind.
  {
    const idx = 5, stop = stops[idx];
    const g = place(stop.u + ALONG, stop.outer, 20, 18);
    const FONT = '"Archivo", "Inter", system-ui, sans-serif';
    const concrete = std(0x4a4a4e, { roughness: 0.85 });
    add(g, new THREE.BoxGeometry(48, 0.1, 40), std(0x111114, { roughness: 0.9 }), 0, 0.05, -8);

    // ── roads ──
    const roadTex = canvasTex(256, 512, (c, w, h) => {
      c.fillStyle = '#1b1b1f'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#d8d6cc'; c.fillRect(8, 0, 7, h); c.fillRect(w - 15, 0, 7, h);
      c.fillStyle = '#e0b43a'; c.fillRect(w / 2 - 6, 0, 4, h); c.fillRect(w / 2 + 2, 0, 4, h);
      c.fillStyle = 'rgba(216,214,204,0.8)';
      for (const x of [w * 0.27, w * 0.73]) for (let y = 0; y < h; y += 128) c.fillRect(x - 3, y, 6, 60);
    }).tex;
    roadTex.wrapT = THREE.RepeatWrapping;
    const roadMat = std(0xffffff, { map: roadTex, roughness: 0.7 });
    const P = (x, y, z) => new THREE.Vector3(x, y, z);
    const tn = new THREE.Vector3(), sd = new THREE.Vector3(), pt = new THREE.Vector3();
    function road(points, width) {
      const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
      const L = curve.getLength(), segs = Math.max(24, Math.round(L * 1.5));
      const pos = [], uv = [], index = [];
      let lastPier = -99;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        curve.getPointAt(t, pt); curve.getTangentAt(t, tn);
        sd.set(-tn.z, 0, tn.x).normalize();
        pos.push(pt.x + sd.x * width / 2, pt.y, pt.z + sd.z * width / 2, pt.x - sd.x * width / 2, pt.y, pt.z - sd.z * width / 2);
        uv.push(0, t * L / 8, 1, t * L / 8);
        if (i < segs) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        // elevated: a deck edge and a pier every few metres
        if (pt.y > 1.2) {
          if (t * L - lastPier > 6.5) {
            lastPier = t * L;
            add(g, new THREE.CylinderGeometry(0.42, 0.5, pt.y - 0.5, 10), concrete, pt.x, (pt.y - 0.5) / 2, pt.z);
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(index);
      geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo, roadMat));
      // deck slab and parapets for the elevated parts
      const under = geo.clone();
      under.translate(0, -0.55, 0);
      g.add(new THREE.Mesh(under, concrete));
      for (const s of [-1, 1]) {
        const wp = [];
        const wi = [];
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          curve.getPointAt(t, pt); curve.getTangentAt(t, tn);
          sd.set(-tn.z, 0, tn.x).normalize();
          const x = pt.x + sd.x * s * width / 2, z = pt.z + sd.z * s * width / 2;
          const hgt = pt.y > 1.2 ? 0.7 : 0.25;
          wp.push(x, pt.y - 0.55, z, x, pt.y + hgt, z);
          if (i < segs) { const a = i * 2; wi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        }
        const wg = new THREE.BufferGeometry();
        wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
        wg.setIndex(wi);
        wg.computeVertexNormals();
        g.add(new THREE.Mesh(wg, concrete));
      }
      return { curve, L };
    }
    // the Eisenhower, running out through the Post Office toward the track
    const ike = road([P(0, 0.12, -40), P(0, 0.12, -16), P(0, 0.12, 0), P(0, 0.12, 13)], 9);
    // the Kennedy/Dan Ryan, up on the deck across it
    const ryan = road([P(-30, 5.6, 4), P(0, 5.6, 4), P(30, 5.6, 4)], 9);
    // ramps between them, one flying over the rest
    const r1 = road([P(2.6, 0.12, -9), P(4, 1.2, -3), P(7.5, 3.8, 0.6), P(12, 5.4, 2.3), P(18, 5.6, 2.2)], 4.2);
    const r2 = road([P(-18, 5.6, 5.8), P(-11, 5.1, 7), P(-5.5, 3, 9), P(-2.6, 1.1, 10), P(-2.6, 0.12, 13)], 4.2);
    const r3 = road([P(-2.6, 0.12, -11), P(-4, 2.6, -5), P(-8, 7.2, 0), P(-13.5, 9.2, 5), P(-22, 9.4, 10)], 4.2);

    // ── the Old Post Office, the Eisenhower running straight through it ──
    {
      const opo = new THREE.Group();
      opo.position.set(0, 0, -17);
      g.add(opo);
      const lime = new THREE.MeshStandardMaterial({
        color: 0xb9ae98, roughness: 0.75, emissive: 0xffffff, emissiveMap: officeWindows([2, 1], 0.5, 12), emissiveIntensity: 0.5
      });
      const limePlain = std(0xb9ae98, { roughness: 0.75 });
      // wings either side of the expressway, the bridge block over it, the taller centre behind
      for (const s of [-1, 1]) add(opo, new THREE.BoxGeometry(17, 13, 10), lime, s * 14, 6.5, 0);
      add(opo, new THREE.BoxGeometry(11, 6.6, 10), lime, 0, 9.7, 0);
      add(opo, new THREE.BoxGeometry(16, 8, 7), lime, 0, 17, -1.5);
      // tunnel: dark mouth, a lit soffit
      add(opo, new THREE.BoxGeometry(10.8, 0.2, 9.9), std(0x1a1a1c), 0, 6.35, 0);
      add(opo, new THREE.BoxGeometry(9, 0.06, 0.3), glow(0xfff0d0, 2.2), 0, 6.2, 4.6);
      add(opo, new THREE.BoxGeometry(9, 0.06, 0.3), glow(0xfff0d0, 2.2), 0, 6.2, -1);
      // Art Deco piers up the facade, a parapet, and a lit cornice line
      for (let x = -22; x <= 22; x += 1.6) {
        if (Math.abs(x) < 5.6) continue;
        add(opo, new THREE.BoxGeometry(0.32, 12.6, 0.3), limePlain, x, 6.4, 5.1);
      }
      for (let x = -4.8; x <= 4.8; x += 1.6) add(opo, new THREE.BoxGeometry(0.32, 6.2, 0.3), limePlain, x, 9.8, 5.1);
      add(opo, new THREE.BoxGeometry(45, 0.6, 10.6), limePlain, 0, 13.2, 0);
      add(opo, new THREE.BoxGeometry(45, 0.06, 0.12), glow(0xffe2b0, 1.6), 0, 13.55, 5.32);
      // the office floor: one band of windows that stays lit
      const floor = canvasTex(1024, 32, (c, w, h) => {
        c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 16) { c.fillStyle = '#ffd88a'; c.fillRect(x + 3, 6, 10, h - 12); }
      }).tex;
      add(opo, new THREE.PlaneGeometry(15.4, 0.7), new THREE.MeshBasicMaterial({ map: floor, color: hdr(0xffffff, 2.2) }), 14, 9.3, 5.06);
    }

    // ── the Sears Tower behind ──
    {
      const towerMat = new THREE.MeshStandardMaterial({
        color: 0x0b0c10, metalness: 0.5, roughness: 0.35, emissive: 0xffffff, emissiveMap: officeWindows([0.5, 1], 0.6, 14), emissiveIntensity: 0.6
      });
      const H = 64, heights = [[0.6, 0.82, 1], [0.6, 1, 0.82], [0.42, 0.6, 0.6]];
      heights.forEach((row, i) => row.forEach((f, j) => {
        const h = H * f;
        add(g, new THREE.BoxGeometry(3.6, h, 3.6), towerMat, -24 + (j - 1) * 3.6, h / 2, -34 + (i - 1) * 3.6);
        if (f === 1) add(g, new THREE.CylinderGeometry(0.12, 0.16, 11, 6), std(0xdddddd, { metalness: 0.8 }), -24 + (j - 1) * 3.6, h + 5.5, -34 + (i - 1) * 3.6);
      }));
    }

    // ── trucks ──
    const ribs = canvasTex(512, 128, (c, w, h) => {
      c.fillStyle = '#c9ccd2'; c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) { c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(x, 0, 3, h); c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(x + 4, 0, 2, h); }
    }).tex;
    const trailerMat = new THREE.MeshStandardMaterial({ map: ribs, metalness: 0.6, roughness: 0.35 });
    const cabCols = [0x9a1b1b, 0x1a1a1a, 0x1f3f7a, 0xd8d8d8, 0x245a3a];
    const headL = glow(0xffffff, 3.5), tailL = glow(0xff1a1a, 2.5);
    function truck(k) {
      const tr = new THREE.Group();
      const b = new THREE.Group();
      b.scale.setScalar(0.6);
      tr.add(b);
      add(b, new THREE.BoxGeometry(2.3, 2.5, 2.4), std(cabCols[k % cabCols.length], { metalness: 0.5, roughness: 0.4 }), 0, 1.45, 4.7);
      add(b, new THREE.BoxGeometry(2.5, 3, 8.4), trailerMat, 0, 1.9, -0.4);
      for (const s of [-1, 1]) {
        add(b, new THREE.BoxGeometry(0.4, 0.2, 0.05), headL, s * 0.85, 0.75, 5.92);
        add(b, new THREE.BoxGeometry(0.3, 0.2, 0.05), tailL, s * 1.0, 0.75, -4.62);
      }
      g.add(tr);
      return tr;
    }
    const plan = [[ike, 2, 2.2], [ike, -2, 2.2], [ryan, 2, 2.2], [ryan, -2, 2.2], [r1, 1, 0], [r2, 1, 0], [r3, 1, 0]];
    const movers = [];
    plan.forEach(([rd, count, lane], pi) => {
      const k = n(Math.abs(count), 1);
      for (let i = 0; i < k; i++) {
        movers.push({ tr: truck(movers.length), rd, u: (i + pi * 0.37) / k % 1, dir: Math.sign(count), off: lane * Math.sign(count), v: 9 + Math.random() * 4 });
      }
    });

    // ── gantry over the Eisenhower: lane prices ──
    const LANES = [['CHI', 'DAL'], ['CHI', 'ATL'], ['CHI', 'LAX']];
    const gsigns = LANES.map(([a, b], k) => ({ a, b, price: 2.05 + k * 0.3, lock: 0, c: canvasTex(512, 300, () => {}) }));
    function drawSign(sg) {
      const { ctx: c } = sg.c, w = 512, h = 300;
      c.fillStyle = sg.lock > 0 ? '#0f7a44' : '#006b3f'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#f2f1ec'; c.lineWidth = 8; c.strokeRect(12, 12, w - 24, h - 24);
      c.fillStyle = '#f2f1ec'; c.textBaseline = 'middle';
      c.font = `700 62px ${FONT}`;
      c.fillText(`${sg.a} to ${sg.b}`, 40, 78);
      c.font = `800 104px ${FONT}`;
      c.fillText(`$${sg.price.toFixed(2)}`, 40, 178);
      c.font = `600 40px ${FONT}`;
      c.fillText('per mile', 340, 190);
      c.fillStyle = sg.lock > 0 ? '#ffd24a' : 'rgba(242,241,236,0.7)';
      c.font = `700 40px ${FONT}`;
      c.fillText(sg.lock > 0 ? 'Load booked' : 'Taking bids', 40, 252);
      sg.c.tex.needsUpdate = true;
    }
    {
      const gantry = new THREE.Group();
      gantry.position.set(0, 0, 9.6);
      g.add(gantry);
      const steel = std(0x8d9096, { metalness: 0.8, roughness: 0.4 });
      for (const s of [-1, 1]) add(gantry, new THREE.BoxGeometry(0.4, 7.6, 0.4), steel, s * 6.2, 3.8, 0);
      add(gantry, new THREE.BoxGeometry(12.8, 0.5, 0.5), steel, 0, 7.4, 0);
      add(gantry, new THREE.BoxGeometry(12.8, 0.5, 0.5), steel, 0, 5.2, -0.3);
      gsigns.forEach((sg, k) => {
        drawSign(sg);
        add(gantry, new THREE.PlaneGeometry(3.4, 2.0), new THREE.MeshBasicMaterial({ map: sg.c.tex, color: hdr(0xffffff, 1.25) }), (k - 1) * 3.7, 6.3, 0.3);
      });
    }

    const arrived = arrival(idx);
    let tick = 0, nextLock = 3;
    const look = new THREE.Vector3();
    updaters.push((t, dt, current) => {
      movers.forEach(m => {
        m.u = (m.u + m.dir * m.v * dt / m.rd.L + 1) % 1;
        m.rd.curve.getPointAt(m.u, pt);
        m.rd.curve.getTangentAt(m.u, tn);
        sd.set(-tn.z, 0, tn.x).normalize();
        m.tr.position.copy(pt).addScaledVector(sd, -m.off);
        look.copy(m.tr.position).addScaledVector(tn, m.dir);
        m.tr.lookAt(look);
      });
      // every few seconds a carrier takes a load and its price locks; arriving books all three
      if (arrived(current)) gsigns.forEach((sg, k) => { sg.lock = -k * 0.6; });
      gsigns.forEach(sg => {
        if (sg.lock < 0) { sg.lock += dt; if (sg.lock >= 0) sg.lock = 2.6; }
        else if (sg.lock > 0) { sg.lock -= dt; if (sg.lock <= 0) { sg.lock = 0; sg.price = 1.8 + Math.random() * 1.2; } }
      });
      if (t > nextLock) {
        nextLock = t + 3.5 + Math.random() * 3;
        const sg = gsigns[(Math.random() * 3) | 0];
        if (sg.lock === 0) sg.lock = 2.6;
      }
      if (t - tick > 0.25) {
        tick = t;
        gsigns.forEach(sg => {
          if (sg.lock === 0 && !REDUCED) sg.price = Math.max(1.4, sg.price + (Math.random() - 0.5) * 0.06);
          drawSign(sg);
        });
      }
    });
    stop.piece = g;
  }

  // ── T6 · Tesla, Palo Alto: a Cybercab fleet depot ────────────────────────
  // Two-seat robotaxis circulate a loop and pull onto wireless charging pads
  // when they run low, then rejoin when full. The fleet board shows each car's
  // charge and when the model expects it back. El Palo Alto stands behind.
  let teslaAnchor;
  {
    const idx = 6, stop = stops[idx];
    const g = place(stop.u + ALONG, stop.outer, 16, 16);
    const FONT = '"Archivo", "Inter", system-ui, sans-serif';
    const dark = std(0x1a1b20, { roughness: 0.45, metalness: 0.6 });
    const white = std(0xe9eaec, { roughness: 0.28, metalness: 0.15 });
    add(g, new THREE.BoxGeometry(34, 0.12, 20), std(0x16171c, { roughness: 0.3, metalness: 0.1 }), 0, 0.06, -1.5);

    // ── the loop ──
    const loop = new THREE.CatmullRomCurve3([
      [-13, -6.5], [-11, -9], [0, -9.2], [11, -9], [13, -6.5], [13, 3.5], [11, 6], [0, 6.2], [-11, 6], [-13, 3.5]
    ].map(([x, z]) => new THREE.Vector3(x, 0.14, z)), true, 'centripetal');
    const LOOP_L = loop.getLength();
    {
      const lane = canvasTex(128, 256, (c, w, h) => {
        c.fillStyle = '#1e1f24'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#e9eaec'; c.fillRect(6, 0, 5, h); c.fillRect(w - 11, 0, 5, h);
      }).tex;
      lane.wrapT = THREE.RepeatWrapping;
      const pos = [], uv = [], index = [];
      const p = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3();
      const SEG = 160;
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG;
        loop.getPointAt(u % 1, p); loop.getTangentAt(u % 1, t);
        s.set(-t.z, 0, t.x).normalize();
        pos.push(p.x + s.x * 1.7, 0.13, p.z + s.z * 1.7, p.x - s.x * 1.7, 0.13, p.z - s.z * 1.7);
        uv.push(0, u * LOOP_L / 6, 1, u * LOOP_L / 6);
        if (i < SEG) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(index);
      geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo, std(0xffffff, { map: lane, roughness: 0.55 })));
    }

    // ── charging pads under a canopy ──
    const PADS = [-6, -2, 2, 6].flatMap(x => [[x, -3.6], [x, 1.2]]);
    const pads = PADS.map(([x, z]) => {
      const ring = add(g, new THREE.RingGeometry(1.25, 1.36, 4, 1), glow(0x8fe8ff, 1.2, { side: THREE.DoubleSide }), x, 0.15, z);
      ring.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
      ring.scale.set(1, 1.7, 1);
      const field = add(g, new THREE.PlaneGeometry(1.7, 3.6), additive(0x8fe8ff, 1.4, 0), x, 0.16, z);
      field.rotation.x = -Math.PI / 2;
      return { x, z, ring, field, cab: null };
    });
    {
      const roof = new THREE.Group();
      roof.position.set(0, 4.4, -1.2);
      g.add(roof);
      add(roof, new THREE.BoxGeometry(17.5, 0.28, 9.6), dark, 0, 0, 0);
      for (const z of [-2.4, 2.4]) add(roof, new THREE.BoxGeometry(16, 0.05, 0.12), glow(0xffffff, 2.2), 0, -0.17, z);
      for (const x of [-8.4, 8.4]) for (const z of [-4.4, 4.4]) add(g, new THREE.CylinderGeometry(0.12, 0.12, 4.3, 10), white, x, 2.2, z - 1.2);
    }

    // ── the cab: a smooth two-seater, wraparound glass, full-width light bars ──
    const extrude = (pts, depth, bevel) => {
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), {
        depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8
      });
      geo.translate(0, 0, -depth / 2);
      geo.rotateY(-Math.PI / 2);   // nose toward +z
      return geo;
    };
    const bodyGeo = extrude([[-2.0, 0.3], [-2.06, 0.66], [-1.88, 0.92], [-1.2, 1.0], [1.1, 0.98], [1.82, 0.8], [2.06, 0.56], [2.04, 0.3]], 1.6, 0.12);
    const glassGeo = extrude([[-1.7, 0.95], [-1.15, 1.14], [-0.35, 1.38], [0.32, 1.38], [1.05, 0.97]], 1.42, 0.1);
    const paint = std(0xc9b48a, { roughness: 0.2, metalness: 0.75 });
    const glass = std(0x07090d, { roughness: 0.06, metalness: 0.9 });
    const tyre = std(0x0e0e10, { roughness: 0.9 });
    const hub = std(0xb9bcc2, { roughness: 0.3, metalness: 0.8 });
    const front = glow(0xffffff, 3.2), rear = glow(0xff1a1a, 2.4);
    function cab() {
      const c = new THREE.Group();
      add(c, bodyGeo, paint, 0, 0, 0);
      add(c, glassGeo, glass, 0, 0, 0);
      for (const sx of [-0.84, 0.84]) for (const sz of [-1.36, 1.36]) {
        add(c, new THREE.CylinderGeometry(0.36, 0.36, 0.24, 20), tyre, sx, 0.36, sz).rotation.z = Math.PI / 2;
        add(c, new THREE.CylinderGeometry(0.27, 0.27, 0.02, 20), hub, sx * 1.15, 0.36, sz).rotation.z = Math.PI / 2;
      }
      add(c, new THREE.BoxGeometry(1.6, 0.04, 0.04), front, 0, 0.76, 2.14);
      add(c, new THREE.BoxGeometry(1.7, 0.05, 0.04), rear, 0, 0.88, -2.13);
      g.add(c);
      return c;
    }

    // ── the fleet ──
    const COUNT = n(11, 7);
    const DRAIN = 0.035, CHARGE = 0.09;
    const fleet = Array.from({ length: COUNT }, (_, i) => {
      const f = { id: `CC-${String(i + 1).padStart(2, '0')}`, c: cab(), mode: 'loop', u: i / COUNT, soc: 0.3 + ((i * 37) % 60) / 100, pad: null, k: 0,
        a: new THREE.Vector3(), b: new THREE.Vector3(), m: new THREE.Vector3() };
      return f;
    });
    // start with most pads occupied
    fleet.slice(0, Math.min(6, COUNT - 2)).forEach((f, i) => {
      f.mode = 'pad'; f.pad = pads[i]; pads[i].cab = f; f.soc = 0.2 + i * 0.1;
    });
    const tmp = new THREE.Vector3(), tan = new THREE.Vector3(), lookAt = new THREE.Vector3();
    const nearestU = (x, z) => {
      let best = 0, bd = 1e9;
      for (let k = 0; k < 120; k++) { loop.getPointAt(k / 120, tmp); const d = (tmp.x - x) ** 2 + (tmp.z - z) ** 2; if (d < bd) { bd = d; best = k / 120; } }
      return best;
    };
    const bez = (f, k, out) => out.copy(f.a).multiplyScalar((1 - k) ** 2).addScaledVector(f.m, 2 * (1 - k) * k).addScaledVector(f.b, k * k);

    // ── fleet board: charge per car, and when the model expects it back ──
    const board = canvasTex(1024, 576, () => {});
    function drawBoard() {
      const c = board.ctx, w = 1024, h = 576;
      c.fillStyle = '#07080b'; c.fillRect(0, 0, w, h);
      c.font = `700 40px ${FONT}`; c.fillStyle = '#F2F1EC'; c.textBaseline = 'middle';
      c.fillText('Fleet charge', 40, 50);
      c.font = `500 26px ${FONT}`; c.fillStyle = 'rgba(242,241,236,0.55)';
      c.fillText('predicted return to a pad', 620, 52);
      const rows = fleet.map(f => ({ f, eta: f.mode === 'loop' ? Math.max(0, (f.soc - 0.22) / DRAIN) : -1 }))
        .sort((a, b) => (a.eta < 0) - (b.eta < 0) || a.eta - b.eta).slice(0, 8);
      const next = rows.find(r => r.eta >= 0);
      rows.forEach((r, k) => {
        const y = 110 + k * 56, f = r.f, isNext = r === next;
        if (isNext) { c.fillStyle = 'rgba(207,185,145,0.16)'; c.fillRect(24, y - 24, w - 48, 48); }
        c.font = `700 30px ${FONT}`; c.fillStyle = isNext ? '#CFB991' : '#F2F1EC';
        c.fillText(f.id, 40, y);
        c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(190, y - 9, 380, 18);
        c.fillStyle = f.mode === 'pad' || f.mode === 'in' ? '#8fe8ff' : '#F2F1EC';
        c.fillRect(190, y - 9, 380 * f.soc, 18);
        c.font = `600 28px ${FONT}`; c.fillStyle = 'rgba(242,241,236,0.8)';
        c.fillText(`${Math.round(f.soc * 100)}%`, 590, y);
        c.fillStyle = isNext ? '#CFB991' : 'rgba(242,241,236,0.7)';
        c.fillText(r.eta < 0 ? 'charging' : r.eta < 1 ? 'heading in' : `in ${Math.round(r.eta * 2)} min`, 720, y);
      });
      board.tex.needsUpdate = true;
    }
    {
      const sign = new THREE.Group();
      sign.position.set(15, 0, 3.2);
      sign.rotation.y = -0.4;
      g.add(sign);
      for (const s of [-1, 1]) add(sign, new THREE.BoxGeometry(0.22, 4.4, 0.22), dark, s * 4.1, 2.2, 0);
      add(sign, new THREE.BoxGeometry(8.6, 4.85, 0.28), dark, 0, 4.9, -0.05);
      add(sign, new THREE.PlaneGeometry(8.4, 4.72), new THREE.MeshBasicMaterial({ map: board.tex, color: hdr(0xffffff, 1.15) }), 0, 4.9, 0.1);
    }
    drawBoard();

    // ── El Palo Alto: a tall coast redwood, lit from below ──
    {
      const tree = new THREE.Group();
      tree.position.set(-17, 0, -9);
      g.add(tree);
      add(tree, new THREE.CylinderGeometry(0.35, 1.15, 27, 12), std(0x5a2e1e, { roughness: 0.92 }), 0, 13.5, 0);
      const needles = std(0x18301f, { roughness: 0.9, flatShading: true });
      const TIERS = n(16, 10);
      for (let k = 0; k < TIERS; k++) {
        const f = k / (TIERS - 1);
        const r = 3.3 * (1 - f) ** 0.8 + 0.35, y = 10 + f * 19;
        const geo = new THREE.ConeGeometry(r, 2.4 - f * 0.8, 11, 1, true);
        const pos = geo.attributes.position;
        for (let v = 0; v < pos.count; v++) {
          if (pos.getY(v) > 0) continue;
          const j = 0.75 + 0.5 * Math.abs(Math.sin(v * 12.9898 + k * 78.233));
          pos.setX(v, pos.getX(v) * j); pos.setZ(v, pos.getZ(v) * j);
          pos.setY(v, pos.getY(v) - Math.abs(Math.sin(v * 4.1 + k)) * 0.5);
        }
        geo.computeVertexNormals();
        add(tree, geo, needles, Math.sin(k * 2.3) * 0.25, y, Math.cos(k * 1.7) * 0.25).rotation.y = k * 1.3;
      }
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        add(tree, new THREE.BoxGeometry(0.5, 0.1, 0.3), glow(0xfff1d6, 2.4), Math.cos(a) * 2.2, 0.15, Math.sin(a) * 2.2).rotation.y = -a;
      }
    }

    const arrived = arrival(idx);
    let tick = 0;
    updaters.push((t, dt, current) => {
      if (arrived(current)) {
        // arriving: the two lowest cars on the loop are called in at once
        fleet.filter(f => f.mode === 'loop').sort((a, b) => a.soc - b.soc).slice(0, 2).forEach(f => { f.soc = Math.min(f.soc, 0.2); });
      }
      fleet.forEach(f => {
        if (f.mode === 'loop') {
          f.u = (f.u + 5.5 * dt / LOOP_L) % 1;
          f.soc = Math.max(0.05, f.soc - DRAIN * dt);
          loop.getPointAt(f.u, tmp); loop.getTangentAt(f.u, tan);
          f.c.position.copy(tmp);
          f.c.lookAt(lookAt.copy(tmp).add(tan));
          if (f.soc < 0.22) {
            const free = pads.filter(p => !p.cab).sort((a, b) => ((a.x - tmp.x) ** 2 + (a.z - tmp.z) ** 2) - ((b.x - tmp.x) ** 2 + (b.z - tmp.z) ** 2))[0];
            if (free) {
              free.cab = f; f.pad = free; f.mode = 'in'; f.k = 0;
              f.a.copy(tmp); f.b.set(free.x, 0.14, free.z); f.m.set(free.x, 0.14, free.z - 4.5);
            }
          }
        } else if (f.mode === 'in' || f.mode === 'out') {
          f.k = Math.min(1, f.k + dt / 2.6);
          const k = f.k * f.k * (3 - 2 * f.k);
          bez(f, k, tmp);
          bez(f, Math.min(1, k + 0.02), lookAt);
          if (lookAt.distanceToSquared(tmp) > 1e-6) f.c.lookAt(lookAt);
          f.c.position.copy(tmp);
          if (f.k >= 1) {
            if (f.mode === 'in') f.mode = 'pad';
            else { f.mode = 'loop'; f.u = nearestU(f.b.x, f.b.z); f.pad.cab = null; f.pad = null; }
          }
        } else {
          f.soc = Math.min(1, f.soc + CHARGE * dt);
          f.c.position.set(f.pad.x, 0.14, f.pad.z);
          f.c.rotation.set(0, 0, 0);
          if (f.soc >= 0.96) {
            f.mode = 'out'; f.k = 0;
            const u = nearestU(f.pad.x, f.pad.z + 6);
            f.a.set(f.pad.x, 0.14, f.pad.z); loop.getPointAt(u, f.b); f.m.set(f.pad.x, 0.14, f.pad.z + 4);
          }
        }
      });
      pads.forEach(p => {
        const on = p.cab && p.cab.mode === 'pad';
        p.field.material.opacity += ((on ? 0.22 + 0.08 * Math.sin(t * 4 + p.x) : 0) - p.field.material.opacity) * Math.min(1, dt * 4);
        p.ring.material.color.setHex(0x8fe8ff).multiplyScalar(on ? 2.4 : 0.8);
      });
      if (t - tick > (current === idx ? 0.25 : 1)) { tick = t; drawBoard(); }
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
    const kTmp = new THREE.Vector3();
    updaters.push(t => {
      for (let i = 0; i < K; i++) {
        const p = arc.getPoint((t * 0.06 + i / K) % 1, kTmp);
        kPos[i * 3] = p.x; kPos[i * 3 + 1] = p.y; kPos[i * 3 + 2] = p.z;
      }
      kGeo.attributes.position.needsUpdate = true;
    });
  }

  return (time, dt, current) => updaters.forEach(fn => fn(time, dt, current));
}
