const projectId = process.env.SUPABASE_PROJECT_ID?.trim()
const rawUrl = process.env.VITE_SUPABASE_URL?.trim()

function fail(message) {
  console.error(message)
  process.exit(1)
}

if (!projectId || !/^[a-z0-9]{20}$/.test(projectId)) {
  fail('SUPABASE_PROJECT_ID falta o no tiene el formato de un project ref de Supabase.')
}

if (!rawUrl) {
  fail('Falta VITE_SUPABASE_URL para verificar la coherencia con SUPABASE_PROJECT_ID.')
}

let projectUrl
try {
  projectUrl = new URL(rawUrl)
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

const expectedHost = `${projectId}.supabase.co`
if (projectUrl.hostname !== expectedHost) {
  fail(`VITE_SUPABASE_URL no corresponde a SUPABASE_PROJECT_ID: se esperaba ${expectedHost}.`)
}

console.log('SUPABASE_PROJECT_ID y VITE_SUPABASE_URL son coherentes.')
