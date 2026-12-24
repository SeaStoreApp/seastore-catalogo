// `npm run construir`: deja en publicado/ lo que se sube a internet. Si algo está mal, no deja nada.
import { cpSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { archivosDeApps, revisarTodo } from './revisar.mjs'

export function construir(raiz) {
  const destino = join(raiz, 'publicado')
  rmSync(destino, { recursive: true, force: true })
  const { fallos } = revisarTodo(raiz)
  if (fallos.length > 0) return fallos
  for (const ruta of ['catalogo.json', ...archivosDeApps(raiz)]) {
    mkdirSync(dirname(join(destino, ruta)), { recursive: true })
    cpSync(join(raiz, ruta), join(destino, ruta))
  }
  return []
}

if (import.meta.main) {
  const fallos = construir(resolve(import.meta.dirname, '..'))
  for (const fallo of fallos) console.error(`- ${fallo}`)
  console.log(fallos.length === 0 ? 'Listo en publicado/' : 'No se publica nada hasta arreglarlo')
  process.exitCode = fallos.length === 0 ? 0 : 1
}
