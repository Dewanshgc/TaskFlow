import { Compass, Eye, EyeOff } from 'lucide-react'
import { ThemeSelect } from '../../components/ThemeSelect'
import { useState, type ReactNode } from 'react'

export function AuthLayout({ children, title, subtitle }: { children: ReactNode; title: string; subtitle: string }) {
  return (
    <main className="auth-layout">
      <section className="auth-visual" aria-label="TaskFlow introduction">
        <a className="auth-brand" href="/"><span className="brand-mark"><Compass size={21} /></span><strong>TaskFlow</strong></a>
        <div className="auth-visual-content">
          <h1>Make progress<br />feel effortless.</h1>
          <p>Plan priorities, align your team, and finish the work that matters.</p>
        </div>
      </section>
      <section className="auth-panel">
        <div className="auth-theme"><ThemeSelect /></div>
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
