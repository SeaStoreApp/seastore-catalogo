// Revisa la carpeta entera: el catálogo, que tiene que estar perfecto, y sus imágenes. No cambia nada.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { crc32 } from 'node:zlib'
import { validarCatalogo } from '../validador/validar.ts'

const MEDIDAS = { icono: [64, 64], portada: [480, 270], captura: [1280, 720] }
const MAXIMO_BYTES = 1024 * 1024
// Lo que hace falta para dibujar. Un PNG también puede llevar textos, fechas o datos de la cámara, y esos no pasan.
const TROZOS = ['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND', 'sRGB', 'gAMA', 'pHYs']
const FIRMA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

export const huella = (bytes) => createHash('sha256').update(bytes).digest('hex')

/** Qué tiene de malo una imagen, o `undefined` si está bien. */
export function revisarPng(bytes, [ancho, alto]) {
  if (bytes.length > MAXIMO_BYTES) return 'pesa más de 1 MB'
  if (!bytes.subarray(0, 8).equals(FIRMA_PNG)) return 'no es un PNG'
  const trozos = []
  for (let i = 8; i < bytes.length; ) {
    const fin = i + 12 + (i + 8 <= bytes.length ? bytes.readUInt32BE(i) : Infinity)
    if (fin > bytes.length) return 'está incompleta'
    const tipo = bytes.toString('latin1', i + 4, i + 8)
    if (crc32(bytes.subarray(i + 4, fin - 4)) !== bytes.readUInt32BE(fin - 4)) return 'está dañada'
    if (!TROZOS.includes(tipo)) return `lleva datos que no son de la imagen («${tipo}»)`
    trozos.push(tipo)
    i = fin
  }
  if (trozos[0] !== 'IHDR' || !trozos.includes('IDAT') || trozos.indexOf('IEND') !== trozos.length - 1) return 'está incompleta'
  const medidas = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
  if (medidas[0] !== ancho || medidas[1] !== alto) return `mide ${medidas.join('×')} y tiene que medir ${ancho}×${alto}`
  return undefined
}

/** Todo lo que hay dentro de `apps/`, con `/` también en Windows. */
export function archivosDeApps(raiz) {
  if (!existsSync(join(raiz, 'apps'))) return []
  return readdirSync(join(raiz, 'apps'), { recursive: true, withFileTypes: true })
    .filter((entrada) => !entrada.isDirectory())
    .map((entrada) => join(entrada.parentPath, entrada.name).slice(raiz.length + 1).replaceAll('\\', '/'))
    .sort()
}

const leerJson = (ruta) => {
  try {
    const texto = readFileSync(ruta, 'utf8')
    return { texto, dato: JSON.parse(texto) }
  } catch {
    return undefined
  }
}

export function revisarTodo(raiz) {
  const catalogo = leerJson(join(raiz, 'catalogo.json'))
  if (!catalogo) return { apps: [], fallos: ['catalogo.json no existe o no está bien escrito'] }
  const { apps, problemas, avisos } = validarCatalogo(catalogo.dato)
  const fallos = [...problemas, ...avisos]
  // Con un campo repetido, JSON se queda con el último sin decir nada. Aquí se nota, porque el texto no coincide.
  if (catalogo.texto.replaceAll('\r\n', '\n') !== `${JSON.stringify(catalogo.dato, null, 2)}\n`)
    fallos.push('catalogo.json tiene un campo repetido o no lleva el formato de siempre (dos espacios y una línea vacía al final)')

  const huellas = leerJson(join(raiz, 'imagenes.json'))?.dato ?? {}
  const usadas = apps.flatMap(({ icono, portada, capturas }) => [
    [icono, MEDIDAS.icono],
    [portada, MEDIDAS.portada],
    ...capturas.map((ruta) => [ruta, MEDIDAS.captura])
  ])
  // Se compara con la lista de nombres: Windows no distingue mayúsculas y GitHub sí.
  const hay = archivosDeApps(raiz)
  for (const [ruta, medidas] of usadas) {
    if (!hay.includes(ruta)) {
      fallos.push(`${ruta}: falta la imagen`)
      continue
    }
    const bytes = readFileSync(join(raiz, ruta))
    const problema = revisarPng(bytes, medidas)
    if (problema) fallos.push(`${ruta}: ${problema}`)
    else if (huellas[ruta] !== huella(bytes)) fallos.push(`${ruta}: no es la imagen apuntada en imagenes.json`)
  }
  const rutas = new Set(usadas.map(([ruta]) => ruta))
  // Con una app mal escrita, sus imágenes parecerían sobrar: primero se arregla la app.
  if (problemas.length === 0) {
    for (const ruta of hay) if (!rutas.has(ruta)) fallos.push(`${ruta}: ninguna app lo usa`)
    for (const ruta of Object.keys(huellas)) if (!rutas.has(ruta)) fallos.push(`imagenes.json: «${ruta}» sobra`)
  }
  return { apps, fallos }
}
