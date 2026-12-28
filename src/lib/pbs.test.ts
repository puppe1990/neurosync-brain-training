import test from 'node:test'
import assert from 'node:assert/strict'
import { COGNITIVE_CATEGORIES, PUZZLES, type GameRating, type UserStats } from '../types'
import {
  ACHIEVEMENTS,
  DEFAULT_PROFILE,
  RANK_TIERS,
  calculateCategoryScores,
  calculateOverallPbs,
  computeNextAdaptiveLevel,
  computeSessionPbs,
  createInitialStats,
  evaluateAchievements,
  evaluateLiveAchievements,
  getCohortBenchmarks,
  getCohortPercentile,
  getRankForPbs,
  loadAndMigrateStats,
  resolveStartAdaptiveLevel,
  saveStats,
  updateGameRating,
} from './pbs'

function makeRating(overrides: Partial<GameRating> = {}): GameRating {
  return {
    puzzleId: 'math-rush',
    pbs: 500,
    bestPbs: 500,
    adaptiveLevel: 5,
    gamesPlayed: 1,
    history: [500],
    lastDelta: 0,
    ...overrides,
  }
}

function makeStats(overrides: Partial<UserStats> = {}): UserStats {
  return { ...createInitialStats(), ...overrides }
}

test('initial stats start empty and uncalibrated', () => {
  const stats = createInitialStats()
  assert.equal(stats.overallPbs, 0)
  assert.equal(stats.dailyStreak, 0)
  assert.deepEqual(stats.sessions, [])
  assert.deepEqual(stats.gameRatings, {})
  assert.equal(stats.profile.calibrated, false)
  assert.deepEqual(stats.profile, DEFAULT_PROFILE)
})

test('rank tiers map PBS to medal and next-tier progress', () => {
  assert.equal(getRankForPbs(0).tier.id, 'iron')
  assert.equal(getRankForPbs(0).progressToNext, 0)
  assert.equal(getRankForPbs(199).tier.id, 'iron')
  assert.equal(getRankForPbs(200).tier.id, 'bronze')
  assert.equal(getRankForPbs(200).progressToNext, 0)
  assert.equal(getRankForPbs(400).tier.id, 'silver')
  assert.equal(getRankForPbs(600).tier.id, 'gold')
  assert.equal(getRankForPbs(800).tier.id, 'platinum')
  assert.equal(getRankForPbs(920).tier.id, 'diamond')
  assert.equal(getRankForPbs(1000).tier.id, 'diamond')
  assert.equal(getRankForPbs(1000).progressToNext, 100)
  assert.equal(RANK_TIERS[0].minPbs, 0)
})

test('rank progress rounds toward the next tier', () => {
  assert.equal(getRankForPbs(300).progressToNext, 50)
  assert.equal(getRankForPbs(700).progressToNext, 50)
  assert.equal(getRankForPbs(860).progressToNext, 50)
})

test('session PBS is clamped between 50 and 1000', () => {
  assert.equal(computeSessionPbs('math-rush', 0, 0, 1, 'EASY'), 50)
  assert.ok(computeSessionPbs('math-rush', 99999, 1, 20, 'CHAMPION') <= 1000)
  assert.ok(computeSessionPbs('math-rush', 99999, 1, 20, 'CHAMPION') >= 950)
  assert.ok(computeSessionPbs('unknown-game', 999999, 1, 20, 'CHAMPION') <= 1000)
  assert.ok(computeSessionPbs('unknown-game', 999999, 1, 20, 'CHAMPION') >= 950)
})

test('harder difficulty and higher accuracy raise the session PBS', () => {
  const easy = computeSessionPbs('math-rush', 1200, 0.8, 5, 'EASY')
  const normal = computeSessionPbs('math-rush', 1200, 0.8, 5, 'NORMAL')
  const hard = computeSessionPbs('math-rush', 1200, 0.8, 5, 'HARD')
  const champion = computeSessionPbs('math-rush', 1200, 0.8, 5, 'CHAMPION')
  assert.ok(easy < normal && normal < hard && hard < champion)
  const sloppy = computeSessionPbs('math-rush', 1200, 0.5, 5, 'NORMAL')
  assert.ok(sloppy < normal)
})

test('adaptive difficulty bonus scales with level', () => {
  const low = computeSessionPbs('grid-memory', 500, 0.8, 2, 'ADAPTIVE')
  const high = computeSessionPbs('grid-memory', 500, 0.8, 12, 'ADAPTIVE')
  assert.ok(high > low)
})

test('every puzzle has a normalized scoring curve', () => {
  for (const puzzle of PUZZLES) {
    const value = computeSessionPbs(puzzle.id, 500, 0.8, 5, 'NORMAL')
    assert.ok(value >= 50 && value <= 1000, `${puzzle.id}: ${value}`)
  }
})

test('next adaptive level rises with strong sessions and falls with weak ones', () => {
  const strongLevel = computeNextAdaptiveLevel(5, 1000, 1)
  assert.equal(strongLevel, 7)
  const moderateLevel = computeNextAdaptiveLevel(5, 480, 0.9)
  assert.equal(moderateLevel, 6)
  const weakLevel = computeNextAdaptiveLevel(5, 100, 0.3)
  assert.equal(weakLevel, 4)
  const flatLevel = computeNextAdaptiveLevel(5, 450, 0.7)
  assert.equal(flatLevel, 5)
})

test('next adaptive level never exits 1..20', () => {
  assert.equal(computeNextAdaptiveLevel(1, 0, 0), 1)
  assert.equal(computeNextAdaptiveLevel(20, 1000, 1), 20)
})

test('updateGameRating creates a rating for a first session', () => {
  const rating = updateGameRating(undefined, 'math-rush', 600, 4)
  assert.equal(rating.puzzleId, 'math-rush')
  assert.equal(rating.gamesPlayed, 1)
  assert.deepEqual(rating.history, [600])
  assert.equal(rating.bestPbs, 600)
  assert.equal(rating.adaptiveLevel, 4)
  assert.equal(rating.lastDelta, rating.pbs)
  assert.equal(rating.pbs, 600)
})

test('updateGameRating keeps the best PBS and caps history at eight entries', () => {
  let rating = makeRating({ history: [500], bestPbs: 500, gamesPlayed: 1 })
  const scores = [520, 540, 560, 580, 600, 620, 640, 700, 680]
  for (const score of scores) {
    rating = updateGameRating(rating, 'math-rush', score, 5)
  }
  assert.equal(rating.gamesPlayed, 10)
  assert.equal(rating.history.length, 8)
  assert.equal(rating.bestPbs, 700)
  assert.equal(rating.pbs, Math.min(1000, Math.max(50, rating.pbs)))
})

test('updateGameRating moves down after a run of weak sessions', () => {
  let rating = makeRating({ history: [800, 800, 800], bestPbs: 800, pbs: 760 })
  rating = updateGameRating(rating, 'math-rush', 200, 2)
  assert.ok(rating.pbs < 760)
  assert.ok(rating.lastDelta < 0)
})

test('overall PBS is the direct mean of played games only', () => {
  const ratings: Record<string, GameRating> = {
    'math-rush': makeRating({ puzzleId: 'math-rush', pbs: 600, gamesPlayed: 2 }),
    'grid-memory': makeRating({ puzzleId: 'grid-memory', pbs: 400, gamesPlayed: 1 }),
    'stroop-test': makeRating({ puzzleId: 'stroop-test', pbs: 0, gamesPlayed: 0 }),
  }
  assert.equal(calculateOverallPbs(ratings), 500)
  assert.equal(calculateOverallPbs({}), 0)
  assert.equal(calculateOverallPbs({ 'math-rush': makeRating({ pbs: 0, gamesPlayed: 0 }) }), 0)
})

test('category scores average every played game that trains the category', () => {
  const ratings: Record<string, GameRating> = {
    'math-rush': makeRating({ puzzleId: 'math-rush', pbs: 600 }),
    'grid-memory': makeRating({ puzzleId: 'grid-memory', pbs: 400 }),
  }
  const categories = calculateCategoryScores(ratings)
  assert.equal(categories['Agilidade Mental'], 600)
  assert.equal(categories['Resolução de Problemas'], 600)
  assert.equal(categories['Memória'], 400)
  assert.equal(categories['Foco'], 400)
  assert.equal(categories['Emoção'], 0)
  assert.equal(categories['Linguagem'], 0)
})

test('category scores stay empty when nothing was played', () => {
  const categories = calculateCategoryScores({})
  for (const category of COGNITIVE_CATEGORIES) {
    assert.equal(categories[category], 0)
  }
})

test('cohort benchmarks are stable per profile and label the cohort', () => {
  const profile = {
    ...DEFAULT_PROFILE,
    ageGroup: '25-34' as const,
    education: 'Graduação' as const,
  }
  const cohort = getCohortBenchmarks(profile)
  assert.equal(cohort.label, 'Faixa 25-34 · Graduação')
  assert.deepEqual(Object.keys(cohort.categories), COGNITIVE_CATEGORIES)
  const reference = getCohortBenchmarks({ ...profile, name: 'Outra Pessoa' })
  assert.deepEqual(cohort, reference)
})

test('cohort benchmarks give older cohorts a higher emotion/language baseline', () => {
  const young = getCohortBenchmarks({ ...DEFAULT_PROFILE, ageGroup: '18-24' })
  const senior = getCohortBenchmarks({ ...DEFAULT_PROFILE, ageGroup: '55+' })
  assert.ok(senior.categories['Emoção'] > young.categories['Emoção'])
  assert.ok(young.categories['Agilidade Mental'] > senior.categories['Agilidade Mental'])
})

test('education adds a bonus on top of the age baseline', () => {
  const highSchool = getCohortBenchmarks({ ...DEFAULT_PROFILE, education: 'Ensino Médio' })
  const graduate = getCohortBenchmarks({ ...DEFAULT_PROFILE, education: 'Pós-Graduação' })
  for (const category of COGNITIVE_CATEGORIES) {
    assert.equal(graduate.categories[category] - highSchool.categories[category], 45)
  }
})

test('cohort percentile handles zero, average and top scores', () => {
  assert.equal(getCohortPercentile(0, 550), 0)
  assert.equal(getCohortPercentile(550, 550), 50)
  assert.ok(getCohortPercentile(900, 550) > 95)
  assert.equal(getCohortPercentile(5000, 550), 99)
  assert.equal(getCohortPercentile(1, 900), 1)
})

test('start adaptive level resolves difficulty presets', () => {
  assert.equal(resolveStartAdaptiveLevel('EASY'), 2)
  assert.equal(resolveStartAdaptiveLevel('NORMAL'), 5)
  assert.equal(resolveStartAdaptiveLevel('HARD'), 9)
  assert.equal(resolveStartAdaptiveLevel('CHAMPION'), 13)
  assert.equal(resolveStartAdaptiveLevel('ADAPTIVE', undefined), 3)
  assert.equal(resolveStartAdaptiveLevel('ADAPTIVE', makeRating({ adaptiveLevel: 11 })), 11)
})

test('achievements unlock from calibrated profile and category coverage', () => {
  const stats = makeStats({
    profile: { ...DEFAULT_PROFILE, calibrated: true },
    gameRatings: {
      'math-rush': makeRating({ puzzleId: 'math-rush' }),
      'grid-memory': makeRating({ puzzleId: 'grid-memory' }),
      'stroop-test': makeRating({ puzzleId: 'stroop-test' }),
      'shape-stack': makeRating({ puzzleId: 'shape-stack' }),
      'pattern-pursuit': makeRating({ puzzleId: 'pattern-pursuit' }),
      'neural-react': makeRating({ puzzleId: 'neural-react' }),
    },
  })
  const unlocked = evaluateAchievements(stats)
  assert.ok(unlocked.includes('calibrated'))
  assert.ok(unlocked.includes('all-categories'))
  assert.equal(ACHIEVEMENTS.length, 9)
})

test('achievements unlock for PBS thresholds, streaks and precision', () => {
  const stats = makeStats({ overallPbs: 760, dailyStreak: 3 })
  const unlocked = evaluateAchievements(stats, {
    puzzleId: 'math-rush',
    category: 'Agilidade Mental',
    categories: ['Agilidade Mental'],
    difficulty: 'ADAPTIVE',
    adaptiveLevelStart: 3,
    adaptiveLevelEnd: 10,
    score: 1000,
    sessionPbs: 800,
    pbsDelta: 50,
    gamePbsDelta: 40,
    timeSpent: 30000,
    accuracy: 0.96,
    timestamp: new Date().toISOString(),
  })
  assert.ok(unlocked.includes('pbs-500'))
  assert.ok(unlocked.includes('pbs-750'))
  assert.ok(unlocked.includes('streak-3'))
  assert.ok(unlocked.includes('precision-95'))
  assert.ok(unlocked.includes('adaptive-10'))
})

test('live achievements follow adaptive level and streak progress', () => {
  assert.deepEqual(
    evaluateLiveAchievements([], { startAdaptiveLevel: 3, adaptiveLevel: 3, streak: 2 }),
    [],
  )
  const unlocked = evaluateLiveAchievements([], {
    startAdaptiveLevel: 3,
    adaptiveLevel: 5,
    streak: 8,
  })
  assert.deepEqual(unlocked, ['adaptive-up', 'in-flow-streak'])
  assert.equal(
    evaluateLiveAchievements(unlocked, { startAdaptiveLevel: 3, adaptiveLevel: 10 }).length,
    3,
  )
})

test('saveStats persists the stats JSON under the storage key', () => {
  const written: Record<string, string> = {}
  const stats = makeStats({ overallPbs: 720 })
  saveStats(stats, { setItem: (key, value) => (written[key] = value) })
  assert.deepEqual(JSON.parse(written.neurosync_stats), stats)
})

test('loadAndMigrateStats returns fresh stats when storage is empty', () => {
  const storage = { getItem: () => null }
  const stats = loadAndMigrateStats(storage)
  assert.deepEqual(stats, createInitialStats())
})

test('loadAndMigrateStats recovers from corrupt JSON', () => {
  const stats = loadAndMigrateStats({ getItem: () => '{broken' })
  assert.deepEqual(stats, createInitialStats())
})

test('loadAndMigrateStats migrates legacy bestScores into game ratings', () => {
  const legacy = JSON.stringify({ bestScores: { 'math-rush': 1200 } })
  const stats = loadAndMigrateStats({ getItem: () => legacy })
  const rating = stats.gameRatings['math-rush']
  assert.ok(rating)
  assert.equal(rating.gamesPlayed, 1)
  assert.ok(rating.pbs >= 50)
  assert.ok(stats.overallPbs > 0)
})

test('loadAndMigrateStats fills missing profile fields from defaults', () => {
  const stored = JSON.stringify({ profile: { name: 'Ana', calibrated: true } })
  const stats = loadAndMigrateStats({ getItem: () => stored })
  assert.equal(stats.profile.name, 'Ana')
  assert.equal(stats.profile.ageGroup, DEFAULT_PROFILE.ageGroup)
  assert.equal(stats.profile.calibrated, true)
  assert.equal(stats.profile.publicRanking, true)
})

test('loadAndMigrateStats preserves stored sessions and recalculates overall PBS', () => {
  const stored = JSON.stringify({
    gameRatings: {
      'math-rush': makeRating({ puzzleId: 'math-rush', pbs: 700, gamesPlayed: 2 }),
    },
    sessions: [
      { id: 'a', timestamp: '2026-12-28T10:00:00.000Z', results: [], overallPbsAfter: 999 },
    ],
    unlockedAchievements: ['calibrated'],
    overallPbs: 999,
  })
  const stats = loadAndMigrateStats({ getItem: () => stored })
  assert.equal(stats.overallPbs, 700)
  assert.equal(stats.sessions.length, 1)
  assert.deepEqual(stats.unlockedAchievements, ['calibrated'])
})
