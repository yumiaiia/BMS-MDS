import assert from "node:assert/strict"
import test from "node:test"
import {
  applyDashboardFilter,
  createDashboardSource,
  formatDashboardPercent,
  getBeijingDate,
  isValidDashboardRange,
  millisecondsToNextBeijingDay,
  recentDashboardDates,
  summarizeDashboard,
} from "./dashboard-summary.ts"

const today = "2026-01-20"
const source = createDashboardSource(today)
const sum = (values) => values.reduce((total, value) => total + value, 0)
const datesIn = (start, end) => source.days.filter(({ date }) => start <= date && date <= end)
const shift = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
const oneDay = (date) => ({ range: "custom", dates: { start: date, end: date } })

function assertBuckets(summary, lengths) {
  assert.equal(summary.trendBuckets.length, lengths.length)
  let next = summary.dates.start
  for (const [index, bucket] of summary.trendBuckets.entries()) {
    assert.equal(bucket.start, next)
    assert.equal(bucket.end, shift(bucket.start, lengths[index] - 1))
    assert.equal(bucket.count, sum(datesIn(bucket.start, bucket.end).map((day) => day.count)))
    next = shift(bucket.end, 1)
  }
  assert.equal(next, shift(summary.dates.end, 1))
  assert.equal(sum(summary.trendBuckets.map((bucket) => bucket.count)), summary.count)
}

test("Beijing date rolls over at 16:00 UTC, independent of local time zone", () => {
  const before = new Date("2028-02-29T15:59:59.999Z")
  const after = new Date("2028-02-29T16:00:00.000Z")
  assert.equal(getBeijingDate(before), "2028-02-29")
  assert.equal(getBeijingDate(after), "2028-03-01")
  assert.equal(millisecondsToNextBeijingDay(before), 1)
  assert.equal(millisecondsToNextBeijingDay(after), 86_400_000)
  assert.deepEqual(recentDashboardDates(getBeijingDate(after), 7), { start: "2028-02-24", end: "2028-03-01" })
})

test("180 daily rows are stable, with consistent integer scenario, duration and indicator counts", () => {
  assert.equal(source.days.length, 180)
  assert.deepEqual(createDashboardSource(shift(today, 1)).days.slice(0, 179), source.days.slice(1))
  source.days.forEach((day, index) => {
    const { combinationCounts: scenes, abnormalCounts: [hgb, anc, plt, multi] } = day
    assert.equal(day.date, shift(today, index - 179))
    assert.equal(scenes.length, 12)
    for (const count of [day.count, day.cytopenia, day.unmatched, day.durationKnown, day.persistent, ...scenes, hgb, anc, plt, multi]) {
      assert.ok(Number.isInteger(count) && count >= 0)
    }
    assert.equal(day.count, sum(scenes) + day.unmatched)
    assert.equal(day.cytopenia, sum(scenes.slice(0, 11)))
    assert.equal(day.persistent, sum(scenes.slice(0, 5)) + scenes[9])
    assert.ok(day.persistent <= day.durationKnown && day.durationKnown <= day.cytopenia)
    assert.equal(hgb, sum(scenes.slice(0, 9)))
    assert.ok([hgb, anc, plt, multi].every((value) => value <= day.cytopenia))
    assert.ok(hgb + anc + plt >= day.cytopenia + multi)
    assert.ok(hgb + anc + plt <= day.cytopenia + 2 * multi)
  })
})

test("presets share the same source and compare adjacent equal-length periods", () => {
  for (const [range, lengths] of [["7", Array(7).fill(1)], ["30", Array(6).fill(5)], ["90", [6, ...Array(12).fill(7)]]]) {
    const data = summarizeDashboard(source, { range })
    const length = Number(range)
    assert.deepEqual(data.dates, { start: shift(today, 1 - length), end: today })
    assert.deepEqual(data.previousDates, { start: shift(today, 1 - 2 * length), end: shift(today, -length) })
    const current = source.days.slice(-length)
    const previous = source.days.slice(-2 * length, -length)
    assert.equal(data.count, sum(current.map((day) => day.count)))
    assert.equal(data.count, data.matchedCount + data.unmatched)
    assert.equal(data.matchedCount, sum(data.combinationCounts))
    assert.deepEqual(data.combinationCounts, Array.from({ length: 12 }, (_, i) => sum(current.map((day) => day.combinationCounts[i]))))
    assert.deepEqual(data.abnormalCounts, Array.from({ length: 4 }, (_, i) => sum(current.map((day) => day.abnormalCounts[i]))))
    for (const field of ["cytopenia", "durationKnown", "persistent", "unmatched"]) {
      assert.equal(data[field], sum(current.map((day) => day[field])))
    }
    assert.equal(data.unknownDuration, data.cytopenia - data.durationKnown)
    assert.equal(data.previousCount, sum(previous.map((day) => day.count)))
    const delta = data.count - data.previousCount
    assert.equal(data.change, `${delta > 0 ? "+" : ""}${(delta * 100 / data.previousCount).toFixed(1)}%`)
    assertBuckets(data, lengths)
  }
})

test("custom ranges reuse all metrics but divide buckets using the custom rule", () => {
  const { trendBuckets: presetBuckets, ...preset } = summarizeDashboard(source, { range: "30" })
  const { trendBuckets: customBuckets, ...custom } = summarizeDashboard(source, { range: "custom", dates: preset.dates })
  assert.deepEqual(custom, preset)
  assertBuckets({ ...custom, trendBuckets: customBuckets }, [5, 5, 4, 4, 4, 4, 4])
  assert.notDeepEqual(customBuckets, presetBuckets)
  const tenDayRange = { range: "custom", dates: { start: shift(today, -14), end: shift(today, -5) } }
  assertBuckets(summarizeDashboard(source, tenDayRange), [2, 2, 2, 1, 1, 1, 1])
  assertBuckets(summarizeDashboard(source, oneDay(today)), [1])
})

test("invalid drafts preserve the complete last applied preset or custom result", () => {
  const preset = { range: "90" }
  assert.equal(applyDashboardFilter(preset, "custom", { start: "", end: today }, today), preset)
  const validDates = { start: shift(today, -89), end: today }
  const applied = applyDashboardFilter(preset, "custom", validDates, today)
  assert.deepEqual(applied, { range: "custom", dates: validDates })
  for (const dates of [
    { start: today, end: "" },
    { start: today, end: shift(today, -1) },
    { start: today, end: shift(today, 1) },
    { start: shift(today, -90), end: today },
    { start: "2025-11-01", end: "2025-11-31" },
    { start: "2026-1-20", end: today },
  ]) {
    assert.equal(isValidDashboardRange(dates, today), false)
    assert.equal(applyDashboardFilter(applied, "custom", dates, today), applied)
  }
  assert.deepEqual(applyDashboardFilter(applied, "7", validDates, today), { range: "7" })
})

test("out-of-retention dates stay empty; zero denominators and signed rounding are handled", () => {
  const first = source.days[0].date
  const oldest = summarizeDashboard(source, oneDay(first))
  assert.equal(oldest.count, source.days[0].count)
  assert.equal(oldest.previousCount, 0)
  assert.equal(oldest.change, "—")
  const empty = summarizeDashboard(source, oneDay(shift(first, -1)))
  assert.equal(empty.count, 0)
  assert.equal(empty.change, "—")
  assertBuckets(empty, [1])

  const zeroDay = {
    date: today, count: 0, combinationCounts: Array(12).fill(0), unmatched: 0,
    cytopenia: 0, durationKnown: 0, persistent: 0, abnormalCounts: [0, 0, 0, 0],
  }
  const zeroCurrent = summarizeDashboard({ today, days: [source.days.at(-2), zeroDay] }, oneDay(today))
  assert.ok(zeroCurrent.previousCount > 0)
  assert.equal(zeroCurrent.change, "-100.0%")
  assert.equal(formatDashboardPercent(0, 0), "—")
  assert.equal(formatDashboardPercent(0, 7), "0.0%")
  assert.equal(formatDashboardPercent(23, 2000), "1.2%")
  assert.equal(formatDashboardPercent(-23, 2000), "-1.2%")
})
