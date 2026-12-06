import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate } from 'react-router'

import { AccessHeading } from '../../components/AccessHeading'
import { Icon } from '../../components/Icon'
import { Alert, FormField, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { supabase } from '../../integrations/supabase/client'
import { describeAuthError, useSession } from './session'

export function RegisterPage() {
  const { session, loading } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.')
      return
    }

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }

    if (submitting) return
    setSubmitting(true)

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/cuenta`,
      },
    })

    setSubmitting(false)

    if (signUpError) {
      setError(describeAuthError(signUpError.message))
      return
    }

    if (data.session) {
      setSentTo(null)
      window.location.assign('/panel')
      return
    }

    setSentTo(email)
  }

  if (loading) return <p role="status" className="p-6">Cargando…</p>
  if (session && !session.user.is_anonymous) return <Navigate to="/panel" replace />
  if (session?.user.is_anonymous) return <section className="mx-auto max-w-xl space-y-4 p-6"><Alert tone="warning">Ya tienes una tarjeta de invitado en este navegador. Para crear una cuenta de negocio sin perder esa sesión, usa otro perfil del navegador.</Alert><Link className={primaryButtonClassName} to="/cuenta">Mi cuenta</Link></section>

  return (
    <section className="mx-auto max-w-md px-[18px] py-5 sm:py-8">
      <AccessHeading eyebrow={sentTo ? "Paso 2 de 3" : "Paso 1 de 3"} title={sentTo ? "Confirma tu correo" : "Crea tu cuenta"} description={sentTo ? "Revisa tu bandeja de entrada para continuar." : "Tu negocio, tus recompensas."} />

      {sentTo ? (
        <div className="mt-4 space-y-3">
          <div className="grid h-[180px] place-items-center rounded-[24px] bg-fidelia-mint text-fidelia-brand"><Icon name="mail" className="size-[84px]" /></div>
          <Alert tone="success">
            Enviamos un correo de confirmación a <strong>{sentTo}</strong>. Confirma tu dirección y luego
            ingresa con tu contraseña.
          </Alert>
          <Link className={primaryButtonClassName+' w-full'} to="/ingresar">
            Ir a ingresar
          </Link>
        </div>
      ) : (
        <form className="mt-4 space-y-3" onSubmit={handleSubmit}>
          {error ? <Alert tone="error">{error}</Alert> : null}

          <FormField label="Correo electrónico">
            <input
              className={inputClassName}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </FormField>

          <FormField label="Contraseña" hint="Mínimo 8 caracteres.">
            <input
              className={inputClassName}
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </FormField>

          <FormField label="Confirmar contraseña">
            <input
              className={inputClassName}
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </FormField>

          <button className={primaryButtonClassName+' w-full'} type="submit" disabled={submitting}>
            {submitting ? 'Creando cuenta…' : 'Crear cuenta'}
          </button>

          <Link className={secondaryButtonClassName+' w-full'} to="/ingresar">Ya tengo cuenta</Link>
          <Link className="flex min-h-12 items-center justify-center font-bold text-fidelia-brand" to="/">Volver</Link>
        </form>
      )}
    </section>
  )
}
