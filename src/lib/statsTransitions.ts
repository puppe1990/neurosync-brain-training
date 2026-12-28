/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Difficulty,
  GameRating,
  PUZZLES,
  PuzzleConfig,
  PuzzleResult,
  UserProfile,
  UserStats,
} from '../types'
import { evaluateAchievements } from './achievements'
import {
  calculateOverallPbs,
  computeNextAdaptiveLevel,
  computeSessionPbs,
  resolveStartAdaptiveLevel,
  updateGameRating,
} from './pbsScoring'

export interface PuzzleFinishInput {
  puzzle: PuzzleConfig
  difficulty: Difficulty
  rawScore: number
  accuracy: number
  timeSpent: number
  finalAdaptiveLevel?: number
  isDailyChallenge: boolean
  todayStr: string
  timestamp?: string
  sessionId?: string
}

export interface PuzzleFinishOutcome {
  stats: UserStats
  result: PuzzleResult
}

export function applyCalibration(
  stats: UserStats,
  updatedProfile: UserProfile,
  calibratedLevel: number,
): UserStats {
  const nextRatings: Record<string, GameRating> = { ...stats.gameRatings }
  for (const puzzle of PUZZLES) {
    const existing = nextRatings[puzzle.id]
    if (!existing) {
      nextRatings[puzzle.id] = {
        puzzleId: puzzle.id,
        pbs: 0,
        bestPbs: 0,
        adaptiveLevel: calibratedLevel,
        gamesPlayed: 0,
        history: [],
        lastDelta: 0,
      }
    } else {
      nextRatings[puzzle.id] = {
        ...existing,
        adaptiveLevel: Math.max(existing.adaptiveLevel, calibratedLevel),
      }
    }
  }
  const draft: UserStats = {
    ...stats,
    profile: updatedProfile,
    gameRatings: nextRatings,
  }
  return {
    ...draft,
    unlockedAchievements: evaluateAchievements(draft),
  }
}

export function applyPuzzleResult(stats: UserStats, input: PuzzleFinishInput): PuzzleFinishOutcome {
  const clampedAccuracy = Math.max(0, Math.min(1, input.accuracy))
  const existingRating = stats.gameRatings[input.puzzle.id]
  const startAdaptiveLv = resolveStartAdaptiveLevel(input.difficulty, existingRating)
  const effectiveEndLv = input.finalAdaptiveLevel ?? startAdaptiveLv
  const sessionPbs = computeSessionPbs(
    input.puzzle.id,
    input.rawScore,
    clampedAccuracy,
    effectiveEndLv,
    input.difficulty,
  )
  const nextAdaptiveLevel =
    input.difficulty === 'ADAPTIVE'
      ? computeNextAdaptiveLevel(effectiveEndLv, sessionPbs, clampedAccuracy)
      : existingRating?.adaptiveLevel || startAdaptiveLv
  const updatedRating = updateGameRating(
    existingRating,
    input.puzzle.id,
    sessionPbs,
    nextAdaptiveLevel,
  )
  const nextGameRatings = {
    ...stats.gameRatings,
    [input.puzzle.id]: updatedRating,
  }
  const nextOverallPbs = calculateOverallPbs(nextGameRatings)
  const overallDelta = stats.overallPbs > 0 ? nextOverallPbs - stats.overallPbs : nextOverallPbs
  const timestamp = input.timestamp ?? new Date().toISOString()

  const result: PuzzleResult = {
    puzzleId: input.puzzle.id,
    category: input.puzzle.category,
    categories: input.puzzle.categories,
    difficulty: input.difficulty,
    adaptiveLevelStart: startAdaptiveLv,
    adaptiveLevelEnd: nextAdaptiveLevel,
    score: input.rawScore,
    sessionPbs,
    pbsDelta: overallDelta,
    gamePbsDelta: updatedRating.lastDelta,
    timeSpent: input.timeSpent,
    accuracy: clampedAccuracy,
    timestamp,
  }

  const bestScores = { ...stats.bestScores }
  if ((bestScores[result.puzzleId] || 0) < input.rawScore) {
    bestScores[result.puzzleId] = input.rawScore
  }

  const isDaily = input.isDailyChallenge && input.puzzle.id === 'math-rush'
  const dailyStreak =
    isDaily && stats.lastChallengeDate !== input.todayStr
      ? stats.dailyStreak + 1
      : stats.dailyStreak

  const updated: UserStats = {
    ...stats,
    bestScores,
    gameRatings: nextGameRatings,
    overallPbs: nextOverallPbs,
    dailyStreak,
    lastChallengeDate: isDaily ? input.todayStr : stats.lastChallengeDate,
    sessions: [
      ...stats.sessions,
      {
        id: input.sessionId ?? Math.random().toString(36).slice(2, 11),
        timestamp: result.timestamp,
        results: [result],
        overallPbsAfter: nextOverallPbs,
      },
    ],
  }

  return {
    stats: {
      ...updated,
      unlockedAchievements: evaluateAchievements(updated, result),
    },
    result,
  }
}

export function buildCircuitQueue(gameRatings: Record<string, GameRating>): PuzzleConfig[] {
  const sorted = [...PUZZLES].sort((left, right) => {
    const leftPbs = gameRatings[left.id]?.pbs || 0
    const rightPbs = gameRatings[right.id]?.pbs || 0
    return leftPbs - rightPbs
  })
  return sorted.slice(0, 3)
}
