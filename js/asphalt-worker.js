// Builds the asphalt textures (albedo, normal, roughness) off the main thread.
// Started from the page head, so it runs while three.js is still downloading.
// Tileable value noise
function makeNoise(seed = 1) {
  const perm = new Uint8Array(512);
  let x = seed * 9301 + 49297;
  for (let i = 0; i < 256; i++) { x = (x * 9301 + 49297) % 233280; perm[i] = (x / 233280) * 256; }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const sm = t => t * t * (3 - 2 * t);
  return (px, py, period) => {
    const xi = Math.floor(px), yi = Math.floor(py);
    const xf = px - xi, yf = py - yi;
    const h = (a, b) => perm[(perm[((a % period) + period) % period] + (((b % period) + period) % period)) & 255] / 255;
    const v00 = h(xi, yi), v10 = h(xi + 1, yi), v01 = h(xi, yi + 1), v11 = h(xi + 1, yi + 1);
    const sx = sm(xf), sy = sm(yf);
    return (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy;
  };
}


self.onmessage = ({ data: { S } }) => {
    const noise = makeNoise(7);
  const height = new Float32Array(S * S);
  const albedo = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let f = 0, amp = 0.5, tot = 0;
      for (let o = 0; o < 5; o++) {
        const per = 8 << o;
        f += noise((x / S) * per, (y / S) * per, per) * amp;
        tot += amp; amp *= 0.55;
      }
      f /= tot;
      const i = y * S + x;
      height[i] = f * 0.6;
      albedo[i] = 0.17 + (f - 0.5) * 0.12;
    }
  }
  // aggregate: lighter stones and the odd dark bitumen fleck
  const stones = S * S * 0.018;
  for (let k = 0; k < stones; k++) {
    const cx = Math.random() * S, cy = Math.random() * S;
    const r = 0.6 + Math.random() * (Math.random() < 0.1 ? 3 : 1.6);
    const light = Math.random() < 0.82;
    const tone = light ? 0.22 + Math.random() * 0.22 : 0.06;
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
      for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
        const d = Math.hypot(dx, dy);
        if (d > r) continue;
        const xx = ((Math.floor(cx) + dx) % S + S) % S, yy = ((Math.floor(cy) + dy) % S + S) % S;
        const i = yy * S + xx;
        const k2 = 1 - d / r;
        albedo[i] = albedo[i] * (1 - k2 * 0.85) + tone * k2 * 0.85;
        height[i] += (light ? 0.35 : -0.1) * Math.sqrt(k2);
      }
    }
  }
  // a few hairline cracks
  for (let c = 0; c < 6; c++) {
    let x = Math.random() * S, y = Math.random() * S, a = Math.random() * Math.PI * 2;
    for (let s = 0; s < S * 0.25; s++) {
      a += (Math.random() - 0.5) * 0.5;
      x += Math.cos(a); y += Math.sin(a);
      const i = (((y | 0) % S + S) % S) * S + (((x | 0) % S + S) % S);
      albedo[i] *= 0.45; height[i] -= 0.4;
    }
  }

  const make = (fill) => { const d = new Uint8ClampedArray(S * S * 4); fill(d); return d; };
    const map = make(d => {
    for (let i = 0; i < S * S; i++) {
      const v = Math.max(0, Math.min(1, albedo[i])) ** (1 / 2.2) * 255;
      d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v * 1.03; d[i * 4 + 3] = 255;
    }
  });
  const normalMap = make(d => {
    const k = 2.2;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const h = (xx, yy) => height[(((yy % S) + S) % S) * S + (((xx % S) + S) % S)];
      let nx = (h(x - 1, y) - h(x + 1, y)) * k, ny = (h(x, y - 1) - h(x, y + 1)) * k, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      const i = (y * S + x) * 4;
      d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (nz / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
  });
  const roughMap = make(d => {
    for (let i = 0; i < S * S; i++) {
      const v = (0.72 + (height[i] - 0.3) * 0.5) * 255; // stone tops a touch smoother
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.max(0, Math.min(255, v)); d[i * 4 + 3] = 255;
    }
  });
  self.postMessage({ S, map, normalMap, roughMap }, [map.buffer, normalMap.buffer, roughMap.buffer]);
};
