/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ShapeGrid = boolean[][]

export interface RotationChallenge {
  target: ShapeGrid
  compare: ShapeGrid
  isSame: boolean
}

export type GridRandomSource = () => number

/**
 * Rotates a square boolean grid 90 degrees clockwise.
 */
export function rotateGridClockwise(grid: ShapeGrid): ShapeGrid {
  const size = grid.length
  const rotated: ShapeGrid = Array.from({ length: size }, () => Array<boolean>(size).fill(false))
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      rotated[col][size - 1 - row] = grid[row][col]
    }
  }
  return rotated
}

export function gridsMatch(a: ShapeGrid, b: ShapeGrid): boolean {
  if (a.length !== b.length) return false
  for (let row = 0; row < a.length; row++) {
    if (a[row].length !== b[row].length) return false
    for (let col = 0; col < a[row].length; col++) {
      if (a[row][col] !== b[row][col]) return false
    }
  }
  return true
}

/**
 * True when `candidate` equals `base` under any of the four 90-degree rotations.
 */
export function isRotationOf(base: ShapeGrid, candidate: ShapeGrid): boolean {
  let current = base
  for (let turns = 0; turns < 4; turns++) {
    if (gridsMatch(current, candidate)) return true
    current = rotateGridClockwise(current)
  }
  return false
}

export function getShapeGridSize(level: number): number {
  if (level <= 5) return 3
  if (level <= 13) return 4
  return 5
}

export function getShapeBlockCount(level: number, size: number): number {
  return Math.min(size * size - 2, Math.max(3, Math.round(size + level * 0.45)))
}

function buildRandomGrid(size: number, blockCount: number, rng: GridRandomSource): ShapeGrid {
  const grid: ShapeGrid = Array.from({ length: size }, () => Array<boolean>(size).fill(false))
  // Partial Fisher-Yates over cell indexes: always terminates with exactly
  // blockCount blocks, even if a seeded rng keeps returning the same value.
  const cells = Array.from({ length: size * size }, (_, index) => index)
  for (let i = 0; i < blockCount; i++) {
    const pick = i + Math.floor(rng() * (cells.length - i))
    const chosen = cells[pick]
    cells[pick] = cells[i]
    cells[i] = chosen
    grid[Math.floor(chosen / size)][chosen % size] = true
  }
  return grid
}

function rotateTimes(grid: ShapeGrid, turns: number): ShapeGrid {
  let current = grid
  for (let i = 0; i < turns; i++) {
    current = rotateGridClockwise(current)
  }
  return current
}

function flipCell(grid: ShapeGrid, row: number, col: number): ShapeGrid {
  const copy = grid.map((line) => [...line])
  copy[row][col] = !copy[row][col]
  return copy
}

function buildAlteredGrid(base: ShapeGrid, rng: GridRandomSource, maxAttempts = 15): ShapeGrid {
  const size = base.length
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const flipped = flipCell(base, Math.floor(rng() * size), Math.floor(rng() * size))
    const candidate = rotateTimes(flipped, Math.floor(rng() * 4))
    if (!isRotationOf(base, candidate)) return candidate
  }
  // Symmetric grids can survive several random flips; scan each cell so an
  // "altered" round is never accidentally a rotated copy of the target.
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const candidate = flipCell(base, row, col)
      if (!isRotationOf(base, candidate)) return candidate
    }
  }
  throw new Error(`unable to build a non-rotational grid for size ${size}`)
}

/**
 * Builds one Rotação Mental round: `target` and a rotated/altered `compare`.
 * `isSame` is guaranteed to agree with `isRotationOf(target, compare)`.
 */
export function createRotationChallenge(
  level: number,
  rng: GridRandomSource = Math.random,
): RotationChallenge {
  const size = getShapeGridSize(level)
  const blockCount = getShapeBlockCount(level, size)
  const target = buildRandomGrid(size, blockCount, rng)
  const isSame = rng() > 0.5
  const compare = isSame
    ? rotateTimes(target, Math.floor(rng() * 3) + 1)
    : buildAlteredGrid(target, rng)
  return { target, compare, isSame }
}
