// Crea un usuario de prueba, activa la membresía de prueba del Club y escribe la cabecera Cookie
// en la salida. La usa armar-tweakmark.py para fotografiar el Club "por dentro".
// Uso: node tweakmark-miembro.js http://localhost:3000
const { chromium } = require('playwright')

;(async () => {
  const base = process.argv[2] || 'http://localhost:3000'
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.goto(`${base}/account?next=/rey/club/entrar&crear=1`, { waitUntil: 'networkidle' })
  await page.fill('input[name=name]', 'Miembro Demo')
  await page.fill('input[name=email]', `demo${Date.now()}@ejemplo.test`)
  await page.fill('input[name=password]', `Demo-${Math.random().toString(36).slice(2)}-2026`)
  await Promise.all([page.waitForURL(/unirme/, { timeout: 60000 }), page.click('form:has(input[name=name]) button[type=submit]')])
  await Promise.all([page.waitForURL(/\/rey\/club$/, { timeout: 60000 }), page.click('text=Activar membresía de prueba')])
  const cookies = await page.context().cookies()
  process.stdout.write(cookies.map((c) => `${c.name}=${c.value}`).join('; '))
  await browser.close()
})().catch((e) => { console.error(e); process.exit(1) })
