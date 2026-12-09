const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const

function parseISODate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  return date
}

function formatISODate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function weekdayName(date: Date): string {
  return WEEKDAYS[date.getDay()]
}

function addDays(date: Date, amount: number): Date {
  const next = new Date(date)
  next.setDate(date.getDate() + amount)
  return next
}

function thisWeekdayOnOrAfter(date: Date, weekday: number): Date {
  const delta = (weekday - date.getDay() + 7) % 7
  return addDays(date, delta)
}

function calendarHints(meetingDate: string): string {
  const date = parseISODate(meetingDate)
  if (!date) {
    return 'Meeting date could not be parsed. Leave relative deadlines as TBD unless the transcript gives a calendar date.'
  }

  const tomorrow = addDays(date, 1)
  const friday = thisWeekdayOnOrAfter(date, 5)
  const thursday = thisWeekdayOnOrAfter(date, 4)
  const saturday = thisWeekdayOnOrAfter(date, 6)
  const nextWednesdayDelta = (3 - date.getDay() + 7) % 7
  const nextWednesday = addDays(date, nextWednesdayDelta === 0 ? 7 : nextWednesdayDelta)
  const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0)

  return [
    `- Tomorrow: ${formatISODate(tomorrow)} (${weekdayName(tomorrow)})`,
    `- This Thursday: ${formatISODate(thursday)}`,
    `- This Friday: ${formatISODate(friday)}`,
    `- This Saturday: ${formatISODate(saturday)}`,
    `- Next Wednesday: ${formatISODate(nextWednesday)}`,
    `- End of this month: ${formatISODate(endOfMonth)}`,
  ].join('\n')
}

export function describeMeetingDate(meetingDate: string): { weekday: string; calendar: string } {
  const date = parseISODate(meetingDate)
  return {
    weekday: date ? weekdayName(date) : 'unknown weekday',
    calendar: calendarHints(meetingDate),
  }
}
