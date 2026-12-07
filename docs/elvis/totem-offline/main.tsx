import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { TotemScreen } from '@/features/totem/TotemScreen'
import { TotemBoardScreen } from '@/features/totem/TotemBoardScreen'
import { toPublicTotemConfig, TOTEM_REASONS } from '@/features/totem/options'
import { buildBoard, loadVisits, saveVisits, type Visit } from './actions-offline'

const PLACES = ['Box 1', 'Box 2', 'Escritorio de ventas', 'Gestoría']

function Reception() {
  const [visits, setVisits] = useState<Visit[]>(loadVisits())
  const [place, setPlace] = useState(PLACES[0])
  useEffect(() => {
    const r = () => setVisits(loadVisits())
    window.addEventListener('storage', r); window.addEventListener('elvis-visits', r)
    return () => { window.removeEventListener('storage', r); window.removeEventListener('elvis-visits', r) }
  }, [])
  const set = (id: string, patch: Partial<Visit>) => saveVisits(loadVisits().map((v) => (v.id === id ? { ...v, ...patch } : v)))
  const label = (k: string) => TOTEM_REASONS.find((r) => r.key === k)?.label
  const groups: [string, Visit['status']][] = [['Esperando', 'waiting'], ['En atención', 'attending'], ['Atendidos', 'done']]
  return (
    <div className="off-rec">
      <h1>Recepción</h1>
      <p>Llamá a cada visita desde acá: aparece en la Pantalla de turnos.</p>
      <label>Llamar a: <select value={place} onChange={(e) => setPlace(e.target.value)}>{PLACES.map((p) => <option key={p}>{p}</option>)}</select></label>
      {groups.map(([title, st]) => (
        <section key={st}>
          <h2>{title}</h2>
          {visits.filter((v) => v.status === st).length === 0 && <p className="off-empty">Nadie por ahora.</p>}
          {visits.filter((v) => v.status === st).map((v) => (
            <div className="off-row" key={v.id}>
              <b>{v.code}</b><span>{v.name || 'Sin nombre'} · {label(v.reason)}{v.vehicle ? ` · ${v.vehicle}` : ''}</span>
              {st === 'waiting' && <button onClick={() => set(v.id, { status: 'attending', calledAt: new Date().toISOString(), location: place })}>Llamar</button>}
              {st === 'attending' && <button onClick={() => set(v.id, { calledAt: new Date().toISOString() })}>Volver a llamar</button>}
              {st === 'attending' && <button onClick={() => set(v.id, { status: 'done' })}>Terminar</button>}
            </div>
          ))}
        </section>
      ))}
      <button className="off-clear" onClick={() => { if (confirm('¿Borrar todas las visitas de prueba?')) saveVisits([]) }}>Borrar todo</button>
    </div>
  )
}

function Board() {
  const [, tick] = useState(0)
  useEffect(() => { const r = () => tick((n) => n + 1); window.addEventListener('storage', r); return () => window.removeEventListener('storage', r) }, [])
  return <TotemBoardScreen initialBoard={buildBoard()} />
}

function App() {
  const [view, setView] = useState(location.hash.slice(1) || 'totem')
  useEffect(() => { const r = () => setView(location.hash.slice(1) || 'totem'); window.addEventListener('hashchange', r); return () => window.removeEventListener('hashchange', r) }, [])
  return (
    <div className="totem">
      <nav className="off-nav">
        <a href="#totem" className={view === 'totem' ? 'on' : ''}>Tótem</a>
        <a href="#pantalla" className={view === 'pantalla' ? 'on' : ''}>Pantalla de turnos</a>
        <a href="#recepcion" className={view === 'recepcion' ? 'on' : ''}>Recepción</a>
        <span>Versión offline · los datos quedan en este navegador</span>
      </nav>
      {view === 'pantalla' ? <Board /> : view === 'recepcion' ? <Reception /> : <TotemScreen initialConfig={toPublicTotemConfig(null)} rooftopSlug="" />}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
