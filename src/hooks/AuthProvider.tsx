import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { AuthContext, type AuthContextValue, type AuthResult } from './useAuth'

const PREVIEW_SESSION_KEY = 'progres.preview.active'

function translateAuthError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('invalid login credentials')) {
    return 'Email atau kata sandi belum sesuai. Periksa kembali lalu coba lagi.'
  }
  if (lower.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Buka kotak masuk email kamu atau matikan Confirm email di Supabase Auth.'
  }
  if (lower.includes('user already registered')) {
    return 'Email ini sudah terdaftar. Silakan masuk menggunakan kata sandi kamu.'
  }
  if (lower.includes('password should be at least')) {
    return 'Kata sandi minimal 6 karakter.'
  }
  return message
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [isPreview, setIsPreview] = useState<boolean>(() => {
    if (isSupabaseConfigured || typeof window === 'undefined') return false
    return window.localStorage.getItem(PREVIEW_SESSION_KEY) === '1'
  })
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let active = true
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return
        setSession(data.session)
        setUser(data.session?.user ?? null)
        setLoading(false)
      })
      .catch(() => {
        if (active) setLoading(false)
      })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setUser(nextSession?.user ?? null)
      setLoading(false)
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      return {
        error:
          'Supabase belum dihubungkan. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env.local, atau gunakan mode pratinjau lokal di bawah.',
      }
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return { error: translateAuthError(error.message) }
    return { error: null }
  }, [])

  const signUp = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      return {
        error:
          'Supabase belum dihubungkan. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env.local sebelum mendaftarkan akun cloud.',
      }
    }
    const { data, error } = await supabase.auth.signUp({ email, password })
    if (error) return { error: translateAuthError(error.message) }
    const needsEmailConfirmation = Boolean(data.user && !data.session)
    return { error: null, needsEmailConfirmation }
  }, [])

  const signOut = useCallback(async (): Promise<void> => {
    if (isPreview) {
      window.localStorage.removeItem(PREVIEW_SESSION_KEY)
      setIsPreview(false)
      return
    }
    if (isSupabaseConfigured) {
      await supabase.auth.signOut()
    }
  }, [isPreview])

  const enterPreview = useCallback(() => {
    if (isSupabaseConfigured) return
    window.localStorage.setItem(PREVIEW_SESSION_KEY, '1')
    setIsPreview(true)
  }, [])

  const isAuthenticated = Boolean(user) || isPreview
  const userEmail = user?.email ?? (isPreview ? 'Mode pratinjau lokal (browser ini)' : null)

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      userEmail,
      isAuthenticated,
      isPreview,
      isSupabaseConfigured,
      loading,
      signIn,
      signUp,
      signOut,
      enterPreview,
    }),
    [
      user,
      session,
      userEmail,
      isAuthenticated,
      isPreview,
      loading,
      signIn,
      signUp,
      signOut,
      enterPreview,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
