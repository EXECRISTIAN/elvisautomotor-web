# Video de presentación para Elvis (15/12/2026)

`elvis-presentacion.mp4`: 1 min 56 s, 1920×1080, voz en español rioplatense y subtítulos (se entiende sin sonido).

Recorre la web (inicio, Nosotros, Cómo llegar, El Club de la Corona, celular y panel) y el tótem de bienvenida
(registro, motivo y código de turno, recepción, pantalla de turnos y configuraciones), y cierra con lo que falta
de parte de Elvis: dirección en Google Maps, reseñas reales y premios del Club.

## Cómo se hizo (para rehacerlo si cambia algo)

- `guion.json`: texto de cada escena (subtítulo y lo que dice la voz).
- Voz: Piper TTS, voz `es_AR-daniela-high`, generada en la computadora (sin servicios externos).
- `grabar.js`: filma cada escena con Playwright (web corriendo en `localhost:3000` con la base de ejemplo de
  `deploy/local/`, usuario del panel 123/123; tótem desde el HTML de la rama `totem-final`).
- `armar.py`: subtítulos, marco del celular, voz y transiciones con ffmpeg.
