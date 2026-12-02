import { readFileSync } from 'node:fs'
import {
  formatTarget,
  getSupabaseError,
  parseJsonObject,
  sanitizeDiagnosticText,
} from './lib/diagnostic-redaction.mjs'

const file = process.argv[2]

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
  const preview = sanitizeDiagnosticText(text, 1200)
  if (preview) {
    console.error(`Vista previa saneada: ${preview}`)
  }
  process.exit(0)
}

const target = formatTarget(parsed)
if (target) {
  console.error(`Destino: ${sanitizeDiagnosticText(target)}`)
}
console.error(`Supabase CLI: ${sanitizeDiagnosticText(error.code)}`)

for (const [label, value] of [
  ['Mensaje', error.message],
  ['Sugerencia', error.suggestion],
]) {
  if (!value) {
    continue
  }

  const sanitized = sanitizeDiagnosticText(value)
  const lines = sanitized.split('\n')
  console.error(`${label}: ${lines[0]}`)
  for (const line of lines.slice(1)) {
    console.error(`  ${line}`)
  }
}
