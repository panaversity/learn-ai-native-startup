const MS_PER_DAY = 24 * 60 * 60 * 1000

function toUtcDay(dateString) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString)
  if (!match) {
    throw new TypeError(`Expected a date in YYYY-MM-DD format, got: ${dateString}`)
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const utc = new Date(Date.UTC(year, month - 1, day))
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    throw new RangeError(`Not a real calendar date: ${dateString}`)
  }
  return utc.getTime()
}

export function daysOverdue(dueDate, today) {
  const diffDays = Math.round((toUtcDay(today) - toUtcDay(dueDate)) / MS_PER_DAY)
  return diffDays > 0 ? diffDays : 0
}
