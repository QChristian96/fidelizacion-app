import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

export interface SessionState {
  session: Session | null
  loading: boolean
}

export const SessionContext = createContext<SessionState | undefined>(undefined)

export function useSession() {
  const value = useContext(SessionContext)

  if (!value) {
    throw new Error('useSession debe usarse dentro de SessionProvider.')
  }

  return value
}

export function describeAuthError(message: string) {
  const normalized = message.toLowerCase()

  if (normalized.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.'
  }

  if (normalized.includes('email not confirmed')) {
    return 'Debes confirmar tu correo antes de ingresar. Revisa tu bandeja de entrada.'
  }

  if (normalized.includes('user already registered')) {
    return 'Ya existe una cuenta con ese correo.'
  }

  if (normalized.includes('anonymous sign-ins are disabled')) {
    return 'El acceso de invitados no está habilitado en este momento.'
  }

  return message
}
