/* Rostro en clave: motor imagen -> notación.
   Unidad: 1 = un espacio de pentagrama. y crece hacia abajo; y=0 es la línea superior de cada pentagrama.
   Cada columna vale una corchea; cada pentagrama es una mano. */
const Engine = (() => {
  const PITCH = 7.4;              // distancia entre pentagramas
  const YS = Array.from({length: 12}, (_, i) => -0.5 + i * 0.5);  // alturas usables: Sol5..Do4 / Si3..Mi2
  const BEAM = -1.6, BEAMH = 0.5, STEM = 0.12, LINE = 0.11, HEADW = 1.18, AREA = 0.93;
  const R = 3;                    // muestras por espacio en el campo de densidad

  // Formaciones: claves de cada sistema y, en cuerdas, afinación (MIDI) y límites de la mano izquierda.
  // frame: semitonos que abarca la mano; top: posición más alta; bow: el arco sólo toca cuerdas vecinas.
  const VN = {open: [55, 62, 69, 76], frame: 5, top: 14, bow: 1}, VA = {open: [48, 55, 62, 69], frame: 5, top: 10, bow: 1},
    VC = {open: [36, 43, 50, 57], frame: 4, top: 10, bow: 1}, GT = {open: [40, 45, 50, 55, 59, 64], frame: 3, top: 12};
  const GROUPS = {keys: {clefs: ['g', 'f']}, violins: {clefs: ['g', 'g'], strings: [VN, VN], trem: 1},
    guitars: {clefs: ['g8b', 'g8b'], strings: [GT, GT]}, quartet: {clefs: ['g', 'g', 'c', 'f'], strings: [VN, VN, VA, VC], trem: 1},
    // secciones de orquesta: n = notas simultáneas (una por atril o divisi), lo..hi = registro real en MIDI
    symphony: {clefs: ['g', 'g', 'g', 'g', 'f', 'g', 'c', 'f'], families: [[0, 1], [2, 4], [5, 7]], strings: [{n: 4, lo: 60, hi: 84}, {n: 4, lo: 52, hi: 84}, {n: 4, lo: 41, hi: 77},
      {n: 4, lo: 54, hi: 82}, {n: 4, lo: 36, hi: 70}, {n: 5, lo: 55, hi: 88}, {n: 5, lo: 48, hi: 81}, {n: 5, lo: 36, hi: 69}]}};
  const CLEF = {g: {dia: 39, y: 3, key: 0}, g8b: {dia: 32, y: 3, key: 0}, c: {dia: 33, y: 2, key: .5}, f: {dia: 27, y: 1, key: 1}};
  const clefOf = (L, s) => L.clefs[s % L.group], isBass = (L, s) => s % L.group === L.group - 1, sysOf = (L, s) => Math.floor(s / L.group);

  // ¿hay una digitación para este acorde? midi de grave a agudo, cada nota en una cuerda distinta
  function fingering(midi, I) {
    if (!I.open) return midi.length <= I.n && midi[0] >= I.lo && midi[midi.length - 1] <= I.hi;
    const go = (i, str, used) => { if (i === midi.length) { const st = used.filter(f => f > 0); return st.length <= 4 && (!st.length || Math.max(...st) - Math.min(...st) <= I.frame); }
      for (let k = str; k < I.open.length; k++) { if (I.bow && i && k !== str) break; const f = midi[i] - I.open[k]; if (f >= 0 && f <= I.top && go(i + 1, k + 1, [...used, f])) return true; } return false; };
    return go(0, 0, []);
  }

  function layout(o) {
    const G = GROUPS[o.kind || 'keys'], S = o.staves, M = 6, HEAD = 15, FOOT = 6;
    const nk = Math.abs(o.fifths);
    const left = 2 + 3.2 + nk * 1.0 + 2.2;     // llave + clave + armadura + compás
    const pageH = M + HEAD + S * PITCH + FOOT, pageW = pageH / Math.SQRT2;
    const avail = pageW - 2 * M - left;
    const bars = Math.max(2, Math.round(avail / (8 * (o.pitch || 1.24) + 0.7))), barW = avail / bars, cp = (barW - 0.7) / 8;
    const x0 = M + left, y0 = M + HEAD + 1.8;
    const cols = bars * 8, cx = new Float32Array(cols);
    for (let c = 0; c < cols; c++) cx[c] = x0 + Math.floor(c / 8) * barW + 0.42 + (c % 8 + 0.5) * cp;
    return {kind: o.kind || 'keys', clefs: G.clefs, group: G.clefs.length, nsys: S / G.clefs.length, narrow: !!o.narrow, S, M, left, pageW, pageH, bars, barW, cp, x0, y0, cols, cx, nk,
      W: avail, H: S * PITCH, top: y0 - 2.1, staffY: s => y0 + s * PITCH};
  }

  // ---------- imagen ----------
  function blur(src, w, h, sigma) {     // 3 pasadas de caja, bordes repetidos
    let a = Float32Array.from(src), b = new Float32Array(w * h);
    const r = Math.max(1, Math.round(Math.sqrt(sigma * sigma + 1 / 12) - 0.5 + 0.0001)), n = 2 * r + 1;
    const acc = new Float32Array(w);
    for (let k = 0; k < 3; k++) {
      for (let y = 0; y < h; y++) { const o = y * w, e = o + w - 1; let s = 0;
        for (let i = -r; i <= r; i++) s += a[o + Math.min(w - 1, Math.max(0, i))];
        for (let x = 0; x < w; x++) { b[o + x] = s / n; const p = o + x + r + 1, q = o + x - r; s += a[p > e ? e : p] - a[q < o ? o : q]; } }
      acc.fill(0);
      for (let i = -r; i <= r; i++) { const o = Math.min(h - 1, Math.max(0, i)) * w; for (let x = 0; x < w; x++) acc[x] += b[o + x]; }
      for (let y = 0; y < h; y++) { const o = y * w, p = Math.min(h - 1, y + r + 1) * w, q = Math.max(0, y - r) * w;
        for (let x = 0; x < w; x++) { a[o + x] = acc[x] / n; acc[x] += b[p + x] - b[q + x]; } }
    }
    return a;
  }

  // gris (0..1, claro=1) de w*h -> oscuridad deseada 0..1
  function prepare(gray, w, h, p) {
    const mask = new Float32Array(w * h);
    const f = p.isolate;                 // 0 = todo el fondo, 1 = sólo el rostro
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (x / w - 0.5) / (0.80 - 0.40 * f), dy = (y / h - 0.5) / (0.86 - 0.36 * f);
      const d = Math.sqrt(dx * dx + dy * dy);
      mask[y * w + x] = f <= 0 ? 1 : Math.min(1, Math.max(0, (1.06 - d) / 0.16));
    }
    const al = p.alpha;                  // recorte de la persona: el fondo no influye en el contraste
    if (al) { for (let i = 0; i < w * h; i++) mask[i] *= al[i]; }
    const v = []; for (let i = 0; i < w * h; i += 7) if (mask[i] > 0.5) v.push(gray[i]);
    if (!v.length) return new Float32Array(w * h);
    v.sort((a, b) => a - b);
    const lo = v[Math.floor(v.length * 0.02)], hi = v[Math.floor(v.length * 0.97)], k = 1 / Math.max(0.05, hi - lo);
    const g = Float32Array.from(gray, q => (q - lo) * k);
    const g2 = Float32Array.from(g, q => q * q), sg = w / 9;
    // con recorte, los promedios se toman sólo sobre la persona
    const avg = (a, s) => { if (!al) return blur(a, w, h, s); const n = blur(Float32Array.from(a, (q, i) => q * al[i]), w, h, s), d = blur(al, w, h, s); return n.map((q, i) => d[i] > .02 ? q / d[i] : a[i]); };
    const mu = avg(g, sg), m2 = avg(g2, sg);
    const fine = avg(g, R * 1.6), inner = al && blur(al, w, h, R * 1.1);
    const out = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const sd = Math.sqrt(Math.max(0, m2[i] - mu[i] * mu[i]));
      const local = 0.55 + (g[i] - mu[i]) / (sd + 0.09) * 0.24;
      let q = g[i] * (1 - 0.55 * p.local) + local * 0.55 * p.local;
      q += (g[i] - fine[i]) * 1.8 * p.detail;
      q = 0.5 + (q - 0.5) * (0.7 + p.contrast * 1.0) + (p.bright - 0.5) * 0.9;
      q = Math.min(1, Math.max(0, q));
      if (p.invert) q = 1 - q;
      out[i] = (1 - q) * mask[i];
      if (al) out[i] = Math.max(out[i], mask[i] * Math.min(.7, Math.max(0, .95 - inner[i]) * 1.7));   // contorno, para que la piel clara no se pierda en el papel
    }
    return out;
  }

  // ---------- ritmo ----------
  // la nota suena hasta la siguiente (o hasta la barra): cada compás suma siempre 8 corcheas
  const DUR = {1: [8, 0], 2: [4, 0], 3: [4, 1], 4: [2, 0], 6: [2, 1], 7: [2, 2], 8: [1, 0]};
  function rests(n) { const r = []; for (const [k, t] of [[4, 2], [2, 4], [1, 8]]) while (n >= k) { r.push([k, t]); n -= k; } return r; }
  function rhythm(on) {                  // on: 8 booleanos -> eventos {c,len,type,dots,rest}
    const ev = [], idx = []; for (let i = 0; i < 8; i++) if (on[i]) idx.push(i);
    if (!idx.length) return [{c: 0, len: 8, type: 1, dots: 0, rest: 1, full: 1}];
    let c = 0; for (const [k, t] of rests(idx[0])) { ev.push({c, len: k, type: t, dots: 0, rest: 1}); c += k; }
    idx.forEach((i, j) => {
      let g = (j + 1 < idx.length ? idx[j + 1] : 8) - i, tail = 0;
      if (g === 5) { g = 4; tail = 1; }
      ev.push({c: i, len: g, type: DUR[g][0], dots: DUR[g][1], rest: 0});
      if (tail) ev.push({c: i + 4, len: 1, type: 8, dots: 0, rest: 1});
    });
    for (let h = 0; h < 8; h += 4) {     // barras de corchea por medio compás
      let run = [];
      const end = () => { if (run.length > 1) run.forEach((e, i) => e.beam = i === 0 ? 'begin' : i === run.length - 1 ? 'end' : 'continue'); run = []; };
      for (const e of ev) if (e.c >= h && e.c < h + 4) { if (!e.rest && e.type === 8) run.push(e); else end(); }
      end();
    }
    return ev;
  }

  // plica hacia abajo en notas agudas sin barra; las figuras con barra van siempre hacia arriba
  const stemDown = (e, pos) => !e.beam && e.type !== 1 && YS[pos[0]] + YS[pos[pos.length - 1]] < 3.6;
  const stemEnd = (e, t, bot, down) => down ? Math.min(5.1, bot + 3.3) : e.beam ? BEAM : Math.max(BEAM, t - 3.3);

  // ---------- optimización ----------
  function chordTable(maxN, span) {
    const T = [[]];
    const go = (start, cur) => { for (let i = start; i < 12; i++) {
      if (cur.length && i - cur[0] > span) break;
      const n = [...cur, i]; T.push(n); if (n.length < maxN) go(i + 2, n); } };
    go(0, []); return T;
  }

  // ---------- música ----------
  // Chacona: cada sistema es una variación sobre el mismo bajo (grados 0..6). B aparece en el tercio central.
  const STYLES = {
    nostalgico: {A: [5, 3, 0, 4, 5, 3, 1, 4], B: [3, 0, 1, 5, 3, 0, 4, 4], end: [1, 4, 5]},
    luminoso:   {A: [0, 4, 5, 2, 3, 0, 3, 4], B: [5, 2, 3, 0, 1, 5, 3, 4], end: [3, 4, 0]},
    sereno:     {A: [0, 3, 0, 3, 5, 3, 1, 4], B: [3, 5, 3, 0, 1, 3, 0, 4], end: [3, 1, 0]},
    misterioso: {A: [5, 4, 3, 2, 5, 1, 2, 2], B: [1, 5, 3, 2, 1, 5, 6, 2], end: [3, 2, 5]}};
  function harmony(sys, nsys, bar, bars, opt) {  // grado de la fundamental de cada compás
    const st = STYLES[opt.style]; if (!st) return null;
    if (bar >= bars - 3) return st.end[bar - bars + 3];
    return (!opt.ensemble && third(sys, nsys) === 0 ? st.B : st.A)[bar % 8];
  }
  const degree = (L, s, p, fifths) => (((CLEF[clefOf(L, s)].dia - p - fifths * 4) % 7) + 7) % 7;
  const TONE = [0, .55, 0, 1, 0, .9, .2];         // costo de cada intervalo sobre la fundamental: 1 9 3 4 5 6 7
  const METER = [0, .4, .15, .4, .05, .4, .15, .4]; // costo de atacar en cada corchea del compás
  function musicTables(T, opt, L) {                  // [mano][grado] -> costo por acorde
    return L.clefs.map((_, h) => Array.from({length: 7}, (_, root) => Float32Array.from(T, t => {
      let q = 0; for (const p of t) q += TONE[(degree(L, h, p, opt.fifths) - root + 7) % 7];
      if (isBass(L, h) && t.length && degree(L, h, t[t.length - 1], opt.fifths) !== root) q += .5;   // bajo en la fundamental
      return q; })));
  }

  // tinta fija: líneas, barras de compás, plicas, barras de corchea, silencios
  function staticInk(L, S, grid, opt) {
    const w = Math.round(L.W * R), h = Math.round(L.H * R), a = new Float32Array(w * h);
    const rect = (x, y, rw, rh, v = 1) => {       // deposita área exacta
      const x1 = (x - L.x0) * R, y1 = (y - L.top) * R, x2 = x1 + rw * R, y2 = y1 + rh * R;
      for (let j = Math.max(0, Math.floor(y1)); j < Math.min(h, Math.ceil(y2)); j++) {
        const fy = Math.min(y2, j + 1) - Math.max(y1, j);
        for (let i = Math.max(0, Math.floor(x1)); i < Math.min(w, Math.ceil(x2)); i++)
          a[j * w + i] += v * fy * (Math.min(x2, i + 1) - Math.max(x1, i));
      }
    };
    for (let s = 0; s < S; s++) for (let b = 0; b < L.bars; b++) {
      const y = L.staffY(s), bx = L.x0 + b * L.barW, any = barHas(grid, L, s, b);
      if (!opt.cutaway || any) { for (let l = 0; l < 5; l++) rect(bx, y + l - LINE / 2, L.barW, LINE); rect(bx + L.barW - .07, y, .14, 4); }
      if (opt.cutaway && !any) continue;
      for (const e of barEvents(grid, L, s, b)) {
        const x = L.cx[b * 8 + e.c];
        if (e.rest) { if (e.full) rect(bx + L.barW / 2 - .4, y + 1, .8, .4); else rect(x - .3, y + 1.2, .6, 1.4, .45); continue; }
        const ch = grid[s * L.cols + b * 8 + e.c], t = YS[ch[0]], bot = YS[ch[ch.length - 1]];
        const dn = stemDown(e, ch), end = stemEnd(e, t, bot, dn);
        if (e.type !== 1) dn ? rect(x - HEADW / 2, y + bot, STEM, end - bot) : rect(x + HEADW / 2 - STEM, y + end, STEM, t - end);
        if (e.type === 8 && !e.beam) rect(dn ? x - HEADW / 2 : x + HEADW / 2, y + (dn ? end - 1.9 : end + .3), .5, 1.6, .4);
        if (e.trem !== undefined) { const h = e.type === 8 ? 1.2 : 1.8; rect((dn ? x - HEADW / 2 : x + HEADW / 2) - .5, y + e.trem - h / 2, 1, h, .68); }
        if (e.type <= 2) for (const n of ch) rect(x - .3, y + YS[n] - .3, .6, .6, -.8);
        if (bot >= 5) rect(x - .85, y + 5 - LINE / 2, 1.7, LINE, .4);
        if (e.beam && e.beam !== 'end') rect(x + HEADW / 2 - STEM, y + BEAM - BEAMH / 2, L.cx[b * 8 + e.c + 1] - x + STEM, BEAMH);
      }
    }
    return {a, w, h};
  }
  const barHas = (grid, L, s, b) => { for (let i = 0; i < 8; i++) if (grid[s * L.cols + b * 8 + i].length) return true; return false; };
  const barEvents = (grid, L, s, b) => { const on = [], o = s * L.cols + b * 8; for (let i = 0; i < 8; i++) on.push(grid[o + i].length > 0);
    const ev = rhythm(on); if (L.trem) for (const e of ev) if (!e.rest && e.type !== 1 && L.trem[o + e.c]) { const y = tremY(e, grid[o + e.c]); if (y !== null) e.trem = y; } return ev; };
  // trémolo (32 avos): los trazos cruzan la plica en el hueco más grande; null si no hay lugar
  function tremY(e, ch) { const t = YS[ch[0]], bot = YS[ch[ch.length - 1]], dn = stemDown(e, ch), end = stemEnd(e, t, bot, dn), need = e.type === 8 ? 1.15 : 1.75;
    const stops = dn ? [...ch.map(p => YS[p]), end + .3] : [end - (e.beam ? 0 : .3), ...ch.map(p => YS[p])]; let best = need, y = null;
    for (let i = 1; i < stops.length; i++) { const a = stops[i - 1] + (i === 1 && !dn ? .25 : .45), z = stops[i] - (i === stops.length - 1 && dn ? .25 : .45); if (z - a > best) { best = z - a; y = (a + z) / 2; } } return y; }

  function solve(L, dark, opt) {
    const {S, cols, cx} = L, n = S * cols, sg = opt.sigma || 0.6, sh = 0.27;
    const T = chordTable(opt.maxN, opt.span), T0 = [];
    let grid = Array.from({length: n}, () => T[0]);
    const maxInk = opt.maxN * AREA / (PITCH * (L.barW / 8)) + (GROUPS[L.kind].trem ? .28 : .16), paper = 5 * LINE / PITCH + 0.015;
    const lo = opt.cutaway ? 0.0 : paper;
    // K: interacción entre dos cabezas a distancia (dx,dy)
    const v = 2 * sg * sg + 2 * sh * sh, K = (dx, dy) => AREA * AREA / (2 * Math.PI * v) * Math.exp(-(dx * dx + dy * dy) / (2 * v));
    const self = K(0, 0), Kv = Array.from({length: 12}, (_, d) => K(0, d * .5));
    const quad = T.map(t => { let q = t.length * self; for (let i = 0; i < t.length; i++) for (let j = 0; j < i; j++) q += 2 * Kv[t[i] - t[j]]; return q; });
    const D = new Float32Array(n * 12);          // correlación del error (sin cabezas) con cada posición
    const HD = new Float32Array(n * 12);         // aporte de las cabezas actuales
    const RX = 3, reach = 3.2;
    const addChord = (s, c, ch, sign) => {
      for (const p of ch) { const y = s * PITCH + YS[p];
        for (let s2 = Math.max(0, s - 1); s2 <= Math.min(S - 1, s + 1); s2++)
          for (let q = 0; q < 12; q++) { const dy = s2 * PITCH + YS[q] - y; if (Math.abs(dy) > reach) continue;
            const ey = Math.exp(-dy * dy / (2 * v)) * AREA * AREA / (2 * Math.PI * v) * sign;
            for (let c2 = Math.max(0, c - RX); c2 <= Math.min(cols - 1, c + RX); c2++) { const dx = cx[c2] - cx[c];
              HD[(s2 * cols + c2) * 12 + q] += ey * Math.exp(-dx * dx / (2 * v)); } } }
    };
    if (GROUPS[L.kind].trem) { const w = Math.round(L.W * R), h = Math.round(L.H * R), f = blur(dark, w, h, R * 1.1); L.trem = new Uint8Array(n);   // trémolo sólo donde la foto es oscura
      for (let s = 0; s < S; s++) for (let c = 0; c < cols; c++) { const X = Math.min(w - 1, Math.round((cx[c] - L.x0) * R)), Y = Math.min(h - 1, Math.round((L.staffY(s) + 1.8 - L.top) * R)); L.trem[s * cols + c] = f[Y * w + X] > .5 ? 1 : 0; } }
    const fixed = () => {
      const st = staticInk(L, S, grid, opt), e = st.a;
      for (let i = 0; i < e.length; i++) e[i] -= lo + dark[i] * (maxInk - lo);
      const f = blur(e, st.w, st.h, R * Math.sqrt(2 * sg * sg + sh * sh));
      for (let s = 0; s < S; s++) for (let c = 0; c < cols; c++) for (let q = 0; q < 12; q++) {
        const X = Math.min(st.w - 1, Math.round((cx[c] - L.x0) * R)), Y = Math.min(st.h - 1, Math.max(0, Math.round((L.staffY(s) + YS[q] - L.top) * R)));
        D[(s * cols + c) * 12 + q] = AREA * f[Y * st.w + X];
      }
    };
    // la voz principal (arriba en la derecha, abajo en la izquierda) prefiere moverse por grados cercanos
    const leap = (a, b) => b < 0 ? 0 : a === b ? .22 : Math.min(1, Math.max(0, Math.abs(a - b) - 2) * .14);
    const parent = new Int16Array(T.length), last = new Int8Array(T.length), sum = new Float32Array(T.length), lin = new Float32Array(12), dirty = new Uint8Array(n);
    const key = new Map(T.map((t, i) => [t.join(), i]));
    T.forEach((t, i) => { if (i) { parent[i] = key.get(t.slice(0, -1).join()); last[i] = t[t.length - 1]; } });
    const cost = quad.map((q, i) => q + T[i].length * self * (opt.spare ?? 0.8));   // penaliza notas que apenas aportan
    const mu = STYLES[opt.style] ? opt.music * self * 1.5 : 0, MT = mu ? musicTables(T, opt, L) : null, I = GROUPS[L.kind].strings;
    // acordes sin digitación posible en ese instrumento: prohibidos
    const BAN = L.clefs.map((_, h) => Float64Array.from(T, t => I && t.length && !fingering(t.map(p => pitch(L, h, p, opt.fifths).midi).reverse(), I[h]) ? 1e9 : 0));
    const top = T.map(t => t.length ? t[0] : -1), bot = T.map(t => t.length ? t[t.length - 1] : -1), idx = new Int16Array(n);
    const near = (s, c, d) => { for (let k = 1; k <= 4; k++) { const x = c + d * k; if (x < 0 || x >= cols) return -1; const g = idx[s * cols + x]; if (g) return isBass(L, s) ? bot[g] : top[g]; } return -1; };
    const pass = () => { let changed = 0;
      for (let k = 0; k < n; k++) { const i = (k * 7919) % n; if (!dirty[i]) continue; dirty[i] = 0;
        const s = Math.floor(i / cols), c = i % cols, cur = grid[i];
        if (cur.length) addChord(s, c, cur, -1);
        for (let q = 0; q < 12; q++) lin[q] = 2 * (D[i * 12 + q] + HD[i * 12 + q]);
        let best = 0, bv = 0, M = null, m0 = 0, L1 = -1, L2 = -1; const line = isBass(L, s) ? bot : top, ban = BAN[s % L.group];
        if (mu) { M = MT[s % L.group][harmony(sysOf(L, s), L.nsys, c >> 3, L.bars, opt)]; m0 = METER[c % 8]; L1 = near(s, c, -1); L2 = near(s, c, 1); }
        for (let t = 1; t < T.length; t++) { const l = sum[t] = sum[parent[t]] + lin[last[t]], z = l + cost[t] + ban[t] + (mu ? mu * (M[t] + m0 + leap(line[t], L1) + leap(line[t], L2)) : 0); if (z < bv) { bv = z; best = t; } }
        grid[i] = T[best]; idx[i] = best; if (T[best].length) addChord(s, c, T[best], 1);
        if (T[best] !== cur) { changed++;
          for (let s2 = Math.max(0, s - 1); s2 <= Math.min(S - 1, s + 1); s2++) for (let c2 = Math.max(0, c - 2); c2 <= Math.min(cols - 1, c + 2); c2++) if (s2 !== s || c2 !== c) dirty[s2 * cols + c2] = 1; }
      } return changed; };
    for (let o = 0; o < 5; o++) { opt.progress && opt.progress(o / 5); fixed(); dirty.fill(1); for (let k = 0; k < (o ? 3 : 6); k++) if (pass() < n * 0.01) break; }
    // acorde final: si el último compás quedó casi vacío, la obra cierra igual sobre la tónica
    if (mu) { const at = (S - 1) * cols - 8, root = harmony(L.nsys - 1, L.nsys, L.bars - 1, L.bars, opt); let k = 0;
      for (let i = 0; i < 8; i++) k += grid[at + i].length + grid[at + cols + i].length;
      if (k < 12) for (let h = 0; h < L.group; h++) { const o = (S - L.group + h) * cols + cols - 8; for (let i = 1; i < 8; i++) grid[o + i] = T[0];
        const ok = T.filter(t => t.length && t.length <= 4 && !BAN[h][T.indexOf(t)] && t.every(p => [0, 2, 4].includes((degree(L, h, p, opt.fifths) - root + 7) % 7)) && degree(L, h, isBass(L, h) ? t[t.length - 1] : t[0], opt.fifths) === root);
        grid[o] = ok.reduce((a, b) => b.length > a.length ? b : a, ok[0] || T[0]); } }
    return grid;
  }

  // ---------- alturas ----------
  const STEP = 'CDEFGAB', SEMI = [0, 2, 4, 5, 7, 9, 11];
  function pitch(L, s, p, fifths) {              // p: índice en YS
    const oct = register(sysOf(L, s), L);      // diatónico: Do4 = 28
    const dia = CLEF[clefOf(L, s)].dia - p + oct * 7;
    const st = ((dia % 7) + 7) % 7, o = Math.floor(dia / 7);
    let alter = 0; const sh = [3, 0, 4, 1, 5, 2, 6];
    if (fifths > 0 && sh.slice(0, fifths).includes(st)) alter = 1;
    if (fifths < 0 && [...sh].reverse().slice(0, -fifths).includes(st)) alter = -1;
    return {step: STEP[st], octave: o, alter, midi: 12 * (o + 1) + SEMI[st] + alter};
  }
  // registro: agudo arriba, grave abajo; los instrumentos de menor extensión quedan en el centro
  const register = (sys, L) => L.narrow ? 0 : third(sys, L.nsys);
  const third = (sys, n) => sys < Math.floor(n / 3) ? 1 : sys >= n - Math.floor(n / 3) ? -1 : 0;

  function compose(L, dark, opt) {
    const grid = solve(L, dark, opt), staves = [];
    for (let s = 0; s < L.S; s++) { const bars = [];
      for (let b = 0; b < L.bars; b++) bars.push(barEvents(grid, L, s, b).map(e => ({...e, col: b * 8 + e.c,
        pos: e.rest ? [] : grid[s * L.cols + b * 8 + e.c], midi: e.rest ? [] : grid[s * L.cols + b * 8 + e.c].map(p => pitch(L, s, p, opt.fifths).midi)})));
      staves.push(bars); }
    return {L, opt, grid, staves};
  }

  // ---------- expresión ----------
  const DYN = ['pp', 'p', 'mp', 'mf', 'f_', 'ff'];
  function dynamics(sc) {                         // un matiz por sistema, según la densidad del dibujo
    const {L, grid} = sc, d = [];
    for (let y = 0; y < L.nsys; y++) { let n = 0; for (let i = y * L.group * L.cols; i < (y + 1) * L.group * L.cols; i++) n += grid[i].length; d.push(n); }
    const hi = Math.max(...d), lo = Math.min(...d);
    return d.map(v => hi === lo ? 2 : Math.min(5, Math.floor((v - lo) / (hi - lo) * 5.99)));
  }
  // tiempo (en corcheas) de cada columna: cada variación respira al final y la obra cierra con un ritardando
  function clock(sc, ensemble) {
    const {L} = sc, nsys = ensemble ? 1 : L.nsys, end = nsys * L.cols, t = new Float64Array(end + 1), ex = STYLES[sc.opt.style];
    for (let i = 0; i < end; i++) { const c = i % L.cols, left = L.cols - 1 - c, bar = c % 32 / 32; let k = 1;
      if (ex) { k = 1.05 - .1 * Math.sin(Math.PI * bar); if (left < 8) k += (8 - left) * .045; if (end - i <= 16) k += (17 - (end - i)) * .05; }
      t[i + 1] = t[i] + k; }
    return t;
  }
  function velocity(sc, dyn, e, s, k) {           // k: índice de la nota en el acorde (0 = la más aguda)
    if (!STYLES[sc.opt.style]) return e.c ? .6 : .72;
    const c = e.col % 32, arc = Math.sin(Math.PI * (c + 2) / 35), lead = isBass(sc.L, s) ? k === e.pos.length - 1 : k === 0;
    return Math.min(1, (.3 + dyn[sysOf(sc.L, s)] * .085) * (.8 + .25 * arc) * (lead ? 1.3 : .72) * (e.c === 0 ? 1.1 : e.c === 4 ? 1.03 : .94));
  }

  function report(sc) {
    let inside = 0, hard = 0; const I = GROUPS[sc.L.kind].strings;
    let notes = 0, attacks = 0, maxN = 0, maxSpan = 0, bad = 0, cross = 0;
    sc.staves.forEach((st, s) => st.forEach(b => { let sum = 0; b.forEach(e => { sum += e.len; if (e.rest) return; attacks++; notes += e.midi.length;
      if (I && !fingering([...e.midi].reverse(), I[s % sc.L.group])) hard++;
      const h = harmony(sysOf(sc.L, s), sc.L.nsys, e.col >> 3, sc.L.bars, sc.opt); if (h !== null) for (const p of e.pos) if (TONE[(degree(sc.L, s, p, sc.opt.fifths) - h + 7) % 7] < .3) inside++;
      maxN = Math.max(maxN, e.midi.length); maxSpan = Math.max(maxSpan, e.pos[e.pos.length - 1] - e.pos[0] + 1); }); if (sum !== 8) bad++; }));
    if (!I) for (let s = 0; s < sc.L.S; s += 2) for (let c = 0; c < sc.L.cols; c++) { const a = sc.grid[s * sc.L.cols + c], b = sc.grid[(s + 1) * sc.L.cols + c];
      if (a.length && b.length && pitch(sc.L, s, a[a.length - 1], sc.opt.fifths).midi <= pitch(sc.L, s + 1, b[0], sc.opt.fifths).midi) cross++; }
    return {hard, inside: inside / notes, notes, attacks, maxN, maxSpan, bad, cross, bars: sc.L.bars * sc.L.nsys};
  }

  // ---------- dibujo: lista de operaciones ----------
  // ['r',x,y,w,h] rect · ['g',nombre,x,y,escalaX,escalaY] glifo · ['t',texto,x,y,tamaño,alineación,estilo]
  function draw(sc, meta) {
    const {L, opt} = sc, ops = [], r = (x, y, w, h) => ops.push(['r', x, y, w, h]), g = (n, x, y, a = 1, b = a) => ops.push(['g', n, x, y, a, b]);
    const M = L.M, sharpY = [0, 1.5, -.5, 1, 2.5, .5, 2], flatY = [2, .5, 2.5, 1, 3, 1.5, 3.5];
    ops.push(['t', meta.title, L.pageW / 2, M + 4.2, 4.6, 'c', 'b']);
    ops.push(['t', meta.subtitle, L.pageW / 2, M + 7.6, 2, 'c', 'i']);
    if (meta.author) ops.push(['t', meta.author, L.pageW - M, M + 9.2, 1.8, 'r', '']);
    g('met', L.x0 - L.left + 2, M + 10, .75); ops.push(['t', '= ' + meta.tempo + (STYLES[opt.style] ? '   espressivo' + (meta.pedal ? ', con pedal' : '') : ''), L.x0 - L.left + 3.6, M + 10, 1.9, 'l', '']);
    ops.push(['t', meta.footer, L.pageW / 2, L.pageH - 3, 1.5, 'c', 'i']);
    const dyn = STYLES[opt.style] && !meta.flat ? dynamics(sc) : null;
    for (let s = 0; s < L.S; s++) {
      const y = L.staffY(s), xl = M + 2, row = s % L.group, up = row === 0, keys = L.kind === 'keys', cl = clefOf(L, s), sys = sysOf(L, s), reg = register(sysOf(L, s), L);
      for (let l = 0; l < 5; l++) {
        if (!opt.cutaway) r(xl, y + l - LINE / 2, L.x0 + L.W - xl, LINE);
        else { r(xl, y + l - LINE / 2, L.x0 - xl, LINE);
          for (let b = 0; b < L.bars; b++) if (barHas(sc.grid, L, s, b)) r(L.x0 + b * L.barW, y + l - LINE / 2, L.barW + .01, LINE); }
      }
      if (up) { const h = PITCH * (L.group - 1) + 4; r(xl - .08, y, .16, h);
        if (keys) g('brace', xl - 1.3, y + h, 2.6, h / 4); else for (const [a, b] of GROUPS[L.kind].families || [[0, L.group - 1]]) { const ya = y + a * PITCH, yb = y + b * PITCH + 4; r(xl - .9, ya - .3, .45, yb - ya + .6); g('btop', xl - .9, ya - .3, .7); g('bbot', xl - .9, yb + .3, .7); } }
      if (meta.abbr) ops.push(['t', meta.abbr[row], xl - 1.3, y + 2.5, 1.5, 'r', '']);
      if ((up || meta.abbr) && dyn && (!sys || meta.ensemble || dyn[sys] !== dyn[sys - 1])) g(DYN[dyn[sys]], xl + 3.4, y + 6.1);
      if (meta.ensemble && up && s + L.group < L.S) r(xl - .08, y, .16, PITCH * L.group);
      const c = keys ? cl + ['8b', '', '8a'][reg + 1] : cl;
      g(c, xl + .35, y + CLEF[cl].y);
      for (let k = 0; k < L.nk; k++) g(opt.fifths > 0 ? 'sharp' : 'flat', xl + 3.4 + k, y + (opt.fifths > 0 ? sharpY : flatY)[k] + CLEF[cl].key);
      if (s < L.group || meta.ensemble) { g('t4', L.x0 - 2, y + 1); g('t4', L.x0 - 2, y + 3); }
      for (let b = 0; b < L.bars; b++) {
        const bx = L.x0 + b * L.barW, on = barHas(sc.grid, L, s, b);
        if (!opt.cutaway || on || (keys && up ? barHas(sc.grid, L, s + 1, b) : false)) {
          const last = b === L.bars - 1 && (s >= L.S - L.group || meta.ensemble);
          if (last) { r(bx + L.barW - .5, y, .5, 4); r(bx + L.barW - 1, y, .14, 4); } else r(bx + L.barW - .07, y, .14, 4);
        }
        if (opt.cutaway && !on) continue;
        const ev = sc.staves[s][b];
        ev.forEach((e, i) => {
          const x = L.cx[e.col];
          if (e.rest) { if (e.full) g('rest1', bx + L.barW / 2 - .55, y + 1, .85); else g('rest' + e.type, x - .45, y + 2, .8); return; }
          const hd = e.type === 1 ? 'whole' : e.type === 2 ? 'half' : 'head', hx = x - HEADW / 2;
          for (const p of e.pos) { g(hd, hx, y + YS[p]); for (let d = 0; d < e.dots; d++) g('dot', x + .85 + d * .5, y + YS[p] + (p % 2 ? -.5 : 0)); }
          const t = YS[e.pos[0]], bot = YS[e.pos[e.pos.length - 1]];
          if (bot >= 5) r(x - .85, y + 5 - .08, 1.7, .16);
          if (e.type !== 1) { const dn = stemDown(e, e.pos), end = stemEnd(e, t, bot, dn);
            if (dn) r(hx, y + t + .15, STEM, end - t - .15); else r(x + HEADW / 2 - STEM, y + end, STEM, bot - end - .15);
            if (e.type === 8 && !e.beam) g(dn ? 'flagd' : 'flag', dn ? hx : x + HEADW / 2 - STEM, y + end, .8); }
          if (e.trem !== undefined) g(e.type === 8 ? 'trem2' : 'trem3', stemDown(e, e.pos) ? hx + STEM / 2 : x + HEADW / 2 - STEM / 2, y + e.trem, .8);
          if (e.beam && e.beam !== 'end') r(x + HEADW / 2 - STEM, y + BEAM - BEAMH / 2, L.cx[ev[i + 1].col] - x + STEM, BEAMH);
        });
      }
    }
    return ops;
  }

  return {GROUPS, clefOf, sysOf, fingering, STYLES, DYN, dynamics, clock, velocity, harmony, stemDown, layout, prepare, compose, report, draw, pitch, register, blur, R, PITCH, YS};
})();
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = e => {
  const {id, gray, layout, image, opt} = e.data, L = Engine.layout(layout), w = Math.round(L.W * Engine.R), h = Math.round(L.H * Engine.R);
  const sc = Engine.compose(L, Engine.prepare(gray, w, h, image), {...opt, progress: p => postMessage({id, p})});
  delete sc.opt.progress; delete sc.L.staffY; postMessage({id, sc});   // las funciones no viajan entre hilos
};
if (typeof module !== 'undefined') module.exports = Engine;
