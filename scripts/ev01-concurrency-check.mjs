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

const { data: pendingProgram, error: configureError } = await owner.rpc('configure_stamp_program', {
  target_business_id: businessId,
  program_name: 'Sellos de concurrencia',
  minimum_purchase_amount: 0,
  allow_visit_without_purchase: true,
})
check(
  'configuración anticipada conserva borrador',
  !configureError && pendingProgram?.status === 'DRAFT',
  configureError?.message,
)

const approvalAndRewardAttempts = await Promise.all([
  reviewer.rpc('review_business', {
    target_business_id: businessId,
    decision: 'APPROVE',
    decision_reason: null,
  }),
  ...Array.from({ length: 4 }, () =>
    owner.rpc('configure_initial_reward', {
      target_business_id: businessId,
      reward_name: 'Premio de concurrencia',
      reward_cost: 5,
      initial_stock: 0,
    }),
  ),
])
const approvalAttempt = approvalAndRewardAttempts[0]
const rewardAttempts = approvalAndRewardAttempts.slice(1)
check(
  'aprobación concurrente permanece administrativa',
  !approvalAttempt.error && approvalAttempt.data?.status === 'ACTIVE',
  approvalAttempt.error?.message,
)
check(
  'configuraciones concurrentes de recompensa sin errores',
  rewardAttempts.every((attempt) => !attempt.error),
  rewardAttempts.find((attempt) => attempt.error)?.error?.message,
)

const { data: concurrentSetup, error: concurrentSetupError } = await owner.rpc('get_business_setup', {
  target_business_id: businessId,
})
check(
  'aprobación y configuración concurrentes activan una vez',
  !concurrentSetupError && concurrentSetup?.program?.status === 'ACTIVE',
  concurrentSetupError?.message,
)

const { count: initialRewardCount, error: initialRewardCountError } = await admin
  .from('rewards')
  .select('id', { count: 'exact', head: true })
  .eq('business_id', businessId)
  .eq('is_initial', true)
check(
  'configuración concurrente crea una recompensa inicial',
  !initialRewardCountError && initialRewardCount === 1,
  initialRewardCountError?.message ?? `filas=${initialRewardCount}`,
)

const { count: activationCount, error: activationCountError } = await admin
  .from('audit_events')
  .select('id', { count: 'exact', head: true })
  .eq('business_id', businessId)
  .eq('action', 'program.activated')
check(
  'activación concurrente deja un solo evento',
  !activationCountError && activationCount === 1,
  activationCountError?.message ?? `eventos=${activationCount}`,
)

const { error: activateError } = await owner.rpc('activate_stamp_program', {
  target_business_id: businessId,
})
check('activación explícita compatible e idempotente', !activateError, activateError?.message)

const { count: activationCountAfterRetry, error: activationRetryCountError } = await admin
  .from('audit_events')
  .select('id', { count: 'exact', head: true })
  .eq('business_id', businessId)
  .eq('action', 'program.activated')
check(
  'reintentar activación no duplica auditoría',
  !activationRetryCountError && activationCountAfterRetry === 1,
  activationRetryCountError?.message ?? `eventos=${activationCountAfterRetry}`,
)

const replenishmentKey = crypto.randomUUID()
const replenishments = await Promise.all(
  Array.from({ length: 6 }, () =>
    owner.rpc('replenish_initial_reward', {
      target_business_id: businessId,
      quantity: 3,
      request_key: replenishmentKey,
    }),
  ),
)
check(
  'reposiciones idempotentes concurrentes sin errores',
  replenishments.every((attempt) => !attempt.error),
  replenishments.find((attempt) => attempt.error)?.error?.message,
)
check(
  'una sola reposición concurrente modifica stock',
  replenishments.filter((attempt) => attempt.data?.idempotent_replay === false).length === 1,
)

const { data: inventoryRows, error: inventoryError } = await admin
  .from('reward_inventory')
  .select('available_quantity')
  .eq('business_id', businessId)
check(
  'stock concurrente suma una sola vez',
  !inventoryError && inventoryRows?.length === 1 && inventoryRows[0].available_quantity === 3,
  inventoryError?.message ?? `inventario=${JSON.stringify(inventoryRows)}`,
)

// H-02: una configuración anterior no puede borrar una reposición ya confirmada.
const staleReward = await owner.rpc('configure_initial_reward', {
  target_business_id: businessId,
  reward_name: 'Premio de concurrencia',
  reward_cost: 5,
  initial_stock: 0,
})
check('H-02 rechaza configuración de stock obsoleta antes de afiliar', staleReward.error?.code === 'P0001', staleReward.error?.message)
const stockAfterStale = await owner.rpc('get_business_setup', { target_business_id: businessId })
check('H-02 conserva las unidades repuestas', !stockAfterStale.error && stockAfterStale.data?.reward?.available_quantity === 3, stockAfterStale.error?.message)

const secondRequestKey = crypto.randomUUID()
const { data: secondRegistration, error: secondRegistrationError } = await owner.rpc('register_business', {
  ...businessPayload,
  business_name: `Negocio aprobación primero ${suffix}`,
  business_address: 'Av. Prueba 456',
  request_key: secondRequestKey,
})
check('segundo negocio registrado', !secondRegistrationError, secondRegistrationError?.message)

const secondBusinessId = secondRegistration?.business_id
if (!secondBusinessId) {
  console.error('No se obtuvo el segundo negocio para probar el orden aprobación-configuración.')
  process.exit(1)
}

const { error: secondApprovalError } = await reviewer.rpc('review_business', {
  target_business_id: secondBusinessId,
  decision: 'APPROVE',
  decision_reason: null,
})
check('segundo negocio aprobado antes de configurar', !secondApprovalError, secondApprovalError?.message)

const { data: secondProgram, error: secondProgramError } = await owner.rpc('configure_stamp_program', {
  target_business_id: secondBusinessId,
  program_name: 'Sellos aprobación primero',
  minimum_purchase_amount: null,
  allow_visit_without_purchase: false,
})
check(
  'programa aprobado sigue borrador sin recompensa',
  !secondProgramError && secondProgram?.status === 'DRAFT',
  secondProgramError?.message,
)

const { data: secondReward, error: secondRewardError } = await owner.rpc('configure_initial_reward', {
  target_business_id: secondBusinessId,
  reward_name: 'Premio aprobación primero',
  reward_cost: 4,
  initial_stock: 1,
})
check(
  'configuración posterior activa automáticamente',
  !secondRewardError && secondReward?.program_status === 'ACTIVE',
  secondRewardError?.message,
)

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

// H-03: ambas solicitudes compiten por el mismo bloqueo de negocio.
// Si el cambio gana, el cliente se afilia con el costo nuevo; si pierde, P0001.
const raceCode = await owner.rpc('regenerate_business_join_code', { target_business_id: secondBusinessId })
if (raceCode.error || !raceCode.data?.qr_token) throw new Error('No se obtuvo QR para H-03.')
const [raceJoin, raceCost] = await Promise.all([
  guest.rpc('join_business', { qr_token: raceCode.data.qr_token }),
  owner.rpc('configure_initial_reward', {
    target_business_id: secondBusinessId,
    reward_name: 'Premio aprobación primero',
    reward_cost: 6,
    initial_stock: 1,
  }),
])
check('H-03 afiliación concurrente exitosa', !raceJoin.error && raceJoin.data?.ok === true && raceJoin.data?.created === true, raceJoin.error?.message)
check('H-03 cambio de costo serializado o rechazado', !raceCost.error || raceCost.error.code === 'P0001', raceCost.error?.message)
const raceSetup = await owner.rpc('get_business_setup', { target_business_id: secondBusinessId })
check('H-03 costo final coherente con resultado', !raceSetup.error && raceSetup.data?.reward?.cost === (raceCost.error ? 4 : 6), raceSetup.error?.message)
const lockedCost = await owner.rpc('configure_initial_reward', {
  target_business_id: secondBusinessId,
  reward_name: 'Premio aprobación primero',
  reward_cost: 7,
  initial_stock: 1,
})
check('H-03 costo queda protegido después de afiliar', lockedCost.error?.code === 'P0001', lockedCost.error?.message)

// H-04: una identidad nueva compite con revocación; comprobar ambos órdenes válidos.
const revokeGuest = createClient(url, publishableKey, clientOptions)
const revokeSession = await revokeGuest.auth.signInAnonymously()
if (revokeSession.error || !revokeSession.data?.user?.id) throw new Error('No se obtuvo identidad para H-04.')
const [revokeRace, joinRace] = await Promise.all([
  owner.rpc('revoke_business_join_code', { target_business_id: secondBusinessId }),
  revokeGuest.rpc('join_business', { qr_token: raceCode.data.qr_token }),
])
check('H-04 revocación concurrente exitosa', !revokeRace.error && revokeRace.data?.revoked_count === 1, revokeRace.error?.message)
check('H-04 afiliación concurrente tiene resultado válido', !joinRace.error && (joinRace.data?.ok === true || joinRace.data?.ok === false), joinRace.error?.message)
const raceEnrollment = await admin.from('customer_enrollments').select('id', { count: 'exact', head: true })
  .eq('business_id', secondBusinessId).eq('user_id', revokeSession.data.user.id)
check('H-04 persistencia coincide con orden de serialización', !raceEnrollment.error && raceEnrollment.count === (joinRace.data?.ok ? 1 : 0), raceEnrollment.error?.message)
const afterRevoke = await revokeGuest.rpc('join_business', { qr_token: raceCode.data.qr_token })
check('H-04 QR revocado no admite reintentos', !afterRevoke.error && afterRevoke.data?.ok === false, afterRevoke.error?.message)

// EV02B: real Auth baseline, isolated local stack only (guard above).
// This is not an employee activation test; no employee privileges exist yet.
const staffProbe = createClient(url, publishableKey, clientOptions)
const staffSignIn = await staffProbe.auth.signInAnonymously()
const staffSession = staffSignIn.data?.session
if (staffSignIn.error || !staffSession) throw new Error('EV02B: no se obtuvo sesión anónima de prueba.')
const readSessionClaims = (session) => JSON.parse(Buffer.from(session.access_token.split('.')[1], 'base64url').toString('utf8'))
const staffClaims = readSessionClaims(staffSession)
const customerSession = (await guest.auth.getSession()).data.session
check('EV02B identidad técnica independiente del cliente', !!customerSession && customerSession.user.id !== staffSession.user.id)
check('EV02B identidad técnica independiente del propietario', staffSession.user.id !== ownerId)
check('EV02B JWT anónimo autenticado', staffClaims.role === 'authenticated' && staffClaims.is_anonymous === true && staffClaims.sub === staffSession.user.id)
check('EV02B JWT contiene session_id UUID', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(staffClaims.session_id ?? ''))
const probeContext = await staffProbe.rpc('get_my_context')
check('EV02B identidad nueva no recibe membresías ni tarjetas', !probeContext.error && probeContext.data?.is_anonymous === true && probeContext.data?.user_id === staffSession.user.id && Array.isArray(probeContext.data?.memberships) && probeContext.data.memberships.length === 0 && Array.isArray(probeContext.data?.enrollments) && probeContext.data.enrollments.length === 0)
const probeIdentify = await staffProbe.rpc('identify_stamp_customer', { target_business_id: businessId, customer_code: '000000' })
check('EV02B identidad sin autorización no identifica clientes', probeIdentify.error?.code === '42501')
const probeAward = await staffProbe.rpc('award_stamp', {target_business_id: businessId,target_enrollment_id: crypto.randomUUID(),operation_kind: 'PURCHASE',consumption_amount: 15,request_key: crypto.randomUUID()})
check('EV02B identidad sin autorización no registra sellos', probeAward.error?.code === '42501')
const probeSetup = await staffProbe.rpc('get_business_setup', {target_business_id: businessId})
check('EV02B identidad sin autorización no consulta administración', probeSetup.error?.code === '42501')
const refreshed = await staffProbe.auth.refreshSession()
const refreshedSession = refreshed.data?.session
check('EV02B refresh conserva identidad y session_id', !refreshed.error && !!refreshedSession && refreshedSession.user.id === staffSession.user.id && readSessionClaims(refreshedSession).session_id === staffClaims.session_id)
const signedOut = await staffProbe.auth.signOut({scope:'local'})
check('EV02B salida local elimina sesión de la prueba', !signedOut.error && !(await staffProbe.auth.getSession()).data.session)
check('EV02B salida no reemplaza sesión del cliente', !!customerSession && (await guest.auth.getSession()).data.session?.user.id === customerSession.user.id)
check('EV02B salida no reemplaza sesión del dueño', (await owner.auth.getSession()).data.session?.user.id === ownerId)

// EV02B.2: real Auth activation with dedicated anonymous identity, local only.
const employeeClient = createClient(url, publishableKey, clientOptions)
const employeeLogin = await employeeClient.auth.signInAnonymously()
if (employeeLogin.error || !employeeLogin.data.session) throw new Error('EV02B: identidad de activación no disponible.')
const randomHex = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), n=>n.toString(16).padStart(2,'0')).join('')
const employeeCreate = await owner.rpc('create_employee',{target_business_id:businessId,employee_name:'Prueba empleado',request_key:crypto.randomUUID()})
if (employeeCreate.error || !employeeCreate.data?.id) throw new Error('EV02B: alta de prueba no disponible.')
const employeeId = employeeCreate.data.id
const invite = randomHex(), secret = randomHex(), opToken = randomHex(), pin = '592841'
const issued = await owner.rpc('issue_employee_invitation',{target_business_id:businessId,target_employee_id:employeeId,activation_token:invite})
check('EV02B invitación real emitida',!issued.error && issued.data?.employee_id===employeeId)
const activateArgs = {activation_token:invite,pin,browser_secret:secret}
const guestActivation = await guest.rpc('activate_employee',activateArgs)
check('EV02B cliente existente no activa',!guestActivation.error && guestActivation.data?.ok===false)
const badPin = await employeeClient.rpc('activate_employee',{...activateArgs,pin:'123456'})
check('EV02B PIN débil rechazado',!badPin.error && badPin.data?.ok===false)
const activated = await employeeClient.rpc('activate_employee',activateArgs)
check('EV02B activación real',!activated.error && activated.data?.ok===true && activated.data?.employee_id===employeeId)
const replayActivation = await employeeClient.rpc('activate_employee',activateArgs)
check('EV02B replay de activación misma sesión',!replayActivation.error && replayActivation.data?.idempotent_replay===true)
const stranger = createClient(url,publishableKey,clientOptions)
if ((await stranger.auth.signInAnonymously()).error) throw new Error('EV02B: identidad rival no disponible.')
const reused = await stranger.rpc('activate_employee',activateArgs)
check('EV02B token consumido no admite otra identidad',!reused.error && reused.data?.ok===false)
const beforeUnlock = await employeeClient.rpc('get_employee_access',{operation_token:opToken})
check('EV02B activación sola no desbloquea',!beforeUnlock.error && beforeUnlock.data?.ok===false)
const wrongSecret = await employeeClient.rpc('unlock_employee',{pin,browser_secret:randomHex(),operation_token:opToken})
check('EV02B PIN sin secreto local no desbloquea',!wrongSecret.error && wrongSecret.data?.ok===false)
const unlocked = await employeeClient.rpc('unlock_employee',{pin,browser_secret:secret,operation_token:opToken})
check('EV02B PIN correcto desbloquea',!unlocked.error && unlocked.data?.ok===true)
const access = await employeeClient.rpc('get_employee_access',{operation_token:opToken})
check('EV02B token operativo válido',!access.error && access.data?.employee_id===employeeId)
const wrongToken = await employeeClient.rpc('get_employee_access',{operation_token:randomHex()})
check('EV02B token operativo incorrecto rechazado',!wrongToken.error && wrongToken.data?.ok===false)
const stolenToken = await stranger.rpc('get_employee_access',{operation_token:opToken})
check('EV02B token operativo ajeno rechazado',!stolenToken.error && stolenToken.data?.ok===false)
const staffJoin = await employeeClient.rpc('join_business',{target_business_id:businessId,manual_code:'000000'})
check('EV02B identidad operativa no se afilia',!staffJoin.error && staffJoin.data?.ok===false)
// EV02B.3: actual customer card and same shared ledger for staff/owner.
const checkout = await employeeClient.rpc('employee_get_checkout',{target_business_id:businessId,operation_token:opToken})
check('EV02B empleado consulta atención',!checkout.error && !!checkout.data?.reward)
const staffCard = await guest.rpc('get_my_stamp_card',{target_business_id:businessId})
if(staffCard.error || !staffCard.data?.enrollment_id) throw new Error('EV02B tarjeta de prueba no disponible.')
const staffIdentifyArgs = {target_business_id:businessId,customer_code:staffCard.data.manual_code,operation_token:opToken}
const staffFound = await employeeClient.rpc('employee_identify_stamp_customer',staffIdentifyArgs)
check('EV02B identifica código manual',!staffFound.error && staffFound.data?.enrollment_id===staffCard.data.enrollment_id)
const staffQr = await employeeClient.rpc('employee_identify_stamp_customer',{...staffIdentifyArgs,customer_code:staffCard.data.qr_token})
check('EV02B identifica QR',!staffQr.error && staffQr.data?.enrollment_id===staffCard.data.enrollment_id)
const otherTenant = await employeeClient.rpc('employee_identify_stamp_customer',{...staffIdentifyArgs,target_business_id:secondBusinessId})
check('EV02B empleado no cruza negocios',otherTenant.error?.code==='42501')
const otherActor = await stranger.rpc('employee_identify_stamp_customer',staffIdentifyArgs)
check('EV02B token ajeno no identifica',otherActor.error?.code==='42501')
const staffPurchase={target_business_id:businessId,target_enrollment_id:staffCard.data.enrollment_id,operation_kind:'PURCHASE',consumption_amount:15,request_key:crypto.randomUUID(),operation_token:opToken}
const [staffAward,staffReplay]=await Promise.all([employeeClient.rpc('employee_award_stamp',staffPurchase),employeeClient.rpc('employee_award_stamp',staffPurchase)])
check('EV02B acumulación concurrente idempotente',!staffAward.error && !staffReplay.error && staffAward.data?.operation_id===staffReplay.data?.operation_id && [staffAward.data?.idempotent_replay,staffReplay.data?.idempotent_replay].filter(Boolean).length===1)
const staffBalance=await guest.rpc('get_my_stamp_card',{target_business_id:businessId})
check('EV02B saldo cliente aumenta una vez',!staffBalance.error && staffBalance.data?.balance===staffCard.data.balance+1)
const {operation_token:unusedToken,...ownerReplayArgs}=staffPurchase
void unusedToken
const ownerReplay=await owner.rpc('award_stamp',ownerReplayArgs)
check('EV02B propietario no reutiliza clave de empleado',ownerReplay.error?.code==='22023')
const changedPurchase=await employeeClient.rpc('employee_award_stamp',{...staffPurchase,consumption_amount:16})
check('EV02B replay con importe diferente rechazado',changedPurchase.error?.code==='22023')
const staffSetup=await employeeClient.rpc('get_business_setup',{target_business_id:businessId})
check('EV02B empleado no accede administración',staffSetup.error?.code==='42501')
const staffRotation=await employeeClient.rpc('regenerate_business_join_code',{target_business_id:businessId})
check('EV02B empleado no rota invitación',staffRotation.error?.code==='42501')
const validJoin=await employeeClient.rpc('join_business',{qr_token:rotatedCode.qr_token})
check('EV02B empleado no se afilia con QR vigente',!validJoin.error && validJoin.data?.ok===false)
const persisted=await admin.from('accumulation_operations').select('performed_by_membership_id,branch_id').eq('id',staffAward.data?.operation_id??crypto.randomUUID()).single()
const memberAudit=await admin.from('business_memberships').select('user_id,is_active').eq('id',persisted.data?.performed_by_membership_id??crypto.randomUUID()).single()
check('EV02B actor histórico real y sin permiso genérico',!persisted.error && !memberAudit.error && memberAudit.data?.user_id===employeeLogin.data.session.user.id && memberAudit.data?.is_active===false)
const locked = await employeeClient.rpc('lock_employee',{operation_token:opToken})
check('EV02B bloqueo manual',!locked.error && locked.data?.ok===true)
check('EV02B token bloqueado no accede',(await employeeClient.rpc('get_employee_access',{operation_token:opToken})).data?.ok===false)
for(let i=0;i<5;i++) {
 const bad = await employeeClient.rpc('unlock_employee',{pin:'592842',browser_secret:secret,operation_token:opToken})
 check('EV02B intento PIN incorrecto '+(i+1),!bad.error && bad.data?.ok===false && bad.data?.error===(i===4?'locked':'invalid_access'))
}
const blocked = await employeeClient.rpc('unlock_employee',{pin,browser_secret:secret,operation_token:opToken})
check('EV02B PIN correcto durante bloqueo no accede',!blocked.error && blocked.data?.error==='locked')
const disabled = await owner.rpc('disable_employee',{target_business_id:businessId,target_employee_id:employeeId})
check('EV02B propietario desactiva acceso activo',!disabled.error && disabled.data?.status==='DISABLED')
const revokedPurchase=await employeeClient.rpc('employee_award_stamp',{...staffPurchase,request_key:crypto.randomUUID()})
check('EV02B acceso revocado no registra compra',revokedPurchase.error?.code==='42501')
const oldAccess = await employeeClient.rpc('unlock_employee',{pin,browser_secret:secret,operation_token:opToken})
check('EV02B JWT anterior no desbloquea tras baja',!oldAccess.error && oldAccess.data?.ok===false)
const nextInvite = randomHex()
const reset = await owner.rpc('issue_employee_invitation',{target_business_id:businessId,target_employee_id:employeeId,activation_token:nextInvite})
check('EV02B restablecimiento nueva invitación mismo empleado',!reset.error && reset.data?.employee_id===employeeId)
const oldIdentity = await employeeClient.rpc('activate_employee',{activation_token:nextInvite,pin,browser_secret:secret})
check('EV02B identidad histórica no se reactiva',!oldIdentity.error && oldIdentity.data?.ok===false)
const replacementSecret=randomHex()
const newActivation = await stranger.rpc('activate_employee',{activation_token:nextInvite,pin,browser_secret:replacementSecret})
check('EV02B nueva identidad conserva empleado',!newActivation.error && newActivation.data?.employee_id===employeeId)
const noAward = await stranger.rpc('award_stamp',{target_business_id:businessId,target_enrollment_id:crypto.randomUUID(),operation_kind:'PURCHASE',consumption_amount:15,request_key:crypto.randomUUID()})
check('EV02B activado aún no puede acumular',noAward.error?.code==='42501')

// EV02B.4: atomic reset and revocation under shared business lock.
const replacementToken=randomHex()
const replacementUnlock=await stranger.rpc('unlock_employee',{pin,browser_secret:replacementSecret,operation_token:replacementToken})
check('EV02B nuevo acceso desbloquea',!replacementUnlock.error && replacementUnlock.data?.ok===true)
const resetToken=randomHex()
const resetArgs={target_business_id:businessId,target_employee_id:employeeId,activation_token:resetToken}
const unauthorizedReset=await stranger.rpc('reset_employee_access',resetArgs)
check('EV02B empleado no restablece acceso',unauthorizedReset.error?.code==='42501')
const malformedReset=await owner.rpc('reset_employee_access',{...resetArgs,activation_token:'invalid'})
check('EV02B reset inválido no revoca',malformedReset.error?.code==='22023' && (await stranger.rpc('get_employee_access',{operation_token:replacementToken})).data?.ok===true)
const [atomicReset,atomicReplay]=await Promise.all([owner.rpc('reset_employee_access',resetArgs),owner.rpc('reset_employee_access',resetArgs)])
check('EV02B reset atómico concurrente idempotente',!atomicReset.error && !atomicReplay.error && atomicReset.data?.expires_at===atomicReplay.data?.expires_at && [atomicReset.data?.idempotent_replay,atomicReplay.data?.idempotent_replay].filter(Boolean).length===1)
check('EV02B reset revoca token anterior',(await stranger.rpc('get_employee_access',{operation_token:replacementToken})).data?.ok===false)
const afterResetPurchase=await stranger.rpc('employee_award_stamp',{...staffPurchase,operation_token:replacementToken,request_key:crypto.randomUUID()})
check('EV02B reset impide compra anterior',afterResetPurchase.error?.code==='42501')
const nextStaff=createClient(url,publishableKey,clientOptions)
if((await nextStaff.auth.signInAnonymously()).error) throw new Error('EV02B identidad de reset no disponible.')
const nextSecret=randomHex(),nextOp=randomHex()
const activateReset=await nextStaff.rpc('activate_employee',{activation_token:resetToken,pin,browser_secret:nextSecret})
check('EV02B reset mantiene identidad comercial',!activateReset.error && activateReset.data?.employee_id===employeeId)
const nextUnlock=await nextStaff.rpc('unlock_employee',{pin,browser_secret:nextSecret,operation_token:nextOp})
check('EV02B reset nuevo PIN operativo',!nextUnlock.error && nextUnlock.data?.ok===true)
const staleReset=await owner.rpc('reset_employee_access',resetArgs)
check('EV02B replay consumido no revoca acceso nuevo',staleReset.error?.code==='22023' && (await nextStaff.rpc('get_employee_access',{operation_token:nextOp})).data?.ok===true)
const raceKey=crypto.randomUUID()
const [racePurchase,raceDisable]=await Promise.all([nextStaff.rpc('employee_award_stamp',{...staffPurchase,operation_token:nextOp,request_key:raceKey}),owner.rpc('disable_employee',{target_business_id:businessId,target_employee_id:employeeId})])
check('EV02B compra y revocación serializadas',!raceDisable.error && (!racePurchase.error || racePurchase.error.code==='42501'))
const raceRetry=await nextStaff.rpc('employee_award_stamp',{...staffPurchase,operation_token:nextOp,request_key:raceKey})
check('EV02B tras revocación no se admite replay operativo',raceRetry.error?.code==='42501')

const failed = results.filter((result) => !result.ok)
console.log(`Pruebas de concurrencia EV-01: ${results.length - failed.length}/${results.length} correctas.`)
console.log(`Datos de prueba creados: negocio ${businessId}; propietario ${ownerId}.`)

if (failed.length > 0) {
  process.exit(1)
}
