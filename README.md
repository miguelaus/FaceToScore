# Rostro en clave

Convierte la foto de un rostro en una partitura real y tocable, donde la cara se ve dibujada por la propia notación (Augenmusik). Inspirada en *On Liberty*, de John Dante Prevedini.

La foto se procesa en el navegador y no se envía a ningún servidor.

## Usarla

No necesita instalación ni compilación, pero sí un servidor web, porque el navegador no carga los sonidos si se abre `index.html` con doble clic:

```
python3 -m http.server 8000
```

Después, abrir <http://localhost:8000>. También funciona en GitHub Pages: *Settings → Pages → Deploy from a branch → main / (root)*.

## Qué hace

- Encuadra el rostro, permite quitar el fondo de la foto y elige las notas para que la tinta de la partitura reproduzca la imagen.
- Escribe una chacona con armonía, melodía, matices y pedal.
- Doce formaciones: piano, arpa, clavecín, órgano, piano eléctrico, marimba, orquesta sinfónica, orquesta de cuerdas, dos guitarras, dos violines, cuarteto de cuerdas y coro.
- Comprueba que los compases sumen 4/4 y que los acordes respeten los límites de cada instrumento.
- Descarga PDF, PNG, MusicXML y MIDI.

## Archivos

| Archivo | Contenido |
|---|---|
| `index.html` | Página, controles y reproducción |
| `engine.js` | De la imagen a la notación |
| `export.js` | PDF, MusicXML, MIDI y zip |
| `data.js` | Glifos musicales, detector de rostros e imágenes de muestra |
| `pico.js` | Detección de rostros |
| `recorte.js`, `recorte-modelo.json` | Separación de la persona y el fondo |
| `sonido-*.json` | Grabaciones de los instrumentos |

## Créditos de terceros

- Glifos: [Bravura](https://github.com/steinbergmedia/bravura), Steinberg, SIL OFL 1.1.
- Detección de rostros: [pico](https://github.com/nenadmarkus/pico) y [picojs](https://github.com/nenadmarkus/picojs), Nenad Markuš, MIT.
- Recorte del fondo: modelo [MediaPipe Selfie Segmentation](https://github.com/google-ai-edge/mediapipe), Google, [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0). Convertido a JSON.
- Piano: Salamander Grand Piano, Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Recortado y recomprimido.
- Demás instrumentos: FluidR3 GM, Frank Wen, vía [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Selección de notas.
- Esculturas de muestra: imágenes generadas a partir de modelos 3D de [common-3d-test-models](https://github.com/alecjacobson/common-3d-test-models).
