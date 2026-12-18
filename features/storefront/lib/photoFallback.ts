// Foto de reemplazo: si una imagen externa no carga (sin internet o enlace roto), se muestra "Foto próximamente".
export const PLACEHOLDER_PHOTO = '/images/vehicles/foto-proximamente.jpg'

export function installPhotoFallback() {
  if (typeof document === 'undefined' || (window as any).__sitePhotoFallback) return
  ;(window as any).__sitePhotoFallback = true
  document.addEventListener('error', (e) => {
    const img = e.target as HTMLImageElement
    if (!(img instanceof HTMLImageElement) || !/^https?:\/\//.test(img.getAttribute('src') || '') || img.src.startsWith(location.origin)) return
    img.removeAttribute('srcset')
    img.src = PLACEHOLDER_PHOTO
  }, true)
}
