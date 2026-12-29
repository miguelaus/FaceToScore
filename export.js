/* Salidas: canvas, PDF vectorial, MusicXML y MIDI. */
const Out = (() => {
  const paths = {};
  function glyphPath(n) { if (paths[n]) return paths[n]; const p = new Path2D();
    for (const [o, ...a] of GLYPHS[n].p) o === 'M' ? p.moveTo(...a) : o === 'L' ? p.lineTo(...a) : o === 'C' ? p.bezierCurveTo(...a) : p.closePath();
    return paths[n] = p; }

  function canvas(ctx, ops, k, L, ox = 0, oy = 0) {        // k = píxeles por espacio; ox, oy: esquina desde la que se dibuja
    const X = -ox * k, Y = -oy * k; ctx.setTransform(k, 0, 0, k, X, Y); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, L.pageW, L.pageH); ctx.fillStyle = '#000';
    for (const o of ops) {
      if (o[0] === 'r') ctx.fillRect(o[1], o[2], o[3], o[4]);
      else if (o[0] === 'g') { ctx.setTransform(k * o[4], 0, 0, -k * o[5], k * o[2] + X, k * o[3] + Y); ctx.fill(glyphPath(o[1])); ctx.setTransform(k, 0, 0, k, X, Y); }
      else { ctx.font = `${o[6] === 'i' ? 'italic ' : o[6] === 'b' ? 'bold ' : ''}${o[4]}px "Old Standard TT", "Times New Roman", serif`;
        ctx.textAlign = {c: 'center', r: 'right', l: 'left'}[o[5]]; ctx.fillText(o[1], o[2], o[3]); }
    }
  }

  // Anchos de Times (roman) por carácter, para centrar el texto del PDF
  const TW = (() => { const w = {}, set = (s, v) => { for (const c of s) w[c] = v; };
    set("abdghknopquvxy0123456789$_", 500); set('ceaz', 444); set('fI|', 333); set('ijlt', 278); set('rsJ', 389); set('.,: ;/', 250); set("()-'", 333); set('=+<>', 564);
    set('mM', 800); set('w', 722); set('ADGHKNOQUVXY', 722); set('BCR', 667); set('ELTZ', 611); set('FPS', 556); set('W', 944); return w; })();
  const base = c => c.normalize('NFD')[0];
  function pdf(ops, L, size) {
    const paper = size === 'A3' ? [841.89, 1190.55] : [595.28, 841.89], [PW, PH] = L.pageW > L.pageH ? paper.reverse() : paper, k = PW / L.pageW, f = n => +n.toFixed(3);
    const used = [...new Set(ops.filter(o => o[0] === 'g').map(o => o[1]))], enc = s => [...s].map(c => { const u = c.charCodeAt(0);
      const b = u < 256 ? u : {'—': 151, '–': 150, '’': 146, '‘': 145, '“': 147, '”': 148, '·': 183}[c] || 63; return '\\' + b.toString(8).padStart(3, '0'); }).join('');
    const body = [`${f(k)} 0 0 ${f(-k)} 0 ${f(PH)} cm 0 g`];
    for (const o of ops) {
      if (o[0] === 'r') body.push(`${f(o[1])} ${f(o[2])} ${f(o[3])} ${f(o[4])} re f`);
      else if (o[0] === 'g') body.push(`q ${f(o[4])} 0 0 ${f(-o[5])} ${f(o[2])} ${f(o[3])} cm /${o[1]} Do Q`);
      else { const w = [...o[1]].reduce((a, c) => a + (TW[base(c)] || 500), 0) / 1000 * o[4] * (o[6] === 'b' ? 1.05 : .97), x = o[2] - (o[5] === 'c' ? w / 2 : o[5] === 'r' ? w : 0);
        body.push(`BT /T${o[6] || 'r'} ${o[4]} Tf 1 0 0 -1 ${f(x)} ${f(o[3])} Tm (${enc(o[1])}) Tj ET`); }
    }
    const objs = [], add = s => objs.push(s), stream = (d, s) => `<<${d}/Length ${s.length}>>\nstream\n${s}\nendstream`;
    const g0 = 8, xo = used.map((n, i) => `/${n} ${g0 + i} 0 R`).join(' ');
    add('<</Type/Catalog/Pages 2 0 R>>'); add('<</Type/Pages/Kids[3 0 R]/Count 1>>');
    add(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Contents 4 0 R/Resources<</Font<</Tr 5 0 R/Tb 6 0 R/Ti 7 0 R>>/XObject<<${xo}>>>>>>`);
    add(stream('', body.join('\n')));
    for (const n of ['Times-Roman', 'Times-Bold', 'Times-Italic']) add(`<</Type/Font/Subtype/Type1/BaseFont/${n}/Encoding/WinAnsiEncoding>>`);
    for (const n of used) add(stream('/Type/XObject/Subtype/Form/BBox[-5 -15 30 15]', GLYPHS[n].p.map(([o, ...a]) => o === 'Z' ? 'h' : a.join(' ') + ' ' + {M: 'm', L: 'l', C: 'c'}[o]).join('\n') + '\nf'));
    let out = '%PDF-1.4\n'; const off = [];
    objs.forEach((s, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${s}\nendobj\n`; });
    const xr = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`;
    return Uint8Array.from(out, c => c.charCodeAt(0));
  }

  const x = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const TYPE = {1: 'whole', 2: 'half', 4: 'quarter', 8: 'eighth'};
  function musicxml(sc, meta) {
    const {L, opt} = sc, nsys = L.nsys, keys = L.kind === 'keys', per = keys ? 1 : L.group;   // partes por sistema: el teclado reúne dos pentagramas
    const parts = [...Array((meta.ensemble ? nsys : 1) * per).keys()], row = p => p % per, start = p => Math.floor(p / per);
    const dyn = Engine.STYLES[opt.style] && !meta.flat ? Engine.dynamics(sc) : null, name = p => (keys ? meta.part : meta.parts[row(p)]) + (meta.ensemble ? ' ' + (start(p) + 1) : '');
    const SIGN = {g: ['G', 2, 0], g8b: ['G', 2, -1], c: ['C', 3, 0], f: ['F', 4, 0]};
    const clef = (sys, p) => (keys ? [0, 1] : [row(p)]).map((k, i) => { const [s, l, c] = SIGN[L.clefs[k]], o = c + Engine.register(sys, L);
      return `<clef number="${i + 1}"><sign>${s}</sign><line>${l}</line>${o ? `<clef-octave-change>${o}</clef-octave-change>` : ''}</clef>`; }).join('');
    const hand = (s, b, k) => sc.staves[s][b].map(e => {
      const st = `<voice>${k * 4 + 1}</voice>`, sf = `<staff>${k + 1}</staff>`;
      if (e.rest) return `<note><rest${e.full ? ' measure="yes"' : ''}/><duration>${e.len}</duration>${st}${e.full ? '' : `<type>${TYPE[e.type]}</type>`}${sf}</note>`;
      return e.pos.slice().reverse().map((p, i) => { const q = Engine.pitch(L, s, p, opt.fifths, b), sign = (L.signs?.[s * L.cols + e.col] || []).find(k => k[0] === p);
        return `<note>${i ? '<chord/>' : ''}<pitch><step>${q.step}</step>${q.alter ? `<alter>${q.alter}</alter>` : ''}<octave>${q.octave}</octave></pitch><duration>${e.len}</duration>${st}<type>${TYPE[e.type]}</type>${'<dot/>'.repeat(e.dots)}${sign ? `<accidental>${sign[1]}</accidental>` : ''}${e.type === 1 ? '' : `<stem>${Engine.stemDown(e, e.pos) ? 'down' : 'up'}</stem>`}${sf}${e.beam && !i ? `<beam number="1">${e.beam}</beam>` : ''}${e.trem !== undefined && !i ? `<notations><ornaments><tremolo type="single">${e.type === 8 ? 2 : 3}</tremolo></ornaments></notations>` : ''}</note>`; }).join('');
    }).join('');
    const measure = (p, sys, b, num, first) => { const s = sys * L.group + (keys ? 0 : row(p));
      return `<measure number="${num}">` + (!meta.ensemble && b === 0 && sys ? '<print new-system="yes"/>' : '') +
      (first ? `<attributes><divisions>2</divisions><key><fifths>${opt.fifths}</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>${keys ? 2 : 1}</staves>${clef(sys, p)}</attributes>` :
        b === 0 && Engine.register(sys, L) !== Engine.register(sys - 1, L) ? `<attributes>${clef(sys, p)}</attributes>` : '') +
      (first && !p ? `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${meta.tempo}</per-minute></metronome></direction-type><sound tempo="${meta.tempo}"/></direction>${meta.word ? `<direction placement="above"><direction-type><words font-style="italic">${x(meta.word)}</words></direction-type></direction>` : ''}` : '') +
      (L.found?.metrica && !meta.ensemble && b === 0 && !p && [Math.floor(nsys / 3), nsys - Math.floor(nsys / 3)].includes(sys) ? (sys === Math.floor(nsys / 3) ? `<direction placement="above"><direction-type><metronome><beat-unit>${Engine.metric(opt) < 1 ? 'quarter' : 'eighth'}</beat-unit><beat-unit-dot/><beat-unit>quarter</beat-unit></metronome></direction-type><sound tempo="${Math.round(meta.tempo * Engine.metric(opt))}"/></direction>` : `<direction placement="above"><direction-type><words>Tempo I</words></direction-type><sound tempo="${meta.tempo}"/></direction>`) : '') +
      (() => { const F = Engine.STYLES[opt.style] && !p ? Engine.shape(sc, meta.ensemble) : null, u = !F ? -1 : meta.ensemble ? (b % 5 ? -1 : b / 5) : b ? -1 : sys; if (u < 0 || !F.word[u] || (L.found?.metrica && !meta.ensemble && sys === nsys - Math.floor(nsys / 3))) return ''; const v = Math.round(meta.tempo * F.f[u]);
        return `<direction placement="above"><direction-type><words font-weight="bold">${F.word[u]}</words></direction-type><direction-type><metronome parentheses="yes"><beat-unit>quarter</beat-unit><per-minute>${v}</per-minute></metronome></direction-type><sound tempo="${v}"/></direction>`; })() +
      (dyn && b === 0 && (sys === 0 || meta.ensemble || dyn[sys] !== dyn[sys - 1]) ? `<direction placement="below"><direction-type><dynamics><${Engine.DYN[dyn[sys]].replace('_', '')}/></dynamics></direction-type><staff>1</staff></direction>` : '') +
      hand(s, b, 0) + (keys ? '<backup><duration>8</duration></backup>' + hand(s + 1, b, 1) : '') + '</measure>'; };
    const bars = [...Array(L.bars).keys()], prog = p => (keys ? meta.program : meta.programs[row(p)]) + 1;
    return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n<score-partwise version="4.0"><work><work-title>${x(meta.title)}</work-title></work><part-list>` +
      parts.map(p => `<score-part id="P${p + 1}"><part-name>${x(name(p))}</part-name><score-instrument id="P${p + 1}-I1"><instrument-name>${x(name(p))}</instrument-name></score-instrument><midi-instrument id="P${p + 1}-I1"><midi-program>${prog(p)}</midi-program></midi-instrument></score-part>`).join('') + '</part-list>' +
      parts.map(p => `<part id="P${p + 1}">` + (meta.ensemble ? bars.map(b => measure(p, start(p), b, b + 1, b === 0)).join('') :
        [...Array(nsys).keys()].map(s => bars.map(b => measure(p, s, b, s * L.bars + b + 1, s === 0 && b === 0)).join('')).join('')) + '</part>').join('') + '</score-partwise>';
  }

  // Lista temporal común a la reproducción y al MIDI: {t,len (corcheas), s, col, midi[]}
  function timeline(sc, ensemble) { const ev = [];
    sc.staves.forEach((st, s) => st.forEach(b => b.forEach(e => { if (!e.rest) ev.push({c: e.c, pos: e.pos, t: e.col + (ensemble ? 0 : Engine.sysOf(sc.L, s) * sc.L.cols), held: e.held, trem: e.trem !== undefined, len: e.len, s, col: e.col, midi: e.midi}); })));
    return ev.sort((a, b) => a.t - b.t); }

  function midi(sc, meta) {
    const vl = n => { const b = [n & 127]; while (n >>= 7) b.unshift(n & 127 | 128); return b; }, u32 = n => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255];
    const tl = timeline(sc, meta.ensemble), dyn = Engine.dynamics(sc), clk = Engine.clock(sc, meta.ensemble), tempo = [0, 255, 88, 4, 4, 2, 24, 8]; let lastUs = 0, at = 0;
    for (let i = 0; i < clk.length - 1; i++) { const us = Math.round(6e7 / meta.tempo * (clk[i + 1] - clk[i])); if (us !== lastUs) { tempo.push(...vl(i * 240 - at), 255, 81, 3, us >> 16, us >> 8 & 255, us & 255); at = i * 240; lastUs = us; } }
    const tracks = [[...tempo, 0, 255, 47, 0]];
    const groups = meta.ensemble ? sc.L.S : sc.L.group;
    for (let g = 0; g < groups; g++) { const m = [];
      for (const e of tl) if ((meta.ensemble ? e.s : e.s % sc.L.group) === g) e.midi.forEach((n, k) => { const v = Math.max(1, Math.round(127 * Engine.velocity(sc, dyn, e, e.s, k))), N = e.trem ? e.len * 4 : 1, step = e.len * 240 / N;   // trémolo: cuatro golpes por corchea
        for (let i = 0; i < N; i++) m.push([e.t * 240 + i * step, 1, n, v], [e.t * 240 + (i + 1) * step - 6, 0, n, 0]); });
      // pedal: se renueva en cada compás, con la armonía
      if (Engine.STYLES[sc.opt.style] && meta.pedal) for (let q = 0; q < clk.length - 1; q += 8) m.push([q * 240 + 30, 2, 64, 127], [(q + 8) * 240 - 12, 2, 64, 0]);
      m.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let t = 0; const ch = [...Array(16).keys()].filter(c => c !== 9)[g % 15], d = [0, 192 | ch, meta.programs ? meta.programs[g % sc.L.group] : meta.program];
      for (const [q, on, n, v] of m) { d.push(...vl(q - t), (on === 2 ? 176 : on ? 144 : 128) | ch, n, v); t = q; } d.push(0, 255, 47, 0); tracks.push(d); }
    const out = [77, 84, 104, 100, 0, 0, 0, 6, 0, 1, 0, tracks.length, 1, 224];
    for (const t of tracks) { out.push(77, 84, 114, 107, ...u32(t.length)); for (const b of t) out.push(b); }
    return new Uint8Array(out);
  }
  function zip(files) {                     // zip sin compresión
    const crc = b => { let c = -1; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); } return ~c >>> 0; };
    const le = (n, k) => Array.from({length: k}, (_, i) => n >>> 8 * i & 255), parts = [], dir = []; let off = 0;
    for (const [name, data] of Object.entries(files)) { const nm = [...name].map(c => c.charCodeAt(0)), h = [...le(20, 2), ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0x5C21, 2), ...le(crc(data), 4), ...le(data.length, 4), ...le(data.length, 4), ...le(nm.length, 2), ...le(0, 2)];
      dir.push([80, 75, 1, 2, 20, 0, ...h, ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(off, 4), ...nm]);
      const head = Uint8Array.from([80, 75, 3, 4, ...h, ...nm]); parts.push(head, data); off += head.length + data.length; }
    const d = dir.flat(); parts.push(Uint8Array.from([...d, 80, 75, 5, 6, 0, 0, 0, 0, ...le(dir.length, 2), ...le(dir.length, 2), ...le(d.length, 4), ...le(off, 4), 0, 0]));
    return new Blob(parts, {type: 'application/zip'});
  }
  return {zip, canvas, pdf, musicxml, midi, timeline};
})();
if (typeof module !== 'undefined') module.exports = Out;
