import { readFileSync } from 'node:fs'

import { assertLocalSupabaseUrl } from './lib/local-target.mjs'

const statusFile = process.env.SUPABASE_STATUS_FILE

function fail(message, details = []) {
  console.error(message)
  for (const detail of details) {
    console.error(`- ${detail}`)
  }
  process.exit(1)
}

if (!statusFile) {
  fail('Falta SUPABASE_STATUS_FILE con el estado del stack local.')
}

let rawStatus
try {
  rawStatus = readFileSync(statusFile)
} catch {
  fail('No se pudo leer SUPABASE_STATUS_FILE.')
}

const statusText = (
  rawStatus[0] === 0xff && rawStatus[1] === 0xfe
    ? rawStatus.toString('utf16le')
    : rawStatus.toString('utf8')
).replace(/^\uFEFF/, '')

const jsonStart = statusText.indexOf('{')
const jsonEnd = statusText.lastIndexOf('}')
if (jsonStart === -1 || jsonEnd < jsonStart) {
  fail('SUPABASE_STATUS_FILE no contiene un objeto JSON reconocible.')
}

let status
try {
  status = JSON.parse(statusText.slice(jsonStart, jsonEnd + 1))
} catch {
  fail('SUPABASE_STATUS_FILE no contiene JSON válido.')
}

const apiUrl = status.API_URL ?? status.api_url
const publishableKey = status.PUBLISHABLE_KEY ?? status.ANON_KEY ?? status.publishable_key

if (!apiUrl || !publishableKey) {
  fail('Faltan API_URL o PUBLISHABLE_KEY en el estado local.')
}

let parsedUrl
try {
  parsedUrl = assertLocalSupabaseUrl(apiUrl)
} catch (error) {
  fail(error instanceof Error ? error.message : 'Destino local inválido.')
}

const openApiUrl = new URL('/rest/v1/', parsedUrl)
let response
try {
  response = await fetch(openApiUrl, {
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${publishableKey}`,
      Accept: 'application/openapi+json',
    },
  })
} catch {
  fail('No se pudo consultar la especificación OpenAPI del Data API local.')
}

if (!response.ok) {
  fail(`El Data API local respondió HTTP ${response.status}.`)
}

let specification
try {
  specification = await response.json()
} catch {
  fail('El Data API local no devolvió una especificación OpenAPI válida.')
}

const paths = Object.keys(specification.paths ?? {})
const definitions = Object.keys(specification.definitions ?? {})
const componentSchemas = Object.keys(specification.components?.schemas ?? {})
const suspiciousEntries = [...paths, ...definitions, ...componentSchemas].filter(
  (entry) => entry.toLowerCase().includes('private') || entry.includes('assign_first_platform_admin'),
)

if (suspiciousEntries.length > 0) {
  fail(
    'El Data API expone rutas o definiciones del esquema private.',
    suspiciousEntries.sort(),
  )
}

const routeLabel = paths.length === 1 ? 'ruta pública' : 'rutas públicas'
console.log(`Data API verificado: ${paths.length} ${routeLabel} y ninguna del esquema private.`)
