import { useMemo, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useCalendar, useCalendarMutations } from './hooks/useCalendar'
import type { CalendarEvent } from './services/calendarService'
import { useWorkspaces } from '../workspaces/hooks/useWorkspaces'
import { getConfiguredTimezone, zonedDateKey } from '../../lib/timezone'
import { useAuth } from '../../hooks/useAuth'

type ViewMode = 'month' | 'week' | 'day' | 'agenda'

export function CalendarPage() {
  const navigate = useNavigate()
  const [selectedDate, setSelectedDate] = useState(() => new Date(`${zonedDateKey(new Date(),getConfiguredTimezone())}T12:00:00`))
  const [view, setView] = useState<ViewMode>('month')
  const [workspace, setWorkspace] = useState('')
  const [dialogEvent, setDialogEvent] = useState<CalendarEvent | null | 'new'>(() => new URLSearchParams(window.location.search).get('create') === '1' ? 'new' : null)
  const [eventDefaults, setEventDefaults] = useState<{ date:string; time:string } | null>(null)
  const [feedback, setFeedback] = useState<{ kind:'success'|'error'; text:string } | null>(null)
  const monthStart = new Date(selectedDate.getFullYear(),selectedDate.getMonth(),1)
  const rangeStart = new Date(selectedDate)
  const rangeEnd = new Date(selectedDate)
  if (view === 'month' || view === 'agenda') {
    rangeStart.setTime(monthStart.getTime())
    rangeEnd.setFullYear(selectedDate.getFullYear(),selectedDate.getMonth()+1,1)
  } else if (view === 'week') {
    rangeStart.setDate(selectedDate.getDate()-((selectedDate.getDay()+6)%7))
    rangeEnd.setTime(rangeStart.getTime())
    rangeEnd.setDate(rangeEnd.getDate()+7)
  } else rangeEnd.setDate(rangeEnd.getDate()+1)
  const dateKey = (date:Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
  const startDate = dateKey(rangeStart)
  const endDate = dateKey(rangeEnd)
  const { data: workspaces = [] } = useWorkspaces()
  const { user } = useAuth()
  const mutations = useCalendarMutations()
  const selectedWorkspace = workspaces.find((item) => item.id === localStorage.getItem('taskflow-workspace'))
  const roleInWorkspace = (name:string) => workspaces.find((item) => item.name === name)?.members.find((member) => member.id === user?.id)?.role
  const editableDefault = workspaces.find((item) => item.type === 'Personal' && roleInWorkspace(item.name) !== 'Viewer') ?? workspaces.find((item) => roleInWorkspace(item.name) && roleInWorkspace(item.name) !== 'Viewer')
  const defaultWorkspace = editableDefault?.name ?? selectedWorkspace?.name ?? workspaces[0]?.name ?? 'Personal'
  const activeWorkspace = workspace || selectedWorkspace?.name || 'All workspaces'
  const createWorkspace = activeWorkspace === 'All workspaces' ? defaultWorkspace : activeWorkspace
  const canCreateCalendar = Boolean(user && roleInWorkspace(createWorkspace) && roleInWorkspace(createWorkspace) !== 'Viewer')
  const canEditDialog = dialogEvent === 'new' ? canCreateCalendar : Boolean(dialogEvent && roleInWorkspace(dialogEvent.workspace) && roleInWorkspace(dialogEvent.workspace) !== 'Viewer')
  const { data = [], isLoading, isError, refetch } = useCalendar(startDate, endDate, activeWorkspace)
  const openCalendarItem = (event:CalendarEvent) => event.type === 'task' ? navigate(`/tasks?search=${encodeURIComponent(event.title)}`) : roleInWorkspace(event.workspace) !== 'Viewer' ? setDialogEvent(event) : undefined
  const openNewEvent = (date = todayKey(selectedDate), time = '') => { if (!canCreateCalendar) return; setEventDefaults({ date, time }); setDialogEvent('new') }

  const monthLabel = selectedDate.toLocaleDateString([], { month: 'long', year: 'numeric' })
  const navigateDate = (direction: number) => {
    setSelectedDate((current) => {
      const next = new Date(current)
      if (view === 'month') next.setMonth(next.getMonth() + direction)
      else next.setDate(next.getDate() + (view === 'week' ? direction * 7 : direction))
      return next
    })
  }

  const saveEvent = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const allDay = form.get('allDay') === 'on'
    const startTime = String(form.get('startTime') || '')
    const endTime = String(form.get('endTime') || '')
    if (!allDay && startTime && endTime && endTime <= startTime) {
      setFeedback({kind:'error',text:'The end time must be later than the start time.'})
      return
    }
    const payload = {
      title: String(form.get('title') ?? ''), date: String(form.get('date') ?? ''),
      startTime, endTime,
      allDay, workspace: String(form.get('workspace') || 'Personal'), type: 'event' as const,
    }
    setFeedback(null)
    if (dialogEvent && dialogEvent !== 'new') mutations.update.mutate({ id: dialogEvent.id, patch: payload }, { onSuccess: () => { setDialogEvent(null); setFeedback({kind:'success',text:'Event updated.'}) } })
    else mutations.create.mutate(payload, { onSuccess: () => { setDialogEvent(null); setFeedback({kind:'success',text:'Event created.'}) } })
  }

  const mutationError = mutations.create.error ?? mutations.update.error ?? mutations.remove.error

  const todayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`

  return <div className="calendar-page">
    <header className="calendar-heading"><div><p className="eyebrow">Productivity</p><h1>Calendar</h1></div>{canCreateCalendar ? <button className="primary-button" onClick={() => openNewEvent()}><Plus size={18} />Add event</button> : null}</header>
    {feedback ? <p className={`calendar-feedback ${feedback.kind}`} role={feedback.kind === 'error' ? 'alert' : 'status'}>{feedback.text}<button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss message">×</button></p> : null}
    {mutationError ? <p className="calendar-feedback error" role="alert">{mutationError instanceof Error ? mutationError.message : 'Could not save this event.'}<button type="button" onClick={() => { mutations.create.reset(); mutations.update.reset(); mutations.remove.reset() }} aria-label="Dismiss error">×</button></p> : null}

    <section className="calendar-toolbar"><div className="calendar-nav"><button onClick={() => navigateDate(-1)} aria-label="Previous"><ChevronLeft size={17} /></button><strong>{monthLabel}</strong><button onClick={() => navigateDate(1)} aria-label="Next"><ChevronRight size={17} /></button></div><select value={activeWorkspace} onChange={(event) => setWorkspace(event.target.value)} aria-label="Workspace"><option>All workspaces</option>{workspaces.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select><div className="calendar-view-switcher">{(['month','week','day','agenda'] as ViewMode[]).map((mode) => <button key={mode} className={view === mode ? 'active' : ''} onClick={() => setView(mode)}>{mode}</button>)}</div></section>

    {isLoading ? <div className="calendar-loading"><span /><span /><span /></div> : isError ? <div className="calendar-error"><strong>Couldn’t load the calendar</strong><button className="text-button" onClick={() => refetch()}>Retry</button></div> : view === 'month' ? <MonthView date={selectedDate} events={data} todayKey={todayKey} onEvent={openCalendarItem} /> : view === 'agenda' ? <AgendaView events={data} onEvent={openCalendarItem} /> : <TimeView date={selectedDate} view={view} events={data} todayKey={todayKey} onEvent={openCalendarItem} onSlot={openNewEvent} canCreate={canCreateCalendar} />}

    {dialogEvent && canEditDialog ? <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setDialogEvent(null)}><form className="task-dialog calendar-dialog" onSubmit={saveEvent}><header><div><p className="eyebrow">{dialogEvent === 'new' ? 'Schedule' : 'Manage event'}</p><h2>{dialogEvent === 'new' ? 'Add event' : 'Edit event'}</h2></div><button type="button" onClick={() => setDialogEvent(null)}>×</button></header><div className="task-form-grid"><label className="field"><span>Event title</span><input name="title" required defaultValue={dialogEvent === 'new' ? '' : dialogEvent.title} /></label><label className="field"><span>Date</span><input name="date" type="date" required defaultValue={dialogEvent === 'new' ? eventDefaults?.date ?? todayKey(selectedDate) : dialogEvent.date} /></label><label className="field"><span>Starts</span><input name="startTime" type="time" defaultValue={dialogEvent === 'new' ? eventDefaults?.time ?? '' : dialogEvent.startTime} /></label><label className="field"><span>Ends</span><input name="endTime" type="time" defaultValue={dialogEvent === 'new' ? '' : dialogEvent.endTime} /></label><label className="field"><span>Workspace</span><select name="workspace" defaultValue={dialogEvent === 'new' ? createWorkspace : dialogEvent.workspace}>{workspaces.filter((item) => roleInWorkspace(item.name) !== 'Viewer').map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select></label><label className="starred-field"><input name="allDay" type="checkbox" defaultChecked={dialogEvent === 'new' ? false : dialogEvent.allDay} />All-day event</label></div>{mutationError ? <p className="task-error" role="alert">{mutationError instanceof Error ? mutationError.message : 'Could not save this event.'}</p> : null}<footer>{dialogEvent !== 'new' ? <button type="button" className="delete-button" disabled={mutations.remove.isPending} onClick={() => mutations.remove.mutate(dialogEvent.id, { onSuccess: () => { setDialogEvent(null); setFeedback({kind:'success',text:'Event deleted.'}) } })}><Trash2 size={16} />{mutations.remove.isPending ? 'Deleting…' : 'Delete'}</button> : null}<button type="button" className="secondary-button" onClick={() => setDialogEvent(null)}>Cancel</button><button className="primary-button" disabled={mutations.create.isPending || mutations.update.isPending}>{mutations.create.isPending || mutations.update.isPending ? 'Saving...' : dialogEvent === 'new' ? 'Save event' : 'Save changes'}</button></footer></form></div> : null}
  </div>
}

function MonthView({ date, events, todayKey, onEvent }: { date: Date; events: CalendarEvent[]; todayKey: (date: Date) => string; onEvent: (event: CalendarEvent) => void }) {
  const [today] = useState(() => zonedDateKey(new Date(),getConfiguredTimezone()))
  const year = date.getFullYear(), month = date.getMonth()
  const first = new Date(year, month, 1)
  const startOffset = (first.getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells = useMemo(() => Array.from({ length: 42 }, (_, index) => index - startOffset + 1).map((day) => day > 0 && day <= daysInMonth ? new Date(year, month, day) : null), [year, month, daysInMonth, startOffset])
  return <div className="month-calendar"><div className="month-weekdays">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day) => <span key={day}>{day}</span>)}</div><div className="month-grid">{cells.map((day, index) => { const key = day ? todayKey(day) : ''; const dayEvents = events.filter((event) => event.date === key); return <div className={`month-cell ${day ? '' : 'muted'} ${key === today ? 'today' : ''}`} key={index}>{day ? <><span className="day-number">{day.getDate()}</span><div className="month-events">{dayEvents.slice(0,3).map((event) => <button key={event.id} className={`calendar-event ${event.type}`} onClick={() => onEvent(event)}>{event.startTime && !event.allDay ? `${event.startTime} ` : ''}{event.title}</button>)}</div></> : null}</div>})}</div></div>
}

function AgendaView({ events, onEvent }: { events: CalendarEvent[]; onEvent: (event: CalendarEvent) => void }) {
  const grouped = events.reduce<Record<string, CalendarEvent[]>>((result, event) => ({ ...result, [event.date]: [...(result[event.date] ?? []), event] }), {})
  return <div className="agenda-calendar">{Object.entries(grouped).length === 0 ? <div className="task-empty"><strong>No scheduled events</strong><p>Add an event to begin your agenda.</p></div> : Object.entries(grouped).sort(([a],[b]) => a.localeCompare(b)).map(([date, items]) => <section key={date}><header><strong>{new Date(`${date}T12:00:00`).toLocaleDateString([], { weekday:'long', month:'short', day:'numeric' })}</strong></header>{items.map((event) => <button className="agenda-calendar-item" key={event.id} onClick={() => onEvent(event)}><span>{event.allDay ? 'All day' : event.startTime}</span><div><strong>{event.title}</strong><small>{event.workspace}</small></div><i /></button>)}</section>)}</div>
}

function TimeView({ date, view, events, todayKey, onEvent, onSlot, canCreate }: { date: Date; view: 'week' | 'day'; events: CalendarEvent[]; todayKey: (date: Date) => string; onEvent: (event: CalendarEvent) => void; onSlot: (date:string,time:string)=>void; canCreate:boolean }) {
  const days = view === 'day' ? [date] : Array.from({ length: 7 }, (_, index) => { const first = new Date(date); const mondayOffset = (first.getDay()+6)%7; first.setDate(first.getDate()-mondayOffset+index); return first })
  const columns = `54px repeat(${days.length}, minmax(110px,1fr))`
  return <div className="time-calendar">
    <div className="time-header" style={{ gridTemplateColumns:columns }}><span />{days.map((day) => <strong key={todayKey(day)}>{day.toLocaleDateString([], { weekday:'short', day:'numeric' })}</strong>)}</div>
    <div className="time-grid" style={{ minWidth:`${54+days.length*110}px` }}>
      <div className="time-row all-day-row" style={{ gridTemplateColumns:columns }}><span>All day</span>{days.map((day) => { const key=todayKey(day); const matches=events.filter((event)=>event.date===key && event.allDay); return <div className="time-slot" key={key}>{matches.length ? matches.map((item)=><button key={item.id} className={`calendar-event ${item.type}`} onClick={() => onEvent(item)}>{item.title}</button>) : canCreate ? <button type="button" className="time-slot-create" aria-label={`Add all-day event on ${key}`} onClick={() => onSlot(key,'')} /> : null}</div>})}</div>
      {['09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00'].map((time) => <div className="time-row" key={time} style={{ gridTemplateColumns:columns }}><span>{time}</span>{days.map((day) => { const key=todayKey(day); const matches=events.filter((event)=>event.date===key && !event.allDay && event.startTime?.startsWith(time.slice(0,2))); return <div className="time-slot" key={key}>{canCreate ? <button type="button" className="time-slot-create" aria-label={`Add event ${key} at ${time}`} onClick={() => onSlot(key,time)} /> : null}{matches.map((item)=><button key={item.id} className={`calendar-event ${item.type}`} onClick={() => onEvent(item)}>{item.title}</button>)}</div>})}</div>)}
    </div>
  </div>
}
