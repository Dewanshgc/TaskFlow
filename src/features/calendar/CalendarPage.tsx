import { useMemo, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useCalendar, useCalendarMutations } from './hooks/useCalendar'
import type { CalendarEvent } from './services/calendarService'

type ViewMode = 'month' | 'week' | 'day' | 'agenda'

export function CalendarPage() {
  const [selectedDate, setSelectedDate] = useState(new Date(2026, 11, 5))
  const [view, setView] = useState<ViewMode>('month')
  const [workspace, setWorkspace] = useState('All workspaces')
  const [dialogEvent, setDialogEvent] = useState<CalendarEvent | null | 'new'>(null)
  const monthKey = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-01`
  const { data = [], isLoading, isError, refetch } = useCalendar(monthKey, workspace)
  const mutations = useCalendarMutations()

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
    const payload = {
      title: String(form.get('title') ?? ''), date: String(form.get('date') ?? ''),
      startTime: String(form.get('startTime') || ''), endTime: String(form.get('endTime') || ''),
      allDay: form.get('allDay') === 'on', workspace: String(form.get('workspace') || 'Personal'), type: 'event' as const,
    }
    if (dialogEvent && dialogEvent !== 'new') mutations.update.mutate({ id: dialogEvent.id, patch: payload }, { onSuccess: () => setDialogEvent(null) })
    else mutations.create.mutate(payload, { onSuccess: () => setDialogEvent(null) })
  }

  const todayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`

  return <div className="calendar-page">
    <header className="calendar-heading"><div><p className="eyebrow">Productivity</p><h1>Calendar</h1></div><button className="primary-button" onClick={() => setDialogEvent('new')}><Plus size={18} />Add event</button></header>

    <section className="calendar-toolbar"><div className="calendar-nav"><button onClick={() => navigateDate(-1)} aria-label="Previous"><ChevronLeft size={17} /></button><strong>{monthLabel}</strong><button onClick={() => navigateDate(1)} aria-label="Next"><ChevronRight size={17} /></button></div><select value={workspace} onChange={(event) => setWorkspace(event.target.value)} aria-label="Workspace"><option>All workspaces</option><option>Personal</option><option>Design</option><option>Product</option></select><div className="calendar-view-switcher">{(['month','week','day','agenda'] as ViewMode[]).map((mode) => <button key={mode} className={view === mode ? 'active' : ''} onClick={() => setView(mode)}>{mode}</button>)}</div></section>

    {isLoading ? <div className="calendar-loading"><span /><span /><span /></div> : isError ? <div className="calendar-error"><strong>Couldn’t load the calendar</strong><button className="text-button" onClick={() => refetch()}>Retry</button></div> : view === 'month' ? <MonthView date={selectedDate} events={data} todayKey={todayKey} onEvent={(event) => setDialogEvent(event)} /> : view === 'agenda' ? <AgendaView events={data} onEvent={(event) => setDialogEvent(event)} /> : <TimeView date={selectedDate} view={view} events={data} todayKey={todayKey} onEvent={(event) => setDialogEvent(event)} />}

    {dialogEvent ? <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setDialogEvent(null)}><form className="task-dialog calendar-dialog" onSubmit={saveEvent}><header><div><p className="eyebrow">{dialogEvent === 'new' ? 'Schedule' : 'Manage event'}</p><h2>{dialogEvent === 'new' ? 'Add event' : 'Edit event'}</h2></div><button type="button" onClick={() => setDialogEvent(null)}>×</button></header><div className="task-form-grid"><label className="field"><span>Event title</span><input name="title" required defaultValue={dialogEvent === 'new' ? '' : dialogEvent.title} /></label><label className="field"><span>Date</span><input name="date" type="date" required defaultValue={dialogEvent === 'new' ? todayKey(selectedDate) : dialogEvent.date} /></label><label className="field"><span>Starts</span><input name="startTime" type="time" defaultValue={dialogEvent === 'new' ? '' : dialogEvent.startTime} /></label><label className="field"><span>Ends</span><input name="endTime" type="time" defaultValue={dialogEvent === 'new' ? '' : dialogEvent.endTime} /></label><label className="field"><span>Workspace</span><select name="workspace" defaultValue={dialogEvent === 'new' ? 'Personal' : dialogEvent.workspace}><option>Personal</option><option>Design</option><option>Product</option></select></label><label className="starred-field"><input name="allDay" type="checkbox" defaultChecked={dialogEvent === 'new' ? false : dialogEvent.allDay} />All-day event</label></div><footer>{dialogEvent !== 'new' ? <button type="button" className="delete-button" onClick={() => mutations.remove.mutate(dialogEvent.id, { onSuccess: () => setDialogEvent(null) })}><Trash2 size={16} />Delete</button> : null}<button type="button" className="secondary-button" onClick={() => setDialogEvent(null)}>Cancel</button><button className="primary-button" disabled={mutations.create.isPending || mutations.update.isPending}>{mutations.create.isPending || mutations.update.isPending ? 'Saving...' : 'Save event'}</button></footer></form></div> : null}
  </div>
}

function MonthView({ date, events, todayKey, onEvent }: { date: Date; events: CalendarEvent[]; todayKey: (date: Date) => string; onEvent: (event: CalendarEvent) => void }) {
  const year = date.getFullYear(), month = date.getMonth()
  const first = new Date(year, month, 1)
  const startOffset = (first.getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells = useMemo(() => Array.from({ length: 42 }, (_, index) => index - startOffset + 1).map((day) => day > 0 && day <= daysInMonth ? new Date(year, month, day) : null), [year, month, daysInMonth, startOffset])
  return <div className="month-calendar"><div className="month-weekdays">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day) => <span key={day}>{day}</span>)}</div><div className="month-grid">{cells.map((day, index) => { const key = day ? todayKey(day) : ''; const dayEvents = events.filter((event) => event.date === key); return <div className={`month-cell ${day ? '' : 'muted'} ${key === '2026-12-05' ? 'today' : ''}`} key={index}>{day ? <><span className="day-number">{day.getDate()}</span><div className="month-events">{dayEvents.slice(0,3).map((event) => <button key={event.id} className={`calendar-event ${event.type}`} onClick={() => onEvent(event)}>{event.startTime && !event.allDay ? `${event.startTime} ` : ''}{event.title}</button>)}</div></> : null}</div>})}</div></div>
}

function AgendaView({ events, onEvent }: { events: CalendarEvent[]; onEvent: (event: CalendarEvent) => void }) {
  const grouped = events.reduce<Record<string, CalendarEvent[]>>((result, event) => ({ ...result, [event.date]: [...(result[event.date] ?? []), event] }), {})
  return <div className="agenda-calendar">{Object.entries(grouped).length === 0 ? <div className="task-empty"><strong>No scheduled events</strong><p>Add an event to begin your agenda.</p></div> : Object.entries(grouped).sort(([a],[b]) => a.localeCompare(b)).map(([date, items]) => <section key={date}><header><strong>{new Date(`${date}T12:00:00`).toLocaleDateString([], { weekday:'long', month:'short', day:'numeric' })}</strong></header>{items.map((event) => <button className="agenda-calendar-item" key={event.id} onClick={() => onEvent(event)}><span>{event.allDay ? 'All day' : event.startTime}</span><div><strong>{event.title}</strong><small>{event.workspace}</small></div><i /></button>)}</section>)}</div>
}

function TimeView({ date, view, events, todayKey, onEvent }: { date: Date; view: 'week' | 'day'; events: CalendarEvent[]; todayKey: (date: Date) => string; onEvent: (event: CalendarEvent) => void }) {
  const days = view === 'day' ? [date] : Array.from({ length: 7 }, (_, index) => { const first = new Date(date); const mondayOffset = (first.getDay()+6)%7; first.setDate(first.getDate()-mondayOffset+index); return first })
  return <div className="time-calendar"><div className="time-header"><span />{days.map((day) => <strong key={todayKey(day)}>{day.toLocaleDateString([], { weekday:'short', day:'numeric' })}</strong>)}</div><div className="time-grid" style={{ gridTemplateColumns: `54px repeat(${days.length}, minmax(110px,1fr))` }}>{['09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00'].map((time) => <div className="time-row" key={time}><span>{time}</span>{days.map((day) => { const key=todayKey(day); const matches=events.filter((event)=>event.date===key && event.startTime?.startsWith(time.slice(0,2))); return <button className="time-slot" key={key} onClick={(event) => event.currentTarget.blur()}>{matches.map((item)=><button key={item.id} className={`calendar-event ${item.type}`} onClick={() => onEvent(item)}>{item.title}</button>)}</button>})}</div>)}</div></div>
}
