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
    const pageH = M + HEAD + S * PITCH + FOOT, pageW = o.wide ? pageH * Math.SQRT2 : pageH / Math.SQRT2;   // wide: hoja apaisada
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
  const BASE = {
    nostalgico: {A: [5, 3, 0, 4, 5, 3, 1, 4], B: [3, 0, 1, 5, 3, 0, 4, 4], end: [1, 4, 5]},
    luminoso:   {A: [0, 4, 5, 2, 3, 0, 3, 4], B: [5, 2, 3, 0, 1, 5, 3, 4], end: [3, 4, 0]},
    sereno:     {A: [0, 3, 0, 3, 5, 3, 1, 4], B: [3, 5, 3, 0, 1, 3, 0, 4], end: [3, 1, 0]},
    misterioso: {A: [5, 4, 3, 2, 5, 1, 2, 2], B: [1, 5, 3, 2, 1, 5, 6, 2], end: [3, 2, 5]},
    // Más caracteres de la chacona: mismos campos que los géneros
    melancolico: {word: 'mesto', A: [5, 2, 3, 0, 1, 5, 2, 2], B: [3, 0, 1, 5, 3, 2, 1, 2], end: [1, 2, 5], rub: 1.5},
    tierno:      {word: 'dolce', A: [0, 5, 3, 0, 1, 4, 2, 5], B: [3, 2, 1, 0, 3, 0, 1, 4], end: [3, 4, 0], rub: 1.3, tone: [0, .3, 0, 1, 0, .5, .15]},
    onirico:     {word: 'sognando', A: [3, 2, 1, 3, 0, 2, 3, 3], B: [1, 3, 5, 3, 1, 3, 0, 0], end: [3, 1, 0], rub: 1.9, tone: [0, .1, 0, .7, 0, .15, .05]},
    solemne:     {word: 'maestoso', A: [0, 3, 4, 0, 5, 3, 1, 4], B: [5, 2, 3, 0, 3, 0, 4, 4], end: [3, 4, 0], rub: .6, meter: [[0, .6, .15, .6, 0, .6, .15, .6], [0, .7, .1, .7, 0, .7, .1, .7]], accent: [1.25, .8, 1, .8, 1.15, .8, 1, .8]},
    heroico:     {word: 'risoluto', A: [0, 4, 5, 3, 0, 3, 4, 4], B: [5, 3, 0, 4, 5, 3, 4, 4], end: [3, 4, 0], rub: .4, dry: 1, art: .8, meter: [[0, .5, .1, 0, 0, .5, .1, 0], [0, .6, 0, .6, 0, .6, 0, .6]], accent: [1.35, .75, .95, 1.1, 1.25, .75, .95, 1.1]},
    dramatico:   {word: 'agitato', A: [5, 5, 3, 2, 5, 1, 2, 2], B: [3, 3, 1, 1, 6, 6, 2, 2], end: [1, 2, 5], rub: 1.1, accent: [1.4, .7, .8, .95, 1.25, .7, .8, 1]},
    inquieto:    {word: 'inquieto', A: [5, 6, 2, 5, 3, 6, 2, 2], B: [1, 6, 3, 2, 1, 5, 6, 2], end: [1, 2, 5], rub: .7, dry: 1, art: .7, meter: [[.3, 0, .3, 0, .3, 0, .3, 0], [0, .5, .3, .1, 0, .5, .3, .1]], accent: [.85, 1.15, .85, 1.15, .85, 1.15, .85, 1.2]},
    jugueton:    {word: 'giocoso', A: [0, 0, 3, 4, 0, 5, 1, 4], B: [3, 3, 0, 0, 1, 4, 0, 4], end: [3, 4, 0], rub: .3, dry: 1, art: .5, meter: [[0, .4, 0, .4, .1, 0, .4, 0], [0, .7, .3, .7, 0, .7, .3, .7]], accent: [1.2, .8, 1.1, .8, .9, 1.15, .8, 1.05]},
    // Géneros. meter: costo de atacar en cada corchea [agudos, graves]; tone: costo de cada intervalo del acorde;
    // accent: fuerza de cada corchea; swing: largo de la corchea fuerte; rub: cuánto respira el tempo; art: largo real de las notas
    barroco: {name: 'Preludio barroco', word: 'non legato', A: [0, 3, 6, 2, 5, 1, 4, 0], B: [5, 1, 4, 0, 3, 6, 4, 5], end: [3, 4, 0], meter: [[0, .1, 0, .1, 0, .1, 0, .1], [0, .6, .1, .6, 0, .6, .1, .6]], rub: .3, art: .8, dry: 1},
    romantico: {name: 'Nocturno romántico', word: 'cantabile, rubato', A: [0, 2, 5, 3, 1, 4, 0, 4], B: [5, 3, 1, 2, 3, 0, 1, 4], end: [3, 4, 0], meter: [[0, .6, .35, .5, .1, .6, .35, .5], [0, .15, .1, .15, .05, .15, .1, .15]], rub: 2},
    impresionista: {name: 'Imagen impresionista', word: 'flotante, très doux', A: [3, 0, 3, 0, 1, 5, 3, 3], B: [1, 3, 5, 0, 1, 3, 5, 0], end: [3, 1, 0], tone: [0, .1, 0, .8, 0, .15, .05], meter: [[.1, .2, .2, 0, .2, .2, 0, .2], [0, .7, .6, .7, .3, .7, .6, .7]], rub: 1.6},
    minimalista: {name: 'Estudio minimalista', word: 'pulso constante', A: [0, 0, 5, 5, 3, 3, 0, 0], B: [5, 5, 3, 3, 0, 0, 4, 4], end: [3, 3, 0], tone: [0, .5, 0, 1, 0, .8, .7], meter: [[0, .05, 0, 0, .05, 0, 0, .05], [0, .6, .6, 0, .6, .6, 0, .6]], accent: [1.2, .9, .9, 1.15, .9, .9, 1.15, .9], rub: 0},
    tango: {name: 'Tango', word: 'marcato, 3+3+2', A: [5, 5, 1, 1, 2, 2, 5, 5], B: [3, 3, 0, 0, 1, 1, 2, 2], end: [1, 2, 5], meter: [[0, .8, .8, 0, .8, .8, 0, .8], [0, .8, .05, .8, 0, .8, .05, .8]], accent: [1.4, .55, .65, 1.35, .55, .65, 1.3, .55], rub: .25, art: .55, dry: 1},
    jazz: {name: 'Balada de jazz', word: 'swing', A: [1, 4, 0, 3, 6, 2, 5, 5], B: [1, 4, 0, 0, 6, 2, 5, 5], end: [1, 4, 0], tone: [.05, .1, 0, .9, .1, .2, 0], meter: [[.35, .3, .5, 0, .5, .05, .5, 0], [0, .8, 0, .8, 0, .8, 0, .8]], accent: [.8, 1.1, .75, 1.25, .8, 1.15, .75, 1.25], swing: .3, rub: 0, art: .85, dry: 1},
    bossa: {name: 'Bossa nova', word: 'suave, balançado', A: [0, 0, 1, 4, 2, 5, 1, 4], B: [3, 3, 2, 5, 1, 4, 0, 0], end: [1, 4, 0], tone: [.05, .1, 0, .9, .1, .2, 0], meter: [[0, .7, .1, .7, .6, 0, .7, .1], [0, .8, .7, .05, 0, .8, .7, .05]], accent: [1.05, .9, 1, .9, .9, 1.15, .9, 1.1], rub: 0, art: .8, dry: 1},
    flamenco: {name: 'Aire flamenco', word: 'con fuerza', A: [5, 4, 3, 2, 5, 4, 3, 2], B: [3, 3, 4, 4, 3, 3, 2, 2], end: [4, 3, 2], meter: [[0, .1, .4, 0, .1, .4, 0, .1], [0, .8, .8, 0, .8, .8, 0, .8]], accent: [1.35, .65, .65, 1.35, .65, .65, 1.35, .7], rub: .6, art: .75, dry: 1},
    rock: {name: 'Rock', word: 'con fuerza, ritmo firme', A: [5, 3, 0, 4, 5, 3, 0, 4], B: [3, 4, 5, 5, 3, 4, 0, 4], end: [3, 4, 5], tone: [0, .45, .3, .9, 0, .8, .4], meter: [[0, .6, .1, .6, .1, .15, .1, .6], [0, .1, .1, .1, 0, .1, .1, .1]], accent: [1.05, .7, 1.4, .75, 1, .8, 1.4, .8], rub: 0, art: .85, dry: 1},
    pop: {name: 'Canción pop', word: 'fluido, con ritmo', A: [0, 4, 5, 3, 0, 4, 5, 3], B: [5, 3, 0, 4, 1, 3, 4, 4], end: [3, 4, 0], meter: [[0, .5, .1, .1, .5, .1, .1, .5], [0, .6, .4, .05, .1, .6, .1, .5]], accent: [1.15, .8, 1, 1.15, .8, 1, 1.15, .85], rub: 0},
    swing: {name: 'Swing', word: 'swing, con brío', A: [0, 5, 1, 4, 2, 5, 1, 4], B: [3, 3, 0, 0, 1, 1, 4, 4], end: [1, 4, 0], tone: [.05, .15, 0, .9, .05, .1, .1], meter: [[.1, .25, .1, 0, .3, .05, .1, 0], [0, .8, 0, .8, 0, .8, 0, .8]], accent: [.95, .9, 1.1, 1.2, .85, 1.1, 1.05, 1.25], swing: .33, rub: 0, art: .75, dry: 1},
    balada: {name: 'Balada', word: 'cantabile, con sentimiento', A: [0, 4, 5, 2, 3, 0, 1, 4], B: [5, 2, 3, 0, 1, 5, 3, 4], end: [3, 4, 0], meter: [[0, .8, .3, .6, .05, .8, .3, .5], [0, .1, .05, .1, 0, .1, .05, .1]], accent: [1.15, .8, .95, .85, 1.05, .8, .95, .85], rub: 1.3},
    infantil: {name: 'Canción infantil', firm: 1.15, word: 'sencillo y alegre', plain: 1, A: [0, 0, 4, 0, 3, 0, 4, 0], B: [3, 0, 4, 0, 3, 0, 4, 4], end: [4, 4, 0], tone: [0, .9, 0, 1, 0, .9, .8], meter: [[0, .55, 0, .55, 0, .55, 0, .55], [0, .8, .4, .8, .05, .8, .4, .8]], accent: [1.2, .8, 1, .8, 1.1, .8, 1, .8], rub: .3, art: .8, dry: 1},
    ambient: {name: 'Paisaje ambient', word: 'lontano, senza misura', A: [3, 3, 0, 0, 5, 5, 3, 3], B: [1, 1, 3, 3, 0, 0, 4, 4], end: [3, 3, 0], tone: [0, .1, 0, .6, 0, .15, .1], meter: [[0, .9, .6, .9, .2, .9, .6, .9], [0, 1, 1, 1, .3, 1, 1, 1]], accent: [1, .8, .8, .8, .9, .8, .8, .8], rub: 1.2}};
  // Carácter aplicado a un género («rock+melancolico»): conserva su ritmo y tiñe armonía, fuerza, articulación y respiración.
  // key: lleva los acordes hacia el modo mayor (1) o menor (-1); force: matiz; hit: cuánto marcan los acentos
  const TINT = {nostalgico: {word: 'nostalgico', key: -1, force: -.3, rub: 1.3}, melancolico: {word: 'mesto', key: -1, force: -.8, rub: 1.5, hit: .8}, tierno: {word: 'dolce', force: -.8, rub: 1.4, hit: .7}, sereno: {word: 'sereno', key: 1, force: -.9, rub: 1.1, hit: .5}, onirico: {word: 'sognando', force: -.9, rub: 1.7, hit: .4},
    luminoso: {word: 'luminoso', key: 1, force: .2}, jugueton: {word: 'giocoso', key: 1, hit: 1.4, art: .72}, heroico: {word: 'risoluto', key: 1, force: 1.1, hit: 1.35}, solemne: {word: 'maestoso', force: .6, rub: 1.1, hit: 1.15}, dramatico: {word: 'agitato', key: -1, force: 1, rub: 1.2, hit: 1.5}, inquieto: {word: 'inquieto', key: -1, force: .1, hit: 1.3, art: .85}, misterioso: {word: 'misterioso', key: -1, force: -1.2, rub: 1.3, hit: .8}};
  const STYLES = new Proxy(BASE, {get(o, k) { if (typeof k !== 'string' || k in o || !k.includes('+')) return o[k]; const [g, m] = k.split('+'), s = o[g], n = TINT[m]; if (!s || !n) return s;
    const map = g === 'flamenco' || !n.key ? {} : n.key < 0 ? {0: 5, 3: 1, 4: 2} : {5: 0, 1: 3, 2: 4}, go = a => a.map(d => map[d] ?? d);
    return o[k] = {...s, A: go(s.A), B: go(s.B), end: go(s.end), word: s.word + ', ' + n.word, force: n.force || 0, rub: (s.rub ?? 1) * (n.rub || 1) + (n.rub > 1 ? .2 : 0), ...(s.accent ? {accent: s.accent.map(a => a ** (n.hit || 1))} : {}), ...(n.art ? {art: (s.art ?? 1) * n.art} : {})}; }});
  function harmony(sys, nsys, bar, bars, opt) {  // grado de la fundamental de cada compás
    const st = STYLES[opt.style]; if (!st) return null;
    if (bar >= bars - 3) return st.end[bar - bars + 3];
    return (!opt.ensemble && third(sys, nsys) === 0 ? st.B : st.A)[bar % 8];
  }
  const degree = (L, s, p, fifths) => (((CLEF[clefOf(L, s)].dia - p - fifths * 4) % 7) + 7) % 7;
  const toneOf = opt => STYLES[opt.style].tone || TONE;
  const TONE = [0, .55, 0, 1, 0, .9, .2];         // costo de cada intervalo sobre la fundamental: 1 9 3 4 5 6 7
  const METER = [0, .4, .15, .4, .05, .4, .15, .4]; // costo de atacar en cada corchea del compás

  // ---------- color armónico ----------
  // Cada compás tiene un plan: fundamental, costo de cada grado y alteración (en semitonos) de cada grado.
  const RESOURCES = {dominantes: 'Dominante secundario', prestamo: 'Intercambio modal', tritono: 'Sustitución tritonal', retardos: 'Notas de adorno y retardos', tonicizacion: 'Tonicización',
    metrica: 'Modulación métrica', polirritmia: 'Polirritmia (3 contra 4)', cuartal: 'Armonía cuartal', politonal: 'Politonalidad', atonal: 'Pasaje de doce sonidos'};
  const MAJ = [0, 2, 4, 5, 7, 9, 11], mod = (a, n) => ((a % n) + n) % n;
  function rng(seed) { let x = seed * 2654435761 >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
  // acorde con intervalos exactos sobre una fundamental dada: qué grados suenan y cuánto se alteran
  let KEY = 0;                                    // armadura en uso, para decidir la escritura
  const one = (d, a) => { const x = Array(7).fill(0); x[d] = a; return writable(x, KEY); };
  function exact(deg, semi, ints) { const cost = Array(7).fill(1), alt = Array(7).fill(0), taken = new Set(); let root = deg;
    for (const [step, iv] of ints) { let d = (deg + step) % 7, a = mod(semi + iv - MAJ[d], 12); if (a > 6) a -= 12; if (Math.abs(a) > 1) return null;
      if (a && !one(d, a)) { d = mod(d + a, 7); a = mod(semi + iv - MAJ[d], 12); if (a > 6) a -= 12; if (Math.abs(a) > 1 || !one(d, a)) return null; }   // evita dobles alteraciones: Si doble bemol se escribe La becuadro
      if (taken.has(d)) return null; taken.add(d); if (!step) root = d; alt[d] = a; cost[d] = step === 6 ? .15 : 0; } return {root, cost, alt}; }
  const DOM = [[0, 0], [2, 4], [4, 7], [6, 10]], MIN7 = [[0, 0], [2, 3], [4, 7], [6, 10]];
  const domOf = r => exact((r + 4) % 7, MAJ[r] + 7, DOM), twoOf = r => exact((r + 1) % 7, MAJ[r] + 2, MIN7);
  // la alteración tiene que poder escribirse con un solo signo
  function writable(alt, fifths) { const sh = [3, 0, 4, 1, 5, 2, 6], fl = [6, 2, 5, 1, 4, 0, 3]; return alt.every((a, d) => { if (!a) return true; const st = mod(d + fifths * 4, 7), k = fifths > 0 && sh.slice(0, fifths).includes(st) ? 1 : fifths < 0 && fl.slice(0, -fifths).includes(st) ? -1 : 0; return Math.abs(k + a) <= 1; }); }
  function planColor(L, opt, dark) {
    // Los acordes alterados necesitan espacio para sus signos: van sólo en compases sin masas oscuras, y de preferencia lejos de los rasgos
    const w = Math.round(L.W * R), h = Math.round(L.H * R), soft = blur(dark, w, h, R * 3), room = (y, b) => { let m = 0, d = 0, k = 0; const y0 = opt.ensemble ? 0 : y * L.group * PITCH * R, y1 = opt.ensemble ? h : (y + 1) * L.group * PITCH * R, x0 = b * L.barW * R, x1 = (b + 1) * L.barW * R;
      for (let v = Math.floor(y0); v < Math.min(h, y1); v += 2) for (let u = Math.floor(x0); u < Math.min(w, x1); u += 2) { const i = v * w + u; m += dark[i]; d += Math.abs(dark[i] - soft[i]); k++; } return [m / k, d / k]; };
    KEY = opt.fifths; const st = STYLES[opt.style], on = st.plain ? {} : opt.color || {}, found = {}, tone = toneOf(opt), rows = opt.ensemble ? 1 : L.nsys, last = L.bars - 1, plan = [];
    for (let y = 0; y < rows; y++) { const roots = Array.from({length: L.bars}, (_, b) => harmony(y, L.nsys, b, L.bars, opt)), rnd = rng(y * 31 + 7), used = new Set([0]);
      const P = roots.map(root => ({root, cost: Array.from({length: 7}, (_, d) => tone[(d - root + 7) % 7]), alt: Array(7).fill(0)}));
      const free = roots.map((_, b) => room(y, b)), fits = b => free[b][0] < (opt.ensemble ? .6 : .42);
      const put = (b, e, k, extra = {}) => { if (!e || (!fits(b) && (e.lh || e.quartal || e.alt.some(Boolean))) || used.has(b) || b < 0 || b > last || !writable(e.alt, opt.fifths) || (e.lh && !writable(e.lh.alt, opt.fifths))) return false; P[b] = {...P[b], ...e, ...extra, kind: k}; used.add(b); (found[k] ??= []).push([y, b]); return true; };
      const some = (ok, k) => { const c = roots.map((_, b) => b).filter(b => !used.has(b) && b > 0 && b < last && ok(b)); c.sort((p, q) => free[p][1] + rnd() * .08 - free[q][1] - rnd() * .08); while (c.length && k > 0) { const b = c.shift(); if (put_(b)) k--; } }; let put_ = () => false;
      if (on.dominantes) { for (let b = 1; b < last; b++) if (roots[b] === 2 && roots[b + 1] === 5) put(b, domOf(5), 'dominantes');   // en los pasajes menores, la dominante lleva su sensible
        if (roots[last] === 2 && st.end[2] === 2) put(last, exact(2, 4, [[0, 0], [2, 4], [4, 7]]), 'dominantes'); }
      if (on.tonicizacion && L.bars > 9) { const c = [1, 3, 4, 5].flatMap(q => roots.map((x, b) => x === q && b > 3 && b < last - 2 ? b : -1)).filter(b => b > 0 && !used.has(b) && !used.has(b - 1) && !used.has(b - 2) && fits(b - 1) && fits(b - 2)); if (c.length) { const b = c[Math.floor(rnd() * c.length)], q = roots[b], a = twoOf(q), d = domOf(q); if (a && d && writable(a.alt, opt.fifths) && writable(d.alt, opt.fifths)) { put(b - 2, a, 'tonicizacion'); put(b - 1, d, 'tonicizacion'); used.add(b); } } }
      if (on.tritono) { put_ = b => { const e = exact(1, 1, [[0, 0], [2, 4], [4, 7]]); if (e && !e.alt[6]) e.cost[6] = .15; return put(b, e, 'tritono'); }; some(b => roots[b] === 4 && (roots[b + 1] === 0 || roots[b + 1] === 5), 1); }
      if (on.prestamo) { put_ = b => put(b, roots[b] === 3 ? exact(3, 5, [[0, 0], [2, 3], [4, 7]]) : roots[b] === 1 ? exact(1, 2, [[0, 0], [2, 3], [4, 6], [6, 10]]) : exact(5, 8, [[0, 0], [2, 4], [4, 7]]), 'prestamo'); some(b => roots[b] === 3 || roots[b] === 1 || (roots[b] === 5 && roots[b + 1] !== 5), Math.max(1, Math.round(L.bars / 12))); }
      if (on.dominantes) { put_ = b => put(b, domOf(roots[b + 1]), 'dominantes'); some(b => [1, 3, 4, 5].includes(roots[b + 1]) && !used.has(b + 1) && roots[b] !== roots[b + 1], Math.max(1, Math.round(L.bars / 12))); }
      if (on.cuartal && (opt.ensemble || y % 2 === 0)) { put_ = b => put(b, {root: roots[b], alt: Array(7).fill(0), cost: Array.from({length: 7}, (_, d) => [0, .9, .5, 0, .5, .9, 0][(d - roots[b] + 7) % 7]), quartal: 1}, 'cuartal'); some(() => true, 1); }
      if (on.politonal && (opt.ensemble || y % 2 === 1)) { put_ = b => { const e = exact((roots[b] + 1) % 7, MAJ[roots[b]] + 2, [[0, 0], [2, 4], [4, 7]]), l = P[b]; return e && put(b, {...e, root: roots[b], lh: {cost: l.cost, alt: l.alt}}, 'politonal'); }; some(b => [0, 3].includes(roots[b]), 1); }   // tríada mayor un tono arriba sobre el acorde de la izquierda
      if (on.atonal && (opt.ensemble || y % 3 === 1)) { put_ = b => put(b, {root: roots[b], cost: Array(7).fill(0), alt: Array(7).fill(0), lh: {cost: [0, 0, 3, 0, 0, 0, 3], alt: [1, 1, 0, 1, 1, 1, 0]}}, 'atonal') || put(b, {root: roots[b], cost: Array(7).fill(0), alt: Array(7).fill(0), lh: {cost: [3, 0, 0, 3, 0, 0, 0], alt: [0, -1, -1, 0, -1, -1, -1]}}, 'atonal'); some(b => b % 8 > 3, 1); }   // siete sonidos en una mano, los cinco restantes en la otra
      if (on.polirritmia && L.bars > 6 && (opt.ensemble || y % 2 === 0)) { const b0 = 1 + Math.floor(rnd() * (L.bars - 6)); for (let b = b0; b < b0 + 3; b++) P[b].poly = b - b0 + 1; (found.polirritmia ??= []).push([y, b0]); }
      if (on.retardos) P.forEach((e, b) => { if (b && b < last) { e.orn = 1; if (!e.kind && b % 2 && roots[b] !== roots[b - 1] && tone === TONE) { e.sus = 1; (found.retardos ??= []).push([y, b]); } } });
      plan.push(P); }
    if (on.metrica && !opt.ensemble && L.nsys > 2) found.metrica = [[Math.floor(L.nsys / 3), 0]];
    L.plan = plan; L.found = found; tune(L, opt);
  }
  // ---------- melodía ----------
  // La voz superior canta una frase de cuatro compases (A A' B y cadencia): el motivo se repite sobre cada acorde y así se reconoce.
  const MOTIFS = [[0, 0, 1, 2, 2, 1, 0, 1], [0, 1, 2, 1, 0, 0, -1, 0], [2, 2, 1, 1, 0, 0, 1, 2], [0, 2, 1, 0, 1, 1, 0, -1], [0, -1, 0, 1, 2, 2, 1, 1], [2, 1, 0, 0, 1, 2, 2, 1]], CADENCE = [2, 1, 1, 0, 0, 0, 0, 0];
  const singers = L => L.kind === 'symphony' ? [0, 5] : [0], sings = (L, s) => singers(L).includes(s % L.group) && !isBass(L, s);
  function tune(L, opt) { const h = [...opt.style].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7), A = MOTIFS[h % 6], B = MOTIFS[(h + 1 + (h >> 4) % 5) % 6]; L.tune = {};
    for (const row of singers(L)) L.tune[row] = L.plan.map((bars, y) => { const out = new Int8Array(L.cols); let end = 3;
      bars.forEach((e, b) => { const v = side(L, row, e), d = p => degree(L, row, p, opt.fifths), good = p => p >= 0 && p <= 7 && v.cost[d(p)] < .3, near = (p, strong) => { p = Math.max(0, Math.min(6, p)); if (!strong) return p; for (const k of [0, 1, -1, 2, -2, 3]) if (good(p + k)) return p + k; return p; };
        const last = b >= L.bars - 1, m = b % 4 === 3 || last ? CADENCE : b % 4 === 2 ? B : A, up = (y + (b >> 2)) % 3 === 2 && b % 4 !== 3 ? 1 : 0, home = near(Math.round((end + 3) / 2), true);
        for (let c = 0; c < 8; c++) out[b * 8 + c] = near(home - m[c] - (c > 3 ? up : 0), c % 2 === 0); end = out[b * 8 + 7]; });
      return out; }); }
  const tuneAt = (L, s, i) => { const t = L.tune && L.tune[s % L.group]; return t && !isBass(L, s) ? t[Math.min(t.length - 1, sysOf(L, s))][i] : -1; };
  const planAt = (L, s, b) => L.plan && L.plan[Math.min(L.plan.length - 1, sysOf(L, s))][b];
  const lowHand = (L, s) => clefOf(L, s) === 'f' || (isBass(L, s) && L.kind !== 'keys');
  const side = (L, s, e) => e.lh && lowHand(L, s) ? e.lh : e;
  // pulso: cuánto cuesta atacar en cada columna
  function pulse(L, s, b, c, e, st) { if (e.poly && !lowHand(L, s)) return ((e.poly - 1) * 8 + c) % 3 ? .8 : 0; return (st.meter ? st.meter[clefOf(L, s) === 'f' ? 1 : 0] : METER)[c]; }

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
        for (const [p] of L.signs?.[s * L.cols + b * 8 + e.c] || []) rect(x - HEADW / 2 - .9, y + YS[p] - .9, .8, 1.8, .4);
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
    const maxInk = opt.maxN * AREA / (PITCH * (L.barW / 8)) + (GROUPS[L.kind].trem ? .46 : .3), paper = 5 * LINE / PITCH + 0.015;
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
    const gw = !!STYLES[opt.style]?.meter;   // en los géneros, los golpes débiles llevan acordes más livianos
    const mu = STYLES[opt.style] ? (STYLES[opt.style].firm || 1) * opt.music * self * 1.5 : 0, MT = mu ? {} : null, I = GROUPS[L.kind].strings;
    // tablas por mano, plan del compás y momento (retardo, adorno o normal)
    const table = (s, b, c) => { const h = s % L.group, e = planAt(L, s, b), v = side(L, s, e), ph = e.sus && c < 2 && !lowHand(L, s) ? 1 : e.orn && c % 2 && !isBass(L, s) ? 2 : 0, key = `${h}|${v.cost}|${e.quartal || 0}|${ph}|${isBass(L, s) ? e.root : ''}`;
      return MT[key] ??= Float32Array.from(T, t => { let q = 0; for (const p of t) { const d = degree(L, h, p, opt.fifths); let k = v.cost[d]; const iv = (d - e.root + 7) % 7; if (ph === 1) k = iv === 3 ? 0 : iv === 2 ? .9 : k; if (ph === 2 && k > .4) k *= .5; q += k; }
        if (e.quartal) for (let i = 1; i < t.length; i++) if (t[i] - t[i - 1] !== 3) q += .3;
        if (isBass(L, h) && t.length && degree(L, h, t[t.length - 1], opt.fifths) !== e.root) q += .5;   // bajo en la fundamental
        return q; }); };
    // acordes sin digitación posible en ese instrumento, con sus alteraciones: prohibidos
    const BAN = {}, banOf = (s, b) => { const h = s % L.group, e = planAt(L, s, b), al = e ? side(L, s, e).alt : null, key = h + '|' + al; return BAN[key] ??= Float64Array.from(T, t => t.length && ((I && !fingering(t.map(p => pitch(L, s, p, opt.fifths, b).midi).reverse(), I[h])) || (al && !I && t.some(p => (h ? p === 0 : p === 11) && al[degree(L, h, p, opt.fifths)] === (h ? 1 : -1)))) ? 1e9 : 0); };
    const bits = T.map(t => t.reduce((a, p) => a | 1 << p, 0)), forb = new Uint16Array(n), altered = (s, b, p) => { const e = planAt(L, s, b); return e ? side(L, s, e).alt[degree(L, s, p, opt.fifths)] : 0; };
    if (mu) for (let s = 0; s < S; s++) for (let b = 0; b < L.bars; b++) for (let p = 0; p < 12; p++) if (altered(s, b, p)) forb[s * cols + b * 8] |= 1 << p;   // junto a la barra no hay lugar para el signo
    const top = T.map(t => t.length ? t[0] : -1), bot = T.map(t => t.length ? t[t.length - 1] : -1), idx = new Int16Array(n);
    const near = (s, c, d) => { for (let k = 1; k <= 4; k++) { const x = c + d * k; if (x < 0 || x >= cols) return -1; const g = idx[s * cols + x]; if (g) return isBass(L, s) ? bot[g] : top[g]; } return -1; };
    // Donde la foto tiene rasgos (ojos, nariz, boca, contornos) la música cede; en las zonas lisas manda.
    const ease = new Float32Array(n).fill(1), shade = new Float32Array(n);   // shade: oscuridad del lugar; en las masas oscuras el ritmo se marca con acentos y no quitando notas
    if (mu) { const w = Math.round(L.W * R), h = Math.round(L.H * R), a = blur(dark, w, h, R * .7), b = blur(dark, w, h, R * 3.2), d = blur(a.map((v, i) => Math.abs(v - b[i])), w, h, R * 1.3), v = [];
      for (let s = 0; s < S; s++) for (let c = 0; c < cols; c++) { const X = Math.min(w - 1, Math.round((cx[c] - L.x0) * R)), Y = Math.min(h - 1, Math.round((L.staffY(s) + 2 - L.top) * R)); let m = 0; for (const q of [-2, 0, 2]) m = Math.max(m, d[Math.min(h - 1, Math.max(0, Y + q * R)) * w + X]); ease[s * cols + c] = m; shade[s * cols + c] = b[Math.min(h - 1, Y) * w + X]; v.push(m); }
      v.sort((p, q) => p - q); const hi = Math.max(.04, v[Math.floor(v.length * .8)]); for (let i = 0; i < n; i++) ease[i] = 1 - .92 * Math.min(1, ease[i] / hi); }
    const MISS = [0, .5, .8, 1];
    // en las masas oscuras la melodía se mueve en la parte más alta del acorde, para no abrir huecos en el dibujo
    if (L.tune) for (const row in L.tune) L.tune[row].forEach((l, y) => { const s = y * L.group + +row; if (L.tune[row].length > 1) for (let c = 0; c < cols; c++) if (shade[s * cols + c] > .5) l[c] = Math.min(2, l[c] >> 1); });
    const mel = L.tune ? (opt.melody ?? .65) * self * 1.1 : 0;
    const pass = () => { let changed = 0;
      for (let k = 0; k < n; k++) { const i = (k * 7919) % n; if (!dirty[i]) continue; dirty[i] = 0;
        const s = Math.floor(i / cols), c = i % cols, cur = grid[i];
        if (cur.length) addChord(s, c, cur, -1);
        for (let q = 0; q < 12; q++) lin[q] = 2 * (D[i * 12 + q] + HD[i * 12 + q]);
        let best = 0, bv = 0, goal = -1, song = 0, refund = 0, M = null, m0 = 0, L1 = -1, L2 = -1; const thin = Math.max(0, 1 - shade[i] * 1.6), line = isBass(L, s) ? bot : top, ban = banOf(s, c >> 3), no = forb[i];
        if (mu) { M = table(s, c >> 3, c % 8); const e = planAt(L, s, c >> 3); m0 = pulse(L, s, c >> 3, c % 8, e, STYLES[opt.style]) * (e.poly ? 1.6 : 1); L1 = near(s, c, -1); L2 = near(s, c, 1); goal = tuneAt(L, s, c); if (goal >= 0) { song = mel * (.4 + .6 * ease[i]); refund = Math.min(1, table(s, c >> 3, c % 8)[bits.indexOf(1 << goal)]); } }
        for (let t = 1; t < T.length; t++) { const l = sum[t] = sum[parent[t]] + lin[last[t]], z = bits[t] & no ? 1e9 : l + cost[t] + ban[t] + (mu ? mu * ease[i] * (M[t] + m0 * (gw ? 1.6 + 1.1 * T[t].length * thin : 1) + (goal < 0 ? leap(line[t], L1) + leap(line[t], L2) : 0)) + (goal < 0 ? 0 : song * (line[t] === goal ? -.25 - refund * .6 : MISS[Math.min(3, Math.abs(line[t] - goal))])) : 0); if (z < bv) { bv = z; best = t; } }
        grid[i] = T[best]; idx[i] = best; if (T[best].length) addChord(s, c, T[best], 1);
        if (T[best] !== cur) { changed++;
          for (let s2 = Math.max(0, s - 1); s2 <= Math.min(S - 1, s + 1); s2++) for (let c2 = Math.max(0, c - 2); c2 <= Math.min(cols - 1, c + 2); c2++) if (s2 !== s || c2 !== c) dirty[s2 * cols + c2] = 1; }
      } return changed; };
    for (let o = 0; o < 6; o++) { opt.progress && opt.progress(o / 5); fixed(); dirty.fill(1); for (let k = 0; k < (o ? 3 : 6); k++) if (pass() < n * 0.01) break; }
    // Alteraciones: el signo va antes de la primera nota alterada de cada altura en el compás y necesita libre el espacio de su izquierda
    const signs = (s, b, hit) => { const seen = {}, o = s * cols + b * 8; for (let c = 1; c < 8; c++) { let col = []; for (const p of [...grid[o + c]]) if (altered(s, b, p) && !seen[p]) { const pr = grid[o + c - 1], bad = pr.length && pr[pr.length - 1] > p - 4, tight = col.some(q => Math.abs(q - p) < 5); if (hit(o + c, p, bad, tight)) { seen[p] = 1; col.push(p); } } } };
    if (mu && Object.keys(L.found).length) {
      for (let k = 0; k < 4; k++) { let any = 0; for (let s = 0; s < S; s++) for (let b = 0; b < L.bars; b++) if (side(L, s, planAt(L, s, b)).alt.some(Boolean)) signs(s, b, (i, p, bad, tight) => { if (tight) { forb[i] |= 1 << p; dirty[i] = 1; any++; return false; } if (bad) { for (let q = Math.max(0, p - 3); q < 12; q++) forb[i - 1] |= 1 << q; dirty[i - 1] = 1; any++; } return true; });
        if (!any) break; pass(); pass(); }
      for (let s = 0; s < S; s++) for (let b = 0; b < L.bars; b++) signs(s, b, (i, p, bad, tight) => { if (!bad && !tight) return true; grid[i] = T[key.get(grid[i].filter(q => q !== p).join())]; return false; });   // último recurso: sin lugar, no hay nota
    }
    // acorde final: si el último compás quedó casi vacío, la obra cierra igual sobre la tónica
    if (mu) { const at = (S - 1) * cols - 8, root = harmony(L.nsys - 1, L.nsys, L.bars - 1, L.bars, opt); let k = 0;
      for (let i = 0; i < 8; i++) k += grid[at + i].length + grid[at + cols + i].length;
      if (k < 12) for (let h = 0; h < L.group; h++) { const s = S - L.group + h, o = s * cols + cols - 8, ban = banOf(s, L.bars - 1); for (let i = 1; i < 8; i++) grid[o + i] = T[0];
        const ok = T.filter((t, i) => t.length && t.length <= 4 && !ban[i] && t.every(p => !altered(s, L.bars - 1, p) && [0, 2, 4].includes((degree(L, h, p, opt.fifths) - root + 7) % 7)) && degree(L, h, isBass(L, h) ? t[t.length - 1] : t[0], opt.fifths) === root);
        grid[o] = ok.reduce((a, b) => b.length > a.length ? b : a, ok[0] || T[0]); } }
    L.signs = {}; if (mu) for (let s = 0; s < S; s++) for (let b = 0; b < L.bars; b++) signs(s, b, (i, p) => { const a = pitch(L, s, p, opt.fifths, b).alter; (L.signs[i] ??= []).push([p, a > 0 ? 'sharp' : a < 0 ? 'flat' : 'natural']); return true; });
    return grid;
  }

  // ---------- alturas ----------
  const STEP = 'CDEFGAB', SEMI = [0, 2, 4, 5, 7, 9, 11];
  function pitch(L, s, p, fifths, bar) {              // p: índice en YS
    const oct = register(sysOf(L, s), L);      // diatónico: Do4 = 28
    const dia = CLEF[clefOf(L, s)].dia - p + oct * 7;
    const st = ((dia % 7) + 7) % 7, o = Math.floor(dia / 7);
    let alter = 0; const sh = [3, 0, 4, 1, 5, 2, 6];
    if (fifths > 0 && sh.slice(0, fifths).includes(st)) alter = 1;
    if (fifths < 0 && [...sh].reverse().slice(0, -fifths).includes(st)) alter = -1;
    const e = bar === undefined ? null : planAt(L, s, bar); if (e) alter += side(L, s, e).alt[degree(L, s, p, fifths)];
    return {step: STEP[st], octave: o, alter, midi: 12 * (o + 1) + SEMI[st] + alter};
  }
  // registro: agudo arriba, grave abajo; los instrumentos de menor extensión quedan en el centro
  const register = (sys, L) => L.narrow ? 0 : third(sys, L.nsys);
  const third = (sys, n) => sys < Math.floor(n / 3) ? 1 : sys >= n - Math.floor(n / 3) ? -1 : 0;

  function compose(L, dark, opt) {
    if (STYLES[opt.style] && opt.music) planColor(L, opt, dark);
    const grid = solve(L, dark, opt), staves = [];
    for (let s = 0; s < L.S; s++) { const bars = [];
      for (let b = 0; b < L.bars; b++) bars.push(barEvents(grid, L, s, b).map(e => ({...e, col: b * 8 + e.c,
        pos: e.rest ? [] : grid[s * L.cols + b * 8 + e.c], midi: e.rest ? [] : grid[s * L.cols + b * 8 + e.c].map(p => pitch(L, s, p, opt.fifths, b).midi)})));
      staves.push(bars); }
    return {L, opt, grid, staves};
  }

  // ---------- expresión ----------
  const DYN = ['pp', 'p', 'mp', 'mf', 'f_', 'ff'];
  // Forma de la obra: la música se anima donde el dibujo se carga y se calma donde se abre. nivel -2…2 por sistema (o cada cinco compases si todos tocan a la vez)
  const MOSSO = {'-2': 'Calmo', '-1': 'Meno mosso', 0: 'Tempo I', 1: 'Più mosso', 2: 'Animato'};
  const FLEX = {barroco: .07, romantico: .17, impresionista: .15, minimalista: .06, tango: .1, jazz: .08, swing: .06, rock: .07, pop: .06, balada: .13, bossa: .06, flamenco: .13, infantil: .1, ambient: .1};
  const notes = sc => sc.bare?.grid || sc.grid;   // las notas del dibujo, sin las agregadas para sostener
  const kept = new WeakMap(), keep = (sc, k, f) => { let m = kept.get(sc.grid); if (!m) kept.set(sc.grid, m = {}); return m[k] ??= f(); };   // se recalcula sólo si cambian las notas
  const shape = (sc, ensemble) => keep(sc, 'shape' + !!ensemble, () => { const {L} = sc, grid = notes(sc), st = STYLES[sc.opt.style], per = ensemble ? 40 : L.cols, N = ensemble ? Math.ceil(L.cols / 40) : L.nsys, w = [];
    for (let u = 0; u < N; u++) { let n = 0, m = 0; for (let s = ensemble ? 0 : u * L.group; s < (ensemble ? L.S : (u + 1) * L.group); s++) for (let c = ensemble ? u * 40 : 0; c < (ensemble ? Math.min(L.cols, u * 40 + 40) : L.cols); c++) { n += grid[s * L.cols + c].length; m++; } w.push(n / m); }
    const av = w.reduce((a, b) => a + b, 0) / N, sd = Math.sqrt(w.reduce((a, b) => a + (b - av) ** 2, 0) / N) || 1, seed = Math.round(av * 9973) % 5, amp = FLEX[String(sc.opt.style).split('+')[0]] ?? .15, mid = sc.L.found?.metrica && !ensemble ? Math.floor(N / 3) : 0;
    const lv = w.map((v, u) => !st || !u || (mid && u >= mid && u <= N - mid) ? 0 : Math.max(-2, Math.min(2, Math.round(.75 * (v - av) / sd + 1.15 * Math.sin((u + seed) * 1.35)))));
    if (st && N > 2 && !mid) lv[N - 1] = Math.min(lv[N - 1], -1);
    return {per, lv, f: lv.map(l => l < 0 ? 1 / (1 - l * amp) : 1 + l * amp), word: lv.map((l, u) => u && l !== lv[u - 1] ? MOSSO[l] : '')}; });
  const speed = (sc, ensemble) => Math.max(...shape(sc, ensemble).f);   // el momento más rápido, respecto del tempo escrito
  // tempo que sugiere el retrato: más oscuro y cargado, más grave; más claro, más ligero
  function mood(sc) { let n = 0; const g = notes(sc); for (const c of g) n += c.length; return Math.max(.86, Math.min(1.15, 1.32 - .72 * n / g.length / (sc.opt.maxN * .72))); }

  // Compases mudos: si nadie toca, una nota larga sigue la melodía y otra sostiene el bajo de la armonía. No recalcula el dibujo; se puede poner y sacar.
  function sustain(sc, on) { const {L, opt} = sc; sc.bare ??= {grid: sc.grid, staves: sc.staves}; sc.grid = sc.bare.grid; sc.staves = sc.bare.staves; sc.held = 0;
    const groups = opt.ensemble ? [[Math.floor(L.nsys / 2), [...Array(L.S).keys()]]] : [...Array(L.nsys).keys()].map(y => [y, [...Array(L.group).keys()].map(h => y * L.group + h)]), mute = [];
    for (const [y, all] of groups) for (let b = 0; b < L.bars; b++) { const on = all.filter(s => barHas(sc.grid, L, s, b)); if (!on.length || (on.length < all.length && on.every(s => ![0, 1, 2, 3].some(c => sc.grid[s * L.cols + b * 8 + c].length)))) mute.push([y, b, on.length]); }
    sc.mute = mute.filter(m => !m[2]).length; if (!on || !mute.length) return sc;
    const grid = sc.grid.slice(), staves = sc.staves.map(b => b.slice()), I = GROUPS[L.kind].strings, G = L.group, lead = L.kind === 'symphony' ? 5 : 0, low = G - 1, rows = [...new Set([lead, low, ...(G > 2 ? [G === 4 ? 2 : 2] : [])])], prev = {};
    const midi = (s, p, b) => pitch(L, s, p, opt.fifths, b).midi, last = (s, b) => { for (let c = b * 8 - 1; c >= 0; c--) { const g = grid[s * L.cols + c]; if (g.length) return isBass(L, s) || clefOf(L, s) === 'f' ? g[g.length - 1] : g[0]; } return null; };
    for (const [y, b] of mute) { let floor = 0; const put = []; for (const h of [low, ...rows.filter(q => q !== low && q !== lead), lead].filter((v, i, a) => a.indexOf(v) === i)) { const s = y * G + h; if (barHas(sc.grid, L, s, b)) { floor = Math.max(floor, ...sc.staves[s][b].flatMap(e => e.midi)); continue; } const e = planAt(L, s, b), v = e && side(L, s, e), bass = h === low && G > 1, from = last(s, b) ?? prev[h] ?? (bass ? 5 : 3), above = Math.min(999, ...[...Array(G - 1 - 0).keys()].filter(k => k < h).flatMap(k => sc.staves[y * G + k][b].flatMap(q => q.midi))), want = !bass && h === lead ? Math.max(0, tuneAt(L, s, b * 8) + (y + b) % 3 - 1) : -1;
        let best = -1, bv = 1e9; for (let p = bass ? 1 : 0; p <= (bass ? 10 : 8); p++) { const d = degree(L, h, p, opt.fifths), m = midi(s, p, b); if (v && (v.alt[d] || v.cost[d] > .35)) continue; if (m <= floor || m >= above || (I && !fingering([m], I[h]))) continue;
          const q = Math.abs(p - from) * .5 + (want >= 0 ? Math.abs(p - want) * .5 : 0) + (p === from ? 1.2 : 0) + (bass && e && d !== e.root ? 2.5 : 0) + (p < 1 || p > 8 ? .6 : 0); if (q < bv) { bv = q; best = p; } }
        if (best >= 0) { put.push([s, best]); prev[h] = best; floor = midi(s, best, b); } }
      for (const [s, p] of put) { grid[s * L.cols + b * 8] = [p]; staves[s][b] = barEvents(grid, L, s, b).map(e => ({...e, col: b * 8 + e.c, held: 1, pos: e.rest ? [] : [p], midi: e.rest ? [] : [midi(s, p, b)]})); } if (put.length) sc.held++; }
    sc.grid = grid; sc.staves = staves; return sc; }

  // intensidad continua (0…5) compás por compás: parte del matiz escrito, crece y cede con la densidad de cada compás y pasa de a poco al sistema siguiente
  const swell = (sc, dyn) => keep(sc, 'swell', () => { const {L, grid} = sc; return Array.from({length: L.nsys}, (_, y) => { const n = []; for (let b = 0; b < L.bars; b++) { let k = 0; for (let s = y * L.group; s < (y + 1) * L.group; s++) for (let c = 0; c < 8; c++) k += grid[s * L.cols + b * 8 + c].length; n.push(k); }
      const soft = n.map((_, b) => (n[Math.max(0, b - 1)] + 2 * n[b] + n[Math.min(L.bars - 1, b + 1)]) / 4), hi = Math.max(1, ...soft), next = sc.opt.ensemble ? dyn[y] : dyn[y + 1] ?? Math.max(0, dyn[y] - 1);
      return soft.map((v, b) => Math.max(0, Math.min(5.4, dyn[y] + (v / hi - .6) * 1.7 + (next - dyn[y]) * Math.max(0, (b + 4 - L.bars) / 4)))); }); });
  function dynamics(sc) {                         // un matiz por sistema, según la densidad del dibujo
    const {L} = sc, grid = notes(sc), d = [];
    for (let y = 0; y < L.nsys; y++) { let n = 0; for (let i = y * L.group * L.cols; i < (y + 1) * L.group * L.cols; i++) n += grid[i].length; d.push(n); }
    const hi = Math.max(...d), lo = Math.min(...d);
    return d.map(v => hi === lo ? 2 : Math.max(0, Math.min(5, Math.floor((v - lo) / (hi - lo) * 5.99 + (STYLES[sc.opt.style]?.force || 0)))));
  }
  // tiempo (en corcheas) de cada columna: cada variación respira al final y la obra cierra con un ritardando
  function clock(sc, ensemble) {
    const {L} = sc, form = shape(sc, ensemble), nsys = ensemble ? 1 : L.nsys, end = nsys * L.cols, t = new Float64Array(end + 1), ex = STYLES[sc.opt.style];
    for (let i = 0; i < end; i++) { const c = i % L.cols, left = L.cols - 1 - c, bar = c % 32 / 32; let k = 1;
      if (ex) { const ru = ex.rub ?? 1; k = 1 + ru * (.05 - .1 * Math.sin(Math.PI * bar)); if (left < 8) k += ru * (8 - left) * .045; if (end - i <= 16) k += (17 - (end - i)) * .05; if (sc.L.found?.metrica && !ensemble) { const y = Math.floor(i / L.cols), a = Math.floor(nsys / 3); if (y >= a && y < nsys - a) k /= metric(sc.opt); }
        { const u = Math.floor(i / form.per), z = (u + 1) * form.per - i, f = form.f[u], g = form.f[u + 1] ?? f; k /= z < 12 ? f + (g - f) * (12 - z) / 24 : f; }   // el cambio se prepara en el último compás y medio
        if (ex.swing) k *= c % 2 ? 1 - ex.swing : 1 + ex.swing; }
      t[i + 1] = t[i] + k; }
    return t;
  }
  // modulación métrica del tercio central: la corchea con puntillo pasa a ser negra (más vivo) o la negra con puntillo pasa a ser negra (más lento)
  const metric = opt => opt.tempo >= 84 ? 2 / 3 : 4 / 3;
  function velocity(sc, dyn, e, s, k) {           // k: índice de la nota en el acorde (0 = la más aguda)
    if (!STYLES[sc.opt.style]) return e.c ? .6 : .72;
    const pl = planAt(sc.L, s, e.col >> 3), poly = pl?.poly && !lowHand(sc.L, s) ? (((pl.poly - 1) * 8 + e.c) % 3 ? .8 : 1.25) : 0, c = e.col % 32, arc = Math.sin(Math.PI * (c + 2) / 35), m = sc.opt.melody ?? .65, voice = sings(sc.L, s) || (!sc.L.tune && !isBass(sc.L, s)) ? (k === 0 ? 1.2 + .45 * m : .78 - .36 * m) : isBass(sc.L, s) ? (k === e.pos.length - 1 ? 1.12 - .12 * m : .74 - .26 * m) : .8 - .25 * m;
    return Math.min(1, (.24 + swell(sc, dyn)[sysOf(sc.L, s)][e.col >> 3] * .1) * (e.held ? 1.15 : 1) * (.8 + .25 * arc) * voice * (poly ? poly : STYLES[sc.opt.style].accent ? STYLES[sc.opt.style].accent[e.c] : e.c === 0 ? 1.1 : e.c === 4 ? 1.03 : .94));
  }

  function report(sc) {
    let chroma = 0, inside = 0, hard = 0, groove = 0; const I = GROUPS[sc.L.kind].strings;
    let notes = 0, attacks = 0, maxN = 0, maxSpan = 0, bad = 0, cross = 0;
    sc.staves.forEach((st, s) => st.forEach(b => { let sum = 0; b.forEach(e => { sum += e.len; if (e.rest) return; attacks++; { const m = STYLES[sc.opt.style]?.meter; if (m && m[clefOf(sc.L, s) === 'f' ? 1 : 0][e.c] <= .1) groove++; } notes += e.midi.length;
      if (I && !fingering([...e.midi].reverse(), I[s % sc.L.group])) hard++;
const pl = planAt(sc.L, s, e.col >> 3); if (pl) for (const p of e.pos) { const v = side(sc.L, s, pl), d = degree(sc.L, s, p, sc.opt.fifths); if (v.cost[d] < .3) inside++; if (v.alt[d]) chroma++; }
      maxN = Math.max(maxN, e.midi.length); maxSpan = Math.max(maxSpan, e.pos[e.pos.length - 1] - e.pos[0] + 1); }); if (sum !== 8) bad++; }));
    if (!I) for (let s = 0; s < sc.L.S; s += 2) for (let c = 0; c < sc.L.cols; c++) { const a = sc.grid[s * sc.L.cols + c], b = sc.grid[(s + 1) * sc.L.cols + c];
      if (a.length && b.length && pitch(sc.L, s, a[a.length - 1], sc.opt.fifths, c >> 3).midi <= pitch(sc.L, s + 1, b[0], sc.opt.fifths, c >> 3).midi) cross++; }
    // lectura independiente: con la armadura y los signos escritos, ¿se obtiene la misma nota?
    // cuánto sigue la voz superior a la melodía compuesta, y cuánto se mueve por grados cercanos
    let onTune = 0, sung = 0, steps = 0, prev = null; if (sc.L.tune) for (let s = 0; s < sc.L.S; s++) if (sings(sc.L, s)) { prev = null; for (const b of sc.staves[s]) for (const e of b) { if (e.rest) { prev = null; continue; } sung++; if (e.pos[0] === tuneAt(sc.L, s, e.col)) onTune++; if (prev !== null && Math.abs(prev - e.pos[0]) <= 2) steps++; prev = e.pos[0]; } }
    let misread = 0; for (let s = 0; s < sc.L.S; s++) for (let b = 0; b < sc.L.bars; b++) { const now = {}; for (const e of sc.staves[s][b]) { for (const [p, n] of sc.L.signs?.[s * sc.L.cols + e.col] || []) now[p] = {sharp: 1, flat: -1, natural: 0}[n];
      e.pos.forEach((p, i) => { const q = pitch(sc.L, s, p, sc.opt.fifths); if (q.midi - q.alter + (p in now ? now[p] : q.alter) !== e.midi[i]) misread++; }); } }
    // sólo cuentan los recursos que de verdad suenan
    const heard = {}; for (const [k, list] of Object.entries(sc.L.found || {})) { const l = list.filter(([y, b]) => ['metrica', 'polirritmia', 'retardos', 'cuartal'].includes(k) || sc.staves.some((st, s) => (sc.opt.ensemble || sysOf(sc.L, s) === y) && st[b].some(e => e.pos.some(p => side(sc.L, s, planAt(sc.L, s, b)).alt[degree(sc.L, s, p, sc.opt.fifths)])))); if (l.length) heard[k] = l; }
    return {tune: sung ? onTune / sung : 0, steps: sung ? steps / sung : 0, misread, heard, chroma, signs: Object.values(sc.L.signs || {}).flat().length, groove: groove / attacks, hard, inside: inside / notes, notes, attacks, maxN, maxSpan, bad, cross, bars: sc.L.bars * sc.L.nsys};
  }

  // ---------- dibujo: lista de operaciones ----------
  // ['r',x,y,w,h] rect · ['g',nombre,x,y,escalaX,escalaY] glifo · ['t',texto,x,y,tamaño,alineación,estilo]
  function draw(sc, meta) {
    const {L, opt} = sc, ops = [], r = (x, y, w, h) => ops.push(['r', x, y, w, h]), g = (n, x, y, a = 1, b = a) => ops.push(['g', n, x, y, a, b]);
    const M = L.M, sharpY = [0, 1.5, -.5, 1, 2.5, .5, 2], flatY = [2, .5, 2.5, 1, 3, 1.5, 3.5];
    ops.push(['t', meta.title, L.pageW / 2, M + 4.2, 4.6, 'c', 'b']);
    ops.push(['t', meta.subtitle, L.pageW / 2, M + 7.6, 2, 'c', 'i']);
    if (meta.author) ops.push(['t', meta.author, L.pageW - M, M + 9.2, 1.8, 'r', '']);
    g('met', L.x0 - L.left + 2, M + 10, .75); ops.push(['t', '= ' + meta.tempo + (STYLES[opt.style] ? '   ' + (STYLES[opt.style].word || 'espressivo') + ((opt.melody ?? .65) > .2 ? ', il canto in rilievo' : '') + (meta.pedal ? ', con pedal' : '') : ''), L.x0 - L.left + 3.6, M + 10, 1.9, 'l', '']);
    ops.push(['t', meta.footer, L.pageW / 2, L.pageH - 3, 1.5, 'c', 'i']);
    const dyn = STYLES[opt.style] && !meta.flat ? dynamics(sc) : null, form = STYLES[opt.style] ? shape(sc, meta.ensemble) : null;
    for (let s = 0; s < L.S; s++) {
      const y = L.staffY(s), xl = M + 2, row = s % L.group, up = row === 0, keys = L.kind === 'keys', cl = clefOf(L, s), sys = sysOf(L, s), reg = register(sysOf(L, s), L);
      for (let l = 0; l < 5; l++) {
        if (!opt.cutaway) r(xl, y + l - LINE / 2, L.x0 + L.W - xl, LINE);
        else { r(xl, y + l - LINE / 2, L.x0 - xl, LINE);
          for (let b = 0; b < L.bars; b++) if (barHas(sc.grid, L, s, b)) r(L.x0 + b * L.barW, y + l - LINE / 2, L.barW + .01, LINE); }
      }
      if (up) { const h = PITCH * (L.group - 1) + 4; r(xl - .08, y, .16, h);
        if (keys) g('brace', xl - 1.3, y + h, 2.6, h / 4); else for (const [a, b] of GROUPS[L.kind].families || [[0, L.group - 1]]) { const ya = y + a * PITCH, yb = y + b * PITCH + 4; r(xl - .9, ya - .3, .45, yb - ya + .6); g('btop', xl - .9, ya - .3, .7); g('bbot', xl - .9, yb + .3, .7); } }
      if (up && L.found?.metrica && !meta.ensemble) { const a = Math.floor(L.nsys / 3), X = xl + 3.6, Y = y - 1.9; if (sys === a) { const slow = metric(opt) < 1; g(slow ? 'met' : 'm8', X, Y, .5); g('mdot', X + (slow ? .75 : 1.05), Y, .5); ops.push(['t', '=', X + 1.7, Y, 1.5, 'l', '']); g('met', X + 2.9, Y, .5); } else if (sys === L.nsys - a) ops.push(['t', 'Tempo I', X, Y, 1.5, 'l', 'i']); }
      if (up && form) { if (!meta.ensemble) { if (form.word[sys] && !(L.found?.metrica && sys === L.nsys - Math.floor(L.nsys / 3))) ops.push(['t', form.word[sys], xl + 3.4, y - 1.8, 1.5, 'l', 'b']); } else if (!s) form.word.forEach((w, u) => w && ops.push(['t', w, L.x0 + u * 5 * L.barW, y - 2, 1.6, 'l', 'b'])); }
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
          if (e.rest) { if (e.full) g('rest1', bx + L.barW / 2 - .55, y + 1, .85); else { const near = (L.signs?.[s * L.cols + e.col + e.len] || []).filter(k => Math.abs(YS[k[0]] - 2) < 2.3).map(k => YS[k[0]]); g('rest' + e.type, x - .45 - (near.length ? .2 : 0), y + (near.length ? near[0] >= 2 ? -.1 : 4.3 : 2), .8); } return; }   // el silencio se corre si al lado hay una alteración
          const hd = e.type === 1 ? 'whole' : e.type === 2 ? 'half' : 'head', hx = x - HEADW / 2;
          for (const p of e.pos) { g(hd, hx, y + YS[p]); for (let d = 0; d < e.dots; d++) g('dot', x + .85 + d * .5, y + YS[p] + (p % 2 ? -.5 : 0)); }
          for (const [p, n] of L.signs?.[s * L.cols + e.col] || []) if (e.pos.includes(p)) g(n, hx - .1 - GLYPHS[n].w * .82, y + YS[p], .82);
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

  return {RESOURCES, metric, shape, speed, mood, sustain, GROUPS, clefOf, sysOf, fingering, STYLES, DYN, dynamics, clock, velocity, harmony, stemDown, layout, prepare, compose, report, draw, pitch, register, blur, R, PITCH, YS};
})();
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = e => {
  const {id, gray, layout, image, opt} = e.data, L = Engine.layout(layout), w = Math.round(L.W * Engine.R), h = Math.round(L.H * Engine.R);
  const sc = Engine.compose(L, Engine.prepare(gray, w, h, image), {...opt, progress: p => postMessage({id, p})});
  delete sc.opt.progress; delete sc.L.staffY; postMessage({id, sc});   // las funciones no viajan entre hilos
};
if (typeof module !== 'undefined') module.exports = Engine;
