/* Recorte de la persona: ejecuta en JavaScript puro el modelo Selfie Segmentation (MediaPipe, Apache 2.0). */
const Recorte = (() => {
  const N = 256;
  function decode(m) {
    if (m.f) return m; const b = Uint8Array.from(atob(m.w), c => c.charCodeAt(0)), u = new Uint16Array(b.buffer), f = new Float32Array(u.length);
    for (let i = 0; i < u.length; i++) { const h = u[i], s = h & 0x8000 ? -1 : 1, e = h >> 10 & 31, q = h & 1023; f[i] = e ? s * 2 ** (e - 15) * (1 + q / 1024) : s * 2 ** -14 * q / 1024; }
    m.f = f; return m; }

  function run(m, input) {                   // input: RGB 0..1, 256x256 -> probabilidad de persona
    decode(m); const T = {[m.in]: {d: input, s: [1, N, N, 3]}};
    const get = r => typeof r === 'number' ? T[r] : r.i ? r : {d: m.f.subarray(r.o, r.o + r.n), s: r.s};
    for (const op of m.ops) { const [a, b, c] = op.in.map(get), [, H, W, C] = op.s, o = new Float32Array(H * W * C);
      if (op.t === 'CONV_2D') { const [, h, w, ci] = a.s, [, kh, kw] = b.s, S = op.StrideW, py = op.Padding ? 0 : Math.max(0, (H - 1) * S + kh - h) >> 1, px = op.Padding ? 0 : Math.max(0, (W - 1) * S + kw - w) >> 1;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const at = (y * W + x) * C; for (let k = 0; k < C; k++) { let v = c.d[k];
          for (let j = 0; j < kh; j++) { const yy = y * S + j - py; if (yy < 0 || yy >= h) continue; for (let i = 0; i < kw; i++) { const xx = x * S + i - px; if (xx < 0 || xx >= w) continue;
            let p = (yy * w + xx) * ci, q = ((k * kh + j) * kw + i) * ci; for (let z = 0; z < ci; z++) v += a.d[p++] * b.d[q++]; } } o[at + k] = v; } } }
      else if (op.t === 'DEPTHWISE_CONV_2D') { const [, h, w] = a.s, [, kh, kw] = b.s, S = op.StrideW, py = Math.max(0, (H - 1) * S + kh - h) >> 1, px = Math.max(0, (W - 1) * S + kw - w) >> 1;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const at = (y * W + x) * C; for (let k = 0; k < C; k++) o[at + k] = c.d[k];
          for (let j = 0; j < kh; j++) { const yy = y * S + j - py; if (yy < 0 || yy >= h) continue; for (let i = 0; i < kw; i++) { const xx = x * S + i - px; if (xx < 0 || xx >= w) continue;
            const p = (yy * w + xx) * C, q = (j * kw + i) * C; for (let k = 0; k < C; k++) o[at + k] += a.d[p + k] * b.d[q + k]; } } } }
      else if (op.t === 'RELU') for (let i = 0; i < o.length; i++) o[i] = a.d[i] > 0 ? a.d[i] : 0;
      else if (op.t === 'HARD_SWISH') for (let i = 0; i < o.length; i++) { const v = a.d[i]; o[i] = v * Math.min(6, Math.max(0, v + 3)) / 6; }
      else if (op.t === 'LOGISTIC') for (let i = 0; i < o.length; i++) o[i] = 1 / (1 + Math.exp(-a.d[i]));
      else if (op.t === 'ADD') { const p = a.d.length >= b.d.length ? a : b, q = p === a ? b : a; for (let i = 0; i < o.length; i++) o[i] = p.d[i] + q.d[i % q.d.length]; }
      else if (op.t === 'MUL') { const p = a.d.length >= b.d.length ? a : b, q = p === a ? b : a; for (let i = 0; i < o.length; i++) o[i] = p.d[i] * q.d[i % q.d.length]; }
      else if (op.t === 'AVERAGE_POOL_2D') { const n = a.d.length / C; for (let i = 0; i < a.d.length; i++) o[i % C] += a.d[i]; for (let k = 0; k < C; k++) o[k] /= n; }
      else if (op.t === 'RESIZE_BILINEAR') { const [, h, w] = a.s;
        for (let y = 0; y < H; y++) { const fy = Math.max(0, (y + .5) * h / H - .5), y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), ty = fy - y0;
          for (let x = 0; x < W; x++) { const fx = Math.max(0, (x + .5) * w / W - .5), x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), tx = fx - x0;
            for (let k = 0; k < C; k++) o[(y * W + x) * C + k] = (a.d[(y0 * w + x0) * C + k] * (1 - tx) + a.d[(y0 * w + x1) * C + k] * tx) * (1 - ty) + (a.d[(y1 * w + x0) * C + k] * (1 - tx) + a.d[(y1 * w + x1) * C + k] * tx) * ty; } } }
      else { const [, h, w, ci] = a.s;         // convolución traspuesta 2x2, paso 2
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) for (let k = 0; k < C; k++) { let v = c.d[k]; const p = (y * w + x) * ci, q = ((k * 2 + j) * 2 + i) * ci;
          for (let z = 0; z < ci; z++) v += a.d[p + z] * b.d[q + z]; o[((y * 2 + j) * W + x * 2 + i) * C + k] = v; } }
      T[op.out] = {d: o, s: op.s};
    }
    return T[m.out].d;
  }

  // ajusta el borde de la máscara a los bordes de la foto (filtro guiado)
  function box(a, w, h, r) { const t = new Float32Array(w * h), o = new Float32Array(w * h);
    for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let x = 0; x < r; x++) if (x < w) { s += a[y * w + x]; n++; } for (let x = 0; x < w; x++) { if (x + r < w) { s += a[y * w + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[y * w + x - r - 1]; n--; } t[y * w + x] = s / n; } }
    for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = 0; y < r; y++) if (y < h) { s += t[y * w + x]; n++; } for (let y = 0; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; n--; } o[y * w + x] = s / n; } }
    return o; }
  function refine(gray, p, w, h) { const r = Math.max(2, Math.round(Math.max(w, h) / 110)), B = a => box(a, w, h, r), mul = (a, b) => a.map((v, i) => v * b[i]);
    const mI = B(gray), mp = B(p), cII = B(mul(gray, gray)), cIp = B(mul(gray, p)), a = new Float32Array(w * h), b = new Float32Array(w * h);
    for (let i = 0; i < a.length; i++) { a[i] = (cIp[i] - mI[i] * mp[i]) / (cII[i] - mI[i] * mI[i] + 2e-3); b[i] = mp[i] - a[i] * mI[i]; }
    const A = B(a), Q = B(b); return p.map((_, i) => { const v = Math.min(1, Math.max(0, (A[i] * gray[i] + Q[i] - .38) / .4)); return v * v * (3 - 2 * v); }); }
  // máximo o mínimo en una ventana (dilatar / erosionar)
  function morph(a, w, h, r, big) { const f = big ? Math.max : Math.min, t = new Float32Array(w * h), o = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = a[y * w + x]; for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) v = f(v, a[y * w + k]); t[y * w + x] = v; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = t[y * w + x]; for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) v = f(v, t[k * w + x]); o[y * w + x] = v; } return o; }
  // Se queda con la figura que contiene el rostro (o la más grande): primero la adelgaza, para soltar lo que cuelga de ella, y tapa huecos chicos
  function keep(p, w, h, seed) { const lab = new Int32Array(w * h), q = new Int32Array(w * h), r = Math.max(2, Math.round(Math.max(w, h) * .016)), thin = morph(p, w, h, r, false); let best = 0, size = 0, n = 0, face = 0;
    const flood = (s, ok, id) => { let a = 0, b = 0; q[b++] = s; lab[s] = id; while (a < b) { const i = q[a++], x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !lab[j] && ok(j)) { lab[j] = id; q[b++] = j; } } return b; };
    for (let i = 0; i < w * h; i++) if (!lab[i] && thin[i] > .5) { const c = flood(i, j => thin[j] > .5, ++n); if (c > size) { size = c; best = n; } }
    if (seed) face = lab[Math.min(h - 1, Math.round(seed.y * h)) * w + Math.min(w - 1, Math.round(seed.x * w))]; if (face) best = face; if (!best) return p;
    const near = box(morph(Float32Array.from(lab, v => v === best ? 1 : 0), w, h, Math.round(r * 1.7), true), w, h, 2), out = p.map((v, i) => v * near[i]);
    lab.fill(0); n = 0; for (let i = 0; i < w * h; i++) if (!lab[i] && out[i] < .5) { const c = flood(i, j => out[j] < .5, ++n); if (c < w * h * .002) for (let k = 0; k < c; k++) out[q[k]] = 1; }
    return out; }
  return {run, refine, keep, N};
})();
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { let model;
  onmessage = e => { const {id, m, inputs} = e.data; model = m || model; postMessage({id, masks: inputs.map(i => Recorte.run(model, i))}); }; }
if (typeof module !== 'undefined') module.exports = Recorte;
