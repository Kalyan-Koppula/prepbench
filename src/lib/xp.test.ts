// Run with `bun test src/lib/xp.test.ts` (bun maps the vitest import to bun:test).
import { describe, expect, test } from 'vitest'
import { addDays, computeStreak, countsTowardGoal, levelFor, summarizeDays, xpFor, type ClientEvent, type XpHistory } from './xp'

const fresh: XpHistory = { solvedBefore: false, revealedBefore: false, solvedToday: false }
const ev = (e: Partial<ClientEvent> & Pick<ClientEvent, 'type'>): ClientEvent => ({ id: 'x', at: 0, day: '2026-11-18', itemKey: 'dsa:two-sum', ...e })

describe('xpFor: solve', () => {
  test('base XP by difficulty, default 15', () => {
    expect(xpFor(ev({ type: 'solve', difficulty: 'Easy' }), fresh)).toBe(10)
    expect(xpFor(ev({ type: 'solve', difficulty: 'Medium' }), fresh)).toBe(20)
    expect(xpFor(ev({ type: 'solve', difficulty: 'Hard' }), fresh)).toBe(35)
    expect(xpFor(ev({ type: 'solve' }), fresh)).toBe(15)
  })
  test('clean first solve gets +50%', () => {
    expect(xpFor(ev({ type: 'solve', difficulty: 'Medium', rating: 'clean' }), fresh)).toBe(30)
    expect(xpFor(ev({ type: 'solve', difficulty: 'Hard', rating: 'clean' }), fresh)).toBe(53)
    expect(xpFor(ev({ type: 'solve', difficulty: 'Medium', rating: 'struggled' }), fresh)).toBe(20)
  })
  test('revealed before the first solve halves', () => {
    const h = { ...fresh, revealedBefore: true }
    expect(xpFor(ev({ type: 'solve', difficulty: 'Medium' }), h)).toBe(10)
    expect(xpFor(ev({ type: 'solve', difficulty: 'Hard' }), h)).toBe(18)
    expect(xpFor(ev({ type: 'solve', difficulty: 'Medium', rating: 'clean' }), h)).toBe(15)
  })
  test('re-solving earns nothing', () => {
    expect(xpFor(ev({ type: 'solve', difficulty: 'Hard' }), { ...fresh, solvedBefore: true })).toBe(0)
    expect(xpFor(ev({ type: 'solve', difficulty: 'Hard' }), { ...fresh, solvedBefore: true, solvedToday: true })).toBe(0)
  })
  test('never twice the same day, even without a prior solve on record', () => {
    expect(xpFor(ev({ type: 'solve', difficulty: 'Easy' }), { ...fresh, solvedToday: true })).toBe(0)
  })
})

describe('xpFor: review', () => {
  const solved = { ...fresh, solvedBefore: true }
  test('on time: 10 plus difficulty bonus', () => {
    expect(xpFor(ev({ type: 'review', onTime: true, difficulty: 'Easy' }), solved)).toBe(10)
    expect(xpFor(ev({ type: 'review', onTime: true, difficulty: 'Medium' }), solved)).toBe(15)
    expect(xpFor(ev({ type: 'review', onTime: true, difficulty: 'Hard' }), solved)).toBe(20)
    expect(xpFor(ev({ type: 'review', onTime: true }), solved)).toBe(10)
  })
  test('late: 5 regardless of difficulty', () => {
    expect(xpFor(ev({ type: 'review', onTime: false, difficulty: 'Hard' }), solved)).toBe(5)
    expect(xpFor(ev({ type: 'review', difficulty: 'Hard' }), solved)).toBe(5)
  })
  test('needed help halves', () => {
    expect(xpFor(ev({ type: 'review', onTime: true, difficulty: 'Hard', rating: 'help' }), solved)).toBe(10)
    expect(xpFor(ev({ type: 'review', onTime: true, difficulty: 'Medium', rating: 'help' }), solved)).toBe(8)
    expect(xpFor(ev({ type: 'review', onTime: false, rating: 'help' }), solved)).toBe(3)
  })
  test('a second solve/review of the item the same day earns nothing', () => {
    expect(xpFor(ev({ type: 'review', onTime: true, difficulty: 'Hard' }), { ...solved, solvedToday: true })).toBe(0)
  })
})

describe('xpFor: other types', () => {
  test('reveal is 0', () => {
    expect(xpFor(ev({ type: 'reveal' }), fresh)).toBe(0)
  })
  test('cards: 1 per card, capped at 40', () => {
    expect(xpFor(ev({ type: 'cards', count: 12 }), fresh)).toBe(12)
    expect(xpFor(ev({ type: 'cards', count: 100 }), fresh)).toBe(40)
    expect(xpFor(ev({ type: 'cards' }), fresh)).toBe(0)
    expect(xpFor(ev({ type: 'cards', count: -5 }), fresh)).toBe(0)
  })
  test('mock: 50 + half the score', () => {
    expect(xpFor(ev({ type: 'mock', score: 0 }), fresh)).toBe(50)
    expect(xpFor(ev({ type: 'mock', score: 85 }), fresh)).toBe(93)
    expect(xpFor(ev({ type: 'mock', score: 100 }), fresh)).toBe(100)
    expect(xpFor(ev({ type: 'mock', score: 500 }), fresh)).toBe(100)
  })
  test('read: 5 the first time only', () => {
    expect(xpFor(ev({ type: 'read', itemKey: 'article:x' }), fresh)).toBe(5)
    expect(xpFor(ev({ type: 'read', itemKey: 'article:x' }), { ...fresh, readBefore: true })).toBe(0)
  })
})

describe('countsTowardGoal', () => {
  test('per type', () => {
    expect(countsTowardGoal(ev({ type: 'solve' }))).toBe(1)
    expect(countsTowardGoal(ev({ type: 'review', onTime: true }))).toBe(1)
    expect(countsTowardGoal(ev({ type: 'review', onTime: false }))).toBe(1)
    expect(countsTowardGoal(ev({ type: 'cards', count: 9 }))).toBe(0)
    expect(countsTowardGoal(ev({ type: 'cards', count: 10 }))).toBe(1)
    expect(countsTowardGoal(ev({ type: 'mock', score: 10 }))).toBe(1)
    expect(countsTowardGoal(ev({ type: 'read' }))).toBe(0)
    expect(countsTowardGoal(ev({ type: 'reveal' }))).toBe(0)
  })
})

describe('summarizeDays', () => {
  test('sums XP and dedupes the same item within a day', () => {
    const out = summarizeDays([
      { day: '2026-11-17', type: 'solve', itemKey: 'dsa:a', xp: 20 },
      { day: '2026-11-17', type: 'review', itemKey: 'dsa:a', xp: 0 },
      { day: '2026-11-17', type: 'solve', itemKey: 'dsa:b', xp: 10 },
      { day: '2026-11-17', type: 'cards', itemKey: 'deck:x', count: 15, xp: 15 },
      { day: '2026-11-17', type: 'read', itemKey: 'article:y', xp: 5 },
      { day: '2026-11-18', type: 'review', itemKey: 'dsa:a', xp: 15 },
    ])
    expect(out).toEqual({ '2026-11-17': { xp: 50, items: 3 }, '2026-11-18': { xp: 15, items: 1 } })
  })
})

describe('levelFor', () => {
  test('thresholds', () => {
    expect(levelFor(0)).toEqual({ level: 1, current: 0, next: 50 })
    expect(levelFor(49)).toEqual({ level: 1, current: 0, next: 50 })
    expect(levelFor(50)).toEqual({ level: 2, current: 50, next: 200 })
    expect(levelFor(199)).toEqual({ level: 2, current: 50, next: 200 })
    expect(levelFor(200)).toEqual({ level: 3, current: 200, next: 450 })
    expect(levelFor(5000)).toEqual({ level: 11, current: 5000, next: 6050 })
    expect(levelFor(-10)).toEqual({ level: 1, current: 0, next: 50 })
  })
})

describe('addDays', () => {
  test('crosses months, years and leap days', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })
})

describe('computeStreak', () => {
  const today = '2026-11-18'
  // Build `n` days ending at `last` (inclusive), each meeting a goal of 3.
  const run = (last: string, n: number, items = 3) => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(last, -i), { items }]))

  test('empty data', () => {
    expect(computeStreak({}, 3, today)).toEqual({ current: 0, best: 0, freezes: 0, frozenDays: [], todayMet: false })
  })
  test('today unmet does not break a streak ending yesterday', () => {
    const days = { ...run('2026-11-17', 4), [today]: { items: 2 } }
    expect(computeStreak(days, 3, today)).toEqual({ current: 4, best: 4, freezes: 0, frozenDays: [], todayMet: false })
  })
  test('today met extends the streak', () => {
    expect(computeStreak(run(today, 5), 3, today)).toMatchObject({ current: 5, todayMet: true })
  })
  test('days below the goal do not count', () => {
    const days = run('2026-11-17', 4, 2)
    expect(computeStreak(days, 3, today).current).toBe(0)
    expect(computeStreak(days, 2, today).current).toBe(4)
  })
  test('one freeze per 7 days, at most 2 held', () => {
    expect(computeStreak(run('2026-11-17', 6), 3, today).freezes).toBe(0)
    expect(computeStreak(run('2026-11-17', 7), 3, today).freezes).toBe(1)
    expect(computeStreak(run('2026-11-17', 14), 3, today).freezes).toBe(2)
    expect(computeStreak(run('2026-11-17', 30), 3, today).freezes).toBe(2)
  })
  test('a single missed day is bridged by a freeze', () => {
    // 7 days through Nov 10, Nov 11 missed, then Nov 12-17.
    const days = { ...run('2026-11-10', 7), ...run('2026-11-17', 6) }
    expect(computeStreak(days, 3, today)).toEqual({ current: 13, best: 13, freezes: 0, frozenDays: ['2026-11-11'], todayMet: false })
  })
  test('yesterday missed is bridged while today is still open', () => {
    const days = run('2026-11-16', 7)
    expect(computeStreak(days, 3, today)).toMatchObject({ current: 7, freezes: 0, frozenDays: ['2026-11-17'] })
  })
  test('yesterday missed with no freeze breaks the streak', () => {
    const days = run('2026-11-16', 6)
    expect(computeStreak(days, 3, today)).toEqual({ current: 0, best: 6, freezes: 0, frozenDays: [], todayMet: false })
  })
  test('two consecutive missed days break it even with freezes', () => {
    const days = { ...run('2026-11-10', 14), ...run('2026-11-17', 5) }
    expect(computeStreak(days, 3, today)).toEqual({ current: 5, best: 14, freezes: 0, frozenDays: [], todayMet: false })
  })
  test('two missed days right before today break it', () => {
    const days = run('2026-11-15', 14)
    expect(computeStreak(days, 3, today)).toMatchObject({ current: 0, best: 14, freezes: 0 })
  })
  test('second miss spends the second freeze, a third miss with none left breaks', () => {
    // 14 days (2 freezes) through Oct 31, miss Nov 1, 2 days, miss Nov 4, 2 days, miss Nov 7, rest.
    const days = { ...run('2026-10-31', 14), ...run('2026-11-03', 2), ...run('2026-11-06', 2), ...run('2026-11-17', 10) }
    expect(computeStreak(days, 3, today)).toEqual({ current: 10, best: 18, freezes: 1, frozenDays: [], todayMet: false })
  })
  test('freezes earned after a break start from zero', () => {
    // 7 days, two misses (break), then 3 days, a miss: no freeze held, so it breaks.
    const days = { ...run('2026-11-07', 7), ...run('2026-11-12', 3), ...run('2026-11-17', 4) }
    expect(computeStreak(days, 3, today)).toMatchObject({ current: 4, best: 7, freezes: 0, frozenDays: [] })
  })
  test('frozen day shows up and today met', () => {
    const days = { ...run('2026-11-16', 7), [today]: { items: 5 } }
    expect(computeStreak(days, 3, today)).toEqual({ current: 8, best: 8, freezes: 0, frozenDays: ['2026-11-17'], todayMet: true })
  })
})
