/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { COGNITIVE_CATEGORIES, CognitiveCategory, Difficulty, GameRating, PUZZLES } from '../types'

export interface RankTier {
  id: string
  name: string
  medal: string
  minPbs: number
  nextMinPbs: number | null
  bgClass: string
  textClass: string
}

export const RANK_TIERS: RankTier[] = [
  {
    id: 'iron',
    name: 'Recruta Neural',
    medal: 'Ferro',
    minPbs: 0,
    nextMinPbs: 200,
    bgClass: 'bg-gray-200',
    textClass: 'text-gray-900',
  },
  {
    id: 'bronze',
    name: 'Aprendiz',
    medal: 'Bronze',
    minPbs: 200,
    nextMinPbs: 400,
    bgClass: 'bg-amber-200',
    textClass: 'text-amber-950',
  },
  {
    id: 'silver',
    name: 'Especialista',
    medal: 'Prata',
    minPbs: 400,
    nextMinPbs: 600,
    bgClass: 'bg-slate-200',
    textClass: 'text-slate-900',
  },
  {
    id: 'gold',
    name: 'Estrategista',
    medal: 'Ouro',
    minPbs: 600,
    nextMinPbs: 800,
    bgClass: 'bg-brand-gold',
    textClass: 'text-black',
  },
  {
    id: 'platinum',
    name: 'Mestre Cognitivo',
    medal: 'Platina',
    minPbs: 800,
    nextMinPbs: 920,
    bgClass: 'bg-sky-200',
    textClass: 'text-sky-950',
  },
  {
    id: 'diamond',
    name: 'Grão-Mestre',
    medal: 'Diamante',
    minPbs: 920,
    nextMinPbs: null,
    bgClass: 'bg-brand-blue',
    textClass: 'text-white',
  },
]

export function getRankForPbs(pbs: number): {
  tier: RankTier
  progressToNext: number
} {
  let matched = RANK_TIERS[0]
  for (const tier of RANK_TIERS) {
    if (pbs >= tier.minPbs) {
      matched = tier
    }
  }
  if (matched.nextMinPbs === null) {
    return { tier: matched, progressToNext: 100 }
  }
  const span = matched.nextMinPbs - matched.minPbs
  const pct = Math.max(0, Math.min(100, ((pbs - matched.minPbs) / span) * 100))
  return { tier: matched, progressToNext: Math.round(pct) }
}

/**
 * Normalizes a game's raw score + accuracy + adaptive level into a 0..1000 Peak Brain Score.
 */
const RAW_SCORE_CEILING: Record<string, number> = {
  // e.g., 10 solved = 1000 rawScore -> ~520; 20 solved = 2000 -> ~820
  'math-rush': 2400,
  // e.g., 300 pts -> ~500; 700 pts -> ~820
  'grid-memory': 950,
  // e.g., 10 pts per hit; 180 pts -> ~600; 300 pts -> ~850
  'stroop-test': 340,
  // e.g., 15 pts per hit; 180 pts -> ~600; 300 pts -> ~850
  'shape-stack': 340,
  // e.g., 10*level; reaching level 10 accumulates ~550 pts
  'pattern-pursuit': 1200,
  // NeuralReact rawScore is already ~ (1000 - avgMs)
  'neural-react': 880,
  // Fast blitz combos: ~1200-2600 rawScore
  'time-attack': 2600,
}

function normalizeRawScore(puzzleId: string, rawScore: number): number {
  const ceiling = RAW_SCORE_CEILING[puzzleId] ?? 1000
  return Math.min(1, Math.max(0, rawScore / ceiling))
}

export function computeSessionPbs(
  puzzleId: string,
  rawScore: number,
  accuracy: number,
  adaptiveLevel: number,
  difficulty: Difficulty,
): number {
  const clampedAcc = Math.max(0, Math.min(1, accuracy))
  const rawNormalized = normalizeRawScore(puzzleId, rawScore)

  // Smooth curve so early progress feels rewarding while 900+ requires mastery
  const curvedScore = Math.pow(rawNormalized, 0.78) * 760

  // Adaptive / difficulty tier contribution (0..180)
  const diffBoost =
    difficulty === 'EASY'
      ? 20
      : difficulty === 'NORMAL'
        ? 60
        : difficulty === 'HARD'
          ? 105
          : difficulty === 'CHAMPION'
            ? 145
            : Math.min(170, adaptiveLevel * 9)

  // Accuracy modifier (-120 to +90)
  const accuracyModifier = (clampedAcc - 0.65) * 260

  const total = Math.round(curvedScore + diffBoost + accuracyModifier)
  return Math.max(50, Math.min(1000, total))
}

/**
 * Computes next adaptive level (1..20) after a session.
 */
export function computeNextAdaptiveLevel(
  currentLevel: number,
  sessionPbs: number,
  accuracy: number,
): number {
  const expectedPbsForLevel = 260 + currentLevel * 32
  let delta = 0

  if (accuracy >= 0.88 && sessionPbs >= expectedPbsForLevel + 80) {
    delta = 2
  } else if (accuracy >= 0.78 && sessionPbs >= expectedPbsForLevel) {
    delta = 1
  } else if (accuracy < 0.58 || sessionPbs < expectedPbsForLevel - 130) {
    delta = -1
  }

  return Math.max(1, Math.min(20, currentLevel + delta))
}

/**
 * Updates a single game's PBS rating (can move UP or DOWN based on recent average).
 */
export function updateGameRating(
  existing: GameRating | undefined,
  puzzleId: string,
  sessionPbs: number,
  nextAdaptiveLevel: number,
): GameRating {
  const prevPbs = existing ? existing.pbs : 0
  const prevHistory = existing ? existing.history : []
  const nextHistory = [...prevHistory, sessionPbs].slice(-8)

  // Recency-weighted mean (latest session carries more weight, so good/bad runs move PBS up or down)
  let weightedSum = 0
  let totalWeight = 0
  nextHistory.forEach((val, idx) => {
    const weight = idx + 1 // 1, 2, ..., N
    weightedSum += val * weight
    totalWeight += weight
  })
  const rollingMean = totalWeight > 0 ? weightedSum / totalWeight : sessionPbs

  const bestPbs = Math.max(existing?.bestPbs || 0, sessionPbs)
  // 85% rolling performance + 15% personal record anchor
  const newPbs = Math.max(50, Math.min(1000, Math.round(rollingMean * 0.85 + bestPbs * 0.15)))

  return {
    puzzleId,
    pbs: newPbs,
    bestPbs,
    adaptiveLevel: nextAdaptiveLevel,
    gamesPlayed: (existing?.gamesPlayed || 0) + 1,
    history: nextHistory,
    lastDelta: existing ? newPbs - prevPbs : newPbs,
  }
}

/**
 * Exact Peak rule: Overall PBS is the mean of all played games' PBS scores (0..1000),
 * NOT the mean of the 6 categories (avoiding double counting).
 */
export function calculateOverallPbs(gameRatings: Record<string, GameRating>): number {
  const played = Object.values(gameRatings).filter((g) => g.gamesPlayed > 0 || g.pbs > 0)
  if (played.length === 0) return 0
  const sum = played.reduce((acc, g) => acc + g.pbs, 0)
  return Math.round(sum / played.length)
}

/**
 * Computes score (0..1000) for each of the 6 cognitive categories from played games.
 */
export function calculateCategoryScores(
  gameRatings: Record<string, GameRating>,
): Record<CognitiveCategory, number> {
  const result = {} as Record<CognitiveCategory, number>

  for (const cat of COGNITIVE_CATEGORIES) {
    const matchingPuzzles = PUZZLES.filter((p) => p.categories.includes(cat))
    const playedRatings = matchingPuzzles
      .map((p) => gameRatings[p.id])
      .filter((r): r is GameRating => Boolean(r && (r.gamesPlayed > 0 || r.pbs > 0)))

    if (playedRatings.length === 0) {
      result[cat] = 0
    } else {
      const avg = playedRatings.reduce((acc, r) => acc + r.pbs, 0) / playedRatings.length
      result[cat] = Math.round(avg)
    }
  }

  return result
}

/**
 * Converts a difficulty setting + stored game adaptive level into a starting integer level (1..20).
 */
export function resolveStartAdaptiveLevel(difficulty: Difficulty, rating?: GameRating): number {
  if (difficulty === 'ADAPTIVE') {
    return rating?.adaptiveLevel || 3
  }
  if (difficulty === 'EASY') return 2
  if (difficulty === 'NORMAL') return 5
  if (difficulty === 'HARD') return 9
  return 13 // CHAMPION
}
