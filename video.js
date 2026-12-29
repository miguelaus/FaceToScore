/* Filma la partitura: cámara, dibujo de cada cuadro y codificación. */
const Film = (() => {
  const FPS = 30, ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); }, ramp = (s, a, b) => ease((s - a) / (b - a));

  // Guion: hoja entera, tres segundos de acercamiento, ocho siguiendo la música, y otra vez la hoja entera hasta que llega la comparación con la foto.
  // En los videos cortos todo se achica en proporción; en los largos, lo que sobra se usa para seguir la música.
  function script(secs, photo) { const end = photo ? secs * .74 : secs, m = Math.min(1, end / 22.2), hold = 1.2 * m, near = hold + 3 * m, whole = 7.6 * m, away = 2.4 * m, back = end - whole; return {hold, near, leave: back - away, back}; }

  // Dónde mira la cámara en cada cuadro
  function camera({L, ens, at, secs, last, photo, size: [W, H], title}) {
    const wideShot = W > H, tall = H > W, flat = L.pageW > L.pageH, side = wideShot && title, k1 = Math.min(W * (tall ? .93 : side && flat ? .64 : .95) / L.pageW, H * .95 / L.pageH), k0 = Math.max(k1 * 2.4, Math.min(W, H) / (L.barW * 2.5));
    const px = side ? (flat ? W * .035 + L.pageW * k1 / 2 : W * .33) : W / 2, py = tall ? H * .455 : H / 2, N = Math.round(secs * FPS), out = [], S = script(secs, photo); let fx = null, fy = null;
    for (let f = 0; f < N; f++) { const s = f / FPS, [p, u] = at(Math.min(s, last)), c = p % L.cols, sys = ens ? 0 : Math.floor(p / L.cols);
      const x = L.cx[c] + (c < L.cols - 1 ? (L.cx[c + 1] - L.cx[c]) * u : 0), y = ens ? L.top + L.H * .42 : L.staffY(sys * L.group) + L.group * Engine.PITCH / 2 - 1.7;
      if (fx === null) { fx = x; fy = y; } else { fx += (x - fx) * .09; fy += (y - fy) * .07; }
      const e = s < S.leave ? 1 - ramp(s, S.hold, S.near) : ramp(s, S.leave, S.back), k = Math.exp(Math.log(k0) + (Math.log(k1) - Math.log(k0)) * e), w = (1 / k - 1 / k1) / (1 / k0 - 1 / k1);
      out.push({k, x: L.pageW / 2 + (fx - L.pageW / 2) * w, y: L.pageH / 2 + (fy - L.pageH / 2) * w, px: W / 2 + (px - W / 2) * (1 - w), py: H / 2 + (py - H / 2) * (1 - w), still: e >= 1, into: s < S.near, p, c, sys}); }
    return out; }

  function painter(o) { const {ops, L, ens, photo, secs, last, size: [W, H], title, sub} = o, cam = camera(o), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d', {alpha: false});
    // la hoja se dibuja vectorial, solo la parte que se ve, y se reutiliza mientras alcance
    const tile = document.createElement('canvas'); let T = null;
    const box = ops.map(q => q[0] === 'r' ? [q[1], q[2], q[1] + q[3], q[2] + q[4]] : q[0] === 'g' ? [q[2] - 2, q[3] - 7, q[2] + 5, q[3] + 7] : [-1e9, q[3] - q[4], 1e9, q[3] + q[4]]);
    const sheet = v => { const a = Math.max(0, v.x - v.px / v.k), b = Math.max(0, v.y - v.py / v.k), c = Math.min(L.pageW, v.x + (W - v.px) / v.k), d = Math.min(L.pageH, v.y + (H - v.py) / v.k);
      if (T && a >= T.a - 1e-6 && b >= T.b - 1e-6 && c <= T.c + 1e-6 && d <= T.d + 1e-6 && (v.still ? T.k === v.k : T.k >= v.k && T.k <= v.k * 1.5)) return T;
      const m = v.into ? .06 : .2, mx = v.still ? 1e9 : (c - a) * m, my = v.still ? 1e9 : (d - b) * m, k = v.still ? v.k : v.k * (v.into ? 1.4 : 1.04); T = {a: Math.max(0, a - mx), b: Math.max(0, b - my), c: Math.min(L.pageW, c + mx), d: Math.min(L.pageH, d + my), k};
      tile.width = Math.ceil((T.c - T.a) * k); tile.height = Math.ceil((T.d - T.b) * k); Out.canvas(tile.getContext('2d'), ops.filter((_, i) => { const q = box[i]; return q[2] > T.a && q[0] < T.c && q[3] > T.b && q[1] < T.d; }), k, L, T.a, T.b); return T; };
    const light = x.createRadialGradient(W / 2, H * .5, 0, W / 2, H * .5, Math.max(W, H) * .62); light.addColorStop(0, '#0f2b28'); light.addColorStop(.6, '#06100f'); light.addColorStop(1, '#000');
    const neon = (a, b) => { const g = x.createLinearGradient(a, 0, b, 0); g.addColorStop(0, '#c6ff3d'); g.addColorStop(.5, '#2dffc8'); g.addColorStop(1, '#38c6ff'); return g; };
    const words = (s, X, Y, max, px, font, color, align) => { x.fillStyle = color; x.textAlign = align; x.font = font(px); const w = x.measureText(s).width; if (w > max) x.font = font(px * max / w); x.fillText(s, X, Y); };
    const thin = p => `200 ${p}px Inter, system-ui, sans-serif`, reg = p => `400 ${p}px Inter, system-ui, sans-serif`;
    return {cv, N: cam.length, frame(f) { const v = cam[f], s = f / FPS, X = a => (a - v.x) * v.k + v.px, Y = a => (a - v.y) * v.k + v.py, t = sheet(v);
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.fillStyle = light; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high';
      v.still ? x.drawImage(tile, Math.round(X(t.a)), Math.round(Y(t.b))) : x.drawImage(tile, X(t.a), Y(t.b), tile.width / t.k * v.k, tile.height / t.k * v.k);
      const go = ramp(s, 0, .5) * (1 - ramp(s, last - .3, last + .3));   // la luz que sigue a las notas
      if (go > 0) { const y = L.staffY(v.sys * L.group) - 1.8, h = ens ? L.H : L.group * Engine.PITCH, w = L.cp * 1.1, wide = Math.max(w * v.k, 5); x.globalCompositeOperation = 'multiply'; x.globalAlpha = go * .75; x.fillStyle = '#b9ff1f'; x.beginPath(); x.roundRect(X(L.cx[v.c]) - wide / 2, Y(y), wide, h * v.k, Math.min(wide / 2, 14)); x.fill(); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; }
      const in0 = secs * .74, w = photo ? ramp(s, in0, in0 + secs * .07) - ramp(s, secs * .87, secs * .94) : 0;
      if (w > .001) { const a = X(L.x0), b = Y(L.top), aw = (L.W + .3) * v.k, ah = L.H * v.k, e = aw * w; x.save(); x.beginPath(); x.rect(a, b, e, ah); x.clip(); x.drawImage(photo, a, b, aw, ah); x.restore(); x.shadowColor = '#2dffc8'; x.shadowBlur = 18; x.fillStyle = '#00d3a4'; if (w < .999) x.fillRect(a + e - 2, b, 4, ah); x.shadowBlur = 0; }
      const tt = ramp(s, secs * .66, secs * .74); if (tt > 0 && W !== H) { x.globalAlpha = tt; x.textBaseline = 'alphabetic';
        if (H > W) { const b = Y(L.pageH), m = (H - b) / 2 + b; words(title, W / 2, m + 6, W * .86, 84, thin, '#fff', 'center'); words(sub, W / 2, m + 66, W * .86, 34, reg, '#a2a4ad', 'center'); x.fillStyle = neon(W / 2 - 60, W / 2 + 60); x.fillRect(W / 2 - 60 * tt, m + 108, 120 * tt, 3); }
        else { const a = X(L.pageW) + 90, m = W - a - 80; words(title, a, H / 2, m, 104, thin, '#fff', 'left'); words(sub, a + 4, H / 2 + 64, m, 34, reg, '#a2a4ad', 'left'); x.fillStyle = neon(a, a + 130); x.fillRect(a + 4, H / 2 + 108, 130 * tt, 3); }
        x.globalAlpha = 1; }
      const dark = 1 - ramp(s, 0, .5); if (dark > 0) { x.globalAlpha = dark; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.globalAlpha = 1; } }}; }

  const ok = async (E, c) => { try { return !!E && (await E.isConfigSupported(c)).supported; } catch { return false; } };
  const lib = V => bring('Mp4Muxer', 'mp4.js' + V);
  const bring = (name, src) => self[name] ? Promise.resolve() : new Promise((y, n) => { const s = document.createElement('script'); s.src = src; s.onload = () => y(); s.onerror = () => { s.remove(); n(Error('red')); }; document.head.append(s); });

  // Sonido codificado. Algunas versiones de Safari describen mal el AAC y el video sale mudo: la descripción (AAC-LC, 48 kHz, estéreo) la escribimos acá.
  const ASC = new Uint8Array([0x11, 0x90]);
  async function sing(S, audio) { const out = []; let bad = null; const ae = new AudioEncoder({error: e => bad ??= e, output: (c, m) => { let d = new Uint8Array(c.byteLength); c.copyTo(d); if (audio.codec !== 'opus' && d[0] === 255 && (d[1] & 0xF6) === 0xF0) d = d.slice(d[1] & 1 ? 7 : 9);   // sin encabezado ADTS
      let cfg = m?.decoderConfig; if (audio.codec !== 'opus') cfg = {codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, description: ASC}; out.push([d, c.type, c.timestamp, c.duration ?? 1024 / 48000 * 1e6, out.length ? undefined : {decoderConfig: cfg}]); }}), n = 4800;
    try { ae.configure(audio); for (let i = 0; i < S.length; i += n) { const m = Math.min(n, S.length - i), d = new Float32Array(m * 2); d.set(S.getChannelData(0).subarray(i, i + m)); d.set(S.getChannelData(1).subarray(i, i + m), m); const a = new AudioData({format: 'f32-planar', sampleRate: 48000, numberOfFrames: m, numberOfChannels: 2, timestamp: Math.round(i / 48000 * 1e6), data: d}); ae.encode(a); a.close(); }
      await ae.flush(); if (bad) throw bad; return out; } finally { if (ae.state !== 'closed') ae.close(); } }
  // Codificador propio: el mismo AAC en cualquier teléfono o computadora, sin depender del que traiga (o no) el navegador
  async function singSoft(S, V, signal) { await bring('AacModule', 'aac.js' + V); const M = await AacModule(), f = (n, k) => M.cwrap(n, 'number', Array(k).fill('number')), ctx = f('init_encoder', 3)(2, 48000, 192000); if (!ctx) throw Error('aac');
    const input = f('get_encode_input_ptr', 2), send = f('send_frame', 2), take = f('receive_packet', 1), data = f('get_encoded_data', 1), n = f('get_encoder_frame_size', 1)(ctx), L = S.getChannelData(0), R = S.getChannelData(1), out = [], len = n / 48000 * 1e6;
    const drain = () => { let z; while ((z = take(ctx)) > 0) { const p = data(ctx); out.push([M.HEAPU8.slice(p, p + z), 'key', Math.round(out.length * len), len, out.length ? undefined : {decoderConfig: {codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, description: ASC}}]); } };
    const x = new Float32Array(n * 2); let rest = performance.now(); for (let i = 0; i < S.length; i += n) { x.fill(0); for (let k = 0; k < n && i + k < S.length; k++) { x[2 * k] = L[i + k]; x[2 * k + 1] = R[i + k]; }
      const p = input(ctx, x.byteLength); M.HEAPU8.set(new Uint8Array(x.buffer), p); if (send(ctx, BigInt(i)) < 0) throw Error('aac'); drain(); if (performance.now() - rest > 40) { await new Promise(r => setTimeout(r)); signal.throwIfAborted(); rest = performance.now(); } }
    f('flush_encoder_start', 1)(ctx); drain(); if (out.length < S.length / n * .9) throw Error('aac'); return out; }
  const loud = b => { let e = 0, n = 0; for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i += 7) { e += d[i] * d[i]; n++; } } return Math.sqrt(e / Math.max(1, n)); };
  // Prueba: arma un archivo sólo de audio, lo abre y comprueba que suene. true, false, o null si este navegador no puede comprobarlo
  async function heard(parts, S) { try { const {Muxer, ArrayBufferTarget} = Mp4Muxer, target = new ArrayBufferTarget(), m = new Muxer({target, fastStart: 'in-memory', firstTimestampBehavior: 'offset', audio: {codec: 'aac', numberOfChannels: 2, sampleRate: 48000}}); for (const p of parts) m.addAudioChunkRaw(...p); m.finalize();
      const b = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(target.buffer); return loud(b) > loud(S) * .3; } catch (e) { console.warn('comprobación de audio', e); return null; } }

  // Cuadro por cuadro: sin saltos y sin esperar lo que dura el video
  async function encode(o, P, video, audio, parts) { const [W, H] = o.size, {Muxer, ArrayBufferTarget} = Mp4Muxer, target = new ArrayBufferTarget(); let bad = null; const err = e => bad ??= e;
    const mux = new Muxer({target, fastStart: 'in-memory', firstTimestampBehavior: 'offset', video: {codec: 'avc', width: W, height: H, frameRate: FPS}, audio: {codec: audio.codec === 'opus' ? 'opus' : 'aac', numberOfChannels: 2, sampleRate: 48000}});
    const ve = new VideoEncoder({output: (c, m) => mux.addVideoChunk(c, m), error: err});
    try { ve.configure(video); for (const p of parts) mux.addAudioChunkRaw(...p);
      let rest = performance.now(); for (let f = 0; f < P.N; f++) { if (bad) throw bad; o.signal.throwIfAborted(); P.frame(f); const v = new VideoFrame(P.cv, {timestamp: Math.round(f / FPS * 1e6), duration: Math.round(1e6 / FPS)}); ve.encode(v, {keyFrame: f % 60 === 0}); v.close();
        while (ve.encodeQueueSize > 4 && !bad) await new Promise(r => setTimeout(r, 4)); if (performance.now() - rest > 40) { o.tick(f / P.N); await new Promise(r => setTimeout(r)); rest = performance.now(); } }
      await ve.flush(); if (bad) throw bad; mux.finalize(); return {blob: new Blob([target.buffer], {type: 'video/mp4'}), ext: 'mp4'}; }
    finally { if (ve.state !== 'closed') ve.close(); } }

  // Navegadores sin codificador de audio (Safari anteriores a 26): se graba en tiempo real
  async function record(o, P, type) { const {ac, sound, secs, signal} = o; P.frame(0); const st = P.cv.captureStream(FPS), to = ac.createMediaStreamDestination(), src = ac.createBufferSource(), parts = []; src.buffer = sound; src.connect(to); await ac.resume();
    const rec = new MediaRecorder(new MediaStream([...st.getVideoTracks(), ...to.stream.getAudioTracks()]), {mimeType: type, videoBitsPerSecond: 9e6, audioBitsPerSecond: 192e3}), done = new Promise((y, n) => { rec.onstop = y; rec.onerror = e => n(e.error || Error('grabar')); }); rec.ondataavailable = e => e.data.size && parts.push(e.data);
    try { rec.start(1000); const t0 = ac.currentTime + .05; src.start(t0);
      await new Promise((y, n) => { const step = () => { if (signal.aborted) return n(new DOMException('', 'AbortError')); const s = ac.currentTime - t0; if (s >= secs) return y(); P.frame(Math.max(0, Math.min(P.N - 1, Math.floor(s * FPS)))); o.tick(Math.max(0, s / secs)); requestAnimationFrame(step); }; step(); }); }
    finally { if (rec.state !== 'inactive') rec.stop(); try { src.stop(); } catch {} st.getTracks().forEach(t => t.stop()); }
    await done; const mp4 = type.includes('mp4'); return {blob: new Blob(parts, {type: mp4 ? 'video/mp4' : 'video/webm'}), ext: mp4 ? 'mp4' : 'webm'}; }

  async function make(o) { await document.fonts?.load('200 80px Inter').catch(() => {}); const P = painter(o), [W, H] = o.size; P.frame(P.N - 1); const poster = P.cv.toDataURL('image/jpeg', .8); let video = null;
    for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) { const c = {codec, width: W, height: H, framerate: FPS, bitrate: W === H ? 7e6 : 10e6, avc: {format: 'avc'}}; if (await ok(self.VideoEncoder, c)) { video = c; break; } }
    const snd = codec => ({codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 192000}), aac = await ok(self.AudioEncoder, snd('mp4a.40.2')), rec = t => !!self.MediaRecorder && MediaRecorder.isTypeSupported(t);
    const recMp4 = rec('video/mp4;codecs=avc1,mp4a.40.2') || (rec('video/mp4') && !rec('video/webm')), film = async codec => { await lib(o.V); const a = snd(codec), parts = await sing(o.sound, a); return [parts, a]; };
    if (video) { let parts = null; try { await lib(o.V); parts = await singSoft(o.sound, o.V, o.signal); if (await heard(parts, o.sound) === false) parts = null; } catch (e) { if (e.name === 'AbortError') throw e; console.warn('AAC propio', e); parts = null; } if (parts) return {...await encode(o, P, video, snd('mp4a.40.2'), parts), poster}; }
    if (video && aac) { let ready = null; try { ready = await film('mp4a.40.2'); const fine = await heard(ready[0], o.sound); if (fine === false || (fine === null && recMp4)) ready = null; } catch (e) { if (e.message === 'red') throw e; console.warn(e); ready = null; } o.signal.throwIfAborted(); if (ready) return {...await encode(o, P, video, ready[1], ready[0]), poster}; }
    if (recMp4) return {...await record(o, P, 'video/mp4'), poster};
    if (video && await ok(self.AudioEncoder, snd('opus'))) { const [parts, a] = await film('opus'); return {...await encode(o, P, video, a, parts), poster}; }
    const w = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(rec); if (w) return {...await record(o, P, w), poster};
    throw Error('sin-video'); }
  return {make, painter, loud, FPS};
})();
