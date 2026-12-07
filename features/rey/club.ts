// Textos del Club de la Corona (versión de muestra). El precio real se define con Elvis.
export const CLUB = {
  priceLabel: '$ 15.000',
  // Frase debajo del título (la que se muestra hoy).
  lead: 'Lo borroso, para los de afuera. Para los de adentro, la primera fila.',
  // Otras opciones, con un guiño a por qué los beneficios aparecen tapados. Para usar una, pásala a `lead`.
  leadAlternatives: [
    'Ves la forma, no el contenido. El resto se revela al entrar.',
    'Ves la forma. Los miembros ven lo que viene, antes que el resto.',
    'Ves la forma, no el contenido. Los que entran ven el precio antes que nadie.',
    'Hay autos que nunca llegan a la vidriera.',
    'No te vamos a contar todo. Lo que hay adentro, se ve adentro.',   // la frase original
    'Algunas palabras están tapadas a propósito. Las descubren solo los miembros.',
    'Te dejamos leer la mitad. La otra mitad es para los de adentro.',
    'Si pudieras leerlo todo, no sería un club.',
    'Lo borroso no es un error: es lo que se guarda para los miembros.',
    'Hay cosas que no se publican. Por eso acá aparecen tapadas.',
    'No es falta de nitidez. Es privacidad de miembro.',
    'Te contamos que existe. Lo que es, lo ves adentro.',
    'Algunas cosas se cuentan en voz baja. Y otras, ni eso.',
    'Lo tapado se destapa con la corona.',
  ],
  teasers: [
    { title: 'Sorteos del mes', hide: 'Sorteos', hidden: 'Varios por mes. Premios que no se anuncian afuera.' },
    { title: 'Subastas privadas', hide: 'Subastas', hidden: 'Autos y accesorios que salen primero para los miembros.' },
    { title: 'La preventa del Rey', hide: 'preventa', hidden: 'Unidades antes de que lleguen a la agencia.' },
    { title: 'Beneficios en la agencia', hide: 'Beneficios', hidden: 'Condiciones especiales al comprar en persona.' },
  ],
  // Preguntas directas por mes que Elvis responde sí o sí a cada miembro.
  questionsPerMonth: 3,
}

// Contenido para miembros (Etapa 3). DATOS DE EJEMPLO: fechas, premios y unidades se cargan con Elvis.
export const MEMBER_CONTENT = [
  { slug: 'sorteo', kind: 'Sorteo', title: 'Sorteo del mes', text: 'Un service completo y un juego de cubiertas para tu auto. Participan todos los miembros activos.', meta: 'Cierra el 28 · 1 chance por miembro', cta: 'Ver bases' },
  { slug: 'rifa', kind: 'Rifa', title: 'Rifa de la Corona', text: 'Números exclusivos para miembros. Premio mayor: un fin de semana con un 0 km a elección.', meta: '100 números · quedan 37', cta: 'Elegir número' },
  { slug: 'juego', kind: 'Juego', title: 'Adivina el precio', text: 'Cada semana mostramos una unidad sin precio. Si te acercas a menos del 5 %, ganas 500 puntos.', meta: 'Nueva ronda cada lunes · 500 puntos', cta: 'Jugar' },
  { slug: 'auto', kind: 'Juego', title: 'Adivina qué auto es', text: 'Te mostramos solo un detalle. Acierta marca, modelo, año y versión exacta y suma puntos.', meta: '300 puntos por auto · nuevos cada lunes', cta: 'Jugar' },
  { slug: 'puntos', kind: 'Puntos', title: 'Tus puntos', text: 'Cada mes sumas puntos por ser miembro, y más si ganas los juegos. Los canjeas por servicios en la agencia.', meta: '+1.000 puntos por mes', cta: 'Ver y canjear' },
  { slug: 'subasta', kind: 'Subasta', title: 'Subasta privada', text: 'Un usado seleccionado que sale primero para los miembros, con precio base y ofertas en vivo.', meta: 'Abre el viernes a las 19 h', cta: 'Ver la unidad' },
  { slug: 'ofertas', kind: 'Oferta', title: 'Ofertas especiales', text: 'Precios y bonificaciones que no se publican afuera: accesorios, gestoría y entrega.', meta: '4 ofertas activas', cta: 'Ver ofertas' },
  { slug: 'preventa', kind: 'Preventa', title: 'La preventa del Rey', text: 'Las unidades que están por llegar, antes de que lleguen a la agencia. Reservas por orden de llegada.', meta: 'Próximo ingreso: 3 unidades', cta: 'Ver unidades' },
  { slug: 'eventos', kind: 'Evento', title: 'Eventos en la agencia', text: 'Presentaciones de modelos, test drives y encuentros solo para miembros, con lugar reservado.', meta: 'Próximo evento: a confirmar', cta: 'Reservar lugar' },
  { slug: 'preguntas', kind: 'Elvis responde', title: 'Pregúntale a Elvis', text: 'Tus preguntas directas: crédito, tasación, qué auto conviene. Elvis las responde sí o sí.', meta: 'Hasta 3 por mes · respuesta garantizada', cta: 'Hacer una pregunta' },
]


// Cómo se agrupa el contenido en "El Club por dentro".
export const CLUB_GROUPS = [
  { title: 'Ganar', slugs: ['puntos', 'auto', 'juego', 'sorteo', 'rifa'] },
  { title: 'Antes que nadie', slugs: ['preventa', 'subasta', 'ofertas'] },
  { title: 'En la agencia', slugs: ['eventos', 'preguntas'] },
]
