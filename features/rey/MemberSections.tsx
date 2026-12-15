'use client'

import { useState } from 'react'

import { sendFormCopy } from '@/features/storefront/lib/localStore'
import { CarGuessGame, PointsSection, winPoints } from '@/features/rey/LocalClub'

// Diseños de cada sección del Club. DATOS DE EJEMPLO: nada se guarda todavía; las acciones
// muestran la confirmación en pantalla. Cuando se conecten, los datos los carga Elvis desde el panel.

function Box({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="rey-box">
      {title && <h3>{title}</h3>}
      {children}
    </div>
  )
}

function Done({ children }: { children: React.ReactNode }) {
  return <p className="rey-done">✦ {children}</p>
}

function Sorteo() {
  const [ok, setOk] = useState(false)
  return (
    <div className="rey-sec-grid">
      <Box title="El premio">
        <p>Service completo + juego de 4 cubiertas para tu auto.</p>
        <ul className="rey-facts"><li><b>Cierra</b> el 28 a las 20 h</li><li><b>Sorteo</b> en vivo por Instagram el 29</li><li><b>Participan</b> 214 miembros</li></ul>
      </Box>
      <Box title="Tu participación">
        {ok ? <Done>Ya estás participando. Tu número es el 0157.</Done> : (
          <button type="button" className="rey-btn rey-btn-gold" onClick={() => { setOk(true); sendFormCopy('club-sorteo', 'Club: participar del sorteo', {}) }}>Quiero participar</button>
        )}
        <p className="rey-small">1 chance por miembro activo. Ser miembro al momento del sorteo es requisito.</p>
      </Box>
      <Box title="Bases">
        <ol className="rey-list"><li>Participan los miembros activos al cierre.</li><li>El ganador se elige al azar en vivo.</li><li>Tiene 15 días para retirar el premio en la agencia.</li></ol>
      </Box>
      <Box title="Ganadores anteriores">
        <ul className="rey-facts"><li><b>Noviembre</b> Martín G. · cambio de aceite y filtros</li><li><b>Octubre</b> Carla R. · polarizado completo</li></ul>
      </Box>
    </div>
  )
}

function Rifa() {
  const vendidos = new Set([3, 7, 8, 12, 15, 21, 22, 30, 33, 34, 41, 44, 47, 50, 51, 58, 59, 60, 62, 66, 67, 70, 71, 73, 77, 79, 80, 81, 84, 88, 90, 91, 92, 95, 96, 98, 99, 1, 2, 5, 9, 11, 13, 17, 18, 19, 23, 25, 26, 27, 28, 31, 36, 38, 39, 40, 42, 43, 45, 49, 52, 54, 55, 56, 61, 63])
  const [mio, setMio] = useState<number | null>(null)
  const [ok, setOk] = useState(false)
  return (
    <div className="rey-sec-grid">
      <Box title="Elige tu número">
        <div className="rey-numbers">
          {Array.from({ length: 100 }, (_, i) => i).map((n) => (
            <button key={n} type="button" disabled={vendidos.has(n) || ok} aria-pressed={mio === n}
              className={mio === n ? 'is-mine' : ''} onClick={() => setMio(n)}>{String(n).padStart(2, '0')}</button>
          ))}
        </div>
        <p className="rey-small">Gris: ya elegido. Quedan {100 - vendidos.size} números.</p>
      </Box>
      <Box title="Premios">
        <p>A elección, para los tres primeros lugares.</p>
        <ul className="rey-facts"><li><b>1.º lugar</b> premio a elección</li><li><b>2.º lugar</b> premio a elección</li><li><b>3.º lugar</b> premio a elección</li><li><b>Precio</b> $ 5.000 el número</li><li><b>Se sortea</b> por Lotería Nacional nocturna del 30</li></ul>
        {ok ? <Done>Número {String(mio).padStart(2, '0')} reservado. Lo pagas en la agencia o por Mercado Pago.</Done> : (
          <button type="button" className="rey-btn rey-btn-gold" disabled={mio === null} onClick={() => { setOk(true); sendFormCopy('club-rifa', 'Club: reserva de número de rifa', { numero: mio }) }}>
            {mio === null ? 'Elige un número' : `Reservar el ${String(mio).padStart(2, '0')}`}
          </button>
        )}
      </Box>
    </div>
  )
}

function Juego() {
  const REAL = 18_900_000
  const [v, setV] = useState('')
  const [res, setRes] = useState<number | null>(null)
  const [won, setWon] = useState(false)
  const n = Number(v.replace(/\D/g, ''))
  return (
    <div className="rey-sec-grid">
      <Box title="La unidad de esta semana">
        <div className="rey-car-ph" aria-hidden="true">Foto de la unidad</div>
        <ul className="rey-facts"><li><b>Modelo</b> Peugeot 208 Allure 1.6</li><li><b>Año</b> 2022 · 41.000 km</li><li><b>Estado</b> único dueño, service oficial</li></ul>
      </Box>
      <Box title="¿Cuánto cuesta?">
        {res === null ? (
          <form onSubmit={(e) => { e.preventDefault(); if (n) { setRes(n); if (Math.abs(REAL - n) / REAL <= 0.05) setWon(winPoints(500, 'Ganaste "Adivina el precio"', `precio-${Math.floor(Date.now() / 604800000)}`)); sendFormCopy('club-juego', 'Club: adivina el precio', { precio: n }) } }} className="rey-form">
            <label>Tu precio en pesos<input inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} placeholder="$ 0" /></label>
            <button type="submit" className="rey-btn rey-btn-gold" disabled={!n}>Enviar mi precio</button>
            <p className="rey-small">Una respuesta por semana. Si te acercas a menos del 5 %, ganas 500 puntos al instante; el que más se acerque, además, un bono para la agencia.</p>
          </form>
        ) : (
          <>
            <Done>Tu precio: $ {res.toLocaleString('es-AR')}. El lunes publicamos el precio real y el ganador.</Done>
            {won && <Done>¡Te acercaste a menos del 5 %! Ganaste 500 puntos.</Done>}
            <p className="rey-small">(En la demo: el precio era $ {REAL.toLocaleString('es-AR')}. Te quedaste a $ {Math.abs(REAL - res).toLocaleString('es-AR')}).</p>
          </>
        )}
      </Box>
      <Box title="Tabla de la temporada">
        <ol className="rey-list"><li>Lucas D. · 3 rondas cerca</li><li>Valeria S. · 2 rondas</li><li>Fernando M. · 2 rondas</li></ol>
      </Box>
    </div>
  )
}

function Subasta() {
  const [oferta, setOferta] = useState(14_350_000)
  const [mia, setMia] = useState(false)
  const paso = 50_000
  return (
    <div className="rey-sec-grid">
      <Box title="La unidad">
        <div className="rey-car-ph" aria-hidden="true">Foto de la unidad</div>
        <ul className="rey-facts"><li><b>Modelo</b> Volkswagen Gol Trend 1.6</li><li><b>Año</b> 2019 · 78.000 km</li><li><b>Precio base</b> $ 13.500.000</li></ul>
      </Box>
      <Box title="Subasta en vivo">
        <p className="rey-big">$ {oferta.toLocaleString('es-AR')}</p>
        <p className="rey-small">{mia ? 'Vas ganando.' : 'Oferta más alta de otro miembro.'} Cierra el viernes a las 21 h.</p>
        <button type="button" className="rey-btn rey-btn-gold" onClick={() => { setOferta(oferta + paso); setMia(true); sendFormCopy('club-subasta', 'Club: oferta en subasta', { oferta: oferta + paso }) }}>
          Ofertar $ {(oferta + paso).toLocaleString('es-AR')}
        </button>
        <p className="rey-small">Pujas de a $ 50.000. La oferta ganadora se confirma en la agencia con seña presencial.</p>
      </Box>
      <Box title="Historial">
        <ul className="rey-facts">{mia && <li><b>Tú</b> $ {oferta.toLocaleString('es-AR')}</li>}<li><b>Miembro 0412</b> $ 14.350.000</li><li><b>Miembro 0088</b> $ 14.000.000</li><li><b>Miembro 0412</b> $ 13.700.000</li></ul>
      </Box>
    </div>
  )
}

const OFERTAS = [
  { t: 'Gestoría bonificada', d: 'Transferencia e informes sin cargo al comprar tu usado.', c: 'CORONA-GEST' },
  { t: '20% en accesorios', d: 'Polarizado, alarma, cubre asientos y más.', c: 'CORONA-20' },
  { t: 'Entrega con tanque lleno', d: 'En cualquier 0 km que retires este mes.', c: 'CORONA-TANQUE' },
  { t: 'Tasación +3%', d: 'Sobre la tasación de tu usado en Plan Canje.', c: 'CORONA-CANJE' },
]
function Ofertas() {
  const [ver, setVer] = useState<string | null>(null)
  return (
    <div className="rey-sec-grid">
      {OFERTAS.map((o) => (
        <Box key={o.t} title={o.t}>
          <p>{o.d}</p>
          {ver === o.c ? <p className="rey-code">{o.c}</p> : <button type="button" className="rey-btn" onClick={() => setVer(o.c)}>Ver código</button>}
          <p className="rey-small">Muestra el código en la agencia. Válido hasta fin de mes.</p>
        </Box>
      ))}
    </div>
  )
}

const UNIDADES = [
  { m: 'Toyota Yaris XLS 2025', l: 'Llega en ~10 días', q: 2 },
  { m: 'Jetour X70 Plus', l: 'Llega en ~3 semanas', q: 1 },
  { m: 'Fiat Cronos Precision', l: 'Llega en ~2 semanas', q: 3 },
]
function Preventa() {
  const [r, setR] = useState<string[]>([])
  return (
    <div className="rey-sec-grid">
      {UNIDADES.map((u) => (
        <Box key={u.m} title={u.m}>
          <div className="rey-car-ph" aria-hidden="true">Foto</div>
          <ul className="rey-facts"><li><b>Ingreso</b> {u.l}</li><li><b>Cupos</b> {u.q} para miembros</li></ul>
          {r.includes(u.m) ? <Done>Te anotamos. Te escribimos por WhatsApp cuando llegue.</Done> : (
            <button type="button" className="rey-btn rey-btn-gold" onClick={() => { setR([...r, u.m]); sendFormCopy('club-preventa', 'Club: anotarse en preventa', { unidad: u.m }) }}>Anotarme primero</button>
          )}
        </Box>
      ))}
    </div>
  )
}

const EVENTOS = [
  { t: 'Presentación Jetour en la agencia', f: 'Sábado 20 · 11 h', c: 'Quedan 12 lugares' },
  { t: 'Test drive nocturno', f: 'Jueves 25 · 19 h', c: 'Quedan 6 lugares' },
  { t: 'Desayuno de fin de año', f: 'Viernes 19 · 9 h', c: 'A confirmar' },
]
function Eventos() {
  const [r, setR] = useState<string[]>([])
  return (
    <div className="rey-sec-grid">
      {EVENTOS.map((e) => (
        <Box key={e.t} title={e.t}>
          <ul className="rey-facts"><li><b>Cuándo</b> {e.f}</li><li><b>Dónde</b> Andrés Baranda 2134, C1878 Quilmes</li><li><b>Lugares</b> {e.c}</li></ul>
          {r.includes(e.t) ? <Done>Lugar reservado para ti + 1 acompañante.</Done> : (
            <button type="button" className="rey-btn rey-btn-gold" onClick={() => { setR([...r, e.t]); sendFormCopy('club-evento', 'Club: reserva de evento', { evento: e.t }) }}>Reservar mi lugar</button>
          )}
        </Box>
      ))}
    </div>
  )
}

function Preguntas() {
  const [quedan, setQuedan] = useState(3)
  const [txt, setTxt] = useState('')
  const [hechas, setHechas] = useState<string[]>([])
  return (
    <div className="rey-sec-grid">
      <Box title={`Te quedan ${quedan} de 3 este mes`}>
        <form className="rey-form" onSubmit={(e) => { e.preventDefault(); if (txt.trim() && quedan) { sendFormCopy('club-pregunta', 'Club: pregunta para Elvis', { pregunta: txt.trim() }); setHechas([txt.trim(), ...hechas]); setTxt(''); setQuedan(quedan - 1) } }}>
          <label>Tu pregunta para Elvis<textarea rows={4} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Ej.: ¿Me conviene cambiar mi auto ahora o esperar?" disabled={!quedan} /></label>
          <button type="submit" className="rey-btn rey-btn-gold" disabled={!txt.trim() || !quedan}>Enviar pregunta</button>
          <p className="rey-small">Elvis responde sí o sí, en hasta 72 h hábiles.</p>
        </form>
      </Box>
      <Box title="Tus preguntas">
        <ul className="rey-qa">
          {hechas.map((q) => <li key={q}><p>{q}</p><span>Pendiente de respuesta</span></li>)}
          <li><p>¿Qué tasa tiene hoy el crédito prendario?</p><span className="is-ok">Respondida: «Depende del banco y tu perfil; pásate el martes y lo vemos juntos». — Elvis</span></li>
        </ul>
      </Box>
    </div>
  )
}

const SECTIONS: Record<string, () => React.ReactNode> = {
  sorteo: Sorteo, rifa: Rifa, juego: Juego, subasta: Subasta, ofertas: Ofertas, preventa: Preventa, eventos: Eventos, preguntas: Preguntas, auto: CarGuessGame, puntos: PointsSection,
}

export function MemberSection({ slug }: { slug: string }) {
  const S = SECTIONS[slug]
  return S ? <S /> : null
}
