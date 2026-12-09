# Repaso visual del Tótem offline: 10 temas × todas las pantallas

Fecha: 09/12/2026 · Archivo revisado: `docs/elvis/totem-offline/totem-offline.html`

## Cómo se hizo

- Se abrieron **los 10 temas** (Elvis noche, Chapa Elvis, Fuego, Grafito, Azul agencia, Verde, Dorado, Elvis blanco, Claro de día y Alto contraste).
- Con cada tema se recorrieron **31 pantallas**:
  - **Tótem**: bienvenida, forma de registrarse, teclado de números vacío y lleno, teclado de letras, motivos y "Gracias".
  - **Pantalla de turnos**, en un televisor de 1920×1080.
  - **Recepción**, en computadora y en celular.
  - **Configuraciones**: las 14 secciones, el editor de tema, el selector de color y la vista en celular.
- En total fueron **310 capturas** y se midieron **11.099 cosas**: 5.727 textos, 1.765 íconos y 3.607 botones o recuadros.
- **Cómo se midió.** Cada texto y cada ícono se comparó con los píxeles reales que tiene detrás, también cuando hay una foto de fondo. Se tomó siempre el peor 15 % del fondo. A los botones se les midió si el borde o el relleno se distinguen de lo que los rodea.
- **Cómo lo ve el ojo con distinta luz.** Cuando hay luz alrededor de la pantalla, esa luz se refleja y se suma tanto a las letras como al fondo. Eso achica la diferencia entre los dos. Se calculó cada caso tres veces:
  - **sala a oscuras**;
  - **sala iluminada o reflejo**: equivale a sumar un 8 % de blanco;
  - **cerca de una ventana con sol**: un 30 %.
  Las imágenes `7-luz`, `8-luz` y `9-luz` muestran la simulación.
- **Qué se exigió.** Se usó la regla habitual de legibilidad (WCAG):
  - letra chica: diferencia de 4,5 a 1;
  - letra grande: 3 a 1;
  - íconos: 3 a 1.
- **Para repetirlo:** `docs/elvis/totem-offline/repaso/` contiene `repaso.js`, `resumen.js` y `hojas.js`.

## Lo que está bien

- **Lo principal se lee bien en los 10 temas**: los códigos de turno (K004), los títulos, los botones principales ("Tocá para comenzar", "Llamar") y los motivos.
- **Daltonismo.** El verde y el rojo siempre van con ✓ o ✕ ("✓ Atendido", "✕ Se fue"), así que se entienden aunque no se distinga el color.
- **Alto contraste** es el tema más sólido. Solo falla en el punto 1.

## Problemas encontrados (de más grave a menos grave)

### A. Errores concretos (se ven mal en cualquier lugar)

| # | Qué pasa | Dónde | Temas | Imagen |
|---|---|---|---|---|
| 1 | El **"1" del próximo turno** es blanco fijo sobre el color secundario. En Elvis noche es blanco sobre amarillo: no se ve (1,15 a 1). | Pantalla de turnos | Elvis noche; también flojo en Verde, Blanco, Contraste, Chapa y Grafito | `1-numero-invisible.jpg` |
| 2 | El **botón ☰ del menú tapa el botón "Llamar"** del último turno visible. | Recepción en el celular | Todos | `2-menu-tapa-boton.jpg` |
| 3 | Los **detalles de cada turno** (nombre, motivo, auto) están en gris fijo #bbb. Sobre blanco no se leen (1,9 a 1). | Recepción, computadora y celular | Elvis blanco y Claro | `3-detalle-gris.jpg` |
| 4 | La **frase de despedida** ("En breve un asesor te atiende…") no se ve (1,04 a 1). | Tótem, pantalla "Gracias" | Elvis blanco y Claro | `4-gracias-invisible.jpg` |
| 5 | **"AUTOMOTORES" del logo**, dorado finito sobre fondo claro, casi desaparece. | Logo arriba (pantalla de turnos, tótem) | Elvis blanco y Claro | `5-logo-automotores.jpg` |
| 6 | Queda un **punto suelto** después de la etiqueta del lugar: "Acercate a [Box 1] **.**" | Pantalla de turnos | Todos | `6-punto-suelto.jpg` |
| 7 | **Los arreglos de los temas claros dependen del nombre del tema** ("blanco" o "claro"). Un tema claro nuevo, creado con "Nuevo tema", no los recibe: vuelven los textos invisibles y los bordes que no se ven. | Todas | Temas propios claros | — |
| 8 | Hay **30 colores fijos en el código** que no siguen al tema. De ahí vienen los puntos 1, 3 y 4 y el ☰. | Varias | Todos | — |

### B. Cosas que se ven bien de cerca y a oscuras, pero se pierden con luz

| # | Qué pasa | Dónde | Temas |
|---|---|---|---|
| 9 | **Las teclas y tarjetas casi no tienen borde** en los temas oscuros: gris muy oscuro sobre negro, de 1,05 a 1,25 a 1. Con reflejo, el teclado parece números flotando y no se ve dónde tocar. La caja donde aparece lo que se escribe también desaparece. | Tótem: teclado de números, teclado de letras, tarjetas de motivos | Elvis, Fuego, Azul, Verde, Dorado, Contraste; Chapa y Grafito se pierden con luz. Ver `7-luz.jpg` |
| 10 | **Letras suaves** (descripciones, "Opcional…", "hace 12 min", "Te llamamos por este código"). A oscuras están bien, pero con sol bajan a menos de 2 a 1. | Todas | Sobre todo Fuego y Azul. Ver `8-luz.jpg` |
| 11 | **Los temas claros con fondo de foto**: la foto aclarada deja las letras suaves en 3,8 a 1 (justo debajo del mínimo). | Tótem, pantalla de turnos ("¿Todavía no te registraste?") | Elvis blanco y Claro |
| 12 | **Los botones apagados** ("Continuar" antes de escribir, ✓ del teclado sin completar) quedan en 1,8 a 1. El cliente no ve que ese botón existe ni dónde va a estar. | Tótem | Oscuros |
| 13 | **El ☰ del menú** es semitransparente y de colores fijos: entre 1,0 y 2,5 a 1 según lo que tenga detrás. A propósito es discreto, pero con luz no se encuentra. | Todas | Todos |
| 14 | **Íconos de estado** (Wi-Fi apagado) en gris tenue: 1,8 a 1 en Elvis blanco. | Pantalla de turnos | Casi todos |

### C. Según el tipo de pantalla

- **Televisor (pantalla de turnos)**:
  - **Bordes que el televisor recorta.** Muchos televisores recortan entre un 3 y un 5 % de cada borde (en el menú suele llamarse "sobreescaneo"). El logo, el reloj y el ☰ están a solo un 3 % del borde, así que pueden quedar cortados.
  - **Grises oscuros que se pierden.** Los televisores baratos o en modo "vívido" juntan los grises muy oscuros con el negro. Los recuadros de la lista (#121212 sobre #070707) desaparecen.
  - **Letras chicas para la distancia.** Las más chicas ("hace 12 min", "Box 2", el pie de página) miden alrededor del 2 % de la altura. En un televisor de 43" se leen bien hasta unos 3,5 m; más lejos, no.
- **Tótem táctil**:
  - **Visto desde arriba.** El cliente lo mira parado y en ángulo. Las pantallas comunes pierden contraste en ángulo, así que lo que ya está justo (bordes de teclas, letras suaves) se pierde primero.
  - **Huellas y vidrio brillante.** Suman reflejo; es lo que simulan las imágenes de "luz".
  - **Cerca de la puerta o una ventana**: es el peor caso de luz de todo el sistema.
- **Celular (Recepción)**:
  - **Afuera o al lado de una ventana**: se pierden los grises.
  - **Botones a la derecha.** El ☰ está justo donde el pulgar toca "Llamar".
- **De noche con tema claro**: en una sala a oscuras, un fondo blanco grande encandila y cansa la vista. Pasa lo opuesto de día con un tema oscuro.

## Planes para resolverlo

Se pueden hacer por separado o combinados. Están ordenados de menor a mayor cambio.

### Plan 1 — Arreglos puntuales (recomendado primero)
Corrige los errores concretos sin cambiar el aspecto de los temas:
- **Color para lo que va sobre el color secundario.** Crear el color "Letras sobre el color secundario", que se calcula solo (puede ser negro o blanco). Arregla el "1" (punto 1).
- **Los 30 colores fijos pasan a seguir al tema** (puntos 3, 4 y 8).
- **Temas claros detectados por su color, no por su nombre.** Si las tarjetas son claras, el tema recibe los arreglos de tema claro, aunque sea uno propio (punto 7).
- **"AUTOMOTORES" más oscuro** en los temas claros (punto 5).
- **Se quita el punto suelto** (punto 6).
- **El ☰ en el celular no tapa nada.** Se deja un espacio al final de la lista y el botón toma los colores del tema (puntos 2 y 13).
- **Botones apagados visibles**: con borde y el texto un poco más claro, sin parecer activos (punto 12).

### Plan 2 — Piso de legibilidad automático
Endurece la corrección automática que ya existe para los temas propios y la aplica a todos los temas, también a los que vienen:
- **Texto principal**: al menos 7 a 1.
- **Letras suaves**: al menos 4,5 a 1 sobre las tarjetas y también sobre los recuadros internos.
- **Bordes**: al menos 1,6 a 1 contra el fondo, para que las teclas y tarjetas se distingan (puntos 9, 10 y 11).

**Contra:** los temas oscuros van a tener bordes algo más marcados que hoy. Cambia apenas el aspecto.

### Plan 3 — "Luz del lugar" en Este equipo
Nueva opción por equipo, porque el tótem al lado de la puerta y el televisor de la sala tienen distinta luz:
- **Normal**: como hoy.
- **Mucha luz** (cerca de una ventana o con sol):
  - bordes más gruesos y marcados;
  - las letras suaves pasan a letra normal;
  - sin brillos ni resplandores;
  - letras chicas un poco más grandes.
- **Oscuro** (sala con poca luz): baja un poco el blanco del fondo en los temas claros para no encandilar.
- **Automático por horario**: un tema de día y uno de noche, con la hora de cambio. El navegador no puede leer un sensor de luz, así que se hace por hora.

### Plan 4 — Ajustes por tipo de pantalla
En Este equipo, elegir **Televisor**, **Tótem táctil** o **Celular/tablet**:
- **Televisor**:
  - margen de seguridad del 5 % para que nada quede cortado;
  - letra mínima más grande para ver de lejos;
  - sin líneas de 1 px.
- **Tótem táctil**: teclas y tarjetas con borde bien marcado, pensadas para verse en ángulo.
- **Celular**: el ☰ abajo y a la izquierda o dentro de la barra, botones con espacio para el pulgar.
- **Más una "Pantalla de prueba"**: escalones de gris y textos de prueba para ajustar el brillo y el contraste del televisor el día que se instala. Permite ver en el momento si ese televisor junta los grises oscuros.

### Plan 5 — Ver cómo queda con luz, en el editor de temas
- **Vista previa con luz.** En "Cómo queda", un selector **Sala oscura / Sala iluminada / Con sol** aplica la misma simulación de este informe. Así ves antes de guardar si tu tema aguanta la luz del lugar.
- **Control antes de cada entrega.** El repaso de este informe queda como prueba: se corre antes de pasar el HTML y avisa si algo nuevo quedó ilegible.

### Recomendación
1. **Plan 1** ahora, porque son errores.
2. Después, **Plan 2 + Plan 5**: los temas se arreglan solos y además podés ver cómo quedan con luz.
3. **Plan 3 y Plan 4** cuando se sepa dónde va cada pantalla en el salón (cerca de la puerta o no, qué televisor, a qué distancia se mira).

## Hojas comparativas
- `hoja-gracias-10-temas.jpg`, `hoja-recepcion-10-temas.jpg` y `hoja-pantalla-turnos-10-temas.jpg`: la misma pantalla en los 10 temas.
- **Una diferencia que no es un error:** en algunos temas la pantalla de turnos muestra "Esperá tu código en esta pantalla" en lugar del turno llamado. Es porque la captura se tomó después de que terminó el aviso del llamado.
