# Video del tótem de bienvenida

Aviso inicial (pantalla y voz), registro, código de turno, recepción explicada, llamado en la tele, configuraciones, sonidos de llamada personalizables, sistemas compatibles (Windows, Linux, Android, Android TV; opcional en línea, versión web) y cierre. Sin subtítulos.

Grabar: `node grabar-totem.js` · Armar: `python3 armar.py`

Voz: Microsoft "es-AR-ElenaNeural" (`python3 voz-edge.py es-AR-ElenaNeural "texto" salida.mp3 +8%`), con música de fondo generada (sin derechos de terceros) que baja cuando habla la voz. Las escenas con acciones largas se aceleran para no dejar silencios.
