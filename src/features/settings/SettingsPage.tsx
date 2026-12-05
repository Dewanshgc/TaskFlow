import { useState, type FormEvent } from 'react'
import { Bell, Check, Palette, ShieldCheck, UserRound, UsersRound, Clock3 } from 'lucide-react'
import { useTheme, type ThemeMode } from '../../providers/ThemeProvider'

type SettingsTab = 'Profile' | 'Appearance' | 'Timezone' | 'Notifications' | 'Security' | 'Workspace'

const tabs: { label:SettingsTab; icon:typeof UserRound }[] = [
  { label:'Profile', icon:UserRound }, { label:'Appearance', icon:Palette }, { label:'Timezone', icon:Clock3 },
  { label:'Notifications', icon:Bell }, { label:'Security', icon:ShieldCheck }, { label:'Workspace', icon:UsersRound },
]

export function SettingsPage() {
  const [tab, setTab] = useState<SettingsTab>('Profile')
  const [saved, setSaved] = useState(false)
  const { mode, setMode } = useTheme()
  const save = (event: FormEvent) => { event.preventDefault(); setSaved(true); window.setTimeout(() => setSaved(false), 1800) }

  return <div className="settings-page"><header className="settings-heading"><div><p className="eyebrow">Account</p><h1>Settings</h1></div>{saved ? <span className="settings-saved"><Check size={14} />Saved</span> : null}</header><div className="settings-layout"><aside className="settings-tabs">{tabs.map((item) => <button key={item.label} className={tab === item.label ? 'active' : ''} onClick={() => setTab(item.label)}><item.icon size={17} />{item.label}</button>)}</aside><main className="settings-content">{tab === 'Appearance' ? <AppearanceSettings mode={mode} setMode={setMode} /> : <form onSubmit={save}>{tab === 'Profile' ? <ProfileSettings /> : tab === 'Timezone' ? <TimezoneSettings /> : tab === 'Notifications' ? <NotificationSettings /> : tab === 'Security' ? <SecuritySettings /> : <WorkspaceSettings />}<button className="primary-button settings-save" type="submit">Save changes</button></form>}</main></div></div>
}

function ProfileSettings() { return <><section className="settings-section"><header><h2>Profile</h2><p>Manage your personal information.</p></header><div className="settings-profile-avatar"><span>U</span><button type="button" className="secondary-button">Change photo</button></div><div className="settings-form-grid"><label className="field"><span>Full name</span><input name="fullName" required /></label><label className="field"><span>Email address</span><input name="email" type="email" required /></label><label className="field"><span>Job title</span><input name="jobTitle" /></label></div></section></> }

function AppearanceSettings({ mode, setMode }: { mode:ThemeMode; setMode:(mode:ThemeMode)=>void }) { return <section className="settings-section"><header><h2>Appearance</h2><p>Choose how TaskFlow looks on this device.</p></header><div className="theme-options">{(['system','light','dark'] as ThemeMode[]).map((option) => <button type="button" className={`theme-option ${option} ${mode === option ? 'active' : ''}`} key={option} onClick={() => setMode(option)}><span className="theme-preview"><i /><i /><i /></span><strong>{option[0].toUpperCase()+option.slice(1)}</strong>{mode === option ? <b><Check size={12} /></b> : null}</button>)}</div></section> }

function TimezoneSettings() { return <section className="settings-section"><header><h2>Timezone</h2><p>Used for task deadlines and calendar events.</p></header><div className="settings-form-grid"><label className="field"><span>Timezone</span><select defaultValue="America/New_York"><option value="America/New_York">Eastern Time (UTC−05:00)</option><option value="America/Los_Angeles">Pacific Time (UTC−08:00)</option><option value="Europe/London">London (UTC+00:00)</option><option value="Asia/Kolkata">India (UTC+05:30)</option></select></label><label className="field"><span>Date format</span><select defaultValue="MMM D, YYYY"><option>MMM D, YYYY</option><option>DD/MM/YYYY</option><option>MM/DD/YYYY</option></select></label></div></section> }

function NotificationSettings() { return <section className="settings-section"><header><h2>Notifications</h2><p>Control which updates you receive.</p></header><div className="toggle-list"><ToggleRow label="Task assignments" detail="When work is assigned to you" /><ToggleRow label="Upcoming deadlines" detail="Reminders before tasks are due" /><ToggleRow label="Workspace invitations" detail="When someone invites you to a workspace" /><ToggleRow label="Weekly summary" detail="A productivity recap every Monday" /></div></section> }

function SecuritySettings() { return <section className="settings-section"><header><h2>Security</h2><p>Protect your TaskFlow account.</p></header><div className="settings-form-grid"><label className="field"><span>Current password</span><input type="password" /></label><label className="field"><span>New password</span><input type="password" /></label></div><ToggleRow label="Two-factor authentication" detail="Require a verification code when signing in" /></section> }

function WorkspaceSettings() { return <section className="settings-section"><header><h2>Workspace preferences</h2><p>Set defaults for your personal workspace.</p></header><div className="settings-form-grid"><label className="field"><span>Default workspace</span><select defaultValue="Personal"><option>Personal</option><option>Design Team</option><option>Product Studio</option></select></label><label className="field"><span>Default task view</span><select defaultValue="Table"><option>Table</option><option>List</option><option>Kanban</option></select></label></div></section> }

function ToggleRow({ label, detail }: { label:string; detail:string }) { const [on,setOn]=useState(true); return <div className="toggle-row"><div><strong>{label}</strong><p>{detail}</p></div><button type="button" role="switch" aria-checked={on} className={`toggle ${on?'on':''}`} onClick={()=>setOn((value)=>!value)}><span /></button></div> }
