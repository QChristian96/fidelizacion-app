const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1'])

export function assertLocalSupabaseUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.trim() === '') {
    throw new Error('Falta SUPABASE_URL o API_URL del estado local.')
  }

  let parsed
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new Error('SUPABASE_URL no es una URL válida.')
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('SUPABASE_URL debe usar http o https.')
  }

  if (parsed.username || parsed.password) {
    throw new Error('SUPABASE_URL no debe incluir credenciales.')
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (!LOOPBACK_HOSTS.has(hostname)) {
    throw new Error(
      `Destino no local rechazado (${hostname}). Este script solo puede ejecutarse contra Supabase local en localhost, 127.0.0.1 o ::1.`,
    )
  }

  return parsed
}
