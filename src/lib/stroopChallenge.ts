/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { RandomSource } from './mathQuestions'

export interface StroopColor {
  id: string
  name: string
  hex: string
}

export interface StroopChallenge {
  text: string
  colorHex: string
  correctId: string
  id: number
}

export interface GeneratedStroopChallenge {
  challenge: StroopChallenge
  buttonOrder: StroopColor[]
}

export const STROOP_COLORS: StroopColor[] = [
  { name: 'VERMELHO', hex: '#ef4444', id: 'red' },
  { name: 'AZUL', hex: '#2563eb', id: 'blue' },
  { name: 'VERDE', hex: '#16a34a', id: 'green' },
  { name: 'AMARELO', hex: '#eab308', id: 'yellow' },
  { name: 'LARANJA', hex: '#f97316', id: 'orange' },
  { name: 'ROXO', hex: '#9333ea', id: 'purple' },
]

function shuffleColors(colors: StroopColor[], rng: RandomSource): StroopColor[] {
  const shuffled = [...colors]
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(rng() * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
  }
  return shuffled
}

export function generateStroopChallenge(
  level: number,
  rng: RandomSource,
  counter: number,
): GeneratedStroopChallenge {
  const activePool = level >= 6 ? STROOP_COLORS : STROOP_COLORS.slice(0, 5)
  const congruentChance = Math.max(0.05, 0.45 - level * 0.03)
  let textIdx: number
  let colorIdx: number

  if (rng() < congruentChance) {
    textIdx = colorIdx = Math.floor(rng() * activePool.length)
  } else {
    textIdx = Math.floor(rng() * activePool.length)
    colorIdx = Math.floor(rng() * activePool.length)
    if (textIdx === colorIdx) {
      colorIdx = (colorIdx + 1) % activePool.length
    }
  }

  const buttonOrder = level >= 9 ? shuffleColors(activePool, rng) : [...activePool]
  return {
    challenge: {
      text: activePool[textIdx].name,
      colorHex: activePool[colorIdx].hex,
      correctId: activePool[colorIdx].id,
      id: counter,
    },
    buttonOrder,
  }
}
