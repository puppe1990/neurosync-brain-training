import test from 'node:test'
import assert from 'node:assert/strict'
import type { PuzzleResult, TrainingSession } from '../types'
import { buildChartPoints } from './pbsChartSeries'

function makeResult(overrides: Partial<PuzzleResult> = {}): PuzzleResult {
  return {
    puzzleId: 'math-rush',
    category: 'Agilidade Mental',
    categories: ['Agilidade Mental'],
    difficulty: 'ADAPTIVE',
    adaptiveLevelStart: 5,
    adaptiveLevelEnd: 6,
    score: 1500,
    sessionPbs: 600,
    pbsDelta: 10,
    gamePbsDelta: 10,
    timeSpent: 60000,
    accuracy: 0.9,
    timestamp: '2026-12-28T10:00:00.000Z',
    ...overrides,
  }
}

function makeSession(
  id: string,
  timestamp: string,
  overallPbsAfter: number,
  results: PuzzleResult[] = [makeResult()],
): TrainingSession {
  return { id, timestamp, results, overallPbsAfter }
}

const NOW = new Date(2026, 11, 28, 12, 0, 0).getTime()

test('buildChartPoints aggregates the overall series by session', () => {
  const sessions = [
    makeSession('s1', '2026-12-27T10:00:00', 610, [makeResult({ sessionPbs: 600, accuracy: 0.9 })]),
    makeSession('s2', '2026-12-28T11:30:00', 640, [makeResult({ sessionPbs: 650, accuracy: 0.8 })]),
  ]
  const points = buildChartPoints({
    sessions,
    metric: 'OVERALL',
    granularity: 'SESSION',
    range: 'ALL',
    nowMs: NOW,
  })
  assert.equal(points.length, 2)
  assert.equal(points[0].label, '#1')
  assert.equal(points[0].pbs, 610)
  assert.equal(points[0].delta, null)
  assert.equal(points[1].pbs, 640)
  assert.equal(points[1].delta, 30)
  assert.equal(points[1].matchesCount, 1)
  assert.match(points[1].fullDateLabel, /28\/12 às \d{2}:\d{2}/)
})

test('buildChartPoints aggregates daily sessions with closing PBS, best match and average accuracy', () => {
  const morning = makeSession('s1', new Date(2026, 11, 27, 9, 0, 0).toISOString(), 600, [
    makeResult({ sessionPbs: 580, accuracy: 0.8 }),
  ])
  const evening = makeSession('s2', new Date(2026, 11, 27, 20, 0, 0).toISOString(), 620, [
    makeResult({ sessionPbs: 660, accuracy: 1 }),
  ])
  const nextDay = makeSession('s3', new Date(2026, 11, 28, 9, 0, 0).toISOString(), 650, [
    makeResult({ sessionPbs: 640, accuracy: 0.9 }),
  ])
  const points = buildChartPoints({
    sessions: [evening, nextDay, morning],
    metric: 'OVERALL',
    granularity: 'DAY',
    range: 'ALL',
    nowMs: NOW,
  })
  assert.equal(points.length, 2)
  assert.deepEqual(
    {
      label: points[0].label,
      fullDateLabel: points[0].fullDateLabel,
      pbs: points[0].pbs,
      sessionPbs: points[0].sessionPbs,
      accuracy: points[0].accuracy,
      matchesCount: points[0].matchesCount,
    },
    {
      label: '27/12',
      fullDateLabel: '27/12/2026',
      pbs: 620,
      sessionPbs: 660,
      accuracy: 0.9,
      matchesCount: 2,
    },
  )
  assert.equal(points[1].delta, 30)
})

test('buildChartPoints recomputes the game series with updateGameRating only for that game', () => {
  const sessions = [
    makeSession('s1', '2026-12-27T10:00:00', 600, [
      makeResult({ puzzleId: 'math-rush', sessionPbs: 600, adaptiveLevelEnd: 5 }),
    ]),
    makeSession('s2', '2026-12-27T11:00:00', 610, [
      makeResult({ puzzleId: 'grid-memory', sessionPbs: 700, adaptiveLevelEnd: 6 }),
    ]),
    makeSession('s3', '2026-12-28T10:00:00', 630, [
      makeResult({ puzzleId: 'math-rush', sessionPbs: 680, adaptiveLevelEnd: 7 }),
    ]),
  ]
  const points = buildChartPoints({
    sessions,
    metric: 'math-rush',
    granularity: 'SESSION',
    range: 'ALL',
    nowMs: NOW,
  })
  assert.equal(points.length, 2)
  assert.equal(points[0].sessionPbs, 600)
  assert.equal(points[1].sessionPbs, 680)
  assert.ok(points[1].pbs > points[0].pbs)
  assert.equal(points[1].matchesCount, 1)
})

test('buildChartPoints falls back to sessionPbs when overallPbsAfter is missing', () => {
  const s = makeSession('s1', '2026-12-27T10:00:00', 0, [
    makeResult({ sessionPbs: 555, accuracy: 0.75 }),
  ])
  ;(s as Partial<TrainingSession>).overallPbsAfter = undefined
  const points = buildChartPoints({
    sessions: [s],
    metric: 'OVERALL',
    granularity: 'SESSION',
    range: 'ALL',
    nowMs: NOW,
  })
  assert.equal(points[0].pbs, 555)
  assert.equal(points[0].sessionPbs, 555)
})

test('buildChartPoints filters by 7D and 30D windows using the provided clock', () => {
  const sessions = [
    makeSession('old', new Date(NOW - 40 * 86400000).toISOString(), 500),
    makeSession('mid', new Date(NOW - 10 * 86400000).toISOString(), 550),
    makeSession('recent', new Date(NOW - 1 * 86400000).toISOString(), 600),
  ]
  const week = buildChartPoints({
    sessions,
    metric: 'OVERALL',
    granularity: 'SESSION',
    range: '7D',
    nowMs: NOW,
  })
  const month = buildChartPoints({
    sessions,
    metric: 'OVERALL',
    granularity: 'SESSION',
    range: '30D',
    nowMs: NOW,
  })
  const all = buildChartPoints({
    sessions,
    metric: 'OVERALL',
    granularity: 'SESSION',
    range: 'ALL',
    nowMs: NOW,
  })
  assert.equal(week.length, 1)
  assert.equal(month.length, 2)
  assert.equal(all.length, 3)
})

test('buildChartPoints ignores sessions without results and returns empty without data', () => {
  const emptyResultSession = makeSession('s1', '2026-12-28T10:00:00', 600, [])
  assert.deepEqual(
    buildChartPoints({
      sessions: [emptyResultSession],
      metric: 'OVERALL',
      granularity: 'DAY',
      range: 'ALL',
      nowMs: NOW,
    }),
    [],
  )
  assert.deepEqual(
    buildChartPoints({
      sessions: [],
      metric: 'OVERALL',
      granularity: 'DAY',
      range: 'ALL',
      nowMs: NOW,
    }),
    [],
  )
})
