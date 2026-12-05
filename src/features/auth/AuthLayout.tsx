import { CheckCircle2, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { useState, type ReactNode } from 'react'

export function AuthLayout({ children, title, subtitle }: { children: ReactNode; title: string; subtitle: string }) {
  return (
    <main className="auth-layout">
      <section className="auth-visual" aria-label="TaskFlow introduction">
        <a className="auth-brand" href="/"><span className="brand-mark"><CheckCircle2 size={20} /></span><strong>TaskFlow</strong></a>
        <div className="auth-visual-content">
          <div className="auth-stat">
            <span className="auth-stat-icon"><LockKeyhole size={18} /></span>
            <div><strong>Private by default</strong><small>Your work stays protected</small></div>
          </div>
          <h1>Make progress<br />feel effortless.</h1>
          <p>Plan priorities, align your team, and finish the work that matters.</p>
        </div>
        <div className="auth-preview">
          <div className="preview-top"><span /><span /><span /></div>
          <div className="preview-grid"><span /><span /><span /><span /></div>
        </div>
      </section>
      <section className="auth-panel">
        <div className="auth-card"><header><h2>{title}</h2><p>{subtitle}</p></header>{children}</div>
      </section>
    </main>
  )
}

export function PasswordField({ id, label, register, error }: { id: string; label: string; register: any; error?: string }) {
  const [visible, setVisible] = useState(false)
  return (
    <label className="field" htmlFor={id}><span>{label}</span><div className="password-input"><input id={id} type={visible ? 'text' : 'password'} autoComplete="current-password" {...register} /><button type="button" onClick={() => setVisible((value) => !value)} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>{error ? <small className="field-error">{error}</small> : null}</label>
  )
}
