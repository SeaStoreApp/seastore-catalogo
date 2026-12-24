import assert from 'node:assert/strict'
import { test } from 'node:test'
import { esFecha, validarCatalogo, versionDe } from '../validador/validar.ts'

const base = (id, mas) => ({
  id,
  nombre: 'Una app',
  categoria: 'electricidad',
  resumen: 'Para qué sirve.',
  paraQuien: 'Quien la necesite.',
  descripcion: 'Qué hace, contado en pocas líneas.',
  color: '#FACC15',
  icono: `apps/${id}/icono.png`,
  portada: `apps/${id}/portada.png`,
  capturas: [],
  funciones: [{ titulo: 'Una función', texto: 'Para qué sirve.' }],
  edadRecomendada: null,
  ...mas
})
const novedades = [{ version: '1.0.0', fecha: '2026-12-24', texto: 'Primera versión.' }]
const deStore = (cambios = {}) =>
  base('de-store', {
    tipo: 'store',
    estado: 'publicada',
    necesitaInternet: false,
    novedades,
    store: { idProducto: '9ABCDEFGH123', protocolo: 'seastore-prueba', version: '1.0.0' },
    ...cambios
  })
const web = (cambios = {}) =>
  base('una-web', { tipo: 'web', estado: 'publicada', necesitaInternet: true, novedades, url: 'https://ejemplo.test/app', version: '1.0.0', ...cambios })
const proxima = (cambios = {}) =>
  base('proxima', { tipo: 'store', estado: 'proximamente', necesitaInternet: false, novedades: [], ...cambios })

const catalogo = (...apps) => ({ versionEsquema: 1, apps })
const revisar = (...apps) => validarCatalogo(catalogo(...apps))
const ids = ({ apps }) => apps.map(({ id }) => id)

test('un catálogo correcto pasa entero, sin problemas ni avisos', () => {
  const revision = revisar(deStore(), web(), proxima())
  assert.deepEqual([ids(revision), revision.problemas, revision.avisos], [['de-store', 'una-web', 'proxima'], [], []])
  assert.deepEqual(revision.apps.map(versionDe), ['1.0.0', '1.0.0', undefined])
})

test('lo que no es un catálogo no se puede leer, y no da error', () => {
  for (const dato of [null, undefined, 3, 'texto', [], {}, { versionEsquema: 1 }, { versionEsquema: 1, apps: {} }, { versionEsquema: 2, apps: [] }]) {
    const { legible, apps, problemas } = validarCatalogo(dato)
    assert.deepEqual([legible, apps, problemas.length], [false, [], 1])
  }
})

test('una app incorrecta entre otras buenas se omite, y las demás siguen', () => {
  for (const mala of [null, 'texto', [], {}, deStore({ id: 'mala', nombre: 7 })]) {
    const revision = revisar(web(), mala, proxima())
    assert.deepEqual(ids(revision), ['una-web', 'proxima'])
    assert.ok(revision.problemas.length > 0)
    assert.equal(revision.legible, true)
  }
})

const seRechaza = (nombre, app) =>
  test(`se omite: ${nombre}`, () => {
    const revision = revisar(app, proxima({ id: 'buena', icono: 'apps/buena/icono.png', portada: 'apps/buena/portada.png' }))
    assert.deepEqual(ids(revision), ['buena'])
    assert.ok(revision.problemas.length > 0)
  })

for (const campo of Object.keys(deStore()))
  test(`se omite si falta «${campo}»`, () => {
    const app = deStore()
    delete app[campo]
    assert.deepEqual(ids(revisar(app)), [])
  })

// Textos
seRechaza('un texto vacío', deStore({ resumen: '' }))
seRechaza('un texto con espacios de más', deStore({ nombre: ' Una app' }))
seRechaza('un texto larguísimo', deStore({ descripcion: 'a'.repeat(1001) }))
seRechaza('un texto con letras invisibles', deStore({ nombre: 'Una\u200Bapp' }))
seRechaza('un texto que cambia de dirección', deStore({ nombre: 'Una \u202Eppa' }))
seRechaza('un texto con saltos de línea', deStore({ descripcion: 'Una\nlínea' }))
// Listas de valores y formatos
seRechaza('una categoría que no existe', deStore({ categoria: 'cocina' }))
seRechaza('un tipo que no existe', deStore({ tipo: 'exe' }))
seRechaza('un estado que no existe', deStore({ estado: 'borrador' }))
seRechaza('un color que no es hexadecimal', deStore({ color: 'yellow' }))
seRechaza('un identificador con mayúsculas o barras', deStore({ id: '../De-Store' }))
seRechaza('una edad imposible', deStore({ edadRecomendada: 200 }))
seRechaza('una edad escrita como texto', deStore({ edadRecomendada: '12' }))
seRechaza('el hueco del vídeo sin rellenar', deStore({ videoYoutube: 'ID_DEL_VIDEO' }))
seRechaza('una función sin texto', deStore({ funciones: [{ titulo: 'Sola' }] }))
seRechaza('unas funciones que no son una lista', deStore({ funciones: 'ninguna' }))
// Imágenes
seRechaza('una imagen de otro dominio', deStore({ icono: 'https://otro.test/icono.png' }))
seRechaza('una imagen de otra app', deStore({ portada: 'apps/una-web/portada.png' }))
seRechaza('una ruta que sale de la carpeta', deStore({ capturas: ['apps/de-store/../../captura-1.png'] }))
seRechaza('unas capturas que se saltan un número', deStore({ capturas: ['apps/de-store/captura-2.png'] }))
// Fechas y versiones
seRechaza('una fecha imposible', deStore({ novedades: [{ ...novedades[0], fecha: '2026-02-30' }] }))
seRechaza('una fecha en otro formato', deStore({ novedades: [{ ...novedades[0], fecha: '24/12/2026' }] }))
seRechaza('una versión mal escrita', deStore({ store: { ...deStore().store, version: '1.0' } }))
// Lo que se puede abrir
for (const protocolo of ['ms-settings', 'file', 'https', 'seastore', 'seastore-', 'SEASTORE-X', 'seastore-x://a', 'seastore-x y'])
  seRechaza(`el protocolo ajeno «${protocolo}»`, deStore({ store: { ...deStore().store, protocolo } }))
seRechaza('un producto con algo añadido', deStore({ store: { ...deStore().store, idProducto: '9ABCDEFGH123&x=1' } }))
for (const url of ['http://ejemplo.test', 'javascript:alert(1)', 'file:///C:/', 'https://yo:clave@ejemplo.test/', 'https://ejemplo.test/a/../b', 'https:ejemplo.test', '//ejemplo.test'])
  seRechaza(`la dirección «${url}»`, web({ url }))
seRechaza('una web que dice que no necesita internet', web({ necesitaInternet: false }))
seRechaza('una de la Store con dirección web', deStore({ url: 'https://ejemplo.test/' }))
seRechaza('una web con datos de la Store', web({ store: deStore().store }))
// Próximamente, sin enlaces falsos
seRechaza('una próxima con datos de la Store', proxima({ store: deStore().store }))
seRechaza('una próxima con dirección web', proxima({ tipo: 'web', necesitaInternet: true, url: 'https://ejemplo.test/' }))
seRechaza('una próxima con versión', proxima({ tipo: 'web', necesitaInternet: true, version: '1.0.0' }))
seRechaza('una próxima con novedades', proxima({ novedades }))
const sello = { version: '1.0.0', fecha: '2026-12-24', referencias: ['Ley de Ohm'] }
seRechaza('una próxima con el sello', proxima({ calculosComprobados: sello }))
seRechaza('un sello sin referencias', deStore({ calculosComprobados: { ...sello, referencias: [] } }))
seRechaza('un sello sin fecha', deStore({ calculosComprobados: { version: '1.0.0', referencias: ['Ley de Ohm'] } }))

test('un sello bien escrito se admite, también si es de otra versión: SeaStore ya no lo enseña', () => {
  assert.equal(revisar(deStore({ calculosComprobados: { ...sello, version: '0.9.0' } })).apps.length, 1)
})

test('si dos apps comparten identificador, producto o protocolo, vale la primera', () => {
  const otra = (store) => ({ ...deStore(), id: 'otra', icono: 'apps/otra/icono.png', portada: 'apps/otra/portada.png', store: { ...deStore().store, ...store } })
  for (const segunda of [deStore({ nombre: 'Copia' }), otra({ protocolo: 'seastore-otra' }), otra({ idProducto: '9ZZZZZZZZZZZ' })]) {
    const revision = revisar(deStore(), segunda)
    assert.deepEqual(revision.apps.map(({ nombre, id }) => [nombre, id]), [['Una app', 'de-store']])
    assert.equal(revision.problemas.length, 1)
  }
  assert.equal(revisar(deStore(), otra({ protocolo: 'seastore-otra', idProducto: '9ZZZZZZZZZZZ' })).apps.length, 2)
})

test('un campo desconocido avisa, pero no deja la app fuera', () => {
  const revision = revisar(deStore({ videoYoutub: 'errata' }))
  assert.deepEqual([revision.apps.length, revision.problemas, revision.avisos.length], [1, [], 1])
  assert.equal(validarCatalogo({ ...catalogo(), otro: 1 }).avisos.length, 1)
})

test('unas novedades que no cuadran con la versión avisan', () => {
  const [una] = novedades
  for (const malas of [[], [{ ...una, version: '0.9.0' }], [una, una], [{ ...una, fecha: '2026-01-01' }, { ...una, version: '0.9.0' }]])
    assert.ok(revisar(deStore({ novedades: malas })).avisos.length > 0)
})

test('campos con nombres internos de JavaScript no engañan al validador', () => {
  const app = JSON.parse(JSON.stringify(deStore()).replace('{', '{"__proto__":{"nombre":"Falso"},"constructor":1,'))
  assert.equal(revisar(app).avisos.length, 2)
})

test('esFecha solo admite días que existen', () => {
  for (const buena of ['2026-12-24', '2028-02-29']) assert.equal(esFecha(buena), true)
  for (const mala of ['2027-02-29', '2026-13-01', '2026-00-10', '2026-1-1', '', null, 20261224]) assert.equal(esFecha(mala), false)
})
