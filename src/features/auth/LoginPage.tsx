import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { AccessHeading } from '../../components/AccessHeading'
import { Alert, FormField, inputClassName, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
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
    <section className="mx-auto max-w-md px-[18px] py-5 sm:py-8">
      <AccessHeading
        eyebrow="Tu negocio"
        title="Bienvenido de nuevo"
        description="Ingresa a tu cuenta."
      />

      {session ? (
        <div className="mt-4 space-y-3">
          <Alert tone="info">Ya tienes una sesión iniciada como {session.user.email ?? 'invitado'}.</Alert>
          {session.user.is_anonymous ? <><Alert tone="warning">Para conservar tu tarjeta de invitado, usa otro perfil del navegador para entrar a una cuenta de negocio.</Alert><Link className={primaryButtonClassName} to="/cuenta">Mi cuenta</Link></> : <Link className={primaryButtonClassName} to="/panel">Mi negocio</Link>}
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

          <button className={primaryButtonClassName+' w-full'} type="submit" disabled={submitting}>
            {submitting ? 'Ingresando…' : 'Iniciar sesión'}
          </button>

          <Link className={secondaryButtonClassName+' w-full'} to="/registro">Crear cuenta</Link>
        </form>
      )}
    </section>
  )
}
