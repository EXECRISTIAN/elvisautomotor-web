// Fuentes disponibles para el sitio público (site.config.ts → theme.font).
// Se cargan sin precarga: el navegador descarga solo la que se usa.
import { Inter, Montserrat, Outfit, Poppins } from 'next/font/google'
import { site } from './index'

const montserrat = Montserrat({ variable: '--font-storefront-display', subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], style: ['normal', 'italic'], preload: false })
const inter = Inter({ variable: '--font-storefront-display', subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], preload: false })
const poppins = Poppins({ variable: '--font-storefront-display', subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], preload: false })
const outfit = Outfit({ variable: '--font-storefront-display', subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], preload: false })

const FONTS = { Montserrat: montserrat, Inter: inter, Poppins: poppins, Outfit: outfit }

export const storefrontFont = FONTS[site.theme.font] ?? montserrat
