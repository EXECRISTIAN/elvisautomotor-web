import { MovilApp } from '@/features/movil/MovilApp'

export default function MovilPage() {
  return <MovilApp build={process.env.APP_BUILD || 'dev'} />
}
