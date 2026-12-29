/* FaceToScore: interfaz, sonido y descargas. */
const BUILD = '27', V = new URL(document.currentScript.src).search;   // V: sufijo que evita mezclar archivos viejos guardados por el navegador
// Si el navegador guardó una página de otra versión, la vuelve a pedir una sola vez.
if (document.documentElement.dataset.v !== BUILD && !new URLSearchParams(location.search).has('v')) location.replace(location.pathname + '?v=' + BUILD);
else {
// Contador anónimo de visitas y usos (GoatCounter). Sólo en el sitio publicado; nunca recibe la foto, el título ni la firma.
const COUNTER = 'https://rostroenclave.goatcounter.com/count', site = location.protocol === 'https:' && !/claude|anthropic/.test(location.hostname), told = new Set();
const count = (path, title) => { if (!site || told.has(path)) return; told.add(path); (function send(k) { if (self.goatcounter?.count) self.goatcounter.count({path, title, event: true}); else if (k < 20) setTimeout(send, 1000, k + 1); })(0); };   // cada acción, una vez por visita
if (site) { self.goatcounter = {path: () => location.pathname}; const s = document.createElement('script'); s.async = true; s.dataset.goatcounter = COUNTER; s.src = 'https://gc.zgo.at/count.js'; document.head.append(s); document.getElementById('privacy').hidden = false;
  // si el teléfono guardó una versión anterior, pide la nueva
  fetch('version.txt', {cache: 'no-store'}).then(r => r.ok ? r.text() : '').then(v => { v = v.trim(); if (/^\d+$/.test(v) && +v > +BUILD && new URLSearchParams(location.search).get('v') !== v) location.replace(location.pathname + '?v=' + v); }).catch(() => {}); }
const $ = id => document.getElementById(id), nf = new Intl.NumberFormat('es-AR');
// max: notas por mano · narrow: extensión central · pedal: resuena hasta cambiar de compás · loop: sonido sostenido
// rows: grabaciones por pentagrama [voces agudas, voces graves] · pan: lugar en la sala (-1 izquierda, 1 derecha) · hall: segundos de reverberación
const INST = {
  piano: {n: 'Piano de cola', g: 'Teclados', max: 5, pedal: 1, prog: 0, rel: .16, wet: .22, solo: 'para piano solo', ens: k => `para ${k} pianos`, note: 'Recorre casi todo el teclado, de agudo a grave.'},
  clavecin: {n: 'Clavecín', g: 'Teclados', max: 5, narrow: 1, flat: 1, prog: 6, rel: .07, wet: .25, solo: 'para clavecín solo', ens: k => `para ${k} clavecines`, note: 'Sin matices escritos: el clavecín suena siempre con la misma fuerza.'},
  organo: {n: 'Órgano de tubos', g: 'Teclados', max: 5, narrow: 1, loop: 1, prog: 19, rel: .1, wet: .5, hall: 4, solo: 'para órgano', ens: k => `para ${k} órganos`, note: 'Las notas se sostienen enteras. Los matices se hacen con los registros.'},
  rhodes: {n: 'Piano eléctrico', g: 'Teclados', max: 5, narrow: 1, pedal: 1, prog: 4, rel: .2, wet: .2, solo: 'para piano eléctrico', ens: k => `para ${k} pianos eléctricos`, note: 'Un Rhodes auténtico, redondo y suave.'},
  arpa: {n: 'Arpa', g: 'Cuerda pulsada y percusión', max: 4, pedal: 1, prog: 46, rel: .5, wet: .32, solo: 'para arpa sola', ens: k => `para ${k} arpas`, note: 'Hasta 4 notas por mano, porque el meñique no se usa. Toda la obra usa una sola armadura, sin cambios de pedales.'},
  guitarras: {n: 'Dos guitarras', g: 'Cuerda pulsada y percusión', kind: 'guitars', max: 4, narrow: 1, rows: [['guitarra'], ['guitarra']], pan: [-.4, .4], parts: ['Guitarra 1', 'Guitarra 2'], prog: 24, progs: [24, 24], pedal: 1, rel: .25, wet: .26, solo: 'para dos guitarras', ens: k => `para ${k * 2} guitarras`, note: 'Un pentagrama por guitarra, hasta 4 notas a la vez. Cada acorde tiene una digitación posible en la afinación normal.'},
  marimba: {n: 'Marimba (dos intérpretes)', p: 'Marimba', g: 'Cuerda pulsada y percusión', max: 4, narrow: 1, prog: 12, rel: .5, wet: .3, solo: 'para dos marimbistas', ens: k => `para ${k * 2} marimbistas`, note: 'Cada pentagrama es para un intérprete con cuatro baquetas. La nota más grave pide una marimba de cinco octavas.'},
  violines: {n: 'Dos violines', g: 'Cámara', kind: 'violins', max: 2, span: 7, narrow: 1, loop: 1, rows: [['violin'], ['violin']], trem: ['violin-trem', 'violin-trem'], pan: [-.4, .4], parts: ['Violín 1', 'Violín 2'], prog: 40, progs: [40, 40], rel: .12, wet: .4, solo: 'para dos violines', ens: k => `para ${k * 2} violines`, note: 'Dobles cuerdas como máximo, siempre en cuerdas vecinas. Las zonas oscuras se tocan en trémolo, que suma tinta al rostro.'},
  cuarteto: {n: 'Cuarteto de cuerdas', g: 'Cámara', kind: 'quartet', max: 2, span: 7, narrow: 1, loop: 1, rows: [['violin'], ['violin'], ['chelo'], ['chelo']], trem: ['violin-trem', 'violin-trem', 'viola-trem', 'chelo-trem'], pan: [-.55, -.2, .25, .55], parts: ['Violín 1', 'Violín 2', 'Viola', 'Violonchelo'], prog: 40, progs: [40, 40, 41, 42], rel: .14, wet: .4, solo: 'para cuarteto de cuerdas', ens: k => `para ${k} cuartetos de cuerdas`, note: 'Dos violines, viola y violonchelo, cada uno con su clave. Dobles cuerdas como máximo y trémolo en las zonas oscuras.'},
  cuerdas: {n: 'Orquesta de cuerdas', p: 'Cuerdas', g: 'Grandes conjuntos', max: 5, narrow: 1, loop: 1, rows: [['violines', 'violas'], ['violas', 'chelos']], pan: [-.25, .3], prog: 48, rel: .22, wet: .42, hall: 2.8, solo: 'para orquesta de cuerdas', ens: () => 'para gran orquesta de cuerdas', note: 'Cada nota del acorde la toca un grupo distinto. Violines y violas arriba, violas y chelos abajo.'},
  sinfonica: {n: 'Orquesta sinfónica', g: 'Grandes conjuntos', kind: 'symphony', max: 5, narrow: 1, loop: 1, one: 1, prog: 48, rel: .16, wet: .42, hall: 2.8, rows: [['flauta', 'oboe'], ['clarinete'], ['trompa'], ['trompeta'], ['trombon', 'tuba'], ['violines'], ['violas'], ['chelos']], tuba: 4,
    pan: [-.1, .12, -.4, .3, .45, -.6, .25, .6], level: [.9, .85, .8, .45, .6, 1.25, 1.2, 1.25], low: 'contrabajo',
    parts: ['Flautas y oboes', 'Clarinetes', 'Trompas', 'Trompetas', 'Trombones y tuba', 'Violines', 'Violas', 'Violonchelos y contrabajos'], abbr: ['Fl. Ob.', 'Cl.', 'Tpa.', 'Tpt.', 'Tbn.', 'Vln.', 'Vla.', 'Vc. Cb.'], progs: [73, 71, 60, 56, 57, 48, 48, 48],
    solo: 'para orquesta sinfónica', ens: k => `para ${k} orquestas sinfónicas`, note: 'Ocho secciones por sistema: maderas, metales y cuerdas. Vientos hasta 4 notas por sección y cuerdas hasta 5. Está escrita en do, sin transportar.'},
  coro: {n: 'Coro mixto', p: 'Coro', g: 'Grandes conjuntos', max: 4, narrow: 1, loop: 1, chorus: 1, prog: 52, rel: .25, wet: .5, hall: 3.6, solo: 'para coro mixto, sin texto', ens: k => `para ${k} coros mixtos, sin texto`, note: 'Cada nota del acorde la canta un grupo: mujeres arriba, hombres abajo. Se canta con «ah».'}};
// género: nombre, tempo inicial, descripción (el ritmo y la armonía de cada uno están en engine.js)
const GENRES = [['Música de concierto', {chacona: ['Chacona', 66, 'Variaciones sobre un mismo bajo.'], barroco: ['Preludio barroco', 84, 'Corcheas parejas y círculo de quintas.'], romantico: ['Nocturno romántico', 60, 'Mucho rubato y bajo constante.'], impresionista: ['Impresionista', 58, 'Acordes con sextas y novenas, casi sin pulso.'], minimalista: ['Minimalista', 104, 'Pulso fijo y armonía que cambia despacio.']}],
  ['Música popular', {tango: ['Tango', 104, 'Acentos en 3+3+2 y notas cortas.'], jazz: ['Jazz', 92, 'Swing, acordes con séptimas y novenas, bajo en negras.'], swing: ['Swing', 124, 'Bajo caminante, corcheas atresilladas y melodía con empuje.'], rock: ['Rock', 118, 'Acentos en 2 y 4, acordes abiertos y bajo firme.'], pop: ['Pop', 104, 'Cuatro acordes, síncopa suave y una melodía que se repite.'], balada: ['Balada', 66, 'Melodía larga sobre un acompañamiento que fluye.'], bossa: ['Bossa nova', 104, 'Síncopas suaves sobre un bajo regular.'], flamenco: ['Aire flamenco', 92, 'Cadencia andaluza con acentos fuertes.'], infantil: ['Música infantil', 104, 'Melodía sencilla por grados cercanos y acordes básicos, sin alteraciones.']}],
  ['Contemporánea', {ambient: ['Ambient', 48, 'Notas largas y armonía suspendida.'], libre: ['Solo la imagen', 66, 'Sin guía armónica: las notas salen únicamente de la foto.']}]];
// carácter de la chacona: nombre y tempo inicial
const MOODS = {nostalgico: ['Nostálgico', 66], melancolico: ['Melancólico', 54], tierno: ['Tierno', 60], sereno: ['Sereno', 58], onirico: ['Onírico', 56], luminoso: ['Luminoso', 76], jugueton: ['Juguetón', 108], heroico: ['Heroico', 92], solemne: ['Solemne', 50], dramatico: ['Dramático', 96], inquieto: ['Inquieto', 88], misterioso: ['Misterioso', 60]};
// recursos armónicos: qué incluye cada nivel (los nombres y las reglas están en engine.js)
const LEVELS = {no: [], sutil: ['dominantes', 'prestamo', 'retardos'], marcado: ['dominantes', 'prestamo', 'retardos', 'tritono', 'tonicizacion', 'polirritmia'], experimental: Object.keys(Engine.RESOURCES)};
const RES = [['Sin cambiar de tonalidad', ['dominantes', 'prestamo', 'tritono', 'retardos']], ['Cambios de centro o de pulso', ['tonicizacion', 'metrica', 'polirritmia']], ['Fuera del sistema tonal', ['cuartal', 'politonal', 'atonal']]];
const genreOf = k => GENRES.map(g => g[1][k]).find(Boolean), style = () => set.genre === 'chacona' ? set.style : set.genre === 'libre' || set.style === 'propio' ? set.genre : set.genre + '+' + set.style;
const DEF = {inst: 'piano', genre: 'chacona', vol: 80, melody: 65, color: 'sutil', staves: 40, ink: 58, contrast: 70, detail: 70, isolate: 30, cutaway: false, invert: false, mode: 'solo', page: 'v', fill: 'no', style: 'nostalgico', music: 40, hand: '5,8', fifths: -5, tempo: 66, title: 'Retrato', author: ''};
const touch = matchMedia('(pointer:coarse)').matches, narrow = matchMedia('(max-width:759px)');
let saved = {}; try { saved = JSON.parse(localStorage.getItem('rostro-en-clave') || '{}'); } catch {}
const set = {...DEF, ...(touch && narrow.matches ? {staves: 32} : {}), ...saved};
let auto = saved.auto ?? true;   // el tempo lo propone la obra hasta que la persona mueve el control
// en el celular arranca con notas un poco más grandes
const groups = (sel, list) => sel.replaceChildren(...list.map(([label, items]) => { const g = document.createElement('optgroup'); g.label = label; g.append(...items.map(([v, n]) => new Option(n, v))); return g; }));
groups($('inst'), [...new Set(Object.values(INST).map(v => v.g))].map(g => [g, Object.entries(INST).filter(e => e[1].g === g).map(([k, v]) => [k, v.n])]));
groups($('genre'), GENRES.map(([n, o]) => [n, Object.entries(o).map(([k, v]) => [k, v[0]])]));
$('style').replaceChildren(new Option('El del género', 'propio'), ...Object.entries(MOODS).map(([k, v]) => new Option(v[0], k))); if (!MOODS[set.style] && set.style !== 'propio' && set.style !== 'libre') set.style = 'nostalgico';
// detalle: pentagramas por página y compases que entran en cada línea
const sizes = f => { const o = [24, 32, 40, 48].map(n => [n, `${Engine.layout({staves: n, fifths: f, wide: $('page').value === 'h'}).bars} compases, ${n} pentagramas`]), s = $('staves'); if (!s.options.length) s.replaceChildren(...o.map(([n, x]) => new Option(x, n))); else o.forEach(([, x], i) => { if (s.options[i].text !== x) s.options[i].text = x; }); };
sizes(set.fifths);
if (!INST[set.inst]) set.inst = 'piano'; if (set.style === 'libre') { set.style = 'nostalgico'; set.genre = 'libre'; } if (!genreOf(set.genre)) set.genre = 'chacona';
// el carácter va con todos los géneros; la chacona siempre lleva uno y «Solo la imagen», ninguno
if (set.genre !== 'chacona' && !saved.moods) set.style = 'propio'; let lastMood = MOODS[set.style] ? set.style : 'nostalgico';
const moods = () => { const g = $('genre').value, s = $('style'), own = s.options[0]; own.hidden = own.disabled = g === 'chacona'; own.text = g === 'libre' ? 'No se aplica' : 'El del género'; s.disabled = g === 'libre'; if (g === 'chacona' && !MOODS[s.value]) s.value = lastMood; if (g === 'libre') s.value = 'propio'; };
$('res').replaceChildren(...RES.map(([n, ks]) => { const f = document.createElement('fieldset'), l = document.createElement('legend'); l.textContent = n; f.append(l, ...ks.map(k => { const a = document.createElement('label'), i = document.createElement('input'); a.className = 'k'; i.type = 'checkbox'; i.id = 'r-' + k; a.append(i, Engine.RESOURCES[k]); return a; })); return f; }));
const chosen = () => Object.keys(Engine.RESOURCES).filter(k => $('r-' + k).checked), mark = list => Object.keys(Engine.RESOURCES).forEach(k => $('r-' + k).checked = list.includes(k));
mark(LEVELS[set.color] || saved.mine || LEVELS.sutil);
for (const k in DEF) { const e = $(k); if (e.type === 'checkbox') e.checked = !!set[k]; else e.value = set[k]; }
moods();
const read = () => { for (const k in DEF) { const e = $(k); set[k] = e.type === 'checkbox' ? e.checked : typeof DEF[k] === 'number' ? +e.value : e.value; }
  for (const k of ['ink', 'contrast', 'detail', 'isolate', 'tempo', 'music', 'melody']) $(k + '-o').textContent = set[k]; $('inst-note').textContent = INST[set.inst].note; $('genre-note').textContent = genreOf(set.genre)[2]; $('mel').hidden = set.genre === 'libre'; $('mus').hidden = set.genre === 'libre'; $('color-box').hidden = $('res-box').hidden = set.genre === 'libre'; queueMicrotask(glow); sizes(set.fifths); $('zoom-o').textContent = Math.round(crop.z * 100) + ' %';
  try { localStorage.setItem('rostro-en-clave', JSON.stringify({...set, auto, moods: 1, mine: chosen()})); } catch {} };
// luz: cada barra lleva encendido el tramo recorrido
const glow = () => document.querySelectorAll('input[type=range]').forEach(e => e.style.setProperty('--p', (e.value - e.min) / (e.max - e.min) * 100 + '%'));
addEventListener('input', glow);
const say = t => $('msg').textContent = t;

// ---------- foto y encuadre ----------
let bg = 'con', cut = null, face = null, img = null, crop = {x: .5, y: .5, z: 1}, score = null, ops = null, job = 0, warn = '';
const lay = () => ({wide: set.page === 'h', staves: set.staves, fifths: set.fifths, narrow: INST[set.inst].narrow, kind: INST[set.inst].kind});
const photo = () => bg === 'sin' && cut ? cut.img : img;
const drawPhoto = (ctx, w, h, src = photo(), back = '#fff') => { const s = Math.max(w / img.width, h / img.height) * crop.z;
  ctx.fillStyle = back; ctx.fillRect(0, 0, w, h); ctx.imageSmoothingQuality = 'high'; const x = w / 2 - crop.x * img.width * s, y = h / 2 - crop.y * img.height * s, a = img.width * s; ctx.drawImage(src, x, y, a, img.height * s);
  // en la hoja horizontal una foto angosta no llega a los costados: sus bordes se funden con el papel
  if (back === '#fff') for (const [e, d] of [[x, 1], [x + a, -1]]) if (d > 0 ? e > 1 : e < w - 1) { const m = a * .12, g = ctx.createLinearGradient(e, 0, e + d * m, 0); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); ctx.fillStyle = g; ctx.fillRect(d > 0 ? e - 2 : e - m, 0, m + 2, h); } };
const zoomMin = () => { const c = $('crop'), a = c.width / img.width, b = c.height / img.height; return set.page === 'h' ? Math.min(a, b) / Math.max(a, b) : 1; };   // vertical: la foto siempre cubre la hoja
function clampCrop() { const lo = zoomMin(), within = (h, v) => Math.min(Math.max(h, 1 - h), Math.max(Math.min(h, 1 - h), v)); crop.z = Math.min(8, Math.max(lo, crop.z)); const c = $('crop'), s = Math.max(c.width / img.width, c.height / img.height) * crop.z, hx = c.width / 2 / s / img.width, hy = c.height / 2 / s / img.height;
  crop.x = within(hx, crop.x); crop.y = within(hy, crop.y); $('zoom').value = Math.log(crop.z / lo) / Math.log(8 / lo) * 100; }
function preview() { if (!img) return; const c = $('crop'), L = Engine.layout(lay()); c.width = 680; c.height = Math.round(680 * L.H / L.W); clampCrop(); drawPhoto(c.getContext('2d'), c.width, c.height); read(); }

let cascade;
function findFace() {
  cascade ??= pico.unpack_cascade(Int8Array.from(atob(CASCADE), c => c.charCodeAt(0)));
  const k = Math.min(1, 480 / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, px = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) px[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  let r = pico.run_cascade({pixels: px, nrows: h, ncols: w, ldim: w}, cascade, {shiftfactor: .08, minsize: Math.min(w, h) * .12, maxsize: Math.max(w, h), scalefactor: 1.08});
  r = pico.cluster_detections(r, .2).filter(q => q[3] > 6).sort((a, b) => b[3] * b[2] - a[3] * a[2]);
  return r[0] && {y: r[0][0] / h, x: r[0][1] / w, s: r[0][2] / w};
}
function autoCrop() { preview(); let f = null; try { f = findFace(); } catch (e) { console.warn(e); } face = f;
  warn = f ? '' : 'No encontré el rostro automáticamente: arrastrá la foto y usá el zoom para encuadrarlo. ';
  if (f) { const c = $('crop'), base = Math.max(c.width / img.width, c.height / img.height); crop.z = (set.page === 'h' ? c.height / (f.s * 1.85 * img.width) : c.width / (f.s * 1.36 * img.width)) / base; crop.x = f.x; crop.y = f.y - f.s * img.width / img.height * .04; }
  else crop = {x: .5, y: .5, z: set.page === 'h' ? .01 : 1};
  preview(); }
let kind = '';
async function load(src, name) { stop(); $('msg').classList.remove('bad');
  try { const i = new Image(); i.src = src; await i.decode();
    const k = Math.min(1, 2000 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = i.naturalWidth * k; c.height = i.naturalHeight * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); img = c;
  } catch { $('msg').classList.add('bad'); return say(/heic|heif/i.test(kind) ? 'Tu navegador no puede abrir fotos HEIC de iPhone. Guardala como JPG o abrí la app en Safari.' : 'No pude abrir esa imagen. Probá con un archivo JPG o PNG.'); }
  own = !name; if (own) count('foto', 'Subió una foto');
  cut = null; setBg('con'); const me = img;
  $('sample-note').textContent = name ? 'Muestra: ' + name + '.' : 'O probá con una de las esculturas de muestra.';
  autoCrop();
  if (!name) { say('Separando a la persona del fondo…'); try { await getCut(); } catch (e) { console.warn(e); } if (img !== me) return;
    if (cut) await ask(); if (img !== me) return; }
  if (narrow.matches && view() === 'compose' && booted) { dirty = true; return say('Foto lista. Elegí el instrumento y tocá «Crear partitura».'); }
  await make(!!booted); booted = true; }
// ---------- fondo ----------
let cutter = null, model = null;
function setBg(v) { bg = v; $('bg-' + v).checked = true; $('bg').dataset.v = v; $('retouch').hidden = v !== 'sin'; }
async function masks(inputs) { // en un Worker si se puede
  model ??= await (await fetch('recorte-modelo.json' + V)).json();
  return new Promise(res => { const local = () => setTimeout(() => res(inputs.map(i => Recorte.run(model, i))), 30), id = Math.random();
    try { if (!cutter) { cutter = new Worker('recorte.js' + V); cutter.fresh = true; } } catch { return local(); }
    cutter.onmessage = e => { if (e.data.id === id) res(e.data.masks); }; cutter.onerror = e => { e.preventDefault(); cutter = null; local(); };
    cutter.postMessage({id, m: cutter.fresh ? model : null, inputs}); cutter.fresh = false; }); }
async function getCut() { if (cut || !img) return; const src = img, N = Recorte.N, k = Math.min(1, 1100 / Math.max(src.width, src.height)), w = Math.round(src.width * k), h = Math.round(src.height * k);
  const canvas = (a, b) => { const c = document.createElement('canvas'); c.width = a; c.height = b; return [c, c.getContext('2d', {willReadFrequently: true})]; };
  // varias miradas: la foto entera y dos cuadrados alrededor del rostro, cada una también en espejo; lo que no convence a la mayoría es fondo
  const views = [[0, 0, src.width, src.height]]; if (face) for (const z of [3.4, 2.3]) { const d = Math.min(face.s * src.width * z, Math.max(src.width, src.height)); views.push([face.x * src.width - d / 2, face.y * src.height - d * (z > 3 ? .42 : .46), d, d]); }
  const inputs = views.flatMap(([x, y, a, b]) => [0, 1].map(flip => { const [, g] = canvas(N, N); g.fillStyle = '#888'; g.fillRect(0, 0, N, N); if (flip) { g.translate(N, 0); g.scale(-1, 1); } g.imageSmoothingQuality = 'high'; g.drawImage(src, -x * N / a, -y * N / b, src.width * N / a, src.height * N / b); const d = g.getImageData(0, 0, N, N).data, f = new Float32Array(N * N * 3); for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) f[i * 3 + c] = d[i * 4 + c] / 255; return f; }));
  const raw = await masks(inputs); if (img !== src) return;
  const out = views.map((_, k) => { const a = raw[k * 2], b = raw[k * 2 + 1], o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[y * N + x] = (a[y * N + x] + b[y * N + N - 1 - x]) / 2; return o; });
  const at = (m, u, v) => { u = Math.min(N - 1.001, Math.max(0, u * N - .5)); v = Math.min(N - 1.001, Math.max(0, v * N - .5)); const x = u | 0, y = v | 0, a = u - x, b = v - y, i = y * N + x; return (m[i] * (1 - a) + m[i + 1] * a) * (1 - b) + (m[i + N] * (1 - a) + m[i + N + 1] * a) * b; };
  let p = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; views.forEach(([X, Y, a, b], i) => { const u = ((x + .5) / k - X) / a, v = ((y + .5) / k - Y) / b, e = i ? Math.min(1, Math.max(0, Math.min(u, 1 - u, v, 1 - v) * 12)) * (1.4 + i * .5) : 1; if (e > 0) { s += at(out[i], u, v) * e; n += e; } }); p[y * w + x] = s / n; }
  const [ph, g] = canvas(w, h); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h); const im = g.getImageData(0, 0, w, h), gray = new Float32Array(w * h); for (let i = 0; i < w * h; i++) gray[i] = (im.data[i * 4] * .3 + im.data[i * 4 + 1] * .59 + im.data[i * 4 + 2] * .11) / 255;
  p = Recorte.keep(Recorte.refine(gray, p, w, h), w, h, face); let sum = 0; for (const v of p) sum += v; if (sum < w * h * .02) return;
  const [ac, ag] = canvas(w, h), ai = ag.createImageData(w, h); for (let i = 0; i < w * h; i++) { ai.data[i * 4 + 3] = Math.round(p[i] * 255); } ag.putImageData(ai, 0, 0);   // negro con transparencia
  const [cc] = canvas(src.width, src.height); cut = {img: cc, alpha: ac}; compose(); }
// arma la foto recortada sobre blanco a partir de la máscara
function compose() { const c = cut.img, g = c.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(cut.alpha, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-in'; g.drawImage(img, 0, 0); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
// retoque a mano: borra restos de fondo o recupera partes de la persona
function retouch() { return new Promise(res => { const d = $('touch'), c = $('t-canvas'), x = c.getContext('2d'), a = cut.alpha, g = a.getContext('2d'), k = Math.min(1, 1000 / Math.max(img.width, img.height)), past = []; c.width = img.width * k; c.height = img.height * k; let last = null;
  const show = () => { x.clearRect(0, 0, c.width, c.height); x.drawImage(cut.img, 0, 0, c.width, c.height); x.globalAlpha = .22; x.drawImage(img, 0, 0, c.width, c.height); x.globalAlpha = 1; $('t-undo').disabled = !past.length; };   // lo quitado se ve apenas, como guía
  const spot = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * a.width, (e.clientY - r.top) / r.height * a.height, $('t-size').value / r.width * a.width]; };
  const dab = e => { const [X, Y, w] = spot(e); g.save(); g.globalCompositeOperation = $('t-erase').checked ? 'destination-out' : 'source-over'; g.lineCap = 'round'; g.lineWidth = w; g.shadowColor = g.strokeStyle = '#000'; g.shadowBlur = w * .12; g.beginPath(); g.moveTo(...(last || [X - .01, Y])); g.lineTo(X, Y); g.stroke(); g.restore(); last = [X, Y]; compose(); show(); };
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); const s = document.createElement('canvas'); s.width = a.width; s.height = a.height; s.getContext('2d').drawImage(a, 0, 0); past.push(s); if (past.length > 12) past.shift(); last = null; dab(e); c.onpointermove = dab; };
  c.onpointerup = c.onpointercancel = () => { c.onpointermove = null; };
  $('t-undo').onclick = () => { const s = past.pop(); if (s) { g.clearRect(0, 0, a.width, a.height); g.drawImage(s, 0, 0); compose(); show(); } };
  $('t-done').onclick = () => d.close(); d.onclose = () => { preview(); res(); }; show(); d.showModal(); }); }
$('retouch').onclick = async () => { if (!cut) return; await retouch(); setBg('sin'); later(); };
function ask() { return new Promise(res => { const L = Engine.layout(lay()); for (const [id, s] of [['p-con', img], ['p-sin', cut.img]]) { const c = $(id); c.width = 480; c.height = Math.round(480 * L.H / L.W); drawPhoto(c.getContext('2d'), c.width, c.height, s); }
  const d = $('ask'), end = v => { setBg(v); d.onclose = null; if (d.open) d.close(); preview(); res(); };
  $('ask-con').onclick = () => end('con'); $('ask-sin').onclick = () => end('sin'); $('ask-touch').onclick = async () => { d.onclose = null; d.close(); await retouch(); end('sin'); }; d.onclose = () => end('con'); if (d.open) d.close(); d.showModal(); }); }
$('bg').addEventListener('change', async e => { const v = e.target.value; if (v === 'sin' && !cut) { say('Separando a la persona del fondo…'); const me = img; try { await getCut(); } catch (x) { console.warn(x); } if (img !== me) return;
    if (!cut) { setBg('con'); return say('No pude separar a la persona del fondo en esta foto. Probá con otra o usá «Desvanecer los bordes».'); } }
  setBg(v); preview(); later(); });
const takeFile = f => { if (!f) return; kind = f.type + ' ' + f.name; const u = URL.createObjectURL(f); load(u).finally(() => URL.revokeObjectURL(u)); };
$('photo-input').onchange = e => { takeFile(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', e => { e.preventDefault(); if ([...e.dataTransfer.types].includes('Files')) document.body.classList.add('drop'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); }); addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); takeFile(e.dataTransfer.files[0]); });
addEventListener('paste', e => { const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f) takeFile(f); });
const NAMES = {igea: 'una escultura griega antigua', nefertiti: 'el busto de Nefertiti'};
document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => load(SAMPLES[b.dataset.s], NAMES[b.dataset.s]));
$('auto').onclick = () => { autoCrop(); later(); };
$('crop').onpointerdown = e => { const c = $('crop'); c.setPointerCapture(e.pointerId); let px = e.clientX, py = e.clientY;
  c.onpointermove = m => { const r = c.getBoundingClientRect(), s = Math.max(r.width / img.width, r.height / img.height) * crop.z; crop.x -= (m.clientX - px) / s / img.width; crop.y -= (m.clientY - py) / s / img.height; px = m.clientX; py = m.clientY; preview(); };
  c.onpointerup = c.onpointercancel = () => { c.onpointermove = c.onpointerup = c.onpointercancel = null; later(); }; };
$('zoom').oninput = e => { const lo = zoomMin(); crop.z = lo * Math.pow(8 / lo, e.target.value / 100); preview(); later(); };

// ---------- generar ----------
let timer; // en el celular, mientras se compone no se recalcula: se hace todo junto al tocar «Crear partitura»
let dirty = false, booted = false; const view = () => $('app').dataset.view, go = v => { $('app').dataset.view = v; if (v === 'result') requestAnimationFrame(() => paint()); };
const later = () => { clearTimeout(timer); if (narrow.matches && view() === 'compose') { dirty = true; return; } timer = setTimeout(() => make(), 450); };
let worker = null;
function run(msg) { // el trabajo pesado va en un Worker; si no se puede, en la página
  return new Promise(async res => {
    const local = () => setTimeout(() => { const L = Engine.layout(msg.layout); res(Engine.compose(L, Engine.prepare(msg.gray, msg.w, msg.h, msg.image), msg.opt)); }, 30);
    if (worker) worker.terminate(); worker = null;
    try { worker = new Worker('engine.js' + V); } catch { return local(); }
    worker.onmessage = e => { if (e.data.sc) { const s = e.data.sc; s.L = {...Engine.layout(msg.layout), ...s.L}; res(s); } else { $('busy').firstChild.style.width = 10 + e.data.p * 90 + '%'; if (Espera.on) { Espera.set(.06 + e.data.p * .9); phase(e.data.p); } } };
    worker.onerror = e => { e.preventDefault(); worker = null; local(); };
    worker.postMessage(msg);
  });
}
const phase = p => $('phase').textContent = p < .2 ? 'Mirando el rostro…' : p < .55 ? 'Eligiendo los acordes…' : 'Escribiendo las notas…';
const used = () => { count('genero-' + set.genre, 'Género: ' + genreOf(set.genre)[0]); count('instrumento-' + set.inst, 'Instrumento: ' + INST[set.inst].n); };   // lo elegido al escuchar, descargar o filmar
let own = false;
async function make(show = false) { if (!img) return; dirty = false; clearTimeout(timer); stop(); read(); const id = ++job;
  const L = Engine.layout(lay()), w = Math.round(L.W * Engine.R), h = Math.round(L.H * Engine.R), c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', {willReadFrequently: true}); drawPhoto(x, w, h); const d = x.getImageData(0, 0, w, h).data, gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) gray[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255;
  let alpha = null; if (bg === 'sin' && cut) { x.clearRect(0, 0, w, h); drawPhoto(x, w, h, cut.alpha, 'transparent'); const q = x.getImageData(0, 0, w, h).data; alpha = new Float32Array(w * h); for (let i = 0; i < w * h; i++) alpha[i] = q[i * 4 + 3] / 255; }
  const born = performance.now(); if (show) { const c = $('crop'); phase(0); go('making'); Espera.start(c); Espera.set(.05); }
  $('busy').style.display = 'block'; $('busy').firstChild.style.width = '6%'; say('Escribiendo las notas…');
  const [hn, hs] = set.hand.split(',').map(Number), span = Math.min(hs, INST[set.inst].span || 99), maxN = Math.min(hn, INST[set.inst].max);
  const sc = await run({id, w, h, gray, layout: lay(), opt: {maxN, span, fifths: set.fifths, cutaway: set.cutaway, style: style(), tempo: set.tempo, melody: set.melody / 100, color: Object.fromEntries(chosen().map(k => [k, 1])), music: set.music / 100, ensemble: set.mode === 'ens'},
    image: {isolate: set.isolate / 100, local: set.detail / 100, detail: set.detail / 100, contrast: set.contrast / 100, bright: 1 - set.ink / 100, invert: set.invert, alpha}});
  if (id !== job) return; $('busy').style.display = 'none'; score = sc; if (auto) { $('tempo').value = Math.round(baseTempo() * Engine.mood(sc)); } retitle(); facts(); if (own) count('partitura', 'Partitura creada con foto propia');
  if (view() === 'making') { Espera.set(1); const wait = Math.max(0, 2200 - performance.now() + born); await new Promise(r => setTimeout(r, wait + 700)); if (id !== job) return; go('result'); setTimeout(() => { if (view() !== 'making') Espera.stop(); }, 700); } }
const meta = () => { const I = INST[set.inst], st = Engine.STYLES[style()], ens = set.mode === 'ens', mood = MOODS[set.style]?.[0].toLowerCase(), name = st?.name || 'Chacona', form = !st ? 'Retrato sonoro' : name + (!mood ? '' : ' ' + (/^(Chacona|Canción|Bossa|Balada|Imagen)/.test(name) ? mood.replace(/o$/, 'a').replace(/ón$/, 'ona') : mood));
  return {title: set.title || 'Retrato', author: set.author, tempo: set.tempo, ensemble: ens, subtitle: form + ' ' + (ens ? I.ens(Engine.layout(lay()).nsys) : I.solo), word: st ? st.word || 'espressivo' : '',
    part: I.p || I.n, parts: I.parts, abbr: I.abbr, program: I.prog, programs: I.progs, pedal: !!(['piano', 'rhodes'].includes(set.inst) && st && !st.dry), flat: !!I.flat,
    footer: ens ? 'Todos leen la página a la vez, de izquierda a derecha.' : 'Se lee como cualquier partitura: de izquierda a derecha y de arriba hacia abajo.'}; };
// el carácter también mueve el tempo de cada género: solemne lo frena, juguetón lo empuja
const baseTempo = () => { const g = $('genre').value, m = MOODS[$('style').value]; return g === 'chacona' ? m[1] : Math.round(genreOf(g)[1] * (m && g !== 'libre' ? Math.sqrt(m[1] / 72) : 1)); };
function retitle() { if (!score) return; read(); if (score.fill !== set.fill) { Engine.sustain(score, set.fill === 'si'); score.fill = set.fill; } score.opt.tempo = set.tempo; score.opt.melody = set.melody / 100; ops = Engine.draw(score, meta()); paint(); }

// ---------- pantalla ----------
let zoom = 0; const wide = matchMedia('(min-width:760px)');   // zoom 0 = hoja entera
function paint() { if (!score) return; const L = score.L, v = $('view'), full = document.fullscreenElement || wide.matches, room = innerHeight < 521 ? 20 : full ? 56 : 24, byW = v.clientWidth - room, fitW = Math.max(120, Math.min(byW, (v.clientHeight - room) * L.pageW / L.pageH)), w = zoom ? zoom * L.pageW : fitW, h = w * L.pageH / L.pageW;
  $('stage').classList.toggle('zoomed', zoom > 0);
  $('sheet').style.width = w + 'px'; $('sheet').style.height = h + 'px';
  let k = w / L.pageW * Math.max(2, devicePixelRatio || 1); k = Math.min(k, Math.sqrt((touch ? 9e6 : 15.5e6) / (L.pageW * L.pageH)));
  const c = $('score'); c.width = L.pageW * k; c.height = L.pageH * k; Out.canvas(c.getContext('2d'), ops, k, L); veil(); }
const scale = f => { const v = $('view'), L = score?.L; if (!L) return; const old = $('sheet').clientWidth / L.pageW, z = Math.min(22, Math.max(1.5, old * f)), fx = (v.scrollLeft + v.clientWidth / 2) / v.scrollWidth, fy = (v.scrollTop + v.clientHeight / 2) / v.scrollHeight;
  zoom = z; paint(); v.scrollLeft = fx * v.scrollWidth - v.clientWidth / 2; v.scrollTop = fy * v.scrollHeight - v.clientHeight / 2; };
// zoom con dos dedos, o con Ctrl y la rueda
{ const v = $('view'); let d0 = 0, w0 = 0; const gap = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); let f = 1;
  v.addEventListener('touchstart', e => { if (e.touches.length === 2) { d0 = gap(e); f = 1; const r = $('sheet').getBoundingClientRect(); $('sheet').style.transformOrigin = `${(e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left}px ${(e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top}px`; } }, {passive: true});
  v.addEventListener('touchmove', e => { if (e.touches.length === 2 && d0) { e.preventDefault(); f = gap(e) / d0; $('sheet').style.transform = `scale(${f})`; } }, {passive: false});
  v.addEventListener('touchend', () => { if (!d0) return; d0 = 0; $('sheet').style.transform = ''; const L = score?.L; if (!L || Math.abs(f - 1) < .06) return; const whole = Math.min(v.clientWidth - 24, (v.clientHeight - 24) * L.pageW / L.pageH) / L.pageW; if ($('sheet').clientWidth / L.pageW * f <= whole * 1.05) { zoom = 0; paint(); } else scale(f); });
  v.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); scale(Math.exp(-e.deltaY * .004)); } }, {passive: false}); }
$('in').onclick = () => scale(1.5); $('out').onclick = () => scale(1 / 1.5); $('fit').onclick = () => { zoom = 0; paint(); };
const ro = new ResizeObserver(() => { $('stage').style.setProperty('--deck', document.querySelector('.deck').offsetHeight + 10 + 'px'); if (!zoom) paint(); }); ro.observe($('view')); document.fonts?.ready.then(paint);
// comparar: la foto se corre sobre la partitura como un telón
function veil() { const on = $('compare').getAttribute('aria-pressed') === 'true', c = $('veil'); $('split-box').hidden = !on; c.style.display = $('seam').style.display = on && score ? 'block' : 'none'; if (!on || !score) return;
  const L = score.L, k = $('sheet').clientWidth / L.pageW, p = +$('split').value; c.style.left = L.x0 * k + 'px'; c.style.top = L.top * k + 'px'; c.style.width = L.W * k + 'px'; c.style.height = L.H * k + 'px';
  const W = 900, H = Math.round(900 * L.H / L.W); if (c.dataset.job !== String(job) || c.height !== H) { c.width = W; c.height = H; const x = c.getContext('2d'); drawPhoto(x, W, H); const d = x.getImageData(0, 0, W, H), q = d.data; for (let i = 0; i < q.length; i += 4) q[i] = q[i + 1] = q[i + 2] = q[i] * .3 + q[i + 1] * .59 + q[i + 2] * .11; x.putImageData(d, 0, 0); c.dataset.job = job; }
  c.style.clipPath = `inset(0 ${100 - p}% 0 0)`; const s = $('seam').style; s.left = (L.x0 + L.W * p / 100) * k + 'px'; s.top = L.top * k + 'px'; s.height = L.H * k + 'px'; }
$('compare').onclick = () => { const b = $('compare'); b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); veil(); }; $('split').oninput = veil;
$('room').onclick = async () => { const solo = on => { $('app').classList.toggle('solo', on); $('room').textContent = on ? 'Salir' : 'Modo sala'; zoom = 0; paint(); }; if ($('app').classList.contains('solo')) return solo(false);   // sin pantalla completa disponible, la obra ocupa toda la página
  try { document.fullscreenElement ? await document.exitFullscreen() : await $('stage').requestFullscreen(); } catch { solo(true); } };
document.addEventListener('fullscreenchange', () => { zoom = 0; $('room').textContent = document.fullscreenElement ? 'Salir' : 'Modo sala'; paint(); });
$('back').onclick = () => { stop(); go('compose'); };
$('create').onclick = () => { if (narrow.matches && !dirty && score) return go('result'); make(true); };
const any = a => a[Math.floor(Math.random() * a.length)];
$('luck').onclick = () => { auto = true; $('inst').value = any(Object.keys(INST)); $('genre').value = any(GENRES.flatMap(g => Object.keys(g[1])).filter(k => k !== 'libre')); $('style').value = any(Object.keys(MOODS)); if ($('genre').value !== 'chacona' && Math.random() < .4) $('style').value = 'propio'; moods(); $('fifths').value = any([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4]);
  $('tempo').value = baseTempo(); make(true); };
$('open-obra').onclick = () => { $('saved').textContent = ''; $('obra').showModal(); }; $('obra').onclick = e => { if (e.target === $('obra')) $('obra').close(); };
narrow.addEventListener('change', () => { if (!narrow.matches && view() === 'compose') go('result'); });
if (narrow.matches) go('compose');

const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const total = () => Engine.clock(score, set.mode === 'ens').at(-1) * 30 / set.tempo;
function facts() { if (!score) return; const r = Engine.report(score), ok = !r.bad && !r.cross && !r.hard, chamber = INST[set.inst].kind, SP = {8: 'octava', 9: 'novena', 7: 'séptima', 6: 'sexta', 5: 'quinta'}[r.maxSpan] || 'cuarta';
  const list = [[nf.format(r.notes), 'notas'], [score.L.S, 'pentagramas'], [score.L.bars, 'compases por línea'], [nf.format(set.mode === 'ens' ? score.L.bars : r.bars), 'compases en total'], [mmss(total()), 'duración'], [score.held ? nf.format(score.held) : nf.format(score.mute), score.held ? 'compases sostenidos con notas largas' : 'compases en silencio'], [r.maxN, 'notas por pentagrama a la vez, como máximo'], [SP, 'mayor apertura de un acorde'], [nf.format(+(set.tempo / 30 * Engine.speed(score, set.mode === 'ens')).toFixed(1)), 'acordes por segundo, como máximo']];
  if (set.genre !== 'libre') list.push([Math.round(r.inside * 100) + ' %', 'de las notas, dentro del acorde']);
  $('facts').replaceChildren(...list.map(([a, b]) => { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = b; v.textContent = a; d.append(t, v); return d; }));
  $('verdict').textContent = ok ? 'Revisado: todos los compases suman 4/4' + (chamber === 'symphony' ? ', y cada nota está en el registro de su sección y tiene quién la toque' : chamber ? ' y cada acorde se puede digitar en la afinación del instrumento' : ', las manos no se cruzan y cada acorde respeta el instrumento y el alcance elegidos') + (chamber === 'symphony' ? '. Los contrabajos suenan una octava más abajo de lo escrito.' : '. Para que sea más cómoda, bajá el tempo o el alcance.') : 'Hay compases por corregir en esta versión.';
  $('work').textContent = meta().title; $('work-sub').textContent = meta().subtitle; $('work-data').textContent = `${nf.format(r.notes)} notas · ${mmss(total())} · negra = ${set.tempo}`;
  const H = Object.entries(r.heard); $('heard-box').hidden = !H.length;
  $('heard').replaceChildren(...H.map(([k, l]) => { const b = document.createElement('button'), n = document.createElement('span'), w = document.createElement('small'), [y, c] = l[Math.floor(l.length / 2)], ens = set.mode === 'ens'; n.textContent = Engine.RESOURCES[k];
    w.textContent = (ens ? '' : `sistema ${y + 1}, `) + `compás ${c + 1}` + (l.length > 1 ? ` · ${l.length} veces` : ''); b.append(n, w); b.setAttribute('aria-label', `Escuchar ${n.textContent}, ${w.textContent}`); w.textContent = (ens ? '' : `sist. ${y + 1}, `) + `c. ${c + 1}` + (l.length > 1 ? ` · ${l.length}×` : ''); b.onclick = () => { $('obra').close(); start((ens ? 0 : y * score.L.cols) + Math.max(0, c - 1) * 8); }; return b; }));
  $('time').textContent = '0:00 / ' + mmss(total()); $('seek').value = 0; say(warn + (warn ? '' : 'Lista. Tocá cualquier compás para escuchar desde ahí.')); }

$('genre').addEventListener('input', () => { auto = true; if (set.genre === 'chacona') { lastMood = set.style; $('style').value = 'propio'; } moods(); $('tempo').value = baseTempo(); stop(); });
$('color').addEventListener('input', () => { const v = $('color').value; if (LEVELS[v]) mark(LEVELS[v]); else $('res-box').open = true; later(); });
$('res').addEventListener('change', () => { const c = chosen().sort().join(); $('color').value = Object.keys(LEVELS).find(k => [...LEVELS[k]].sort().join() === c) || 'propio'; later(); });
$('style').addEventListener('input', () => { auto = true; $('tempo').value = baseTempo(); stop(); });
for (const k of ['staves', 'ink', 'contrast', 'detail', 'isolate', 'cutaway', 'invert', 'hand', 'fifths', 'style', 'genre', 'music', 'melody', 'mode', 'inst']) $(k).addEventListener('input', () => { read(); if (k === 'staves' || k === 'fifths') preview(); later(); });
$('mode').addEventListener('input', stop);
$('page').addEventListener('input', () => { stop(); read(); if (img) autoCrop(); later(); }); $('vol').addEventListener('input', () => { read(); if (master) master.gain.setTargetAtTime(loud(), ac.currentTime, .03); }); $('inst').addEventListener('input', () => { stop(); sounds(set.inst).catch(() => {}); });
$('tempo').addEventListener('input', () => { auto = false; });
for (const k of ['title', 'author', 'tempo', 'fill']) $(k).addEventListener('input', () => { stop(); retitle(); facts(); });

// el título y la firma también se cambian desde la cabecera y desde «Exportar video»: todos los campos escriben en el mismo
const twins = [...document.querySelectorAll('[data-of]')], fillNames = () => { for (const e of twins) e.value = $(e.dataset.of).value; }; let naming = 0;
const applyNames = () => { clearTimeout(naming); naming = 0; $('title').dispatchEvent(new Event('input')); };
for (const e of twins) { e.addEventListener('input', () => { $(e.dataset.of).value = e.value; clearTimeout(naming); naming = setTimeout(applyNames, 250); }); e.addEventListener('keydown', k => { if (k.key === 'Enter') { k.preventDefault(); e.blur(); if (naming) applyNames(); if ($('name').open) $('name').close(); } }); }
$('rename').onclick = () => { if (!score) return; fillNames(); $('name').showModal(); const e = twins.find(x => $('name').contains(x)); e.focus(); e.select(); };
$('name-ok').onclick = () => $('name').close(); $('name').onclose = () => { if (naming) applyNames(); }; $('name').onclick = e => { if (e.target === $('name')) $('name').close(); };

// ---------- sonido ----------
let ac = null, master = null, dry = null, send = null, hallNow = null, play = null, asked = 0, seeking = false, meter = null, wave = null, level = 0; const banks = {}, halls = {}, loud = () => (set.vol / 100) ** 1.6 * 1.25;
// Banco de grabaciones: una o dos intensidades, una muestra cada dos o tres semitonos, con su corrección de afinación.
function sound(k) { return banks[k] ??= (async () => { const res = await fetch(`sonido-${k}.json${V}`); if (!res.ok) throw Error(res.status); const j = await res.json(), dc = new OfflineAudioContext(2, 1, touch ? 24000 : 32000);
  const layers = j.layers || [Object.fromEntries(Object.entries(j.notes).map(([m, b]) => [m, [b, 0, j.gain * 1.1]]))], sus = j.layers ? j.sus : 1;
  const one = async ([b, cents, g]) => { const buf = await dc.decodeAudioData(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer), d = buf.getChannelData(0), sr = buf.sampleRate; let pk = 0; for (const v of d) pk = Math.max(pk, Math.abs(v)); let i = 0; while (i < d.length && Math.abs(d[i]) < pk * .02) i++;
    const n = {buf, off: Math.max(0, i / sr - .003), cents, g};
    if (sus) { const len = d.length / sr, a = len > 3.4 ? 1.4 : .9, z = Math.min(len - .45, 3.9), A = Math.floor(sr * a), B = Math.floor(sr * z), X = Math.floor(sr * .45);   // bucle con fundido para sostener la nota
      if (B - A > X * 1.5) { for (let c = 0; c < buf.numberOfChannels; c++) { const q = buf.getChannelData(c); for (let y = 0; y < X; y++) { const w = y / X; q[B - X + y] = q[B - X + y] * Math.sqrt(1 - w) + q[A - X + y] * Math.sqrt(w); } } n.loop = [A / sr, B / sr]; } }
    return n; };
  const out = []; for (const l of layers) { const e = Object.entries(l), v = await Promise.all(e.map(x => one(x[1]))); out.push(e.map((x, i) => [+x[0], v[i]])); }
  return out; })().catch(e => { delete banks[k]; throw e; }); }
const bankNames = i => { const I = INST[i]; return [...new Set([...(I.rows || [[i]]).flat(), ...(I.trem || []), ...(I.low ? [I.low] : [])])]; };
async function sounds(i, tick) { const names = bankNames(i), o = {}; let n = 0; await Promise.all(names.map(async k => { o[k] = await sound(k); tick?.(++n, names.length); })); return o; }
function pick(bank, n, v) { const at = l => l.reduce((a, b) => Math.abs(b[0] - n) < Math.abs(a[0] - n) ? b : a); let best = at(bank[v > .5 ? bank.length - 1 : 0]);
  if (Math.abs(best[0] - n) > 4) for (const l of bank) { const c = at(l); if (Math.abs(c[0] - n) < Math.abs(best[0] - n)) best = c; }
  return [best[1], 2 ** ((n - best[0]) / 12 - best[1].cents / 1200)]; }
// Sala: primeras reflexiones y una cola en la que los agudos se apagan antes que los graves
const hall = sec => halls[sec] ??= room(ac, sec);
function room(ac, sec) { const sr = ac.sampleRate, n = Math.floor(sr * (sec + .1)), ir = ac.createBuffer(2, n, sr), pre = Math.floor(sr * .022);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let a = 0, b = 0; for (let i = pre; i < n; i++) { const t = (i - pre) / sr, w = Math.random() * 2 - 1; a += (w - a) * .06; b += (w - b) * .35; d[i] = (a * 2.6 * Math.exp(-6.2 * t / sec) + (b - a) * 1.1 * Math.exp(-7.5 * t / sec) + (w - b) * .4 * Math.exp(-14 * t / sec)) * Math.min(1, t / .03); }
    for (const [ms, g] of [[11, .5], [17, .42], [23, .36], [31, .3], [41, .24], [53, .2]]) d[Math.floor(sr * (ms + c * 2.3) / 1000)] += g * (c ? -1.4 : 1.4); }
  const v = ac.createConvolver(); v.buffer = ir; return v; }
function rig(ac, vol) { const comp = ac.createDynamicsCompressor(), lim = ac.createDynamicsCompressor(), knob = (n, o) => { for (const k in o) n[k].value = o[k]; };
  knob(comp, {threshold: -16, knee: 18, ratio: 2.5, attack: .012, release: .25}); knob(lim, {threshold: -3, knee: 0, ratio: 20, attack: .002, release: .1});
  const master = ac.createGain(); master.gain.value = vol; comp.connect(master).connect(lim).connect(ac.destination); const send = ac.createBiquadFilter(); send.type = 'highpass'; send.frequency.value = 160; return {master, lim, send, dry: comp}; }
function studio() { if (master) return; const r = rig(ac, loud()); ({master, send, dry} = r); meter = ac.createAnalyser(); meter.fftSize = 1024; wave = new Float32Array(1024); r.lim.connect(meter); }
function stop() { asked++; $('play').textContent = 'Escuchar'; if (!play) return; clearInterval(play.iv); cancelAnimationFrame(play.raf); play.wake?.release().catch(() => {}); const g = play.gain; g.gain.setTargetAtTime(0, ac.currentTime, .04); setTimeout(() => g.disconnect(), 400); play = null; $('stage').classList.remove('on'); $('stage').style.setProperty('--lvl', 0); $('cursor').style.display = 'none'; if (score) { $('time').textContent = '0:00 / ' + mmss(total()); $('seek').value = 0; glow(); } }
// Prepara la obra desde un punto dado sobre cualquier contexto de audio: el de los parlantes o el del video
function band(ac, bank, from, dry, send, lead = .15) { const I = INST[set.inst], ens = set.mode === 'ens', L = score.L, st = Engine.STYLES[style()], by = new Map(); for (const e of Out.timeline(score, ens)) if (e.t >= from) { if (!by.has(e.t)) by.set(e.t, []); by.get(e.t).push(e); }
  const ts = [...by.keys()].sort((a, b) => a - b), end = L.cols * (ens ? 1 : L.nsys), q = 30 / set.tempo, clk = Engine.clock(score, ens), dyn = Engine.dynamics(score), pedal = I.pedal && st && !st.dry, art = !pedal && st?.art || 1, gain = ac.createGain();
  const t0 = ac.currentTime + lead, when = t => { t = Math.min(end, t); const i = Math.floor(t), f = t - i; return t0 + (clk[i] + (f ? (clk[i + 1] - clk[i]) * f : 0) - clk[from]) * q; };
  gain.gain.value = (ens ? .75 : 1) * (I.loop ? 1.1 : 1.35); gain.connect(dry); gain.connect(send);
  const rows = I.rows || [[set.inst]], seats = (I.pan || [0]).map(p => { const n = ac.createStereoPanner(); n.pan.value = p; n.connect(gain); return n; });
  const strike = tt => { const at = Math.max(ac.currentTime, when(tt)), m = new Map();
      for (const e of by.get(tt)) { const row = e.s % rows.length, names = rows[row], N = e.midi.length, tr = e.trem && I.trem;
        const put = (n, k, name) => { const key = n + name + row, o = m.get(key) || {n, name, row, c: 0, v: 0, off: 0}; o.c++; o.v = Math.max(o.v, I.flat ? .7 : Engine.velocity(score, dyn, e, e.s, k)); o.off = Math.max(o.off, pedal ? Math.ceil((e.t + e.len) / 8) * 8 : e.t + (tr ? e.len : Math.max(.45, e.len * art))); m.set(key, o); };
        e.midi.forEach((n, k) => put(n, k, tr ? I.trem[row] : names[1] && (row === I.tuba ? k === N - 1 && N > 1 : k >= Math.ceil(N / 2)) ? names[1] : names[0]));
        if (I.low && row === rows.length - 1) put(e.midi[N - 1] - 12, N - 1, I.low); }   // los contrabajos doblan el bajo a la octava
      for (const o of m.values()) { const [smp, rate] = pick(bank[o.name], o.n, I.one ? 1 : o.v), t = at + Math.random() * .009, off = Math.max(t + .06, when(o.off)), hz = 440 * 2 ** ((o.n - 69) / 12);
        const v = smp.g * o.v ** 1.7 * (I.level ? I.level[o.row] : 1) * Math.sqrt(o.c) / (ens || I.level ? Math.sqrt(1 + m.size * .2) : 1), g = ac.createGain(), f = ac.createBiquadFilter();
        f.type = 'lowpass'; f.Q.value = .3; f.frequency.value = I.flat ? 15000 : Math.min(15500, (bank[o.name].length > 1 && !I.one ? 4500 : 2200) + 11000 * o.v * o.v + hz * 2);
        for (const [cents, amp] of I.chorus ? [[-7, .72], [8, .72]] : [[0, 1]]) { const s = ac.createBufferSource(), a = ac.createGain(); s.buffer = smp.buf; s.playbackRate.value = rate * 2 ** (cents / 1200); a.gain.value = amp; if (smp.loop) { s.loop = true; [s.loopStart, s.loopEnd] = smp.loop; }
          s.connect(a).connect(f); s.start(t, smp.off + (cents > 0 ? .02 : 0)); s.stop(off + I.rel * 7); s.onended = () => g.disconnect(); }
        if (I.loop) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .035); } else g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, off, I.rel);
        f.connect(g).connect(seats[Math.min(seats.length - 1, o.row)]); } };
  return {L, ens, end, q, clk, gain, t0, ts, when, strike}; }
async function start(from = 0) { if (!score) return; stop(); const ticket = asked, I = INST[set.inst]; ac ??= new (window.AudioContext || webkitAudioContext)(); try { navigator.audioSession.type = 'playback'; } catch {} ac.resume(); studio();   // en iPhone suena aunque esté en silencio
  $('play').textContent = 'Cargando…'; let bank; try { bank = await sounds(set.inst, (a, b) => { if (ticket === asked && b > 1) $('play').textContent = `Cargando ${a}/${b}`; }); } catch { if (ticket === asked) { $('play').textContent = 'Escuchar'; say('No se pudo cargar el sonido del instrumento. Volvé a intentarlo.'); } return; }
  if (ticket !== asked) return;
  const rv = hall(I.hall || 2), wet = ac.createGain(); if (hallNow) hallNow.forEach(n => n.disconnect()); send.disconnect(); wet.gain.value = I.wet; send.connect(rv); rv.connect(wet); wet.connect(dry); hallNow = [rv, wet];
  const {L, ens, end, q, clk, gain, t0, ts, when, strike} = band(ac, bank, from, dry, send), me = play = {gain}; let i = 0;
  me.iv = setInterval(() => { while (i < ts.length && when(ts[i]) < ac.currentTime + .5) strike(ts[i++]); }, 60);
  count('escuchar', 'Escuchó una obra'); used(); $('play').textContent = 'Detener'; $('stage').classList.add('on'); navigator.wakeLock?.request('screen').then(w => play === me ? me.wake = w : w.release()).catch(() => {}); const cur = $('cursor'); cur.style.display = 'block'; let lastSys = -1;
  const tick = () => { if (play !== me) return; const now = clk[from] + Math.max(0, (ac.currentTime - t0) / q); let p = me.p ?? from; while (p < end && clk[p + 1] <= now) p++; me.p = p; if (now > clk[end] + 5) return stop();
    const pp = Math.min(end - 1, p), sys = ens ? 0 : Math.floor(pp / L.cols), k = $('sheet').clientWidth / L.pageW, y = (L.staffY(sys * L.group) - 1.8) * k;
    cur.style.left = (L.cx[pp % L.cols] - .7) * k + 'px'; cur.style.width = 1.4 * k + 'px'; cur.style.top = y + 'px'; cur.style.height = (ens ? L.H : L.group * Engine.PITCH) * k + 'px'; $('time').textContent = mmss(Math.min(now, clk[end]) * q) + ' / ' + mmss(total()); if (!seeking) { $('seek').value = pp / end * 1000; $('seek').style.setProperty('--p', pp / end * 100 + '%'); }
    meter.getFloatTimeDomainData(wave); let e = 0; for (const x of wave) e += x * x; level += (Math.min(1, Math.sqrt(e / wave.length) * 4) - level) * .18; $('stage').style.setProperty('--lvl', level.toFixed(3));   // la luz respira con el sonido
    if (sys !== lastSys) { lastSys = sys; const v = $('view'); if (zoom && !ens && (y < v.scrollTop || y + 90 > v.scrollTop + v.clientHeight)) v.scrollTop = y - 40; }
    me.raf = requestAnimationFrame(tick); }; tick(); }
$('seek').oninput = () => seeking = true; $('seek').onchange = () => { seeking = false; if (score) { const L = score.L, bars = L.bars * (set.mode === 'ens' ? 1 : L.nsys); start(Math.min(bars - 1, Math.floor($('seek').value / 1000 * bars)) * 8); } };
// teclado: espacio, +, −, 0, C y F
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || $('ask').open || $('obra').open || $('touch').open || $('video').open || $('name').open || /^(INPUT|SELECT|TEXTAREA|BUTTON|SUMMARY)$/.test(e.target.tagName) || e.target.getAttribute?.('role') === 'tab') return; const b = {' ': 'play', '+': 'in', '=': 'in', '-': 'out', '0': 'fit', c: 'compare', C: 'compare', f: 'room', F: 'room'}[e.key]; if (b) { e.preventDefault(); $(b).click(); } });
$('play').onclick = () => play || $('play').textContent.startsWith('Cargando') ? stop() : start();
$('score').onclick = e => { if (!score) return; const L = score.L, r = $('score').getBoundingClientRect(), k = r.width / L.pageW, x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k, sys = Math.min(L.nsys - 1, Math.max(0, Math.floor((y - L.top) / (L.group * Engine.PITCH)))), bar = Math.min(L.bars - 1, Math.max(0, Math.floor((x - L.x0) / L.barW)));
  start((set.mode === 'ens' ? 0 : sys * L.cols) + bar * 8); };

// ---------- descargas ----------
let dl = null; window.claude?.use?.('downloads').then(d => dl = d);
const slug = () => (set.title || 'retrato').normalize('NFD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'retrato';
document.querySelectorAll('[data-x]').forEach(b => b.onclick = async () => { if (!score) return; const x = b.dataset.x, m = meta(); let data, ext, type;
  if (x === 'a3' || x === 'a4') { data = Out.pdf(ops, score.L, x.toUpperCase()); ext = 'pdf'; type = 'application/pdf'; }
  else if (x === 'png') { const c = document.createElement('canvas'), L = score.L, k = Math.sqrt(15.5e6 / (L.pageW * L.pageH)); c.width = L.pageW * k; c.height = L.pageH * k; Out.canvas(c.getContext('2d'), ops, k, L); data = await new Promise(r => c.toBlob(r)); ext = 'png'; type = 'image/png'; }
  else { data = Out.zip({[slug() + '.musicxml']: new TextEncoder().encode(Out.musicxml(score, m)), [slug() + '.mid']: Out.midi(score, m)}); ext = 'zip'; type = 'application/zip'; }
  keep(data instanceof Blob ? data : new Blob([data], {type}), slug() + '.' + ext, $('saved')); });
async function keep(blob, name, out) {
  try { if (dl) await dl.save({filename: name, data: blob});
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); }
    out.textContent = 'Archivo listo: ' + name; const x = name.split('.').pop(), v = x === 'mp4' || x === 'webm'; count(v ? 'guardar-video' : 'descargar-' + x, v ? 'Guardó un video' : 'Descargó ' + x.toUpperCase()); used(); } catch (e) { out.textContent = (e.code === 'declined' ? 'Descarga cancelada.' : e.code === 'host_unavailable' ? 'Esta app no puede guardar archivos: abrí la página en un navegador.' : 'No se pudo guardar el archivo. Volvé a intentarlo.'); } }

// ---------- video ----------
// Empieza pegado a las notas que suenan, se aleja y termina mostrando el rostro entero. Todo se arma en el dispositivo.
{ const d = $('video'), opt = n => d.querySelector(`[name=${n}]:checked`).value; let task = null, file = null, url = null;
  const face = s => { d.dataset.s = s; }, clear = () => { if (url) URL.revokeObjectURL(url); url = file = null; $('v-out').removeAttribute('src'); $('v-out').load(); };
  // ---- desde qué compás se filma ----
  let cue = null, mine = false;
  function prepare() { const L = score.L, ens = set.mode === 'ens', q = 30 / set.tempo, clk = Engine.clock(score, ens), end = L.cols * (ens ? 1 : L.nsys), out = 2.2, hit = new Uint8Array(end + 1), sing = new Uint8Array(end + 1);
    for (const e of Out.timeline(score, ens)) { hit[e.t] = 1; if (e.s % L.group === 0) sing[e.t] = 1; }
    const room0 = () => (+opt('v-len') - out) / q, span = a => { let b = a, h = 0, g = 0, gap = 0, hole = 0; const r = room0(); while (b < end && clk[b] - clk[a] < r) { h += hit[b]; g += sing[b]; gap = hit[b] ? 0 : gap + 1; hole = Math.max(hole, gap); b++; } return {b, h, g, hole, full: clk[b] - clk[a] >= r - .01, secs: Math.min(+opt('v-len'), (clk[end] - clk[a]) * q + out)}; };
    // la última salida posible deja al menos unos segundos de música
    let max = end - 8; while (max > 0 && (clk[end] - clk[max]) * q + out < 10) max -= 8;
    // sugerido: donde la música es más continua y canta la voz de arriba, de preferencia cerca del centro del rostro
    const best = () => { let from = 0, top = -1e9; for (let a = 0; a < end; a += 8) { const {b, h, g, hole, full} = span(a); if (a && !full) break; const n = b - a, mid = (a + n / 2) / L.cols, v = h / n + .5 * g / n - .04 * Math.min(12, Math.max(0, hole - 2)) - (ens ? 0 : .5 * Math.abs(mid / L.nsys - .45)) - .15 * Math.abs((a % L.cols + n / 2) / L.cols - .5) - (n < L.cols && a % L.cols + n > L.cols ? .15 : 0); if (v > top) { top = v; from = a; } } return from; };
    cue = {L, ens, q, clk, end, out, hit, span, best, max, from: 0}; mine = false; aim(best()); }
  function aim(a) { const {L, ens, max, span} = cue; cue.from = a = Math.max(0, Math.min(max, a - a % 8)); const s = span(a), bar = a / 8, last = Math.ceil(s.b / 8), num = $('v-from'); num.max = max / 8 + 1; if (document.activeElement !== num || +num.value !== bar + 1) num.value = bar + 1;
    $('v-where').textContent = (ens ? '' : `Línea ${Math.floor(bar / L.bars) + 1}, compás ${bar % L.bars + 1}. `) + `Se filma hasta el ${last}.`; $('v-less').disabled = !bar; $('v-more').disabled = a >= max; $('v-best').disabled = !mine;
    $('v-tip').textContent = s.secs < +opt('v-len') - .5 ? `La obra termina antes: el video va a durar ${Math.round(s.secs)} segundos.` : s.h / (s.b - a) < .45 ? 'Este pasaje tiene bastante silencio.' : ''; map(); }
  function map() { const {L, ens, from, span} = cue, c = $('v-map'), src = $('score'), W = 480, H = Math.round(W * L.H / L.W), k = W / L.W, z = src.width / L.pageW, x = c.getContext('2d'); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    x.globalCompositeOperation = 'source-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high'; x.drawImage(src, L.x0 * z, L.top * z, L.W * z, L.H * z, 0, 0, W, H); x.globalCompositeOperation = 'multiply';
    const h = ens ? H : L.group * Engine.PITCH * k, top = y => ens ? 0 : y * L.group * Engine.PITCH * k, w = L.barW * k; for (let b = from / 8; b < Math.ceil(span(from).b / 8); b++) { x.fillStyle = '#b9ff1f'; x.globalAlpha = .75; x.fillRect(b % L.bars * w, top(Math.floor(b / L.bars)), w + 1, h); }
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; const X = from / 8 % L.bars * w, Y = top(Math.floor(from / 8 / L.bars)); x.strokeStyle = '#000'; x.lineWidth = 9; x.strokeRect(X, Y, w, h); x.strokeStyle = '#2dffc8'; x.lineWidth = 5; x.strokeRect(X, Y, w, h); }
  const choose = a => { mine = true; if (play) stop(); aim(a); };
  { const c = $('v-map'), at = e => { const r = c.getBoundingClientRect(), {L, ens} = cue, b = Math.max(0, Math.min(L.bars - 1, Math.floor((e.clientX - r.left) / r.width * L.bars))), y = ens ? 0 : Math.max(0, Math.min(L.nsys - 1, Math.floor((e.clientY - r.top) / r.height * L.nsys))); choose((y * L.bars + b) * 8); };
    c.onpointerdown = e => { c.setPointerCapture(e.pointerId); at(e); c.onpointermove = at; }; c.onpointerup = c.onpointercancel = () => { c.onpointermove = null; }; }
  $('v-less').onclick = () => choose(cue.from - 8); $('v-more').onclick = () => choose(cue.from + 8); $('v-best').onclick = () => { if (play) stop(); mine = false; aim(cue.best()); };
  $('v-from').oninput = () => { const n = Math.round(+$('v-from').value); if (n >= 1) choose((n - 1) * 8); }; $('v-from').onblur = () => { $('v-from').value = cue.from / 8 + 1; };
  for (const e of d.querySelectorAll('[name=v-len]')) e.addEventListener('change', () => aim(mine ? cue.from : cue.best()));
  $('v-hear').onclick = () => $('play').textContent === 'Escuchar' ? start(cue.from) : stop(); new MutationObserver(() => { const s = $('play').textContent; $('v-hear').textContent = s === 'Escuchar' ? 'Escuchar desde acá' : s; }).observe($('play'), {childList: true, characterData: true, subtree: true});
  const open = () => { if (!score) return; stop(); if ($('obra').open) $('obra').close(); clear(); $('v-msg').textContent = ''; face('ask'); prepare(); fillNames(); d.showModal(); };
  $('open-video').onclick = $('obra-video').onclick = open; $('v-close').onclick = () => d.close(); d.onclose = () => { stop(); task?.abort(); task = null; clear(); }; d.onclick = e => { if (e.target === d && d.dataset.s !== 'work') d.close(); };
  $('v-stop').onclick = () => { task?.abort(); task = null; face('ask'); }; $('v-again').onclick = () => { clear(); $('v-msg').textContent = ''; face('ask'); };
  const bar = (p, t) => { $('v-bar').style.width = p * 100 + '%'; if (t) $('v-step').textContent = t; $('v-pct').textContent = Math.round(p * 100) + ' %'; };
  $('v-go').onclick = async () => { stop(); if (naming) applyNames(); const me = task = new AbortController(), live = () => { if (me.signal.aborted) throw new DOMException('', 'AbortError'); }; clear(); $('v-msg').textContent = ''; face('work'); bar(0, 'Preparando la música…');
    ac ??= new (window.AudioContext || webkitAudioContext)(); ac.resume(); let wake; navigator.wakeLock?.request('screen').then(w => wake = w).catch(() => {});
    try { const {L, ens, q, clk, end, out} = cue, I = INST[set.inst], from = cue.from, secs = cue.span(from).secs;
      const bank = await sounds(set.inst); live(); bar(.03);
      const sr = 48000, last = secs - out + .1, render = async whole => { const off = new OfflineAudioContext(2, Math.ceil(secs * sr), sr), r = rig(off, .9), rv = room(off, I.hall || 2), wet = off.createGain(); wet.gain.value = I.wet; r.send.connect(rv); rv.connect(wet); wet.connect(r.dry);
      const b = band(off, bank, from, r.dry, r.send, .35), ts = b.ts.filter(t => b.when(t) < last); let i = 0; const upTo = s => { while (i < ts.length && b.when(ts[i]) < s) b.strike(ts[i++]); };
      r.master.gain.setValueAtTime(.9, secs - 1.3); r.master.gain.linearRampToValueAtTime(0, secs - .05);
      if (off.suspend && !whole) { upTo(3); for (let s = 2; s < secs - 1; s += 2) off.suspend(s).then(() => { upTo(s + 3); bar(.03 + .12 * s / secs); off.resume(); }); } else upTo(1e9);
      return off.startRendering(); };
      let sound = await render(false); live(); if (Film.loud(sound) < 1e-4) { sound = await render(true); live(); }   // si salió mudo, otra vez sin pausas
      bar(.15, 'Filmando la partitura…');
      let photo = null; if ($('v-photo').checked) { photo = document.createElement('canvas'); photo.width = 1100; photo.height = Math.round(1100 * L.H / L.W); const x = photo.getContext('2d'); drawPhoto(x, photo.width, photo.height); const m = x.getImageData(0, 0, photo.width, photo.height), p = m.data; for (let k = 0; k < p.length; k += 4) p[k] = p[k + 1] = p[k + 2] = p[k] * .3 + p[k + 1] * .59 + p[k + 2] * .11; x.putImageData(m, 0, 0); }
      const at = s => { const v = Math.max(0, s - .35) / q + clk[from]; let p = from; while (p < end - 1 && clk[p + 1] <= v) p++; return [p, Math.min(1, (v - clk[p]) / (clk[p + 1] - clk[p]))]; };
      const res = await Film.make({ops, L, ens, at, secs, last, sound, photo, ac, V, size: {v: [1080, 1920], c: [1080, 1080], h: [1920, 1080]}[opt('v-size')], title: meta().title, sub: meta().subtitle, signal: me.signal, tick: p => bar(.15 + .85 * p)});
      live(); file = new File([res.blob], slug() + '.' + res.ext, {type: res.blob.type}); url = URL.createObjectURL(file); $('v-out').poster = res.poster; $('v-out').src = url; $('v-share').hidden = !!dl || !navigator.canShare?.({files: [file]}); $('v-info').textContent = `${Math.round(secs)} segundos · ${nf.format(+(file.size / 1e6).toFixed(1))} MB · ${res.ext.toUpperCase()}`; face('done'); count('crear-video', 'Creó un video'); used();
    } catch (e) { if (e.name !== 'AbortError') { console.warn(e); face('ask'); $('v-msg').textContent = e.message === 'sin-video' ? 'Este navegador no puede crear videos. Probá con Chrome, Edge o Safari actualizados.' : 'No se pudo crear el video. Volvé a intentarlo, o probá con una duración menor.'; } }
    finally { wake?.release().catch(() => {}); if (task === me) task = null; } };
  $('v-save').onclick = () => file && keep(file, file.name, $('v-msg')); $('v-share').onclick = () => navigator.share({files: [file], title: meta().title}).catch(() => {}); }
self.Rostro = {get cut() { return cut; }, get score() { return score; }};   // para pruebas
// Sugerencias: se envían a Web3Forms, que las reenvía al correo asociado a la clave de correo.js. Sin clave, la sección no aparece.
{ const key = String(self.CLAVE_CORREO || '').trim(), msg = t => { $('i-msg').textContent = t; };
  $('ideas').hidden = !(site && /^[\w-]{20,60}$/.test(key));
  $('i-form').onsubmit = async e => { e.preventDefault(); const text = $('i-text').value.trim(), mail = $('i-mail').value.trim();
    if (text.length < 3) { msg('Escribí tu mensaje antes de enviarlo.'); return $('i-text').focus(); }
    if (!$('i-mail').checkValidity()) { msg('Revisá el correo: parece incompleto. También podés dejarlo vacío.'); return $('i-mail').focus(); }
    if ($('i-send').disabled) return; $('i-send').disabled = true; $('i-send').textContent = 'Enviando…'; msg('');
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), 20000);
    try { const r = await fetch('https://api.web3forms.com/submit', {method: 'POST', signal: stop.signal, headers: {'Content-Type': 'application/json', Accept: 'application/json'},
        body: JSON.stringify({access_key: key, subject: 'Sugerencia para FaceToScore', from_name: 'FaceToScore', message: text, ...(mail && {email: mail}), version: BUILD, botcheck: $('i-bot').checked})});
      const d = await r.json().catch(() => ({})); if (!r.ok || d.success === false) throw 0;
      $('i-form').reset(); msg('¡Gracias! Tu sugerencia fue enviada.'); count('sugerencia', 'Sugerencia enviada'); }
    catch { msg('No se pudo enviar. Tu mensaje sigue acá: revisá la conexión y probá de nuevo.'); }
    finally { clearTimeout(late); $('i-send').disabled = false; $('i-send').textContent = 'Enviar'; } }; }
load(SAMPLES.igea, NAMES.igea).then(() => setTimeout(() => sounds(set.inst).catch(() => {}), 1500));
}
