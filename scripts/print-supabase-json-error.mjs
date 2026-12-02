import { readFileSync } from 'node:fs'
import {
  formatTarget,
  getSupabaseError,
  parseJsonObject,
  sanitizeDiagnosticText,
} from './lib/diagnostic-redaction.mjs'

const file = process.argv[2]
const sensitiveValues = [
  process.env.SUPABASE_DB_URL,
  process.env.SUPABASE_DB_ENCODED_PASSWORD,
  process.env.SUPABASE_DB_PASSWORD,
].filter((value) => typeof value === 'string' && value.length >= 4)

if (!file) {
  console.error('Uso: node scripts/print-supabase-json-error.mjs <archivo-json>')
  process.exit(0)
}

let raw
try {
  raw = readFileSync(file)
} catch {
  console.error(`No se pudo leer la salida JSON: ${file}`)
  process.exit(0)
}

const text = raw.toString('utf8').replace(/^\uFEFF/, '')
const parsed = parseJsonObject(text)
const error = getSupabaseError(parsed)

if (!error) {
  console.error('La salida JSON no contiene un error estructurado de Supabase CLI.')
  const preview = sanitizeDiagnosticText(text, 1200, sensitiveValues)
  if (preview) {
    console.error(`Vista previa saneada: ${preview}`)
  }
  process.exit(0)
}

const target = formatTarget(parsed)
if (target) {
  console.error(`Destino: ${sanitizeDiagnosticText(target, 4000, sensitiveValues)}`)
}
console.error(`Supabase CLI: ${sanitizeDiagnosticText(error.code, 4000, sensitiveValues)}`)

for (const [label, value] of [
  ['Mensaje', error.message],
  ['Sugerencia', error.suggestion],
]) {
  if (!value) {
    continue
  }

  const sanitized = sanitizeDiagnosticText(value, 4000, sensitiveValues)
  const lines = sanitized.split('\n')
  console.error(`${label}: ${lines[0]}`)
  for (const line of lines.slice(1)) {
    console.error(`  ${line}`)
  }
}
