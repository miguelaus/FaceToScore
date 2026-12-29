# FaceToScore

Convierte la foto de un rostro en una partitura real y tocable, donde la cara se ve dibujada por la propia notación (Augenmusik). Inspirada en *On Liberty*, de John Dante Prevedini.

La foto se procesa en el navegador y no se envía a ningún servidor.

## Usarla

No necesita instalación ni compilación, pero sí un servidor web, porque el navegador no carga los sonidos si se abre `index.html` con doble clic:

```
python3 -m http.server 8000
```

Después, abrir <http://localhost:8000>. También funciona en GitHub Pages: *Settings → Pages → Deploy from a branch → main / (root)*.

## Qué hace

- Encuadra el rostro, permite quitar el fondo de la foto (y retocar el recorte con un pincel) y elige las notas para que la tinta de la partitura reproduzca la imagen.
- La hoja puede ser vertical u horizontal, en pantalla, PDF, PNG y video.
- El tempo y los matices siguen al retrato: la obra se anima donde el dibujo se carga y se calma donde se abre. Los cambios están escritos en la partitura, el MusicXML y el MIDI.
- «Compases vacíos» permite dejarlos en silencio o sostenerlos con notas largas que continúan la melodía y el bajo.
- Exporta un video (MP4, vertical, cuadrado u horizontal; 15, 30 o 60 segundos) que muestra la partitura entera, se acerca a las notas que suenan, vuelve a la hoja completa y termina comparándola con la foto. Se puede elegir desde qué compás empieza. Se crea en el dispositivo.
- Escribe música con armonía, melodía, matices y pulso, en quince géneros: chacona, barroco, romántico, impresionista, minimalista, tango, jazz, swing, rock, pop, balada, bossa nova, flamenco, infantil y ambient. Cada género se puede combinar con uno de doce caracteres (nostálgico, heroico, sereno…). También hay una opción «solo la imagen».
- La voz superior sigue una melodía de frases de cuatro compases, con motivos que vuelven. El control «Melodía» regula cuánto pesa frente al dibujo.
- Suma, con dosis regulable, dominantes secundarios, intercambio modal, sustitución tritonal, retardos, tonicizaciones, modulación métrica, polirritmia, armonía cuartal, politonalidad y pasajes de doce sonidos.
- Doce formaciones: piano, clavecín, órgano, piano eléctrico, arpa, dos guitarras, marimba, dos violines, cuarteto de cuerdas, orquesta de cuerdas, orquesta sinfónica y coro.
- Suena con grabaciones de instrumentos reales.
- Comprueba que los compases sumen 4/4 y que los acordes respeten los límites de cada instrumento.
- Descarga PDF, PNG, MusicXML y MIDI.

## Celular y escritorio

La misma página se adapta a los dos. En el celular los controles se abren desde abajo y se hace zoom con dos dedos; se puede agregar a la pantalla de inicio. En la computadora: espacio reproduce, `+` y `−` hacen zoom, `0` muestra la hoja entera, `C` compara con la foto y `F` abre el modo sala.

## Archivos

| Archivo | Contenido |
|---|---|
| `index.html` | Página y estilos |
| `app.js` | Controles, reproducción y descargas |
| `espera.js` | Animación mientras se escribe la partitura |
| `engine.js` | De la imagen a la notación |
| `export.js` | PDF, MusicXML, MIDI y zip |
| `data.js` | Glifos musicales, detector de rostros e imágenes de muestra |
| `pico.js` | Detección de rostros |
| `video.js`, `mp4.js` | Exportación de video ([mp4-muxer](https://github.com/Vanilagy/mp4-muxer), MIT) |
| `aac.js` | Sonido AAC del video: FFmpeg (LGPL 2.1) compilado por [@mediabunny/aac-encoder](https://github.com/Vanilagy/mediabunny) (MPL 2.0), sin cambios de código salvo el empaquetado |
| `correo.js` | Clave de [Web3Forms](https://web3forms.com) para recibir las sugerencias por correo. Vacía, el botón no aparece |
| `version.txt` | Número de versión: si el teléfono guardó una anterior, la página se actualiza sola |
| `recorte.js`, `recorte-modelo.json` | Separación de la persona y el fondo |
| `sonido-*.json` | Grabaciones de los instrumentos |

## Créditos de terceros

- Glifos: [Bravura](https://github.com/steinbergmedia/bravura), Steinberg, SIL OFL 1.1.
- Detección de rostros: [pico](https://github.com/nenadmarkus/pico) y [picojs](https://github.com/nenadmarkus/picojs), Nenad Markuš, MIT.
- Recorte del fondo: modelo [MediaPipe Selfie Segmentation](https://github.com/google-ai-edge/mediapipe), Google, [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0). Convertido a JSON.
- Piano: [Salamander Grand Piano](https://github.com/sfzinstruments/SalamanderGrandPiano), Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Piano eléctrico: [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d), Jeff Learman, CC BY.
- Violín, secciones de cuerda, contrabajo, maderas y metales: [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), Versilian Studios, CC0.
- Arpa, clavecín, órgano y marimba: [VCSL](https://github.com/sgossner/VCSL), Versilian Studios, CC0.
- Guitarra: [Spanish Classical Guitar](https://github.com/freepats/spanish-classical-guitar), FreePats, CC0.
- Violonchelo solista: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments), CC BY 3.0.
- Coro: FluidR3 GM, Frank Wen, vía [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts), CC BY 3.0.
- Todas las grabaciones fueron recortadas, afinadas, niveladas y recomprimidas.
- Esculturas de muestra: imágenes generadas a partir de modelos 3D de [common-3d-test-models](https://github.com/alecjacobson/common-3d-test-models).

## Privacidad

La foto se procesa en el dispositivo y no se envía a ningún lado. El sitio publicado cuenta visitas y usos (género, instrumento, descargas) de forma anónima con [GoatCounter](https://www.goatcounter.com). Si publicás tu propia copia, cambiá o borrá la dirección `COUNTER` al principio de `app.js`.

Si alguien escribe en «Sugerencias», se envían solo el mensaje, el correo si lo deja y el número de versión, mediante Web3Forms.
