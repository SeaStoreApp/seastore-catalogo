import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { crc32, deflateSync } from 'node:zlib'
import { construir } from '../herramientas/construir.mjs'
import { huella, revisarPng, revisarTodo } from '../herramientas/revisar.mjs'

const trozo = (tipo, datos) => {
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'latin1'), datos])
  const largo = Buffer.alloc(4)
  const suma = Buffer.alloc(4)
  largo.writeUInt32BE(datos.length)
  suma.writeUInt32BE(crc32(cuerpo))
  return Buffer.concat([largo, cuerpo, suma])
}
const png = (ancho, alto, extra = []) => {
  const cabecera = Buffer.alloc(13)
  cabecera.writeUInt32BE(ancho, 0)
  cabecera.writeUInt32BE(alto, 4)
  cabecera[8] = 8
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    trozo('IHDR', cabecera),
    ...extra,
    trozo('IDAT', deflateSync(Buffer.alloc((ancho + 1) * alto))),
    trozo('IEND', Buffer.alloc(0))
  ])
}

const app = {
  id: 'una',
  nombre: 'Una app',
  tipo: 'store',
  estado: 'proximamente',
  categoria: 'juegos',
  resumen: 'Para qué sirve.',
  paraQuien: 'Quien la necesite.',
  descripcion: 'Qué hace.',
  color: '#FACC15',
  icono: 'apps/una/icono.png',
  portada: 'apps/una/portada.png',
  capturas: ['apps/una/captura-1.png'],
  funciones: [],
  novedades: [],
  necesitaInternet: false,
  edadRecomendada: null
}
const carpetas = []
after(() => carpetas.forEach((carpeta) => rmSync(carpeta, { recursive: true, force: true })))

/** Una carpeta correcta, con los cambios que se le pidan. `null` quita el archivo. */
function carpeta(cambios = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'catalogo-'))
  carpetas.push(raiz)
  const imagenes = { 'apps/una/icono.png': png(64, 64), 'apps/una/portada.png': png(480, 270), 'apps/una/captura-1.png': png(1280, 720) }
  const huellas = Object.fromEntries(Object.entries(imagenes).map(([ruta, bytes]) => [ruta, huella(bytes)]))
  const archivos = {
    'catalogo.json': `${JSON.stringify({ versionEsquema: 1, apps: [app] }, null, 2)}\n`,
    'imagenes.json': JSON.stringify(huellas),
    ...imagenes,
    ...cambios
  }
  for (const [ruta, contenido] of Object.entries(archivos)) {
    if (contenido === null) continue
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true })
    writeFileSync(join(raiz, ruta), contenido)
  }
  return raiz
}

test('una carpeta correcta pasa y se publica con los mismos bytes, sin nada más', () => {
  const raiz = carpeta({ 'secreto.txt': 'no se publica' })
  assert.deepEqual(construir(raiz), [])
  for (const ruta of ['catalogo.json', app.icono, app.portada, app.capturas[0]])
    assert.deepEqual(readFileSync(join(raiz, 'publicado', ruta)), readFileSync(join(raiz, ruta)))
  for (const ruta of ['secreto.txt', 'imagenes.json']) assert.equal(existsSync(join(raiz, 'publicado', ruta)), false)
})

const texto = JSON.stringify({ versionEsquema: 1, apps: [app] }, null, 2)
for (const [nombre, cambios, mensaje] of [
  ['falta el catálogo', { 'catalogo.json': null }, /no existe/],
  ['el catálogo está cortado', { 'catalogo.json': texto.slice(0, 200) }, /no está bien escrito/],
  ['un campo está repetido', { 'catalogo.json': `${texto.replace('"nombre"', '"nombre": "Otra",\n      "nombre"')}\n` }, /repetido/],
  ['hay un campo desconocido', { 'catalogo.json': `${texto.replace('"nombre"', '"nonbre": "Otra",\n      "nombre"')}\n` }, /nonbre/],
  ['falta una imagen', { [app.portada]: null }, /falta la imagen/],
  ['una imagen tiene otras mayúsculas', { [app.icono]: null, 'apps/una/Icono.png': png(64, 64) }, /icono\.png: falta/],
  ['una imagen ha cambiado', { [app.icono]: png(64, 64, [trozo('gAMA', Buffer.alloc(4))]) }, /imagenes\.json/],
  ['una imagen mide otra cosa', { [app.icono]: png(65, 64) }, /mide 65×64/],
  ['sobra un archivo', { 'apps/una/notas.txt': 'hola' }, /ninguna app/]
])
  test(`no se publica si ${nombre}`, () => {
    const raiz = carpeta(cambios)
    mkdirSync(join(raiz, 'publicado'))
    writeFileSync(join(raiz, 'publicado/viejo.txt'), 'de antes')
    assert.match(revisarTodo(raiz).fallos.join('\n'), mensaje)
    assert.ok(construir(raiz).length > 0)
    assert.equal(existsSync(join(raiz, 'publicado')), false)
  })

test('una imagen dañada, falsa, enorme o con datos escondidos no vale', () => {
  const buena = png(64, 64)
  const tocada = Buffer.from(buena)
  tocada[45] ^= 1
  const revisar = (bytes) => revisarPng(bytes, [64, 64])
  assert.equal(revisar(buena), undefined)
  assert.match(revisar(tocada), /dañada/)
  assert.match(revisar(buena.subarray(0, -5)), /incompleta/)
  assert.match(revisar(buena.subarray(0, 8)), /incompleta/)
  assert.match(revisar(Buffer.concat([buena, Buffer.from('hola')])), /incompleta/)
  assert.match(revisar(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), /no es un PNG/)
  assert.match(revisar(Buffer.alloc(0)), /no es un PNG/)
  assert.match(revisar(Buffer.alloc(1024 * 1024 + 1)), /1 MB/)
  for (const tipo of ['tEXt', 'iTXt', 'eXIf', 'tIME']) assert.match(revisar(png(64, 64, [trozo(tipo, Buffer.from('autor'))])), new RegExp(tipo))
})
