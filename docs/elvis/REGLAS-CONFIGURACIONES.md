# Reglas de Configuraciones (Tótem, Pantalla de turnos y Recepción)

Guía para ordenar, diseñar y organizar Configuraciones. Vale para la versión HTML sin conexión
(proyecto aparte del tótem, rama `totem-final`: carpeta `totem/`) y para la web y las apps cuando se copien. Todo ajuste nuevo
tiene que seguir estas reglas.

## 1. Modelo: los ajustes del celular o de Windows
- **Tres niveles como máximo:** lista principal, sección y detalle
  (por ejemplo Configuraciones › Tótem › Fondos).
- **Cada pantalla tiene un solo tema.** Si algo necesita más de una pantalla, pasa a una subpágina.
- **Siempre se puede volver:** la flecha **‹** arriba a la izquierda, en la misma línea que el
  título, lleva a la pantalla anterior.

## 2. Cómo se agrupa la lista principal
El criterio es **qué querés cambiar**, no cómo está hecho el programa.

| Grupo | Contiene | Por qué |
|---|---|---|
| **Pantallas** | Tótem, Pantalla de turnos, Recepción | Hay una pantalla física para cada cosa. Lo primero que piensa la persona es "quiero cambiar algo del tótem". |
| **General** | Sonido, Apariencia, Este equipo, Conexión (con «Conectarse por QR» adentro) | Lo que afecta a todas las pantallas o al aparato. |
| **Sistema** | Seguridad, Copia de seguridad | Lo delicado o lo que casi nunca se toca va al final. |

Arriba de todo está la tarjeta "Este equipo muestra: …" con el botón **Cambiar**.

## 3. Orden dentro de cada lista
- **De lo más usado a lo menos usado:** en Tótem va primero "Registro de clientes" y al final "Fondo de pantalla".
- **Siguiendo el recorrido del cliente:** los pasos del tótem aparecen en el orden en que la
  persona los ve, de arriba hacia abajo.
- **Lo peligroso al final y separado,** como "Restablecer valores de fábrica" dentro de Copia de seguridad.

## 4. Cada ajuste en un solo lugar, con atajos
- Cada cosa tiene **un lugar principal.** El fondo de turnos, por ejemplo, vive en Pantalla de turnos.
- Donde alguien también lo buscaría, hay **un atajo** que lleva a ese mismo lugar.
  Apariencia tiene accesos a los fondos de cada pantalla, pero no los duplica.
- **Excepción: ajustes chicos e importantes en el lugar donde se usan.** Un interruptor simple que la persona
  busca justo en esa pantalla (por ejemplo "Mostrar el logo en la bienvenida" en Tótem › Fondo de pantalla, u
  "Ocultar el botón del menú" en Seguridad) se muestra **también ahí, como el mismo ajuste**: cambiarlo en un
  lugar lo cambia en el otro. Debajo se aclara "Es el mismo ajuste que está en …". Esto vale solo para
  interruptores o elecciones de una línea; las secciones grandes siguen con un solo lugar y atajos.

## 5. Mostrar el estado sin entrar
Debajo de cada fila aparece lo que está elegido ahora, por ejemplo "Activado · volumen 80%" o
"Registro rápido". Así se revisa todo de un vistazo.

## 6. Lenguaje de un usuario común
- **Nombres de lo que la persona ve,** no términos técnicos: "Pantalla de turnos" en vez de
  "board", "Este equipo" en vez de "dispositivo local".
- **Una frase arriba de cada sección** que explica para qué sirve, por ejemplo
  "El televisor de la sala de espera, que muestra a quién se llama".
- **Nombres conocidos, no inventados:** se usan los mismos nombres que la gente ya ve en el
  celular o en Windows: "Fondo de pantalla", "Sonidos personalizados", "Copia de seguridad",
  "Restablecer valores de fábrica", "Volumen", "Tema". Nada de frases armadas como
  "Sonido de cada lugar" o "Cómo suena". El título es corto (1 a 3 palabras); la explicación
  va en la línea de abajo.
- **Cada control tiene su explicación debajo** (interruptores, opciones, campos de texto,
  más/menos). Tiene que decir **qué pasa** en palabras simples, con un ejemplo real
  ("K001, Box 1", "Comprar un auto") y, si hay tiempos, **cuánto dura y cuándo pasa**
  (por ejemplo: "espera a que termine el audio, hace 2 segundos de pausa y lo repite", "nunca vuelve a llamar sola"). Si la opción
  elegida cambia lo que pasa, la explicación cambia con ella.
- **El mismo nombre en todos lados:** si en una pantalla se llama "Fondo de pantalla", en las
  demás también.
- **Se habla de "vos":** "Después podés cambiar cualquier cosa".

## 7. Separar lo de este equipo de lo compartido
- **"Este equipo"** junta lo que es distinto en cada aparato: qué pantalla abre, pantalla completa,
  teclado, tiempo para abrir el menú y Wi-Fi.
- **Esto no se copia** al cargar una copia de otro equipo, así el televisor no termina abriendo el tótem.

## 8. Diseño visual
- **Controles grandes para tocar:** botones de 44 a 48 px como mínimo, interruptores para activar
  o desactivar y círculos con tilde para elegir una opción.
- **Un color de acento** (el amarillo de la marca) para lo elegido, los títulos de sección y los
  íconos. El resto va en gris.
- **Cada fila de la lista** lleva ícono, título, estado debajo y la flecha › a la derecha, que
  indica que entrás a otra pantalla.
- **Se guarda sola:** no hay botón "Guardar" y aparece un aviso "Guardado" chico.
- **Encabezado:** flecha ‹ y título en una sola línea. Si el título es largo pasa a una segunda
  línea, nunca se corta con "…".
- **Lo que se abre encima (selectores, menús) no tapa lo que estás editando:** se ubica solo donde
  hay lugar libre (abajo, arriba o a un costado) sin cubrir el título, la descripción, el ejemplo ni
  el control. Si no entra, sube la fila y se achica. No se usan los selectores del navegador que
  siempre se abren en el mismo lugar.
- **Se adapta a la pantalla:** el contenido va centrado con un ancho máximo y funciona igual en el
  celular, la tablet del tótem, la PC o el televisor.

## Antes de agregar un ajuste nuevo
1. ¿A qué pantalla o grupo pertenece? Ponelo en **un solo lugar** y agregá atajos si hace falta. Si es un interruptor chico e importante donde también se usa, mostralo ahí también (el mismo ajuste, ver punto 4).
2. ¿Es de este equipo o compartido? Si es de este equipo, va en "Este equipo" y no se copia.
3. ¿Se usa seguido? Ponelo más arriba. ¿Es peligroso? Ponelo al final.
4. Nombre en lenguaje común y una línea de estado debajo de la fila.
5. ¿Pasa de tres niveles? Reorganizá antes de agregar otro.

## Revisión automática (offline)
- En el proyecto del tótem, `npm run armar` arma el HTML y después corre `revisar.mjs` solo: abre todas las pantallas y páginas de Configuraciones (computadora y celular, temas Elvis noche y Claro) y busca bordes dobles al seleccionar, tarjetas sin fondo ni borde, texto con poco contraste, cosas que se salen de la pantalla y texto cortado. Si encuentra algo, lo lista y el armado termina con error: no se entrega un HTML con problemas.
- Con todos los temas: `npm run revisar:todo` (en el proyecto del tótem) (unos 5 minutos).
- Página o estado nuevo (ej. un editor que aparece al tocar algo): agregarlo a la lista `VIEWS` de `revisar.mjs`. Las páginas de Configuraciones se toman solas de `PAGE_KEYS`.
- Reglas de estilo que evitan estos errores de raíz: el arreglo base de botones va con `:where(.cfg) button` (nunca le gana a una clase), los campos de texto marcan el foco solo con su borde, y los textos de las filas no se cortan con "…" (bajan de renglón).
