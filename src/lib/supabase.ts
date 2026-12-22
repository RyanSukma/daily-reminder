import { createClient } from '@supabase/supabase-js'

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()

/** Strips accidental endpoint paths such as `/rest/v1/` copied from Supabase Data API settings. */
export function normalizeSupabaseUrl(input: string | undefined): string | undefined {
  if (!input) return undefined
  try {
    return new URL(input).origin
  } catch {
    return input.replace(/\/+$/, '')
  }
}

const url = normalizeSupabaseUrl(rawUrl)

export const isSupabaseConfigured = Boolean(url && anonKey)

export const supabase = createClient(
  url ?? 'http://localhost:54321',
  anonKey ?? 'missing-anon-key',
)
