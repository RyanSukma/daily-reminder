import { createContext, useContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'

export interface AuthResult {
  error: string | null
  needsEmailConfirmation?: boolean
}

export interface AuthContextValue {
  user: User | null
  session: Session | null
  userEmail: string | null
  isAuthenticated: boolean
  isPreview: boolean
  isSupabaseConfigured: boolean
  loading: boolean
  signIn: (email: string, password: string) => Promise<AuthResult>
  signUp: (email: string, password: string) => Promise<AuthResult>
  signOut: () => Promise<void>
  enterPreview: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipanggil di dalam AuthProvider')
  return ctx
}
