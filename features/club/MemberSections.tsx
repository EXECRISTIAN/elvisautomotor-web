'use client'

import { useState } from 'react'

import { sendFormCopy } from '@/features/storefront/lib/localStore'
import { CarGuessGame, PointsSection, winPoints } from '@/features/club/LocalClub'

// Diseños de cada sección del Club. DATOS DE EJEMPLO: nada se guarda todavía; las acciones
// muestran la confirmación en pantalla. Cuando se conecten, los datos se cargan desde el panel.

function Box({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="club-box">
      {title && <h3>{title}</h3>}
      {children}
    </div>
  )
}

function Done({ children }: { children: React.ReactNode }) {
  return <p className="club-done">✦ {children}</p>
}

function Sorteo() {
  const [ok, setOk] = useState(false)
  return (
    <div className="club-sec-grid">
      <Box title="El premio">
        <p>Premio de ejemplo. Se define por proyecto.</p>
        <ul className="club-facts"><li><b>Cierre</b> a definir</li><li><b>Sorteo</b> fecha y medio a definir</li></ul>
      </Box>
      <Box title="Tu participación">
        {ok ? <Done>Participación registrada.</Done> : (
          <button type="button" className="club-btn club-btn-gold" onClick={() => { setOk(true); sendFormCopy('club-sorteo', 'Club: participar del sorteo', {}) }}>Quiero participar</button>
        )}
        <p className="club-small">1 chance por miembro activo. Ser miembro al momento del sorteo es requisito.</p>
      </Box>
      <Box title="Bases">
        <ol className="club-list"><li>Participan los miembros activos al cierre.</li><li>El ganador se elige al azar en vivo.</li><li>Plazo y lugar de entrega a definir.</li></ol>
      </Box>
      <Box title="Ganadores anteriores">
        <p className="club-small">Todavía no hay ganadores.</p>
      </Box>
    </div>
  )
}

function Rifa() {
  const vendidos = new Set([3, 7, 8, 12, 15, 21, 22, 30, 33, 34, 41, 44, 47, 50, 51, 58, 59, 60, 62, 66, 67, 70, 71, 73, 77, 79, 80, 81, 84, 88, 90, 91, 92, 95, 96, 98, 99, 1, 2, 5, 9, 11, 13, 17, 18, 19, 23, 25, 26, 27, 28, 31, 36, 38, 39, 40, 42, 43, 45, 49, 52, 54, 55, 56, 61, 63])
  const [mio, setMio] = useState<number | null>(null)
  const [ok, setOk] = useState(false)
  return (
    <div className="club-sec-grid">
      <Box title="Elige tu número">
        <div className="club-numbers">
          {Array.from({ length: 100 }, (_, i) => i).map((n) => (
            <button key={n} type="button" disabled={vendidos.has(n) || ok} aria-pressed={mio === n}
              className={mio === n ? 'is-mine' : ''} onClick={() => setMio(n)}>{String(n).padStart(2, '0')}</button>
          ))}
        </div>
        <p className="club-small">Gris: ya elegido. Quedan {100 - vendidos.size} números.</p>
      </Box>
      <Box title="Premio mayor">
        <p>Premio de ejemplo. Se define por proyecto.</p>
        <ul className="club-facts"><li><b>Precio</b> a definir</li><li><b>Fecha</b> a definir</li></ul>
        {ok ? <Done>Número {String(mio).padStart(2, '0')} reservado.</Done> : (
          <button type="button" className="club-btn club-btn-gold" disabled={mio === null} onClick={() => { setOk(true); sendFormCopy('club-rifa', 'Club: reserva de número de rifa', { numero: mio }) }}>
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
    <div className="club-sec-grid">
      <Box title="La unidad de esta semana">
        <div className="club-car-ph" aria-hidden="true">Foto de la unidad</div>
        <ul className="club-facts"><li><b>Modelo</b> Unidad de ejemplo</li><li><b>Año</b> — · — km</li></ul>
      </Box>
      <Box title="¿Cuánto cuesta?">
        {res === null ? (
          <form onSubmit={(e) => { e.preventDefault(); if (n) { setRes(n); if (Math.abs(REAL - n) / REAL <= 0.05) setWon(winPoints(500, 'Ganaste "Adivina el precio"', `precio-${Math.floor(Date.now() / 604800000)}`)); sendFormCopy('club-juego', 'Club: adivina el precio', { precio: n }) } }} className="club-form">
            <label>Tu precio en pesos<input inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} placeholder="$ 0" /></label>
            <button type="submit" className="club-btn club-btn-gold" disabled={!n}>Enviar mi precio</button>
            <p className="club-small">Una respuesta por semana. Si te acercas a menos del 5 %, ganas 500 puntos.</p>
          </form>
        ) : (
          <>
            <Done>Tu precio: $ {res.toLocaleString('es-AR')}. El precio real se publica al cerrar la ronda.</Done>
            {won && <Done>¡Te acercaste a menos del 5 %! Ganaste 500 puntos.</Done>}
            <p className="club-small">(En la demo: el precio era $ {REAL.toLocaleString('es-AR')}. Te quedaste a $ {Math.abs(REAL - res).toLocaleString('es-AR')}).</p>
          </>
        )}
      </Box>
      <Box title="Tabla de la temporada">
        <p className="club-small">La tabla se completa con las rondas jugadas.</p>
      </Box>
    </div>
  )
}

function Subasta() {
  const [oferta, setOferta] = useState(10_000_000)
  const [mia, setMia] = useState(false)
  const paso = 50_000
  return (
    <div className="club-sec-grid">
      <Box title="La unidad">
        <div className="club-car-ph" aria-hidden="true">Foto de la unidad</div>
        <ul className="club-facts"><li><b>Modelo</b> Unidad de ejemplo</li><li><b>Precio base</b> $ 10.000.000</li></ul>
      </Box>
      <Box title="Subasta en vivo">
        <p className="club-big">$ {oferta.toLocaleString('es-AR')}</p>
        <p className="club-small">{mia ? 'Vas ganando.' : 'Oferta más alta de otro miembro.'} Cierre a definir.</p>
        <button type="button" className="club-btn club-btn-gold" onClick={() => { setOferta(oferta + paso); setMia(true); sendFormCopy('club-subasta', 'Club: oferta en subasta', { oferta: oferta + paso }) }}>
          Ofertar $ {(oferta + paso).toLocaleString('es-AR')}
        </button>
        <p className="club-small">Pujas de a $ 50.000. La oferta ganadora se confirma con el equipo.</p>
      </Box>
      <Box title="Historial">
        <ul className="club-facts">{mia && <li><b>Tú</b> $ {oferta.toLocaleString('es-AR')}</li>}<li><b>Precio base</b> $ 10.000.000</li></ul>
      </Box>
    </div>
  )
}

const OFERTAS = [
  { t: 'Oferta de ejemplo 1', d: 'Descripción del beneficio.', c: 'CODIGO-1' },
  { t: 'Oferta de ejemplo 2', d: 'Descripción del beneficio.', c: 'CODIGO-2' },
]
function Ofertas() {
  const [ver, setVer] = useState<string | null>(null)
  return (
    <div className="club-sec-grid">
      {OFERTAS.map((o) => (
        <Box key={o.t} title={o.t}>
          <p>{o.d}</p>
          {ver === o.c ? <p className="club-code">{o.c}</p> : <button type="button" className="club-btn" onClick={() => setVer(o.c)}>Ver código</button>}
          <p className="club-small">Vigencia a definir.</p>
        </Box>
      ))}
    </div>
  )
}

const UNIDADES = [
  { m: 'Unidad de ejemplo A', l: 'A confirmar', q: 2 },
  { m: 'Unidad de ejemplo B', l: 'A confirmar', q: 1 },
]
function Preventa() {
  const [r, setR] = useState<string[]>([])
  return (
    <div className="club-sec-grid">
      {UNIDADES.map((u) => (
        <Box key={u.m} title={u.m}>
          <div className="club-car-ph" aria-hidden="true">Foto</div>
          <ul className="club-facts"><li><b>Ingreso</b> {u.l}</li><li><b>Cupos</b> {u.q} para miembros</li></ul>
          {r.includes(u.m) ? <Done>Te anotamos. Te avisamos cuando ingrese.</Done> : (
            <button type="button" className="club-btn club-btn-gold" onClick={() => { setR([...r, u.m]); sendFormCopy('club-preventa', 'Club: anotarse en preventa', { unidad: u.m }) }}>Anotarme primero</button>
          )}
        </Box>
      ))}
    </div>
  )
}

const EVENTOS = [
  { t: 'Evento de ejemplo', f: 'Fecha a definir', c: 'A confirmar' },
]
function Eventos() {
  const [r, setR] = useState<string[]>([])
  return (
    <div className="club-sec-grid">
      {EVENTOS.map((e) => (
        <Box key={e.t} title={e.t}>
          <ul className="club-facts"><li><b>Cuándo</b> {e.f}</li><li><b>Dónde</b> A confirmar</li><li><b>Lugares</b> {e.c}</li></ul>
          {r.includes(e.t) ? <Done>Lugar reservado.</Done> : (
            <button type="button" className="club-btn club-btn-gold" onClick={() => { setR([...r, e.t]); sendFormCopy('club-evento', 'Club: reserva de evento', { evento: e.t }) }}>Reservar mi lugar</button>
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
    <div className="club-sec-grid">
      <Box title={`Te quedan ${quedan} de 3 este mes`}>
        <form className="club-form" onSubmit={(e) => { e.preventDefault(); if (txt.trim() && quedan) { sendFormCopy('club-pregunta', 'Club: pregunta para el equipo', { pregunta: txt.trim() }); setHechas([txt.trim(), ...hechas]); setTxt(''); setQuedan(quedan - 1) } }}>
          <label>Tu pregunta para el equipo<textarea rows={4} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Ej.: ¿Me conviene cambiar mi auto ahora o esperar?" disabled={!quedan} /></label>
          <button type="submit" className="club-btn club-btn-gold" disabled={!txt.trim() || !quedan}>Enviar pregunta</button>
          <p className="club-small">El equipo responde cada consulta.</p>
        </form>
      </Box>
      <Box title="Tus preguntas">
        <ul className="club-qa">
          {hechas.map((q) => <li key={q}><p>{q}</p><span>Pendiente de respuesta</span></li>)}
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
