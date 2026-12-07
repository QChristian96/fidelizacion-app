import { createClient } from '@supabase/supabase-js'

function requireEnvironmentVariable(name: string, value: string | undefined) {
  const normalizedValue = value?.trim()

  if (!normalizedValue) {
    throw new Error(
      `Falta la variable ${name}. Copia .env.example a .env.local y configura el valor público de tu instancia Supabase.`,
    )
  }

  return normalizedValue
}

function requireValidSupabaseUrl(value: string) {
  try {
    const url = new URL(value)

    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error('protocolo no permitido')
    }

    return url.toString().replace(/\/$/, '')
  } catch {
    throw new Error(
      'VITE_SUPABASE_URL debe contener una URL HTTP o HTTPS válida para la instancia Supabase.',
    )
  }
}

function requirePublishableKey(value: string) {
  if (!value.startsWith('sb_publishable_')) {
    throw new Error(
      'VITE_SUPABASE_PUBLISHABLE_KEY debe contener una Publishable key moderna. No uses claves secret, service_role o anon heredadas en el frontend.',
    )
  }

  return value
}

const supabaseUrl = requireValidSupabaseUrl(
  requireEnvironmentVariable('VITE_SUPABASE_URL', import.meta.env.VITE_SUPABASE_URL),
)

const supabasePublishableKey = requirePublishableKey(
  requireEnvironmentVariable(
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  ),
)

export const supabase = createClient(supabaseUrl, supabasePublishableKey)

// Separate storage namespace; lazily created only in the employee experience.
let employeeClient: ReturnType<typeof createClient> | undefined
export function getEmployeeClient() {
  employeeClient ??= createClient(supabaseUrl,supabasePublishableKey,{auth:{storageKey:'fidelia-employee-auth-v1',detectSessionInUrl:false,persistSession:true,autoRefreshToken:true}})
  return employeeClient
}
