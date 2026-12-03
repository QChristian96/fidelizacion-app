import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { Alert, FormField, PageHeader, inputClassName, primaryButtonClassName } from '../../components/ui'
import { supabase } from '../../integrations/supabase/client'
import { describeAuthError, useSession } from './session'

export function LoginPage() {
  const { session } = useSession()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })

    if (signInError) {
      setError(describeAuthError(signInError.message))
      setSubmitting(false)
      return
    }

    navigate('/panel')
  }

  return (
    <section className="mx-auto max-w-xl px-5 py-14 sm:px-8">
      <PageHeader
        eyebrow="Acceso"
        title="Bienvenido de nuevo"
        description="Usa el correo y la contraseña con los que registraste tu negocio."
      />

      {session ? (
        <div className="mt-8 space-y-4">
          <Alert tone="info">Ya tienes una sesión iniciada como {session.user.email ?? 'invitado'}.</Alert>
          {session.user.is_anonymous ? <><Alert tone="warning">Para conservar tu tarjeta de invitado, usa otro perfil del navegador para entrar a una cuenta de negocio.</Alert><Link className={primaryButtonClassName} to="/cuenta">Mi cuenta</Link></> : <Link className={primaryButtonClassName} to="/panel">Mi negocio</Link>}
        </div>
      ) : (
        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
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

          <FormField label="Contraseña">
            <input
              className={inputClassName}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </FormField>

          <button className={primaryButtonClassName} type="submit" disabled={submitting}>
            {submitting ? 'Ingresando…' : 'Ingresar'}
          </button>

          <p className="text-sm text-slate-600">
            ¿Aún no tienes cuenta?{' '}
            <Link className="font-semibold text-teal-700 underline-offset-4 hover:underline" to="/registro">
              Regístrate
            </Link>
          </p>
        </form>
      )}
    </section>
  )
}
