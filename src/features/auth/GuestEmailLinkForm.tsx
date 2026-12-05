// Retained for EV-04; intentionally not mounted until recovery is validated.
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Alert, FormField, inputClassName, primaryButtonClassName } from '../../components/ui'
import { supabase } from '../../integrations/supabase/client'
import { describeAuthError } from './session'

export function GuestEmailLinkForm() {
  const [linkEmail, setLinkEmail] = useState('')
  const [linkMessage, setLinkMessage] = useState<string | null>(null)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [linking, setLinking] = useState(false)

  async function handleLinkEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLinking(true)
    setLinkError(null)
    setLinkMessage(null)

    const { error } = await supabase.auth.updateUser({ email: linkEmail.trim() })

    setLinking(false)

    if (error) {
      setLinkError(describeAuthError(error.message))
      return
    }

    setLinkMessage('Enviamos un correo de confirmación. La vinculación asocia el correo a esta identidad; la recuperación en otro dispositivo se habilitará más adelante.')
  }

  return (
        <div className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50 p-6">
          <h2 className="text-lg font-bold text-amber-950">Vincula un correo (opcional)</h2>
          <p className="text-sm leading-6 text-amber-900">
            Si eliminas la sesión de este dispositivo o borras los datos del navegador, perderás esta
            identidad y tus beneficios. Vincular un correo no habilita todavía la recuperación en otro
            dispositivo; esa función todavía no está disponible.
          </p>
          {linkMessage ? <Alert tone="success">{linkMessage}</Alert> : null}
          {linkError ? <Alert tone="error">{linkError}</Alert> : null}
          <form className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={handleLinkEmail}>
            <div className="flex-1">
              <FormField label="Correo electrónico">
                <input
                  className={inputClassName}
                  type="email"
                  required
                  value={linkEmail}
                  onChange={(event) => setLinkEmail(event.target.value)}
                />
              </FormField>
            </div>
            <button className={primaryButtonClassName} type="submit" disabled={linking}>
              {linking ? 'Enviando…' : 'Vincular correo'}
            </button>
          </form>
        </div>
       )
}
