/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IconName } from '../icons'

export interface DuelGameDefinition {
  id: string
  name: string
  category: string
  icon: IconName
  tagline: string
  ruleSummary: string
  sequenceLabel: string
}

export const DEFAULT_DUEL_GAME_ID = 'math-rush'

export const DUEL_GAMES: DuelGameDefinition[] = [
  {
    id: 'math-rush',
    name: 'Cálculo Rápido',
    category: 'Agilidade Mental',
    icon: 'Calculator',
    tagline: 'Resolva contas na mesma sequência do adversário.',
    ruleSummary: 'Mesma sequência de contas para os dois · 60 segundos · PBS decide.',
    sequenceLabel: 'contas',
  },
  {
    id: 'stroop-test',
    name: 'Conflito de Cores',
    category: 'Foco',
    icon: 'Palette',
    tagline: 'Identifique a cor da fonte, não a palavra escrita.',
    ruleSummary: 'Mesma sequência de cores para os dois · 60 segundos · PBS decide.',
    sequenceLabel: 'cores',
  },
]

export function findDuelGame(gameId?: string | null): DuelGameDefinition {
  return DUEL_GAMES.find((game) => game.id === gameId) ?? DUEL_GAMES[0]
}

export function getDuelGameName(gameId?: string | null): string {
  return findDuelGame(gameId).name
}
