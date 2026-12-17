import test from 'node:test'
import assert from 'node:assert/strict'
import { featureForPath, resolveFeatures, site } from '../features/site'

test('SITE_FEATURES apaga y prende módulos sueltos o grupos enteros', () => {
  const out = resolveFeatures(site.features, '-apps.club, +platform.parts -storefront.*')
  assert.equal(out.apps.club, false)
  assert.equal(out.platform.parts, true)
  assert.ok(Object.values(out.storefront).every((v) => v === false))
  assert.equal(site.features.apps.club, true, 'no modifica la configuración original')
})

test('cada ruta se asocia al módulo correcto (gana el prefijo más largo)', () => {
  assert.equal(featureForPath('/inventory/abc'), 'storefront.inventory')
  assert.equal(featureForPath('/tv'), 'apps.tv')
  assert.equal(featureForPath('/tv-app/index.html'), 'apps.tv')
  assert.equal(featureForPath('/totem/pantalla'), 'apps.totem')
  assert.equal(featureForPath('/dashboard/platform/totem'), 'apps.totem')
  assert.equal(featureForPath('/dashboard/platform/parts/123'), 'platform.parts')
  assert.equal(featureForPath('/'), null)
  assert.equal(featureForPath('/totemx'), null)
})
