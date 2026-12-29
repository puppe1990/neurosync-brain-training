import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_DUEL_GAME_ID, DUEL_GAMES, findDuelGame, getDuelGameName } from './duelGames'

test('duel game catalog lists all seven games with the math default', () => {
  assert.deepEqual(
    DUEL_GAMES.map((game) => game.id),
    [
      'math-rush',
      'stroop-test',
      'grid-memory',
      'shape-stack',
      'pattern-pursuit',
      'neural-react',
      'time-attack',
    ],
  )
  assert.deepEqual(
    DUEL_GAMES.map((game) => game.name),
    [
      'Cálculo Rápido',
      'Conflito de Cores',
      'Memória Visual',
      'Rotação Mental',
      'Pattern Pursuit',
      'Neural React',
      'Time Attack',
    ],
  )
  assert.equal(DEFAULT_DUEL_GAME_ID, 'math-rush')
})

test('findDuelGame resolves known games and falls back to math-rush', () => {
  assert.equal(findDuelGame('stroop-test').name, 'Conflito de Cores')
  assert.equal(findDuelGame('grid-memory').name, 'Memória Visual')
  assert.equal(findDuelGame('shape-stack').name, 'Rotação Mental')
  assert.equal(findDuelGame('pattern-pursuit').name, 'Pattern Pursuit')
  assert.equal(findDuelGame('neural-react').name, 'Neural React')
  assert.equal(findDuelGame('time-attack').name, 'Time Attack')
  assert.equal(findDuelGame('math-rush').name, 'Cálculo Rápido')
  assert.equal(findDuelGame('chess').id, 'math-rush')
  assert.equal(findDuelGame(undefined).id, 'math-rush')
  assert.equal(getDuelGameName('stroop-test'), 'Conflito de Cores')
  assert.equal(getDuelGameName('grid-memory'), 'Memória Visual')
  assert.equal(getDuelGameName('shape-stack'), 'Rotação Mental')
  assert.equal(getDuelGameName('pattern-pursuit'), 'Pattern Pursuit')
  assert.equal(getDuelGameName('neural-react'), 'Neural React')
  assert.equal(getDuelGameName('time-attack'), 'Time Attack')
  assert.equal(getDuelGameName('unknown'), 'Cálculo Rápido')
})
