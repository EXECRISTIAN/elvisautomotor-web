// Textos del club de miembros (versión de muestra). El nombre sale de site.config.ts (apps.clubName).
// Todo lo que está acá es genérico: cámbialo por proyecto.
export const CLUB = {
  priceLabel: '$ 0',
  // Frase debajo del título.
  lead: 'Beneficios pensados para quienes forman parte. Entra para verlos completos.',
  // Otras opciones. Para usar una, pásala a `lead`.
  leadAlternatives: [
    'Una parte se ve desde afuera. El resto, al entrar.',
    'Contenido y beneficios reservados para miembros.',
    'Hazte miembro y accede a todo el contenido.',
  ],
  teasers: [
    { title: 'Sorteos del mes', hide: 'Sorteos', hidden: 'Premios mensuales para miembros activos.' },
    { title: 'Subastas privadas', hide: 'Subastas', hidden: 'Unidades seleccionadas con acceso anticipado.' },
    { title: 'Preventa exclusiva', hide: 'preventa', hidden: 'Reservas antes de la publicación general.' },
    { title: 'Beneficios especiales', hide: 'Beneficios', hidden: 'Condiciones preferenciales para miembros.' },
  ],
  // Preguntas directas por mes que el equipo responde a cada miembro.
  questionsPerMonth: 3,
}

// Contenido para miembros. DATOS DE EJEMPLO: fechas, premios y unidades se cargan por proyecto.
export const MEMBER_CONTENT = [
  { slug: 'sorteo', kind: 'Sorteo', title: 'Sorteo del mes', text: 'Un premio de ejemplo para los miembros activos. Defínelo por proyecto.', meta: 'Fecha de cierre a definir', cta: 'Ver bases' },
  { slug: 'rifa', kind: 'Rifa', title: 'Rifa del club', text: 'Números exclusivos para miembros. Premio a definir.', meta: '100 números', cta: 'Elegir número' },
  { slug: 'juego', kind: 'Juego', title: 'Adivina el precio', text: 'Se muestra una unidad sin precio. Quien se acerque más suma puntos.', meta: 'Una ronda por semana', cta: 'Jugar' },
  { slug: 'auto', kind: 'Juego', title: 'Adivina qué auto es', text: 'Se muestra un detalle. Acierta marca, modelo y año para sumar puntos.', meta: 'Una ronda por semana', cta: 'Jugar' },
  { slug: 'puntos', kind: 'Puntos', title: 'Tus puntos', text: 'Suma puntos por ser miembro y por participar. Se canjean por beneficios.', meta: 'Puntos mensuales', cta: 'Ver y canjear' },
  { slug: 'subasta', kind: 'Subasta', title: 'Subasta privada', text: 'Una unidad con precio base y ofertas en vivo, solo para miembros.', meta: 'Fecha a definir', cta: 'Ver la unidad' },
  { slug: 'ofertas', kind: 'Oferta', title: 'Ofertas especiales', text: 'Precios y bonificaciones reservados para miembros.', meta: 'Ofertas activas', cta: 'Ver ofertas' },
  { slug: 'preventa', kind: 'Preventa', title: 'Preventa exclusiva', text: 'Unidades próximas a ingresar, con reserva anticipada.', meta: 'Próximos ingresos', cta: 'Ver unidades' },
  { slug: 'eventos', kind: 'Evento', title: 'Eventos', text: 'Presentaciones y encuentros con lugar reservado para miembros.', meta: 'Próximo evento: a confirmar', cta: 'Reservar lugar' },
  { slug: 'preguntas', kind: 'Consultas', title: 'Consultas al equipo', text: 'Consultas directas sobre financiación, tasación o elección de unidad.', meta: 'Hasta 3 por mes', cta: 'Hacer una consulta' },
]


// Cómo se agrupa el contenido para miembros.
export const CLUB_GROUPS = [
  { title: 'Participar', slugs: ['puntos', 'auto', 'juego', 'sorteo', 'rifa'] },
  { title: 'Acceso anticipado', slugs: ['preventa', 'subasta', 'ofertas'] },
  { title: 'Atención', slugs: ['eventos', 'preguntas'] },
]
