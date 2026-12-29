/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { RandomSource } from './mathQuestions'

export type TimeAttackDirection = 'UP' | 'RIGHT' | 'DOWN' | 'LEFT'

export type TimeAttackChallenge =
  | {
      kind: 'ARROWS'
      id: number
      sequence: TimeAttackDirection[]
      stepIndex: number
    }
  | {
      kind: 'NUMBERS'
      id: number
      tiles: number[]
      expectedOrder: number[]
      stepIndex: number
      descending: boolean
    }

export const TIME_ATTACK_DIRECTIONS: TimeAttackDirection[] = ['UP', 'RIGHT', 'DOWN', 'LEFT']

function nextChallengeKind(previousKind?: 'ARROWS' | 'NUMBERS'): 'ARROWS' | 'NUMBERS' {
  if (previousKind === 'ARROWS') return 'NUMBERS'
  if (previousKind === 'NUMBERS') return 'ARROWS'
  return 'ARROWS'
}

export function generateTimeAttackChallenge(
  level: number,
  id: number,
  rng: RandomSource,
  previousKind?: 'ARROWS' | 'NUMBERS',
): TimeAttackChallenge {
  const kind = nextChallengeKind(previousKind)
  if (kind === 'ARROWS') {
    const length = level <= 3 ? 3 : level <= 8 ? 4 : level <= 14 ? 5 : 6
    const sequence = Array.from(
      { length },
      () => TIME_ATTACK_DIRECTIONS[Math.floor(rng() * TIME_ATTACK_DIRECTIONS.length)],
    )
    return { kind, id, sequence, stepIndex: 0 }
  }
  const count = level <= 4 ? 4 : level <= 11 ? 5 : 6
  const maxRange = 20 + level * 5
  const pool = new Set<number>()
  while (pool.size < count) {
    pool.add(Math.floor(rng() * maxRange) + 1)
  }
  const tiles = Array.from(pool)
  const descending = level >= 6 && rng() < 0.45
  const expectedOrder = [...tiles].sort((a, b) => (descending ? b - a : a - b))
  return { kind, id, tiles, expectedOrder, stepIndex: 0, descending }
}
