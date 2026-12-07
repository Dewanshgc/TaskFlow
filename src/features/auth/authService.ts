import { supabase } from '../../lib/supabase'

export class AuthConfigurationError extends Error {
  constructor() {
    super('Supabase authentication is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
  }
}

function requireSupabase() {
  if (!supabase) throw new AuthConfigurationError()
  return supabase
}

export async function signIn(email: string, password: string, remember: boolean) {
  window.localStorage.setItem('taskflow-remember-session', String(remember))
  return requireSupabase().auth.signInWithPassword({ email, password })
}

export async function signUp(fullName: string, email: string, password: string) {
  return requireSupabase().auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName }, emailRedirectTo: `${window.location.origin}/verify-email` },
  })
}

export async function requestPasswordReset(email: string) {
  return requireSupabase().auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  })
}

export async function resendSignupVerification(email: string) {
  return requireSupabase().auth.resend({
    type: 'signup',
    email,
    options: { emailRedirectTo: `${window.location.origin}/verify-email` },
  })
}

export async function updatePassword(password: string) {
  return requireSupabase().auth.updateUser({ password })
}

export async function signOut() {
  return requireSupabase().auth.signOut()
}
