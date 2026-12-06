import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { AuthConfigurationError, requestPasswordReset, signIn, signUp, updatePassword } from './authService'
import { AuthLayout, PasswordField } from './AuthLayout'
import { forgotSchema, loginSchema, registerSchema, resetSchema, type ForgotValues, type LoginValues, type RegisterValues, type ResetValues } from './authSchema'
import { supabase } from '../../lib/supabase'

function errorMessage(error: unknown) {
  if (error instanceof AuthConfigurationError) return error.message
  if (error instanceof Error) return error.message
  return 'Something went wrong. Please try again.'
}

export function LoginPage() {
  const navigate = useNavigate()
  const [serverError, setServerError] = useState('')
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '', remember: true } })
  const submit = form.handleSubmit(async (values) => {
    setServerError('')
    try {
      const { error } = await signIn(values.email, values.password, values.remember)
      if (error) setServerError(error.message)
      else navigate('/overview')
    } catch (error) {
      setServerError(errorMessage(error))
    }
  })
  return <AuthLayout title="Welcome back" subtitle="Sign in to continue to TaskFlow."><form className="auth-form" onSubmit={submit}><label className="field"><span>Email address</span><input type="email" placeholder="you@example.com" {...form.register('email')} />{form.formState.errors.email ? <small className="field-error">{form.formState.errors.email.message}</small> : null}</label><PasswordField id="login-password" label="Password" register={form.register('password')} error={form.formState.errors.password?.message} /><div className="form-options"><label><input type="checkbox" {...form.register('remember')} />Remember me</label><Link to="/forgot-password">Forgot password?</Link></div>{serverError ? <div className="auth-error">{serverError}</div> : null}<button className="auth-submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? 'Signing in...' : 'Sign in'}</button><p className="auth-switch">New to TaskFlow? <Link to="/register">Create an account</Link></p></form></AuthLayout>
}

export function RegisterPage() {
  const [serverError, setServerError] = useState('')
  const [sent, setSent] = useState(false)
  const form = useForm<RegisterValues>({ resolver: zodResolver(registerSchema), defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' } })
  const submit = form.handleSubmit(async (values) => {
    setServerError('')
    try {
      const { error } = await signUp(values.fullName, values.email, values.password)
      if (error) setServerError(error.message)
      else setSent(true)
    } catch (error) {
      setServerError(errorMessage(error))
    }
  })
  if (sent) return <AuthLayout title="Check your email" subtitle="We sent you a verification link."><div className="auth-success"><strong>Account created</strong><p>Open the verification link from your email to continue.</p><Link className="auth-submit auth-link" to="/login">Back to sign in</Link></div></AuthLayout>
  return <AuthLayout title="Create your account" subtitle="Start organizing work with TaskFlow."><form className="auth-form" onSubmit={submit}><label className="field"><span>Full name</span><input placeholder="Alex Johnson" {...form.register('fullName')} />{form.formState.errors.fullName ? <small className="field-error">{form.formState.errors.fullName.message}</small> : null}</label><label className="field"><span>Email address</span><input type="email" placeholder="you@example.com" {...form.register('email')} />{form.formState.errors.email ? <small className="field-error">{form.formState.errors.email.message}</small> : null}</label><PasswordField id="register-password" label="Password" register={form.register('password')} error={form.formState.errors.password?.message} /><PasswordField id="confirm-password" label="Confirm password" register={form.register('confirmPassword')} error={form.formState.errors.confirmPassword?.message} />{serverError ? <div className="auth-error">{serverError}</div> : null}<button className="auth-submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? 'Creating account...' : 'Create account'}</button><p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p></form></AuthLayout>
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [serverError, setServerError] = useState('')
  const form = useForm<ForgotValues>({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } })
  const submit = form.handleSubmit(async (values) => {
    setServerError('')
    try { const { error } = await requestPasswordReset(values.email); if (error) setServerError(error.message); else setSent(true) } catch (error) { setServerError(errorMessage(error)) }
  })
  return <AuthLayout title={sent ? 'Check your email' : 'Reset password'} subtitle={sent ? 'A password reset link is on its way.' : 'Enter your email to receive a reset link.'}><form className="auth-form" onSubmit={submit}><label className="field"><span>Email address</span><input type="email" placeholder="you@example.com" disabled={sent} {...form.register('email')} />{form.formState.errors.email ? <small className="field-error">{form.formState.errors.email.message}</small> : null}</label>{serverError ? <div className="auth-error">{serverError}</div> : null}{sent ? <Link className="auth-submit auth-link" to="/login">Back to sign in</Link> : <button className="auth-submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? 'Sending...' : 'Send reset link'}</button>}<p className="auth-switch"><Link to="/login">Back to sign in</Link></p></form></AuthLayout>
}

export function ResetPasswordPage() {
  const [done, setDone] = useState(false)
  const [serverError, setServerError] = useState('')
  const form = useForm<ResetValues>({ resolver: zodResolver(resetSchema), defaultValues: { password: '', confirmPassword: '' } })
  const submit = form.handleSubmit(async (values) => {
    setServerError('')
    try { const { error } = await updatePassword(values.password); if (error) setServerError(error.message); else setDone(true) } catch (error) { setServerError(errorMessage(error)) }
  })
  return <AuthLayout title={done ? 'Password updated' : 'Choose a new password'} subtitle={done ? 'You can now sign in securely.' : 'Use at least 8 characters.'}><form className="auth-form" onSubmit={submit}>{done ? <Link className="auth-submit auth-link" to="/login">Continue to sign in</Link> : <><PasswordField id="new-password" label="New password" register={form.register('password')} error={form.formState.errors.password?.message} /><PasswordField id="confirm-new-password" label="Confirm password" register={form.register('confirmPassword')} error={form.formState.errors.confirmPassword?.message} />{serverError ? <div className="auth-error">{serverError}</div> : null}<button className="auth-submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? 'Updating...' : 'Update password'}</button></>}</form></AuthLayout>
}

export function VerificationPage() {
  const [status, setStatus] = useState<'checking'|'complete'|'failed'>(() => supabase ? 'checking' : 'failed')
  useEffect(() => {
    if (!supabase) return
    let active = true
    const finish = (session: { user: unknown } | null) => { if (active && session) setStatus('complete') }
    void supabase.auth.getSession().then(({ data }) => finish(data.session))
    const { data:auth } = supabase.auth.onAuthStateChange((_event, session) => finish(session))
    const timeout = window.setTimeout(() => { if (active) setStatus((current) => current === 'complete' ? current : 'failed') }, 10_000)
    return () => { active = false; window.clearTimeout(timeout); auth.subscription.unsubscribe() }
  }, [])
  const copy = status === 'checking'
    ? { title:'Email verification', subtitle:'Confirming your account...', message:'Please wait while TaskFlow verifies your email.' }
    : status === 'complete'
      ? { title:'Email verified', subtitle:'Your account is ready.', message:'You can now continue to TaskFlow.' }
      : { title:'Verification link unavailable', subtitle:'We could not verify this session.', message:'Open the latest verification link from your email, or sign in if your account is already verified.' }
  return <AuthLayout title={copy.title} subtitle={copy.subtitle}><div className="auth-success"><strong>{copy.title}</strong><p>{copy.message}</p>{status === 'complete' ? <Link className="auth-submit auth-link" to="/overview">Continue</Link> : status === 'failed' ? <Link className="auth-submit auth-link" to="/login">Back to sign in</Link> : <span className="loading-spinner" aria-label="Verifying email" />}</div></AuthLayout>
}
