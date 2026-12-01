import { readFileSync } from 'node:fs'

import { createClient } from '@supabase/supabase-js'

import { assertLocalSupabaseUrl } from './lib/local-target.mjs'

const statusFile = process.env.SUPABASE_STATUS_FILE
let url = process.env.SUPABASE_URL
let publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY
let secretKey = process.env.SUPABASE_SECRET_KEY

if (statusFile) {
  let status
  try {
    const rawStatus = readFileSync(statusFile)
    const statusText = (
      rawStatus[0] === 0xff && rawStatus[1] === 0xfe
        ? rawStatus.toString('utf16le')
        : rawStatus.toString('utf8')
    ).replace(/^\uFEFF/, '')
    status = JSON.parse(statusText)
  } catch {
    console.error('No se pudo leer SUPABASE_STATUS_FILE como JSON.')
    process.exit(1)
  }

  url = url ?? status.API_URL ?? status.api_url
  publishableKey = publishableKey ?? status.PUBLISHABLE_KEY ?? status.ANON_KEY ?? status.publishable_key
  secretKey = secretKey ?? status.SECRET_KEY ?? status.SERVICE_ROLE_KEY ?? status.secret_key
}

try {
  assertLocalSupabaseUrl(url)
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Destino local inválido.')
  process.exit(1)
}

if (!publishableKey || !secretKey) {
  console.error('Faltan SUPABASE_PUBLISHABLE_KEY o SUPABASE_SECRET_KEY (solo entorno local).')
  process.exit(1)
}

const clientOptions = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
}

const admin = createClient(url, secretKey, clientOptions)
const owner = createClient(url, publishableKey, clientOptions)
const reviewer = createClient(url, publishableKey, clientOptions)
const guest = createClient(url, publishableKey, clientOptions)
const rateLimitedGuest = createClient(url, publishableKey, clientOptions)

const password = `${crypto.randomUUID()}Aa1!`
const suffix = crypto.randomUUID().slice(0, 8)
const results = []

function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok) })
  if (!ok) {
    console.error(`FALLO: ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

async function createUser(email) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })

  if (error) {
    throw new Error(`No se pudo crear el usuario de prueba: ${error.message}`)
  }

  return data.user.id
}

async function signIn(client, email) {
  const { error } = await client.auth.signInWithPassword({ email, password })

  if (error) {
    throw new Error(`No se pudo iniciar sesión de prueba: ${error.message}`)
  }
}

const ownerEmail = `ev01-owner-${suffix}@example.test`
const reviewerEmail = `ev01-reviewer-${suffix}@example.test`

const ownerId = await createUser(ownerEmail)
const reviewerId = await createUser(reviewerEmail)

const { error: reviewerInsertError } = await admin
  .from('platform_admins')
  .insert({ user_id: reviewerId, assigned_by_user_id: reviewerId })

check('asignación de revisor de prueba', !reviewerInsertError, reviewerInsertError?.message)

await signIn(owner, ownerEmail)
await signIn(reviewer, reviewerEmail)

const requestKey = crypto.randomUUID()
const businessPayload = {
  business_name: `Negocio concurrencia ${suffix}`,
  business_ruc: null,
  business_address: 'Av. Prueba 123',
  business_district: 'Lima',
  initial_branch_name: 'Principal',
  request_key: requestKey,
}

const registrationAttempts = await Promise.all(
  Array.from({ length: 6 }, () => owner.rpc('register_business', businessPayload)),
)
const registrationErrors = registrationAttempts.filter((attempt) => attempt.error)
check('registro concurrente sin errores', registrationErrors.length === 0, registrationErrors[0]?.error?.message)

const businessIds = new Set(
  registrationAttempts.map((attempt) => attempt.data?.business_id).filter(Boolean),
)
check('registro concurrente devuelve un solo negocio', businessIds.size === 1, `negocios=${businessIds.size}`)

const businessId = [...businessIds][0]

if (!businessId) {
  console.error('No se obtuvo un negocio para continuar las pruebas.')
  process.exit(1)
}

const { count: businessCount } = await admin
  .from('businesses')
  .select('id', { count: 'exact', head: true })
  .eq('id', businessId)
check('registro concurrente persiste una sola fila', businessCount === 1, `filas=${businessCount}`)

const { data: approval, error: approvalError } = await reviewer.rpc('review_business', {
  target_business_id: businessId,
  decision: 'APPROVE',
  decision_reason: null,
})
check('aprobación manual del negocio', !approvalError && approval?.status === 'ACTIVE', approvalError?.message)

const { error: configureError } = await owner.rpc('configure_stamp_program', {
  target_business_id: businessId,
  program_name: 'Sellos de concurrencia',
  minimum_purchase_amount: 0,
  allow_visit_without_purchase: true,
})
check('configuración del programa', !configureError, configureError?.message)

const { error: activateError } = await owner.rpc('activate_stamp_program', {
  target_business_id: businessId,
})
check('activación del programa', !activateError, activateError?.message)

const regenerations = await Promise.all(
  Array.from({ length: 4 }, () =>
    owner.rpc('regenerate_business_join_code', { target_business_id: businessId }),
  ),
)
check(
  'regeneraciones concurrentes sin errores',
  regenerations.every((attempt) => !attempt.error),
  regenerations.find((attempt) => attempt.error)?.error?.message,
)

const { count: activeCodeCount } = await admin
  .from('business_join_codes')
  .select('id', { count: 'exact', head: true })
  .eq('business_id', businessId)
  .is('revoked_at', null)
check('solo un código activo tras concurrencia', activeCodeCount === 1, `activos=${activeCodeCount}`)

const { data: joinCode, error: joinCodeError } = await owner.rpc('regenerate_business_join_code', {
  target_business_id: businessId,
})
check(
  'código manual de seis dígitos',
  !joinCodeError && /^[0-9]{6}$/.test(joinCode?.manual_code ?? ''),
  joinCodeError?.message,
)

const { error: guestError } = await guest.auth.signInAnonymously()
check('sesión anónima de invitado', !guestError, guestError?.message)

const joinAttempts = await Promise.all(
  Array.from({ length: 6 }, () =>
    guest.rpc('join_business', {
      target_business_id: businessId,
      manual_code: joinCode.manual_code,
    }),
  ),
)
check(
  'afiliaciones concurrentes sin errores',
  joinAttempts.every((attempt) => !attempt.error),
  joinAttempts.find((attempt) => attempt.error)?.error?.message,
)
check('afiliaciones concurrentes exitosas', joinAttempts.every((attempt) => attempt.data?.ok === true))
check(
  'solo una creación reportada',
  joinAttempts.filter((attempt) => attempt.data?.created === true).length === 1,
)

const { count: enrollmentCount } = await admin
  .from('customer_enrollments')
  .select('id', { count: 'exact', head: true })
  .eq('business_id', businessId)
check('una sola afiliación persistida', enrollmentCount === 1, `filas=${enrollmentCount}`)

const oldManualCode = joinCode.manual_code
const { data: rotatedCode, error: rotationError } = await owner.rpc('regenerate_business_join_code', {
  target_business_id: businessId,
})
check(
  'rotación de código manual',
  !rotationError && /^[0-9]{6}$/.test(rotatedCode?.manual_code ?? ''),
  rotationError?.message,
)
const { data: revokedJoin } = await guest.rpc('join_business', {
  target_business_id: businessId,
  manual_code: oldManualCode,
})
check('código revocado rechazado', revokedJoin?.ok === false)

const invalidManualCode = rotatedCode?.manual_code === '000000' ? '000001' : '000000'
const { data: invalidJoin } = await guest.rpc('join_business', {
  target_business_id: businessId,
  manual_code: invalidManualCode,
})
check('código inválido rechazado', invalidJoin?.ok === false)

const { data: rateLimitedSession, error: rateLimitedSessionError } =
  await rateLimitedGuest.auth.signInAnonymously()
check(
  'sesión anónima para prueba de límite',
  !rateLimitedSessionError && Boolean(rateLimitedSession.user),
  rateLimitedSessionError?.message,
)

const rateLimitedUserId = rateLimitedSession?.user?.id
if (!rateLimitedUserId) {
  console.error('No se obtuvo la identidad para la prueba de límite.')
  process.exit(1)
}

const limitedAttempts = await Promise.all(
  Array.from({ length: 20 }, () =>
    rateLimitedGuest.rpc('join_business', {
      target_business_id: businessId,
      manual_code: invalidManualCode,
    }),
  ),
)
check(
  'intentos fallidos concurrentes sin errores de transporte',
  limitedAttempts.every((attempt) => !attempt.error),
  limitedAttempts.find((attempt) => attempt.error)?.error?.message,
)
check(
  'intentos fallidos concurrentes rechazados',
  limitedAttempts.every((attempt) => attempt.data?.ok === false),
)

const { count: failedAttemptCount, error: failedAttemptCountError } = await admin
  .from('audit_events')
  .select('id', { count: 'exact', head: true })
  .eq('actor_user_id', rateLimitedUserId)
  .eq('action', 'customer.join_failed')
check(
  'el límite serializado registra exactamente diez fallos',
  !failedAttemptCountError && failedAttemptCount === 10,
  failedAttemptCountError?.message ?? `fallos=${failedAttemptCount}`,
)

const { error: escalationError } = await guest.rpc('configure_stamp_program', {
  target_business_id: businessId,
  program_name: 'Intento no autorizado',
  minimum_purchase_amount: 0,
  allow_visit_without_purchase: true,
})
check('un invitado no administra el programa', Boolean(escalationError), escalationError?.message)

const { error: crossTenantError } = await guest.rpc('review_business', {
  target_business_id: businessId,
  decision: 'APPROVE',
  decision_reason: null,
})
check('un invitado no revisa negocios', Boolean(crossTenantError), crossTenantError?.message)

const failed = results.filter((result) => !result.ok)
console.log(`Pruebas de concurrencia EV-01: ${results.length - failed.length}/${results.length} correctas.`)
console.log(`Datos de prueba creados: negocio ${businessId}; propietario ${ownerId}.`)

if (failed.length > 0) {
  process.exit(1)
}
