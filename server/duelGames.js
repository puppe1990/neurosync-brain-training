/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const DUEL_GAMES = {
  'math-rush': {
    id: 'math-rush',
    name: 'Cálculo Rápido',
    sequenceLabel: 'contas',
    description: 'Duelo 1v1 em tempo real de Cálculo Rápido.',
    ruleLine: 'Mesma sequência de contas para os dois · 60 segundos · PBS decide.',
  },
  'stroop-test': {
    id: 'stroop-test',
    name: 'Conflito de Cores',
    sequenceLabel: 'cores',
    description: 'Duelo 1v1 em tempo real de Conflito de Cores.',
    ruleLine: 'Mesma sequência de cores para os dois · 60 segundos · PBS decide.',
  },
  'grid-memory': {
    id: 'grid-memory',
    name: 'Memória Visual',
    sequenceLabel: 'padrões',
    description: 'Duelo 1v1 em tempo real de Memória Visual.',
    ruleLine: 'Mesma sequência de padrões para os dois · 60 segundos · PBS decide.',
  },
  'shape-stack': {
    id: 'shape-stack',
    name: 'Rotação Mental',
    sequenceLabel: 'grades',
    description: 'Duelo 1v1 em tempo real de Rotação Mental.',
    ruleLine: 'Mesma sequência de grades para os dois · 60 segundos · PBS decide.',
  },
  'pattern-pursuit': {
    id: 'pattern-pursuit',
    name: 'Pattern Pursuit',
    sequenceLabel: 'grades',
    description: 'Duelo 1v1 em tempo real de Pattern Pursuit.',
    ruleLine: 'Mesma sequência de grades para os dois · 60 segundos · PBS decide.',
  },
  'neural-react': {
    id: 'neural-react',
    name: 'Neural React',
    sequenceLabel: 'estímulos',
    description: 'Duelo 1v1 em tempo real de Neural React.',
    ruleLine: 'Mesma sequência de estímulos para os dois · 60 segundos · PBS decide.',
  },
  'time-attack': {
    id: 'time-attack',
    name: 'Time Attack',
    sequenceLabel: 'desafios',
    description: 'Duelo 1v1 em tempo real de Time Attack.',
    ruleLine: 'Mesma sequência de desafios para os dois · 60 segundos · PBS decide.',
  },
}

export const DUEL_GAME_IDS = Object.keys(DUEL_GAMES)

function resolveDuelGame(gameId) {
  return DUEL_GAMES[gameId] ?? DUEL_GAMES['math-rush']
}

export { resolveDuelGame }
