import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createRotationChallenge,
  getShapeBlockCount,
  getShapeGridSize,
  gridsMatch,
  isRotationOf,
  rotateGridClockwise,
  type ShapeGrid,
} from './shapeGrid'

function grid(rows: number[][]): ShapeGrid {
  return rows.map((row) => row.map(Boolean))
}

test('rotateGridClockwise turns a grid a quarter turn clockwise', () => {
  const original = grid([
    [1, 0, 0],
    [1, 1, 0],
    [0, 0, 0],
  ])
  const rotated = grid([
    [0, 1, 1],
    [0, 1, 0],
    [0, 0, 0],
  ])
  assert.deepEqual(rotateGridClockwise(original), rotated)
})

test('four clockwise rotations return the original grid', () => {
  const original = grid([
    [1, 0, 1],
    [0, 1, 0],
    [0, 1, 1],
  ])
  let current = original
  for (let i = 0; i < 4; i++) current = rotateGridClockwise(current)
  assert.deepEqual(current, original)
})

test('gridsMatch compares dimensions and cells', () => {
  const a = grid([
    [1, 0],
    [0, 1],
  ])
  const b = grid([
    [1, 0],
    [0, 1],
  ])
  const c = grid([
    [1, 0],
    [1, 1],
  ])
  assert.equal(gridsMatch(a, b), true)
  assert.equal(gridsMatch(a, c), false)
  assert.equal(gridsMatch(a, [[true]]), false)
})

test('isRotationOf accepts all four rotations only', () => {
  const base = grid([
    [1, 0, 0],
    [1, 1, 0],
    [0, 0, 0],
  ])
  let rotated = base
  for (let turns = 0; turns < 4; turns++) {
    assert.equal(isRotationOf(base, rotated), true)
    rotated = rotateGridClockwise(rotated)
  }
  const mirrored = grid([
    [1, 1, 0],
    [1, 0, 0],
    [0, 0, 0],
  ])
  assert.equal(isRotationOf(base, mirrored), false)
})

test('grid size grows with the adaptive level', () => {
  assert.equal(getShapeGridSize(1), 3)
  assert.equal(getShapeGridSize(5), 3)
  assert.equal(getShapeGridSize(6), 4)
  assert.equal(getShapeGridSize(13), 4)
  assert.equal(getShapeGridSize(14), 5)
  assert.equal(getShapeGridSize(20), 5)
})

test('block count stays between 3 and cells minus 2', () => {
  for (let level = 1; level <= 20; level++) {
    const size = getShapeGridSize(level)
    const blocks = getShapeBlockCount(level, size)
    assert.ok(blocks >= 3, `level ${level} has ${blocks}`)
    assert.ok(blocks <= size * size - 2, `level ${level} has ${blocks}`)
  }
})

test('generated challenge agrees with isRotationOf', () => {
  for (let level = 1; level <= 20; level++) {
    for (let i = 0; i < 30; i++) {
      const challenge = createRotationChallenge(level)
      assert.equal(
        challenge.isSame,
        isRotationOf(challenge.target, challenge.compare),
        `level ${level} round ${i}`,
      )
    }
  }
})

test('same-rounds always show a valid rotation of the target', () => {
  const alwaysSame = () => 0.9
  for (let level = 1; level <= 20; level += 3) {
    const challenge = createRotationChallenge(level, alwaysSame)
    assert.equal(challenge.isSame, true)
    assert.equal(isRotationOf(challenge.target, challenge.compare), true)
    assert.equal(gridsMatch(challenge.target, challenge.target), true)
  }
  for (const level of [1, 6, 14]) {
    const challenge = createRotationChallenge(level, alwaysSame)
    const size = getShapeGridSize(level)
    assert.equal(challenge.target.length, size)
    assert.equal(challenge.compare.length, size)
    const blocks = challenge.target.flat().filter(Boolean).length
    assert.equal(blocks, getShapeBlockCount(level, size))
  }
})

test('different-rounds never land on a rotated copy of the target', () => {
  const alwaysDifferent = () => 0.1
  for (let level = 1; level <= 20; level++) {
    for (let i = 0; i < 20; i++) {
      const challenge = createRotationChallenge(level, alwaysDifferent)
      assert.equal(challenge.isSame, false)
      assert.equal(isRotationOf(challenge.target, challenge.compare), false)
    }
  }
})

test('grid construction always terminates with the requested block count', () => {
  for (const level of [1, 5, 6, 13, 14, 20]) {
    const challenge = createRotationChallenge(level, () => 0.25)
    const size = getShapeGridSize(level)
    const blocks = challenge.target.flat().filter(Boolean).length
    assert.equal(blocks, getShapeBlockCount(level, size))
  }
})
