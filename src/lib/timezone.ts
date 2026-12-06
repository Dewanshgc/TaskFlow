export function getConfiguredTimezone() {
  return localStorage.getItem('taskflow-timezone') || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export function toZonedIso(localDateTime: string, timezone = getConfiguredTimezone()) {
  if (!localDateTime) return null
  const match = localDateTime.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/)
  if (!match) {
    const absolute = new Date(localDateTime)
    if (!Number.isNaN(absolute.getTime())) return absolute.toISOString()
    throw new Error('Enter a valid date and time')
  }
  const [,year,month,day,hour,minute] = match
  const target = Date.UTC(Number(year),Number(month)-1,Number(day),Number(hour),Number(minute))
  let guess = target
  const formatter = new Intl.DateTimeFormat('en-CA',{ timeZone:timezone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' })
  for (let attempt=0; attempt<4; attempt++) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(guess)).map((part) => [part.type,part.value]))
    const represented = Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day),Number(parts.hour),Number(parts.minute))
    const correction = target - represented
    guess += correction
    if (correction === 0) break
  }
  return new Date(guess).toISOString()
}

export function zonedDateKey(value: Date | string, timezone = getConfiguredTimezone()) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-CA',{ timeZone:timezone, year:'numeric', month:'2-digit', day:'2-digit' }).formatToParts(date)
  const fields = Object.fromEntries(parts.map((part) => [part.type,part.value]))
  return `${fields.year}-${fields.month}-${fields.day}`
}

export function zonedTimeKey(value: Date | string, timezone = getConfiguredTimezone()) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-GB',{ timeZone:timezone, hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(date)
  const fields = Object.fromEntries(parts.map((part) => [part.type,part.value]))
  return `${fields.hour}:${fields.minute}`
}

export function zonedDateTimeInput(value: Date | string, timezone = getConfiguredTimezone()) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${zonedDateKey(date,timezone)}T${zonedTimeKey(date,timezone)}`
}
