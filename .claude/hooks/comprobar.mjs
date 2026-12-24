// Hook `Stop`: Claude no puede dar un turno por terminado mientras falle `npm run comprobar`.
// Solo el código 2 bloquea. Cualquier otro error dejaría pasar el turno, así que todo acaba en 0 o en 2.
//
// No mira `stop_hook_active` a propósito: si lo hiciera, un segundo intento con el fallo sin arreglar
// se colaría. Claude Code ya corta por su cuenta tras 8 bloqueos seguidos.
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

// Menos que el `timeout` de .claude/settings.json: si fuera Claude Code quien cortara, no bloquearía.
const LIMITE_MS = 120_000

const { status, stdout, error } = spawnSync('npm run --silent comprobar', {
  cwd: resolve(import.meta.dirname, '../..'),
  shell: true,
  encoding: 'utf8',
  timeout: LIMITE_MS
})

if (status !== 0) {
  // Con la salida normal vacía, Claude Code toma un «No such file» en el mensaje por un hook que
  // falta y deja pasar el turno. Una prueba rota puede contener ese texto; esta línea lo evita.
  console.log('npm run comprobar ha fallado')
  console.error(
    `Turno bloqueado: falla \`npm run comprobar\`. Arregla la causa antes de terminar.\n\n${stdout}${error ?? ''}`
  )
  process.exitCode = 2
}
