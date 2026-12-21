import type { Day } from './types'

export const dayOf = (d: Date | string | number): Day => new Date(d).toISOString().slice(0, 10)

export function addDays(day: Day, n: number): Day {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return dayOf(d)
}

/** Days from `a` to `b`, both included; empty when `a` is after `b`. */
export function daysBetween(a: Day, b: Day): Day[] {
  const out: Day[] = []
  for (let d = a; d <= b; d = addDays(d, 1)) out.push(d)
  return out
}
