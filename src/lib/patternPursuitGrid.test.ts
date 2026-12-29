import test from 'node:test'
import assert from 'node:assert/strict'
import { createSeededRandom, DUEL_LEVEL } from './mathQuestions'
import { generatePatternGrid, PATTERN_ICONS } from './patternPursuitGrid'

test('seeded pattern pursuit grids are identical for the same seed', () => {
  const firstRng = createSeededRandom(482913)
  const secondRng = createSeededRandom(482913)
  for (let index = 0; index < 10; index++) {
    assert.deepEqual(
      generatePatternGrid(DUEL_LEVEL, firstRng),
      generatePatternGrid(DUEL_LEVEL, secondRng),
    )
  }
})

test('different seeds produce different pattern pursuit grids', () => {
  const first = generatePatternGrid(DUEL_LEVEL, createSeededRandom(482913))
  const second = generatePatternGrid(DUEL_LEVEL, createSeededRandom(123456))
  assert.notDeepEqual(first, second)
})

test('pattern pursuit grid size follows the level table and has one target', () => {
  const duel = generatePatternGrid(DUEL_LEVEL, createSeededRandom(482913))
  assert.equal(duel.size, 4)
  assert.equal(duel.cells.length, 16)
  assert.equal(duel.cells.filter((cell) => cell.isTarget).length, 1)
  assert.equal(duel.cells[duel.targetIndex].isTarget, true)
  assert.equal(duel.cells[duel.targetIndex].icon, duel.targetIcon)
  assert.notEqual(duel.mainIcon, duel.targetIcon)
  assert.ok(PATTERN_ICONS.includes(duel.mainIcon))
  assert.ok(PATTERN_ICONS.includes(duel.targetIcon))

  assert.equal(generatePatternGrid(2, createSeededRandom(1)).size, 3)
  assert.equal(generatePatternGrid(5, createSeededRandom(1)).size, 4)
  assert.equal(generatePatternGrid(10, createSeededRandom(1)).size, 5)
  assert.equal(generatePatternGrid(15, createSeededRandom(1)).size, 6)
})

test('all non-target cells use the main icon', () => {
  const round = generatePatternGrid(DUEL_LEVEL, createSeededRandom(987654))
  for (const [index, cell] of round.cells.entries()) {
    if (index === round.targetIndex) continue
    assert.equal(cell.icon, round.mainIcon)
    assert.equal(cell.isTarget, false)
  }
})
