const DAY_MS = 86_400_000
const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1_000
const RETENTION_DAYS = 180
const MAX_RANGE_DAYS = 90

export type DateRange = { start: string; end: string }
export type DashboardPreset = "7" | "30" | "90"
export type DashboardRange = DashboardPreset | "custom"
export type DashboardFilter = { range: DashboardPreset } | { range: "custom"; dates: DateRange }
export type TrendBucket = DateRange & { count: number }

type Counts = {
  combinationCounts: number[]
  unmatched: number
  cytopenia: number
  durationKnown: number
  persistent: number
  abnormalCounts: [number, number, number, number]
}
type DashboardDay = Counts & { date: string; count: number }
type DashboardSource = { today: string; days: readonly DashboardDay[] }

// The UTC day grid represents calendar dates, not the actual instants of Beijing midnight.
const dateKey = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10)
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY_MS
const beijingDay = (now: Date) => Math.floor((now.getTime() + BEIJING_OFFSET_MS) / DAY_MS)

export function getBeijingDate(now = new Date()) {
  return dateKey(beijingDay(now))
}

export function millisecondsToNextBeijingDay(now: Date) {
  return (beijingDay(now) + 1) * DAY_MS - BEIJING_OFFSET_MS - now.getTime()
}

function dateRange(start: number, length: number): DateRange {
  return { start: dateKey(start), end: dateKey(start + length - 1) }
}

export function recentDashboardDates(today: string, length: number): DateRange {
  return dateRange(dayNumber(today) - length + 1, length)
}

function isDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return false
  const day = dayNumber(value)
  return Number.isInteger(day) && dateKey(day) === value
}

export function isValidDashboardRange(dates: DateRange, today: string) {
  return isDateKey(dates.start) && isDateKey(dates.end) && dates.start <= dates.end &&
    dates.end <= today && dayNumber(dates.end) - dayNumber(dates.start) < MAX_RANGE_DAYS
}

export function applyDashboardFilter(previous: DashboardFilter, range: DashboardRange, dates: DateRange, today: string): DashboardFilter {
  if (range !== "custom") return { range }
  return isValidDashboardRange(dates, today) ? { range, dates } : previous
}

const SCENARIO_WEIGHTS = [7, 5, 3, 5, 4, 6, 5, 4, 5, 10, 9, 37]
const WEEKDAY_VOLUME = [-9, 1, 3, 5, 4, 0, -7] // Sunday through Saturday
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)

// Apportion integer counts by weight without losing any to rounding.
function apportion(total: number, weights: readonly number[]) {
  const weightTotal = sum(weights)
  const counts = weights.map((weight) => Math.floor(total * weight / weightTotal))
  const order = weights.map((weight, index) => ({ index, remainder: total * weight % weightTotal }))
    .sort((a, b) => b.remainder - a.remainder)
  const unassigned = total - sum(counts)
  for (let i = 0; i < unassigned; i++) counts[order[i].index]++
  return counts
}

function syntheticDay(day: number): DashboardDay {
  // Seed by the calendar day so a date keeps the same counts as the window rolls forward.
  let seed = Math.imul(day, 0x9e3779b1)
  const random = (size: number) => {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0
    return Math.floor(seed / 0x100000000 * size)
  }
  const weekday = new Date(day * DAY_MS).getUTCDay()
  const matched = 42 + WEEKDAY_VOLUME[weekday] + Math.round(5 * Math.sin(day / 36)) + random(15) - 7
  const unmatched = Math.floor(random(11) / 5)
  const combinationCounts = apportion(matched, SCENARIO_WEIGHTS.map((weight) => weight + random(5) - 2))

  // Scenarios 1–9 are HGB-low, 10–11 have ANC and/or PLT low but not HGB, and 12 is normal.
  // Split the abnormal groups into mutually exclusive aggregate patterns, not individual reports.
  const hgbLow = sum(combinationCounts.slice(0, 9))
  const nonHgbLow = combinationCounts[9] + combinationCounts[10]
  const [, hgbAnc, hgbPlt, allThree] = apportion(hgbLow, [56, 17 + random(6), 14 + random(6), 8])
  const [ancOnly, pltOnly, ancPlt] = apportion(nonHgbLow, [39 + random(9), 34 + random(9), 18])
  const cytopenia = hgbLow + nonHgbLow
  const persistent = sum(combinationCounts.slice(0, 5)) + combinationCounts[9]
  const [knownNonPersistent] = apportion(cytopenia - persistent, [72 + random(9), 25])

  return {
    date: dateKey(day),
    count: matched + unmatched,
    combinationCounts,
    unmatched,
    cytopenia,
    durationKnown: persistent + knownNonPersistent,
    persistent,
    abnormalCounts: [hgbLow, hgbAnc + allThree + ancOnly + ancPlt, hgbPlt + allThree + pltOnly + ancPlt, hgbAnc + hgbPlt + allThree + ancPlt],
  }
}

export function createDashboardSource(today: string): DashboardSource {
  const firstDay = dayNumber(today) - RETENTION_DAYS + 1
  return { today, days: Array.from({ length: RETENTION_DAYS }, (_, index) => syntheticDay(firstDay + index)) }
}

function bucketLengths(range: DashboardRange, length: number): number[] {
  if (range === "7") return Array(7).fill(1)
  if (range === "30") return Array(6).fill(5)
  if (range === "90") return [6, ...Array(12).fill(7)]
  const buckets = Math.min(length, 7)
  const base = Math.floor(length / buckets)
  const remainder = length % buckets
  return Array.from({ length: buckets }, (_, index) => base + (index < remainder ? 1 : 0))
}

function countDays(days: readonly DashboardDay[]) {
  return days.reduce((total, day) => total + day.count, 0)
}

export function summarizeDashboard(source: DashboardSource, filter: DashboardFilter) {
  const dates = filter.range === "custom" ? filter.dates : recentDashboardDates(source.today, Number(filter.range))
  const start = dayNumber(dates.start)
  const spanDays = dayNumber(dates.end) - start + 1
  const previousStart = start - spanDays
  const firstDay = dayNumber(source.today) - source.days.length + 1
  const getDays = (from: number, length: number) => {
    // Dates outside the retained source have no demo counts; never synthesize them on demand.
    const offset = from - firstDay
    return source.days.slice(Math.max(0, offset), Math.max(0, offset + length))
  }

  const totals: Counts = {
    combinationCounts: SCENARIO_WEIGHTS.map(() => 0), unmatched: 0, cytopenia: 0,
    durationKnown: 0, persistent: 0, abnormalCounts: [0, 0, 0, 0],
  }
  for (const day of getDays(start, spanDays)) {
    totals.unmatched += day.unmatched
    totals.cytopenia += day.cytopenia
    totals.durationKnown += day.durationKnown
    totals.persistent += day.persistent
    for (let i = 0; i < totals.combinationCounts.length; i++) totals.combinationCounts[i] += day.combinationCounts[i]
    for (let i = 0; i < totals.abnormalCounts.length; i++) totals.abnormalCounts[i] += day.abnormalCounts[i]
  }

  let cursor = start
  const trendBuckets: TrendBucket[] = bucketLengths(filter.range, spanDays).map((length) => {
    const bucket = { ...dateRange(cursor, length), count: countDays(getDays(cursor, length)) }
    cursor += length
    return bucket
  })
  const matchedCount = sum(totals.combinationCounts)
  const count = matchedCount + totals.unmatched
  const previousCount = countDays(getDays(previousStart, spanDays))
  const change = formatDashboardPercent(count - previousCount, previousCount)
  return {
    ...totals, dates, spanDays, previousDates: dateRange(previousStart, spanDays), trendBuckets,
    count, matchedCount, previousCount, unknownDuration: totals.cytopenia - totals.durationKnown,
    change: previousCount > 0 && count > previousCount ? `+${change}` : change,
  }
}

export function formatDashboardPercent(value: number, total: number) {
  if (total === 0) return "—"
  const rounded = Math.round(Math.abs(value) * 1_000 / total) / 10
  return `${value < 0 ? "-" : ""}${rounded.toFixed(1)}%`
}
