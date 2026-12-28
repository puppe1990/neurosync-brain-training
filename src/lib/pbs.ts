/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GameRating, PUZZLES, UserProfile, UserStats } from '../types'
import { calculateOverallPbs, computeSessionPbs } from './pbsScoring'

export * from './achievements'
export * from './cohort'
export * from './pbsScoring'

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Atleta Neural',
  ageGroup: '25-34',
  education: 'Graduação',
  occupation: 'Tecnologia',
  focusGoal: 'Foco',
  calibrated: false,
  publicRanking: true,
}

export function createInitialStats(): UserStats {
  return {
    sessions: [],
    bestScores: {},
    gameRatings: {},
    overallPbs: 0,
    dailyStreak: 0,
    profile: { ...DEFAULT_PROFILE },
    unlockedAchievements: [],
  }
}

export interface StatsStorageReader {
  getItem(key: string): string | null
}

export interface StatsStorageWriter {
  setItem(key: string, value: string): void
}

const STATS_STORAGE_KEY = 'neurosync_stats'

export function saveStats(stats: UserStats, storage: StatsStorageWriter = localStorage): void {
  storage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats))
}

export function loadAndMigrateStats(storage: StatsStorageReader = localStorage): UserStats {
  try {
    const raw = storage.getItem(STATS_STORAGE_KEY)
    if (!raw) return createInitialStats()
    const parsed = JSON.parse(raw)

    const base = createInitialStats()
    const gameRatings: Record<string, GameRating> = parsed.gameRatings || {}
    const bestScores: Record<string, number> = parsed.bestScores || {}

    // Migrate legacy bestScores if gameRatings is empty
    if (Object.keys(gameRatings).length === 0 && Object.keys(bestScores).length > 0) {
      for (const puzzle of PUZZLES) {
        const rawBest = bestScores[puzzle.id]
        if (typeof rawBest === 'number' && rawBest > 0) {
          const estimatedPbs = computeSessionPbs(puzzle.id, rawBest, 0.85, 3, 'NORMAL')
          gameRatings[puzzle.id] = {
            puzzleId: puzzle.id,
            pbs: estimatedPbs,
            bestPbs: estimatedPbs,
            adaptiveLevel: Math.max(1, Math.min(20, Math.round(estimatedPbs / 60))),
            gamesPlayed: 1,
            history: [estimatedPbs],
            lastDelta: 0,
          }
        }
      }
    }

    const overallPbs = calculateOverallPbs(gameRatings)

    return {
      ...base,
      ...parsed,
      bestScores,
      gameRatings,
      overallPbs,
      profile: {
        ...DEFAULT_PROFILE,
        ...(parsed.profile || {}),
      },
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    }
  } catch {
    return createInitialStats()
  }
}
