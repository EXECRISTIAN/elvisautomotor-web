'use client'

// Aísla un módulo del sitio: si falla al renderizar, se oculta y el resto de la página sigue.
import { Component, type ReactNode } from 'react'

export class ModuleBoundary extends Component<{ name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.warn(`[módulo ${this.props.name}] se desactivó por un error:`, error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}
