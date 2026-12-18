import { site } from '@/features/site'
import { WhatsAppIcon } from './WhatsAppIcon'

/** Botón del canal de WhatsApp (site.config.ts → contact.whatsappChannel). Sin canal no se muestra. */
export function WhatsAppChannelButton({ className = '', compact = false }: { className?: string; compact?: boolean }) {
  if (!site.contact.whatsappChannel) return null
  return (
    <a
      href={site.contact.whatsappChannel}
      target="_blank"
      rel="noopener noreferrer"
      className={`sf-btn sb-wa-channel max-w-full whitespace-normal text-center ${compact ? 'sf-btn-sm min-h-11' : 'min-h-12 rounded-[8px] px-6'} ${className}`}
    >
      <WhatsAppIcon className={`${compact ? 'size-4' : 'size-5'} shrink-0`} />
      <span>Noticias y ofertas por WhatsApp</span>
    </a>
  )
}
