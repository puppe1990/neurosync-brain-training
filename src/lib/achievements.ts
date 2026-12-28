/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { COGNITIVE_CATEGORIES, PuzzleResult, UserStats } from '../types'
import { calculateCategoryScores } from './pbsScoring'

export interface AchievementDef {
  id: string
  title: string
  description: string
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'calibrated',
    title: 'Sintonia Inicial',
    description: 'Completou a calibração inicial do perfil cognitivo.',
  },
  {
    id: 'all-categories',
    title: 'Mente Completa',
    description: 'Desbloqueou pontuação em todas as 6 categorias cognitivas.',
  },
  {
    id: 'pbs-500',
    title: 'Acima da Média',
    description: 'Alcançou 500+ de PBS Geral.',
  },
  {
    id: 'pbs-750',
    title: 'Elite Cognitiva',
    description: 'Alcançou 750+ de PBS Geral.',
  },
  {
    id: 'streak-3',
    title: 'Consistência Neural',
    description: 'Manteve uma sequência de 3 dias no Desafio Diário.',
  },
  {
    id: 'precision-95',
    title: 'Precisão Cirúrgica',
    description: 'Concluiu uma sessão com 95% ou mais de precisão.',
  },
  {
    id: 'adaptive-up',
    title: 'Evolução ao Vivo',
    description: 'Elevou o nível adaptativo em tempo real durante uma partida.',
  },
  {
    id: 'in-flow-streak',
    title: 'Em Fluxo',
    description: 'Alcançou 8 acertos consecutivos sem erros durante uma partida.',
  },
  {
    id: 'adaptive-10',
    title: 'Zona de Maestria',
    description: 'Alcançou o Nível Adaptativo 10 ou superior em um desafio.',
  },
]

export function evaluateAchievements(stats: UserStats, latestResult?: PuzzleResult): string[] {
  const unlocked = new Set(stats.unlockedAchievements || [])

  if (stats.profile.calibrated) unlocked.add('calibrated')

  const catScores = calculateCategoryScores(stats.gameRatings)
  if (COGNITIVE_CATEGORIES.every((c) => catScores[c] > 0)) {
    unlocked.add('all-categories')
  }

  if (stats.overallPbs >= 500) unlocked.add('pbs-500')
  if (stats.overallPbs >= 750) unlocked.add('pbs-750')
  if (stats.dailyStreak >= 3) unlocked.add('streak-3')
  if (latestResult && latestResult.accuracy >= 0.95) unlocked.add('precision-95')
  if (
    Object.values(stats.gameRatings).some((r) => r.adaptiveLevel >= 10) ||
    (latestResult && latestResult.adaptiveLevelEnd >= 10)
  ) {
    unlocked.add('adaptive-10')
  }

  return Array.from(unlocked)
}

export function evaluateLiveAchievements(
  currentUnlocked: string[],
  live: { startAdaptiveLevel: number; adaptiveLevel: number; streak?: number },
): string[] {
  const unlocked = new Set(currentUnlocked)

  if (live.adaptiveLevel > live.startAdaptiveLevel) {
    unlocked.add('adaptive-up')
  }
  if ((live.streak ?? 0) >= 8) {
    unlocked.add('in-flow-streak')
  }
  if (live.adaptiveLevel >= 10) {
    unlocked.add('adaptive-10')
  }

  return Array.from(unlocked)
}
