/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import type { PuzzleResult, UserProfile, UserStats } from '../types'
import {
  ACHIEVEMENTS,
  createInitialStats,
  evaluateLiveAchievements,
  loadAndMigrateStats,
  saveStats,
} from '../lib/pbs'
import {
  applyCalibration,
  applyPuzzleResult,
  type PuzzleFinishInput,
} from '../lib/statsTransitions'
import { audio } from '../lib/audio'
import { syncPlayerStats } from '../lib/rankingsApi'
import type { ToastAchievementItem } from '../components/AchievementToast'

export function useTrainingProgress() {
  const [stats, setStats] = useState<UserStats>(() => loadAndMigrateStats())
  const [achievementToasts, setAchievementToasts] = useState<ToastAchievementItem[]>([])
  const seenAchievementsRef = useRef<Set<string>>(new Set(stats.unlockedAchievements))

  useEffect(() => {
    saveStats(stats)
  }, [stats])

  useEffect(() => {
    // Local storage stays authoritative; the public ranking snapshot syncs in the
    // background and silently retries on the next change if the network is down.
    const timer = window.setTimeout(() => {
      void syncPlayerStats(stats).catch(() => {})
    }, 700)
    return () => window.clearTimeout(timer)
  }, [stats])

  useEffect(() => {
    const newlyUnlocked = stats.unlockedAchievements.filter(
      (id) => !seenAchievementsRef.current.has(id),
    )
    if (newlyUnlocked.length === 0) return
    newlyUnlocked.forEach((id) => seenAchievementsRef.current.add(id))
    const newItems: ToastAchievementItem[] = newlyUnlocked
      .map((id) => ACHIEVEMENTS.find((achievement) => achievement.id === id))
      .filter((achievement): achievement is NonNullable<typeof achievement> => Boolean(achievement))
      .map((achievement) => ({
        instanceId: `${achievement.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        achievement,
      }))
    if (newItems.length === 0) return
    audio.playAchievement()
    setAchievementToasts((prev) => {
      const existingIds = new Set(prev.map((toast) => toast.achievement.id))
      const deduped = newItems.filter((item) => !existingIds.has(item.achievement.id))
      return [...prev, ...deduped]
    })
  }, [stats.unlockedAchievements])

  const dismissToast = useCallback((instanceId: string) => {
    setAchievementToasts((prev) => prev.filter((toast) => toast.instanceId !== instanceId))
  }, [])

  const handleLiveProgress = useCallback(
    (startAdaptiveLevel: number, info: { adaptiveLevel: number; streak?: number }) => {
      setStats((prev) => {
        const nextUnlocked = evaluateLiveAchievements(prev.unlockedAchievements, {
          startAdaptiveLevel,
          adaptiveLevel: info.adaptiveLevel,
          streak: info.streak,
        })
        if (nextUnlocked.length === prev.unlockedAchievements.length) return prev
        return { ...prev, unlockedAchievements: nextUnlocked }
      })
    },
    [],
  )

  const completeCalibration = (updatedProfile: UserProfile, calibratedLevel: number) => {
    setStats((prev) => applyCalibration(prev, updatedProfile, calibratedLevel))
  }

  const skipCalibration = () => {
    setStats((prev) => ({
      ...prev,
      profile: { ...prev.profile, calibrated: true },
    }))
  }

  const saveProfile = (profile: UserProfile) => {
    setStats((prev) => ({ ...prev, profile }))
  }

  const resetAllProgress = () => {
    const fresh = createInitialStats()
    seenAchievementsRef.current = new Set()
    setAchievementToasts([])
    setStats(fresh)
    saveStats(fresh)
  }

  const finishPuzzle = (input: PuzzleFinishInput): PuzzleResult => {
    const outcome = applyPuzzleResult(stats, input)
    setStats(outcome.stats)
    return outcome.result
  }

  return {
    stats,
    achievementToasts,
    dismissToast,
    handleLiveProgress,
    completeCalibration,
    skipCalibration,
    saveProfile,
    resetAllProgress,
    finishPuzzle,
  }
}
