/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GameRating, TrainingSession } from '../types'
import { updateGameRating } from './pbsScoring'

export type ChartGranularity = 'DAY' | 'SESSION'
export type ChartRange = '7D' | '30D' | 'ALL'

export interface ChartPoint {
  key: string
  label: string
  fullDateLabel: string
  pbs: number
  sessionPbs: number
  delta: number | null
  accuracy: number
  matchesCount: number
}

export interface ChartSeriesQuery {
  sessions: TrainingSession[]
  metric: string
  granularity: ChartGranularity
  range: ChartRange
  nowMs?: number
}

interface RawEntry {
  timestamp: string
  pbs: number
  sessionPbs: number
  accuracy: number
}

const DAY_MS = 24 * 60 * 60 * 1000

function toLocalDayKey(iso: string): string {
  const date = new Date(iso)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatDayShort(dayKey: string): string {
  const [, month, day] = dayKey.split('-')
  return `${day}/${month}`
}

function formatDayFull(dayKey: string): string {
  const [year, month, day] = dayKey.split('-')
  return `${day}/${month}/${year}`
}

function cutoffForRange(range: ChartRange, nowMs: number): number {
  if (range === '7D') return nowMs - 7 * DAY_MS
  if (range === '30D') return nowMs - 30 * DAY_MS
  return 0
}

function collectOverallEntries(sessions: TrainingSession[]): RawEntry[] {
  const entries: RawEntry[] = []
  for (const session of sessions) {
    const result = session.results[0]
    if (!result) continue
    const pbs =
      typeof session.overallPbsAfter === 'number'
        ? session.overallPbsAfter
        : (result.sessionPbs ?? 0)
    entries.push({
      timestamp: session.timestamp,
      pbs,
      sessionPbs: result.sessionPbs ?? pbs,
      accuracy: result.accuracy ?? 0,
    })
  }
  return entries
}

function collectGameEntries(sessions: TrainingSession[], metric: string): RawEntry[] {
  const entries: RawEntry[] = []
  let runningRating: GameRating | undefined
  for (const session of sessions) {
    for (const result of session.results) {
      if (result.puzzleId !== metric) continue
      const sessionPbs = result.sessionPbs ?? 0
      runningRating = updateGameRating(
        runningRating,
        metric,
        sessionPbs,
        result.adaptiveLevelEnd ?? 3,
      )
      entries.push({
        timestamp: session.timestamp,
        pbs: runningRating.pbs,
        sessionPbs,
        accuracy: result.accuracy ?? 0,
      })
    }
  }
  return entries
}

function toSessionPoints(entries: RawEntry[]): ChartPoint[] {
  return entries.map((entry, index) => {
    const date = new Date(entry.timestamp)
    const timeStr = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    const dayStr = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
    const previousPbs = index > 0 ? entries[index - 1].pbs : null
    return {
      key: `${entry.timestamp}-${index}`,
      label: `#${index + 1}`,
      fullDateLabel: `${dayStr} às ${timeStr}`,
      pbs: entry.pbs,
      sessionPbs: entry.sessionPbs,
      delta: previousPbs !== null ? entry.pbs - previousPbs : null,
      accuracy: entry.accuracy,
      matchesCount: 1,
    }
  })
}

function toDailyPoints(entries: RawEntry[]): ChartPoint[] {
  const dayMap = new Map<
    string,
    { closingPbs: number; bestSessionPbs: number; accuracySum: number; count: number }
  >()
  for (const entry of entries) {
    const dayKey = toLocalDayKey(entry.timestamp)
    const existing = dayMap.get(dayKey)
    if (!existing) {
      dayMap.set(dayKey, {
        closingPbs: entry.pbs,
        bestSessionPbs: entry.sessionPbs,
        accuracySum: entry.accuracy,
        count: 1,
      })
      continue
    }
    existing.closingPbs = entry.pbs
    existing.bestSessionPbs = Math.max(existing.bestSessionPbs, entry.sessionPbs)
    existing.accuracySum += entry.accuracy
    existing.count += 1
  }
  const dayEntries = Array.from(dayMap.entries())
  return dayEntries.map(([dayKey, aggregate], index) => {
    const previousPbs = index > 0 ? dayEntries[index - 1][1].closingPbs : null
    return {
      key: dayKey,
      label: formatDayShort(dayKey),
      fullDateLabel: formatDayFull(dayKey),
      pbs: aggregate.closingPbs,
      sessionPbs: aggregate.bestSessionPbs,
      delta: previousPbs !== null ? aggregate.closingPbs - previousPbs : null,
      accuracy: aggregate.accuracySum / aggregate.count,
      matchesCount: aggregate.count,
    }
  })
}

export function buildChartPoints({
  sessions,
  metric,
  granularity,
  range,
  nowMs = Date.now(),
}: ChartSeriesQuery): ChartPoint[] {
  const sorted = [...sessions].sort(
    (left, right) => new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime(),
  )
  const rawEntries =
    metric === 'OVERALL' ? collectOverallEntries(sorted) : collectGameEntries(sorted, metric)
  const cutoffMs = cutoffForRange(range, nowMs)
  const filtered =
    cutoffMs === 0
      ? rawEntries
      : rawEntries.filter((entry) => new Date(entry.timestamp).getTime() >= cutoffMs)
  if (filtered.length === 0) return []
  return granularity === 'SESSION' ? toSessionPoints(filtered) : toDailyPoints(filtered)
}
