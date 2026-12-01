import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'

import { Alert, FormField, PageHeader, inputClassName, primaryButtonClassName } from '../../components/ui'
import { supabase } from '../../integrations/supabase/client'
import { describeAuthError } from './session'

export function RegisterPage() {
  const [displayName, setDisplayName] = useState('')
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

    setSubmitting(true)

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName.trim() },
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

  return (
    <section className="mx-auto max-w-xl px-5 py-14 sm:px-8">
      <PageHeader
        eyebrow="Registro"
        title="Crea tu cuenta"
        description="La cuenta te permite registrar un negocio y gestionar su programa de sellos. Un administrador revisará la solicitud."
      />

      {sentTo ? (
        <div className="mt-8 space-y-4">
          <Alert tone="success">
            Enviamos un correo de confirmación a <strong>{sentTo}</strong>. Confirma tu dirección y luego
            ingresa con tu contraseña.
          </Alert>
          <Link className={primaryButtonClassName} to="/ingresar">
            Ir a ingresar
          </Link>
        </div>
      ) : (
        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
          {error ? <Alert tone="error">{error}</Alert> : null}

          <FormField label="Nombre para mostrar" hint="Se mostrará en tu cuenta. No uses datos sensibles.">
            <input
              className={inputClassName}
              type="text"
              autoComplete="name"
              minLength={2}
              maxLength={80}
              required
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
          </FormField>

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

          <button className={primaryButtonClassName} type="submit" disabled={submitting}>
            {submitting ? 'Creando cuenta…' : 'Crear cuenta'}
          </button>

          <p className="text-sm text-slate-600">
            ¿Ya tienes cuenta?{' '}
            <Link className="font-semibold text-teal-700 underline-offset-4 hover:underline" to="/ingresar">
              Ingresa
            </Link>
          </p>
        </form>
      )}
    </section>
  )
}
