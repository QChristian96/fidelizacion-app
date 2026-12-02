const projectId = process.env.SUPABASE_PROJECT_ID?.trim()
const poolerHost = process.env.SUPABASE_DB_HOST?.trim().toLowerCase()
const password = process.env.SUPABASE_DB_PASSWORD
const publicUrl = process.env.VITE_SUPABASE_URL?.trim()
const args = process.argv.slice(2)

function fail(message) {
  console.error(message)
  process.exit(1)
}

if (args.length > 1 || (args.length === 1 && args[0] !== '--print-encoded-password')) {
  fail('Uso: node scripts/build-supabase-db-url.mjs [--print-encoded-password]')
}

if (!projectId || !/^[a-z0-9]{20}$/.test(projectId)) {
  fail('SUPABASE_PROJECT_ID falta o no tiene el formato de un project ref de Supabase.')
}

if (!poolerHost) {
  fail('Falta SUPABASE_DB_HOST con el host del Session Pooler IPv4.')
}

if (!/^aws-\d+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(poolerHost)) {
  fail(
    'SUPABASE_DB_HOST no es un host válido del Session Pooler IPv4 de Supabase (aws-<n>-<región>.pooler.supabase.com).',
  )
}

if (typeof password !== 'string' || password.length === 0) {
  fail('SUPABASE_DB_PASSWORD falta o está vacío.')
}

if (!publicUrl) {
  fail('Falta VITE_SUPABASE_URL para verificar la coherencia con SUPABASE_PROJECT_ID.')
}

let projectUrl
try {
  projectUrl = new URL(publicUrl)
} catch {
  fail('VITE_SUPABASE_URL no es una URL válida.')
}

if (projectUrl.protocol !== 'https:') {
  fail('VITE_SUPABASE_URL debe usar HTTPS.')
}

if (projectUrl.username || projectUrl.password) {
  fail('VITE_SUPABASE_URL no debe incluir credenciales.')
}

if (projectUrl.port && projectUrl.port !== '443') {
  fail('VITE_SUPABASE_URL no debe incluir un puerto distinto de 443.')
}

if (projectUrl.pathname !== '/' && projectUrl.pathname !== '') {
  fail('VITE_SUPABASE_URL debe apuntar a la raíz del proyecto.')
}

if (projectUrl.search || projectUrl.hash) {
  fail('VITE_SUPABASE_URL no debe incluir query string ni fragmento.')
}

const expectedPublicHost = `${projectId}.supabase.co`
if (projectUrl.hostname !== expectedPublicHost) {
  fail(
    `VITE_SUPABASE_URL no corresponde a SUPABASE_PROJECT_ID: se esperaba ${expectedPublicHost}.`,
  )
}

function encodePassword(value) {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  )
}

let encodedPassword
try {
  encodedPassword = encodePassword(password)
} catch {
  fail('SUPABASE_DB_PASSWORD contiene caracteres no válidos para una URI PostgreSQL.')
}

const username = `postgres.${projectId}`
const databaseUrl = `postgresql://${username}:${encodedPassword}@${poolerHost}:5432/postgres?sslmode=require`

let parsedDatabaseUrl
try {
  parsedDatabaseUrl = new URL(databaseUrl)
} catch {
  fail('No se pudo construir una URI PostgreSQL válida para el Session Pooler.')
}

if (
  parsedDatabaseUrl.protocol !== 'postgresql:' ||
  parsedDatabaseUrl.username !== username ||
  parsedDatabaseUrl.hostname !== poolerHost ||
  parsedDatabaseUrl.port !== '5432' ||
  parsedDatabaseUrl.pathname !== '/postgres' ||
  parsedDatabaseUrl.searchParams.get('sslmode') !== 'require' ||
  decodeURIComponent(parsedDatabaseUrl.password) !== password
) {
  fail('La URI PostgreSQL construida no cumple el formato esperado del Session Pooler IPv4.')
}

process.stdout.write(args[0] === '--print-encoded-password' ? encodedPassword : databaseUrl)
