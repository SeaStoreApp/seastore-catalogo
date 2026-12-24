// `npm run comprobar`: revisa el catálogo con sus imágenes y pasa las pruebas. Termina con error si algo falla.
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { revisarTodo } from './revisar.mjs'

const raiz = resolve(import.meta.dirname, '..')
const { apps, fallos } = revisarTodo(raiz)
const pruebas = spawnSync(process.execPath, ['--test', '--test-reporter=spec', 'tests/*.test.mjs'], { cwd: raiz, encoding: 'utf8' })

console.log(`${fallos.length === 0 ? 'BIEN ' : 'FALLA'}  Catálogo (${apps.length} apps correctas)`)
console.log(`${pruebas.status === 0 ? 'BIEN ' : 'FALLA'}  Pruebas`)
for (const fallo of fallos) console.log(`  - ${fallo}`)
if (pruebas.status !== 0) console.log(`\n${pruebas.stdout}${pruebas.stderr}${pruebas.error ?? ''}`)

process.exitCode = fallos.length === 0 && pruebas.status === 0 ? 0 : 1
