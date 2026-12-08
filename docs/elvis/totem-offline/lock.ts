// Contraseña de Configuraciones y código de respaldo de Google Authenticator (TOTP, RFC 6238).
// Todo en el navegador y sin crypto.subtle, para que funcione abriendo el HTML desde el disco.

function rotr(x: number, n: number) { return (x >>> n) | (x << (32 - n)) }
const K256 = Array.from({ length: 64 }, (_, i) => {
  const primes: number[] = []; for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n)
  return Math.floor((Math.cbrt(primes[i]) % 1) * 2 ** 32) | 0
})
function pad(bytes: Uint8Array) {
  const len = bytes.length, total = (((len + 9 + 63) >> 6) << 6)
  const out = new Uint8Array(total); out.set(bytes); out[len] = 0x80
  const bits = len * 8; const dv = new DataView(out.buffer)
  dv.setUint32(total - 4, bits >>> 0); dv.setUint32(total - 8, Math.floor(bits / 2 ** 32))
  return dv
}
export function sha256(bytes: Uint8Array): Uint8Array {
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19].map((x) => x | 0)
  const dv = pad(bytes); const W = new Array(64)
  for (let o = 0; o < dv.byteLength; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4) | 0
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3), s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10)
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0
    }
    let [a, b, c, d, e, f, g, h] = H
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K256[i] + W[i]) | 0
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0
  }
  const out = new DataView(new ArrayBuffer(32)); H.forEach((x, i) => out.setUint32(i * 4, x >>> 0)); return new Uint8Array(out.buffer)
}
export function sha1(bytes: Uint8Array): Uint8Array {
  const H = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0]
  const dv = pad(bytes); const W = new Array(80)
  for (let o = 0; o < dv.byteLength; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4) | 0
    for (let i = 16; i < 80; i++) { const x = W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16]; W[i] = (x << 1) | (x >>> 31) }
    let [a, b, c, d, e] = H
    for (let i = 0; i < 80; i++) {
      const [f, k] = i < 20 ? [(b & c) | (~b & d), 0x5a827999] : i < 40 ? [b ^ c ^ d, 0x6ed9eba1] : i < 60 ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc] : [b ^ c ^ d, 0xca62c1d6]
      const t = (((a << 5) | (a >>> 27)) + f + e + k + W[i]) | 0
      e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = t
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0
  }
  const out = new DataView(new ArrayBuffer(20)); H.forEach((x, i) => out.setUint32(i * 4, x >>> 0)); return new Uint8Array(out.buffer)
}
function hmacSha1(key: Uint8Array, msg: Uint8Array) {
  if (key.length > 64) key = sha1(key)
  const k = new Uint8Array(64); k.set(key)
  const inner = new Uint8Array(64 + msg.length), outer = new Uint8Array(64 + 20)
  for (let i = 0; i < 64; i++) { inner[i] = k[i] ^ 0x36; outer[i] = k[i] ^ 0x5c }
  inner.set(msg, 64); outer.set(sha1(inner), 64)
  return sha1(outer)
}
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
const utf8 = (s: string) => new TextEncoder().encode(s)

/** Hash de la contraseña con una sal propia (no se guarda la contraseña). */
export function hashPassword(password: string, salt: string) { let h = utf8(salt + ':' + password); for (let i = 0; i < 5000; i++) h = sha256(h); return hex(h) }
export function newSalt() { return hex(crypto.getRandomValues(new Uint8Array(16))) }

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export function newTotpSecret() { return Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => B32[b & 31]).join('').slice(0, 32) }
function base32Bytes(s: string) {
  let bits = 0, value = 0; const out: number[] = []
  for (const c of s.replace(/=+$/, '').toUpperCase()) { const v = B32.indexOf(c); if (v < 0) continue; value = (value << 5) | v; bits += 5; if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8 } }
  return new Uint8Array(out)
}
export function totp(secret: string, at = Date.now(), step = 30) {
  const counter = Math.floor(at / 1000 / step)
  const msg = new Uint8Array(8); const dv = new DataView(msg.buffer); dv.setUint32(0, Math.floor(counter / 2 ** 32)); dv.setUint32(4, counter >>> 0)
  const h = hmacSha1(base32Bytes(secret), msg); const o = h[19] & 15
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]
  return String(n % 1_000_000).padStart(6, '0')
}
/** Acepta el código actual y el anterior/siguiente (por si el reloj está un poco corrido). */
export function checkTotp(secret: string, code: string) { return [-1, 0, 1].some((d) => totp(secret, Date.now() + d * 30_000) === code) }
export function otpauthUrl(secret: string) { return `otpauth://totp/${encodeURIComponent('Elvis Tótem:Configuraciones')}?secret=${secret}&issuer=${encodeURIComponent('Elvis Tótem')}&digits=6&period=30` }
