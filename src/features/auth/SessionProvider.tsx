import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

import { supabase } from '../../integrations/supabase/client'
import { SessionContext } from './session'
import type { SessionState } from './session'

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ session: null, loading: true })

  useEffect(() => {
    let active = true

    void supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setState({ session: data.session, loading: false })
      }
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) {
        setState({ session, loading: false })
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const value = useMemo(() => state, [state])

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
