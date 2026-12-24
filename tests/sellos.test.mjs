import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

// El sello «Cálculos comprobados» lo activa solo quien lleva el proyecto, versión a versión. Cuando lo confirme, se
// apunta aquí la app con su versión: 'calculadora-electrica 1.0.0'. Claude no cambia esta lista por su cuenta.
const CONFIRMADOS = []

test('solo llevan el sello las versiones confirmadas', () => {
  const { apps } = JSON.parse(readFileSync(new URL('../catalogo.json', import.meta.url), 'utf8'))
  const sellados = apps.filter((app) => 'calculosComprobados' in app).map(({ id, calculosComprobados }) => `${id} ${calculosComprobados?.version}`)
  assert.deepEqual(sellados, CONFIRMADOS)
})
