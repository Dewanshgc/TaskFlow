import { useEffect, useState, type FormEvent } from 'react'
import { Bell, Check, Palette, ShieldCheck, UserRound, UsersRound, Clock3 } from 'lucide-react'
import { themeModes, useTheme, type ThemeMode } from '../../providers/themeContext'
import { supabase } from '../../lib/supabase'

type SettingsTab = 'Profile' | 'Appearance' | 'Timezone' | 'Notifications' | 'Security' | 'Workspace'
const tabs: { label:SettingsTab; icon:typeof UserRound }[] = [
  { label:'Profile', icon:UserRound }, { label:'Appearance', icon:Palette }, { label:'Timezone', icon:Clock3 },
  { label:'Notifications', icon:Bell }, { label:'Security', icon:ShieldCheck }, { label:'Workspace', icon:UsersRound },
]
const notifications = [
  ['Task assignments','When work is assigned to you'], ['Upcoming deadlines','Reminders before tasks are due'],
  ['Workspace invitations','When someone invites you to a workspace'],
] as const
const preferenceKey:Record<(typeof notifications)[number][0],string> = {
  'Task assignments':'taskAssignments','Upcoming deadlines':'upcomingDeadlines',
  'Workspace invitations':'workspaceInvitations',
}

export function SettingsPage() {
  const [tab, setTab] = useState<SettingsTab>('Profile')
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [initialTimezone] = useState(() => localStorage.getItem('taskflow-timezone') || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
  const [profile, setProfile] = useState({ fullName:'', email:'', timezone:initialTimezone, currentPassword:'', password:'', confirmPassword:'' })
  const [toggles, setToggles] = useState<Record<string,boolean>>(() => Object.fromEntries(notifications.map(([label]) => [label, localStorage.getItem(`taskflow-notify-${label}`) !== 'false'])))
  const [defaultView, setDefaultView] = useState(localStorage.getItem('taskflow-default-view') || 'table')
  const { mode, setMode } = useTheme()

  useEffect(() => {
    if (!supabase) return
    void (async () => {
      const { data: auth } = await supabase.auth.getUser()
      if (!auth.user) return
      const { data } = await supabase.from('profiles').select('full_name,timezone,notification_preferences').eq('id', auth.user.id).maybeSingle()
      const timezone = data?.timezone ?? initialTimezone
      localStorage.setItem('taskflow-timezone',timezone)
      setProfile((current) => ({ ...current, fullName:data?.full_name ?? auth.user.user_metadata?.full_name ?? '', email:auth.user.email ?? '', timezone }))
      const savedPreferences = (data?.notification_preferences ?? {}) as Record<string,boolean>
      setToggles(Object.fromEntries(notifications.map(([label]) => [label,savedPreferences[preferenceKey[label]] ?? localStorage.getItem(`taskflow-notify-${label}`) !== 'false'])))
    })()
  }, [initialTimezone])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true); setError(''); setSaved(false)
    try {
      if (tab === 'Profile' || tab === 'Timezone') {
        if (!supabase) throw new Error('Supabase is not configured')
        const { data } = await supabase.auth.getUser()
        if (!data.user) throw new Error('You must be signed in')
        const patch = tab === 'Profile' ? { full_name:profile.fullName } : { timezone:profile.timezone }
        const { error:saveError } = await supabase.from('profiles').update(patch).eq('id', data.user.id)
        if (saveError) throw saveError
        if (tab === 'Timezone') localStorage.setItem('taskflow-timezone',profile.timezone)
      } else if (tab === 'Security') {
        if (!supabase) throw new Error('Supabase is not configured')
        if (profile.password.length < 8) throw new Error('Use at least 8 characters for the new password')
        if (profile.password !== profile.confirmPassword) throw new Error('The new passwords do not match')
        const { error:passwordError } = await supabase.auth.updateUser({ password:profile.password })
        if (passwordError) throw passwordError
        setProfile((current) => ({ ...current, currentPassword:'', password:'', confirmPassword:'' }))
      } else if (tab === 'Workspace') {
        localStorage.setItem('taskflow-default-view', defaultView)
      } else if (tab === 'Notifications') {
        if (!supabase) throw new Error('Supabase is not configured')
        const { data } = await supabase.auth.getUser()
        if (!data.user) throw new Error('You must be signed in')
        const notificationPreferences = Object.fromEntries(notifications.map(([label]) => [preferenceKey[label],toggles[label]]))
        const { error:saveError } = await supabase.from('profiles').update({ notification_preferences:notificationPreferences }).eq('id',data.user.id)
        if (saveError) throw saveError
        for (const [label] of notifications) localStorage.setItem(`taskflow-notify-${label}`,String(toggles[label]))
      }
      setSaved(true)
      window.setTimeout(() => setSaved(false), 2000)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save settings')
    } finally { setBusy(false) }
  }

  const content = tab === 'Appearance'
    ? <AppearanceSettings mode={mode} setMode={setMode} />
    : tab === 'Profile'
      ? <section className="settings-section"><header><h2>Profile</h2><p>Manage your personal information.</p></header><div className="settings-profile-avatar"><span>{profile.fullName.split(' ').map((part) => part[0]).join('').slice(0,2).toUpperCase() || 'U'}</span></div><div className="settings-form-grid"><label className="field"><span>Full name</span><input value={profile.fullName} onChange={(event) => setProfile({ ...profile, fullName:event.target.value })} required /></label><label className="field"><span>Email address</span><input value={profile.email} type="email" disabled /></label></div></section>
      : tab === 'Timezone'
        ? <section className="settings-section"><header><h2>Timezone</h2><p>Used for task deadlines and calendar events.</p></header><div className="settings-form-grid"><label className="field"><span>Timezone</span><select value={profile.timezone} onChange={(event) => setProfile({ ...profile, timezone:event.target.value })}>{['UTC',...Intl.supportedValuesOf('timeZone')].filter((zone,index,items)=>items.indexOf(zone)===index).map((zone) => <option key={zone}>{zone}</option>)}</select></label></div></section>
        : tab === 'Notifications'
          ? <section className="settings-section"><header><h2>Notifications</h2><p>Choose which updates appear in your notification center.</p></header><div className="toggle-list">{notifications.map(([label,detail]) => <ToggleRow key={label} label={label} detail={detail} on={toggles[label]} onChange={(on) => setToggles((items) => ({ ...items,[label]:on }))} />)}</div></section>
          : tab === 'Security'
            ? <section className="settings-section"><header><h2>Security</h2><p>Change the password for your TaskFlow account.</p></header><div className="settings-form-grid"><label className="field"><span>New password</span><input type="password" autoComplete="new-password" value={profile.password} onChange={(event) => setProfile({ ...profile,password:event.target.value })} /></label><label className="field"><span>Confirm new password</span><input type="password" autoComplete="new-password" value={profile.confirmPassword} onChange={(event) => setProfile({ ...profile,confirmPassword:event.target.value })} /></label></div></section>
            : <section className="settings-section"><header><h2>Workspace preferences</h2><p>Set defaults for your workspace experience.</p></header><div className="settings-form-grid"><label className="field"><span>Default task view</span><select value={defaultView} onChange={(event) => setDefaultView(event.target.value)}><option value="table">Table</option><option value="list">List</option><option value="kanban">Kanban</option></select></label></div></section>

  return <div className="settings-page"><header className="settings-heading"><div><p className="eyebrow">Account</p><h1>Settings</h1></div>{saved ? <span className="settings-saved"><Check size={14} />Saved</span> : null}</header><div className="settings-layout"><aside className="settings-tabs">{tabs.map((item) => <button key={item.label} className={tab === item.label ? 'active' : ''} onClick={() => { setTab(item.label); setError('') }}><item.icon size={17} />{item.label}</button>)}</aside><main className="settings-content"><form onSubmit={save}>{content}{error ? <p className="task-error" role="alert">{error}</p> : null}{tab !== 'Appearance' ? <button className="primary-button settings-save" type="submit" disabled={busy}>{busy ? 'Saving…' : tab === 'Security' ? 'Update password' : tab === 'Notifications' ? 'Save preferences' : 'Save changes'}</button> : null}</form></main></div></div>
}

function AppearanceSettings({ mode, setMode }: { mode:ThemeMode; setMode:(mode:ThemeMode)=>void }) {
  return <section className="settings-section"><header><h2>Appearance</h2><p>Choose how TaskFlow looks. Changes apply immediately.</p></header><div className="theme-options">{themeModes.map((option) => <button type="button" className={`theme-option ${option} ${mode === option ? 'active' : ''}`} key={option} aria-pressed={mode === option} onClick={() => setMode(option)}><span className="theme-preview" aria-hidden="true" data-theme={option === 'system' ? undefined : option}><i /><i /><i /></span><strong>{option[0].toUpperCase()+option.slice(1)}</strong>{mode === option ? <b><Check size={12} /></b> : null}</button>)}</div></section>
}

function ToggleRow({ label, detail, on, onChange }: { label:string; detail:string; on:boolean; onChange:(value:boolean)=>void }) {
  return <div className="toggle-row"><div><strong>{label}</strong><p>{detail}</p></div><button type="button" role="switch" aria-checked={on} className={`toggle ${on?'on':''}`} onClick={() => onChange(!on)}><span /></button></div>
}
