// `npm run imagenes`: trae de SeaStore los iconos y las portadas ya aprobados y apunta la huella de cada imagen.
// Las capturas no salen de SeaStore: se dejan a mano en apps/<id>/captura-N.png. Aquí solo se apunta su huella.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { validarCatalogo } from '../validador/validar.ts'
import { archivosDeApps, huella } from './revisar.mjs'

const raiz = resolve(import.meta.dirname, '..')
const seastore = resolve(raiz, '../seastore')
const PUBLICAS = 'src/renderer/public'

const aprobadas = JSON.parse(readFileSync(join(seastore, 'herramientas/dibujos/aprobadas.json'), 'utf8'))
const { apps, problemas } = validarCatalogo(JSON.parse(readFileSync(join(raiz, 'catalogo.json'), 'utf8')))
if (problemas.length > 0) throw new Error(`Primero hay que arreglar catalogo.json:\n${problemas.join('\n')}`)

for (const ruta of apps.flatMap(({ icono, portada }) => [icono, portada])) {
  const origen = `${PUBLICAS}/${ruta}`
  if (!aprobadas.includes(origen)) throw new Error(`${ruta}: SeaStore no la tiene como aprobada`)
  // La versión guardada en Git, no la del disco: un dibujo a medias no se cuela.
  const bytes = execFileSync('git', ['-C', seastore, 'show', `HEAD:${origen}`], { maxBuffer: 8 * 1024 * 1024 })
  mkdirSync(dirname(join(raiz, ruta)), { recursive: true })
  writeFileSync(join(raiz, ruta), bytes)
}

const huellas = Object.fromEntries(archivosDeApps(raiz).map((ruta) => [ruta, huella(readFileSync(join(raiz, ruta)))]))
writeFileSync(join(raiz, 'imagenes.json'), `${JSON.stringify(huellas, null, 2)}\n`)
console.log(`${Object.keys(huellas).length} imágenes apuntadas en imagenes.json`)
