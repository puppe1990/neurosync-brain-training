import test from 'node:test'
import assert from 'node:assert/strict'
import { PUZZLES, type GameRating } from '../types'
import { createInitialStats } from './pbs'
import { applyCalibration, applyPuzzleResult, buildCircuitQueue } from './statsTransitions'

const mathRush = PUZZLES.find((puzzle) => puzzle.id === 'math-rush')!

function rating(puzzleId: string, pbs: number, adaptiveLevel = 3): GameRating {
  return {
    puzzleId,
    pbs,
    bestPbs: pbs,
    adaptiveLevel,
    gamesPlayed: 1,
    history: [pbs],
    lastDelta: 0,
  }
}

test('applyCalibration fills missing ratings and raises existing adaptive levels', () => {
  const stats = createInitialStats()
  stats.gameRatings['math-rush'] = rating('math-rush', 620, 8)
  const profile = { ...stats.profile, name: 'Lia', calibrated: true }
  const next = applyCalibration(stats, profile, 5)
  assert.equal(next.profile.name, 'Lia')
  assert.equal(next.gameRatings['math-rush'].adaptiveLevel, 8)
  assert.equal(next.gameRatings['grid-memory'].adaptiveLevel, 5)
  assert.equal(next.gameRatings['grid-memory'].gamesPlayed, 0)
  assert.equal(stats.gameRatings['grid-memory'], undefined)
})

test('applyPuzzleResult scores the session, updates PBS and records history', () => {
  const stats = createInitialStats()
  const outcome = applyPuzzleResult(stats, {
    puzzle: mathRush,
    difficulty: 'ADAPTIVE',
    rawScore: 1500,
    accuracy: 0.9,
    timeSpent: 60000,
    finalAdaptiveLevel: 6,
    isDailyChallenge: true,
    todayStr: '2026-12-28',
    timestamp: '2026-12-28T10:00:00.000Z',
    sessionId: 'session-1',
  })
  assert.equal(outcome.result.puzzleId, 'math-rush')
  assert.equal(outcome.result.score, 1500)
  assert.equal(outcome.result.accuracy, 0.9)
  assert.ok(outcome.result.adaptiveLevelEnd >= 6)
  assert.equal(outcome.stats.sessions.length, 1)
  assert.equal(outcome.stats.sessions[0].id, 'session-1')
  assert.equal(outcome.stats.sessions[0].overallPbsAfter, outcome.stats.overallPbs)
  assert.equal(outcome.stats.bestScores['math-rush'], 1500)
  assert.equal(outcome.stats.dailyStreak, 1)
  assert.equal(outcome.stats.lastChallengeDate, '2026-12-28')
  assert.equal(outcome.stats.gameRatings['math-rush'].gamesPlayed, 1)
  assert.ok(outcome.stats.overallPbs > 0)
  assert.ok(outcome.result.sessionPbs > 0)
})

test('applyPuzzleResult clamps accuracy, keeps best score and does not double-count daily streak', () => {
  const base = createInitialStats()
  base.lastChallengeDate = '2026-12-28'
  base.dailyStreak = 4
  base.bestScores['math-rush'] = 2000
  const outcome = applyPuzzleResult(base, {
    puzzle: mathRush,
    difficulty: 'NORMAL',
    rawScore: 300,
    accuracy: 1.7,
    timeSpent: 10000,
    isDailyChallenge: true,
    todayStr: '2026-12-28',
  })
  assert.equal(outcome.result.accuracy, 1)
  assert.equal(outcome.stats.bestScores['math-rush'], 2000)
  assert.equal(outcome.stats.dailyStreak, 4)
  assert.equal(outcome.stats.lastChallengeDate, '2026-12-28')
  assert.equal(outcome.stats.profile.name, base.profile.name)
})

test('buildCircuitQueue picks the three puzzles with the lowest PBS', () => {
  const empty = buildCircuitQueue(createInitialStats().gameRatings)
  assert.deepEqual(
    empty.map((puzzle) => puzzle.id),
    ['math-rush', 'grid-memory', 'stroop-test'],
  )

  const queue = buildCircuitQueue({
    'math-rush': rating('math-rush', 700),
  })
  assert.equal(queue.length, 3)
  assert.deepEqual(
    queue.map((puzzle) => puzzle.id),
    ['grid-memory', 'stroop-test', 'shape-stack'],
  )
})
