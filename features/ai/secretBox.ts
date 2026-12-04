import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

// Claves de servicios externos guardadas cifradas (AES-256-GCM) con una clave derivada de
// SESSION_SECRET. Nunca se devuelven por la API: solo se muestran los últimos caracteres.

function key() {
  const secret = String(process.env.SESSION_SECRET || '')
  if (secret.length < 32) throw new Error('SESSION_SECRET is required to store provider keys')
  return createHash('sha256').update(`elvis-provider-keys:${secret}`).digest()
}

export function sealSecret(plain: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return `v1.${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${data.toString('base64url')}`
}

export function openSecret(sealed: string | null | undefined) {
  if (!sealed) return ''
  const [version, iv, tag, data] = sealed.split('.')
  if (version !== 'v1' || !iv || !tag || !data) return ''
  try {
    const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64url'))
    decipher.setAuthTag(Buffer.from(tag, 'base64url'))
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8')
  } catch {
    return ''
  }
}

export function secretPreview(plain: string) {
  return plain ? `••••${plain.slice(-4)}` : ''
}
