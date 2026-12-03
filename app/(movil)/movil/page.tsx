import { MovilApp } from '@/features/movil/MovilApp'

export default function MovilPage() {
  return <MovilApp build={process.env.ELVIS_APP_BUILD || 'dev'} />
}
