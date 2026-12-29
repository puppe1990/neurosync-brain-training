import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_DUEL_GAME_ID, DUEL_GAMES, findDuelGame, getDuelGameName } from './duelGames'

test('duel game catalog lists math, stroop and grid memory with the math default', () => {
  assert.deepEqual(
    DUEL_GAMES.map((game) => game.id),
    ['math-rush', 'stroop-test', 'grid-memory'],
  )
  assert.deepEqual(
    DUEL_GAMES.map((game) => game.name),
    ['Cálculo Rápido', 'Conflito de Cores', 'Memória Visual'],
  )
  assert.equal(DEFAULT_DUEL_GAME_ID, 'math-rush')
})

test('findDuelGame resolves known games and falls back to math-rush', () => {
  assert.equal(findDuelGame('stroop-test').name, 'Conflito de Cores')
  assert.equal(findDuelGame('grid-memory').name, 'Memória Visual')
  assert.equal(findDuelGame('math-rush').name, 'Cálculo Rápido')
  assert.equal(findDuelGame('chess').id, 'math-rush')
  assert.equal(findDuelGame(undefined).id, 'math-rush')
  assert.equal(getDuelGameName('stroop-test'), 'Conflito de Cores')
  assert.equal(getDuelGameName('grid-memory'), 'Memória Visual')
  assert.equal(getDuelGameName('unknown'), 'Cálculo Rápido')
})
