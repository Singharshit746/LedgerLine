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
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }
  return date
}

function formatISODate(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, '0')
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function weekdayName(date: Date): string {
  return WEEKDAYS[date.getUTCDay()]
}

function addDays(date: Date, amount: number): Date {
  const next = new Date(date)
  next.setUTCDate(date.getUTCDate() + amount)
  return next
}

function thisWeekdayOnOrAfter(date: Date, weekday: number): Date {
  const delta = (weekday - date.getUTCDay() + 7) % 7
  return addDays(date, delta)
}

function nextWeekday(date: Date, weekday: number): Date {
  const upcoming = thisWeekdayOnOrAfter(date, weekday)
  return weekday >= date.getUTCDay() ? addDays(upcoming, 7) : upcoming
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
  const nextWednesday = nextWeekday(date, 3)
  const endOfMonth = endOfMeetingMonth(date)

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

function endOfMeetingMonth(date: Date): Date {
  const end = new Date(date)
  end.setUTCMonth(end.getUTCMonth() + 1, 0)
  return end
}

export function isIsoDate(value: unknown): boolean {
  return (
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && parseISODate(value) !== null
  )
}

export interface SpokenDeadline {
  date: string
  resolution: 'explicit' | 'relative'
}

const months =
  'January February March April May June July August September October November December'.split(' ')
const monthPattern = months
  .map((month) => month.slice(0, 3) + '(?:' + month.slice(3) + ')?')
  .join('|')
const monthFirst = new RegExp(
  '\\b(' + monthPattern + ')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4})\\b)?',
  'i',
)
const dayFirst = new RegExp(
  '\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(' + monthPattern + ')\\b(?:,?\\s+(\\d{4})\\b)?',
  'i',
)
const relativePattern = new RegExp('\\b(?:(next|this)\\s+)?(' + WEEKDAYS.join('|') + ')\\b', 'gi')

export function spokenDeadline(quote: string, meetingDate: string): SpokenDeadline | null {
  const meeting = parseISODate(meetingDate)
  const explicit = [...quote.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)].map(([date]) => date)
  const forward = monthFirst.exec(quote)
  const reverse = dayFirst.exec(quote)
  if (forward || reverse) {
    const [, month, day, year] = forward ?? [reverse?.[0], reverse?.[2], reverse?.[1], reverse?.[3]]
    const index = months.findIndex((entry) =>
      entry.toLowerCase().startsWith(month?.toLowerCase() ?? ''),
    )
    const actualYear = year ?? meeting?.getUTCFullYear()
    if (actualYear === undefined || index < 0) return null
    explicit.push(
      [
        String(actualYear).padStart(4, '0'),
        String(index + 1).padStart(2, '0'),
        day?.padStart(2, '0'),
      ].join('-'),
    )
  }
  if (explicit.length) {
    const [date] = explicit
    return isIsoDate(date) && explicit.every((candidate) => candidate === date)
      ? { date, resolution: 'explicit' }
      : null
  }
  if (!meeting) return null
  const relative: Date[] = []
  if (/\b(?:today|tonight)\b/i.test(quote)) relative.push(meeting)
  if (/\btomorrow\b/i.test(quote)) relative.push(addDays(meeting, 1))
  if (/\bend of (?:this |the )?month\b/i.test(quote)) relative.push(endOfMeetingMonth(meeting))
  for (const [, modifier, weekday] of quote.matchAll(relativePattern)) {
    const day = WEEKDAYS.findIndex((entry) => entry.toLowerCase() === weekday.toLowerCase())
    relative.push(
      modifier?.toLowerCase() === 'next'
        ? nextWeekday(meeting, day)
        : thisWeekdayOnOrAfter(meeting, day),
    )
  }
  const [date] = relative.map(formatISODate)
  return date && relative.every((candidate) => formatISODate(candidate) === date)
    ? { date, resolution: 'relative' }
    : null
}
