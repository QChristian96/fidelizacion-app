import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { getSupabaseError, sanitizeDiagnosticText } from './lib/diagnostic-redaction.mjs'

const phase = process.env.MIGRATION_PHASE
const historyFile = process.env.MIGRATION_HISTORY_FILE
const migrationsDirectory = join(process.cwd(), 'supabase', 'migrations')
const sensitiveValues = [
  process.env.SUPABASE_DB_URL,
  process.env.SUPABASE_DB_ENCODED_PASSWORD,
  process.env.SUPABASE_DB_PASSWORD,
].filter((value) => typeof value === 'string' && value.length >= 4)

function fail(message, details = []) {
  console.error(message)
  for (const detail of details) {
    console.error(`- ${detail}`)
  }
  process.exit(1)
}

if (phase !== 'pre' && phase !== 'post') {
  fail('MIGRATION_PHASE debe ser pre o post.')
}

if (!historyFile) {
  fail('Falta MIGRATION_HISTORY_FILE con la salida de supabase migration list --remote --output-format json.')
}

const localVersions = new Map()
for (const fileName of readdirSync(migrationsDirectory).filter((name) => name.endsWith('.sql')).sort()) {
  const match = /^(\d{14})_.+\.sql$/.exec(fileName)
  if (!match) {
    fail(`Migración local con formato inválido: ${fileName}`)
  }

  const version = match[1]
  if (localVersions.has(version)) {
    fail(`Versión de migración local duplicada: ${version}`)
  }

  localVersions.set(version, fileName)
}

if (localVersions.size === 0) {
  fail('No se encontraron migraciones locales en supabase/migrations.')
}

let rawHistory
try {
  rawHistory = readFileSync(historyFile)
} catch {
  fail(`No se pudo leer el historial remoto: ${historyFile}`)
}

const historyText = (
  rawHistory[0] === 0xff && rawHistory[1] === 0xfe
    ? rawHistory.toString('utf16le')
    : rawHistory.toString('utf8')
).replace(/^\uFEFF/, '')

const jsonStart = historyText.indexOf('{')
const jsonEnd = historyText.lastIndexOf('}')
if (jsonStart === -1 || jsonEnd < jsonStart) {
  fail('El archivo de historial no contiene un objeto JSON reconocible.')
}

let history
try {
  history = JSON.parse(historyText.slice(jsonStart, jsonEnd + 1))
} catch {
  fail('El archivo de historial no contiene JSON válido.')
}

const cliError = getSupabaseError(history)
if (cliError) {
  fail(
    `Supabase CLI devolvió un error (${sanitizeDiagnosticText(cliError.code, 4000, sensitiveValues)}).`,
    [cliError.message, cliError.suggestion]
      .filter(Boolean)
      .map((detail) => sanitizeDiagnosticText(detail, 4000, sensitiveValues)),
  )
}

if (!Array.isArray(history.migrations)) {
  fail('El historial remoto no contiene la lista migrations.')
}

const remoteVersions = new Set()
const historyLocalVersions = new Set()
const duplicateLocalVersions = new Set()
const duplicateRemoteVersions = new Set()

for (const row of history.migrations) {
  const localVersion = row?.local ? String(row.local).trim() : null
  const remoteVersion = row?.remote ? String(row.remote).trim() : null

  if (localVersion) {
    if (historyLocalVersions.has(localVersion)) {
      duplicateLocalVersions.add(localVersion)
    }
    historyLocalVersions.add(localVersion)
  }

  if (remoteVersion) {
    if (remoteVersions.has(remoteVersion)) {
      duplicateRemoteVersions.add(remoteVersion)
    }
    remoteVersions.add(remoteVersion)
  }
}

if (duplicateLocalVersions.size > 0 || duplicateRemoteVersions.size > 0) {
  fail(
    'Historial remoto inconsistente: contiene versiones duplicadas.',
    [...new Set([...duplicateLocalVersions, ...duplicateRemoteVersions])].sort(),
  )
}

const localSet = new Set(localVersions.keys())
const sortedLocal = [...localSet].sort()
const remoteOnly = [...remoteVersions].filter((version) => !localSet.has(version)).sort()
const historyLocalOnly = [...historyLocalVersions].filter((version) => !localSet.has(version)).sort()
const pending = sortedLocal.filter((version) => !remoteVersions.has(version))
const missingHistoryRows = sortedLocal.filter((version) => !historyLocalVersions.has(version))
const appliedLocal = sortedLocal.filter((version) => remoteVersions.has(version))
const expectedAppliedPrefix = sortedLocal.slice(0, appliedLocal.length)
const hasHistoryGap = appliedLocal.some((version, index) => version !== expectedAppliedPrefix[index])

if (remoteOnly.length > 0) {
  fail(
    'Historial remoto inconsistente: contiene migraciones que no existen localmente.',
    remoteOnly.map((version) => localVersions.get(version) ?? version),
  )
}

if (historyLocalOnly.length > 0) {
  fail(
    'Historial remoto inconsistente: contiene versiones locales que no existen en supabase/migrations.',
    historyLocalOnly,
  )
}

if (hasHistoryGap) {
  fail(
    'Historial remoto inconsistente: no es un prefijo continuo de las migraciones locales; hay pendientes anteriores a una migración ya aplicada.',
    pending.map((version) => localVersions.get(version)),
  )
}

if (phase === 'post') {
  if (pending.length > 0) {
    fail(
      'El historial remoto sigue teniendo migraciones locales pendientes.',
      pending.map((version) => localVersions.get(version)),
    )
  }

  if (missingHistoryRows.length > 0) {
    fail(
      'El historial remoto no contiene todas las versiones locales.',
      missingHistoryRows.map((version) => localVersions.get(version)),
    )
  }

  console.log(`Historial remoto verificado: ${localSet.size}/${localSet.size} migraciones aplicadas.`)
} else {
  console.log(
    `Historial remoto verificado antes del push: ${localSet.size - pending.length}/${localSet.size} aplicadas; ${pending.length} pendientes.`,
  )
  for (const version of pending) {
    console.log(`- Pendiente: ${localVersions.get(version)}`)
  }
}
