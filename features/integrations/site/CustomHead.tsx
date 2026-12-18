'use client'

// Agrega al <head> el código propio de site.config.ts (integrations.customHead). Los <script>
// se recrean para que el navegador los ejecute.
import { useEffect } from 'react'

export function CustomHead({ html }: { html: string }) {
  useEffect(() => {
    const template = document.createElement('template')
    template.innerHTML = html
    const added: Node[] = []
    for (const node of Array.from(template.content.childNodes)) {
      let element: Node = node
      if (node instanceof HTMLScriptElement) {
        const script = document.createElement('script')
        for (const attr of Array.from(node.attributes)) script.setAttribute(attr.name, attr.value)
        script.text = node.text
        element = script
      }
      document.head.appendChild(element)
      added.push(element)
    }
    return () => added.forEach((node) => node.parentNode?.removeChild(node))
  }, [html])
  return null
}
