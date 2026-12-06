import { useEffect, useState } from 'react'
import { CalendarClock, Check, UserPlus, UsersRound } from 'lucide-react'
import { supabase } from '../../lib/supabase'

type Notification = { id:string; title:string; detail:string; time:string; unread:boolean; kind:'task'|'deadline'|'invite'|'activity' }

export function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [error, setError] = useState(() => supabase ? '' : 'Supabase is not configured')
  const [loading, setLoading] = useState(() => Boolean(supabase))
  useEffect(() => {
    if (!supabase) return
    const client = supabase
    void client.auth.getUser().then(async ({ data }) => {
      if (!data.user) throw new Error('You must be signed in to view notifications')
      await client.rpc('process_due_task_reminders')
      const { data: rows, error:loadError } = await client.from('notifications').select('*').eq('user_id', data.user.id).order('created_at', { ascending:false })
      if (loadError) throw loadError
      setNotifications((rows ?? []).map((row:any) => ({ id:row.id,title:row.title,detail:row.detail,time:new Date(row.created_at).toLocaleString(),unread:row.unread,kind:row.kind })))
    }).catch((caught) => setError(caught instanceof Error ? caught.message : 'Could not load notifications')).finally(() => setLoading(false))
  }, [])
  const unread = notifications.filter((item) => item.unread).length
  const markAll = async () => { setError(''); if (supabase) { const { error:saveError } = await supabase.from('notifications').update({ unread:false }).neq('id',''); if (saveError) { setError(saveError.message); return } } setNotifications((items) => items.map((item) => ({ ...item, unread:false }))); window.dispatchEvent(new Event('taskflow-notifications-updated')) }
  const markRead = async (id:string) => { setError(''); if (supabase) { const { error:saveError } = await supabase.from('notifications').update({ unread:false }).eq('id',id); if (saveError) { setError(saveError.message); return } } setNotifications((items) => items.map((item) => item.id === id ? { ...item, unread:false } : item)); window.dispatchEvent(new Event('taskflow-notifications-updated')) }
  const icon = (kind: Notification['kind']) => kind === 'task' ? <Check size={17} /> : kind === 'deadline' ? <CalendarClock size={17} /> : kind === 'invite' ? <UserPlus size={17} /> : <UsersRound size={17} />

  return <div className="notifications-page"><header className="notifications-heading"><div><p className="eyebrow">Updates</p><h1>Notifications</h1></div>{unread > 0 ? <button className="secondary-button" onClick={() => void markAll()}><Check size={16} />Mark all read</button> : null}</header>{error ? <p className="task-error" role="alert">{error}</p> : null}<section className="notification-center"><header><strong>All notifications</strong><span>{unread} unread</span></header>{loading ? <div className="task-loading" aria-label="Loading notifications"><span /><span /><span /></div> : notifications.length === 0 ? <div className="task-empty"><strong>No notifications</strong><p>You’re all caught up.</p></div> : notifications.map((item) => <button className={`notification-row ${item.unread ? 'unread' : ''}`} key={item.id} onClick={() => void markRead(item.id)}><span className={`notification-icon ${item.kind}`}>{icon(item.kind)}</span><div><strong>{item.title}</strong><p>{item.detail}</p><small>{item.time}</small></div>{item.unread ? <i /> : null}</button>)}</section></div>
}
