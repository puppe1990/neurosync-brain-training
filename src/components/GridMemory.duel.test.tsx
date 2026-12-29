import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mock } from 'bun:test'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { createSeededRandom, DUEL_LEVEL } from '../lib/mathQuestions'
import { generateGridMemoryRound } from '../lib/gridMemoryRound'

if (!GlobalRegistrator.isRegistered) {
  GlobalRegistrator.register()
}
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const MOTION_PROPS = new Set([
  'initial',
  'animate',
  'exit',
  'transition',
  'whileHover',
  'whileTap',
  'whileInView',
  'viewport',
  'layout',
  'layoutId',
  'variants',
  'custom',
  'drag',
])

function motionElement(tag: string) {
  return function MotionStub({
    children,
    ...props
  }: Record<string, unknown> & { children?: ReactNode }) {
    const domProps = Object.fromEntries(
      Object.entries(props).filter(([key]) => !MOTION_PROPS.has(key)),
    )
    return createElement(tag, domProps, children)
  }
}

mock.module('motion/react', () => {
  const motionComponents: Record<string, ReturnType<typeof motionElement>> = {}
  return {
    motion: new Proxy(motionComponents, {
      get: (cache, tag: string) => (cache[tag] ??= motionElement(tag)),
    }),
    AnimatePresence: ({ children }: { children?: ReactNode }) => children,
  }
})

mock.module('../lib/audio', () => ({
  audio: {
    playCorrect() {},
    playWrong() {},
    playTick() {},
    playComplete() {},
    playAchievement() {},
    setMusicMode() {},
    setMusicEnabled() {},
  },
}))

const { cleanup, fireEvent, render, screen, waitFor } = await import('@testing-library/react')
const { default: GridMemory } = await import('./GridMemory')

afterEach(() => cleanup())

function tileButtons() {
  return screen.getAllByRole('button')
}

test('duel grid memory uses fixed level 6, seeded pattern and reports progress', async () => {
  const seed = 482913
  const round = generateGridMemoryRound(DUEL_LEVEL, createSeededRandom(seed))
  const progressEvents: Array<{ solved: number; mistakes: number; score: number }> = []

  render(
    <GridMemory
      difficulty="HARD"
      initialAdaptiveLevel={12}
      duelSeed={seed}
      onFinish={() => {}}
      onDuelProgress={(progress) => progressEvents.push(progress)}
    />,
  )

  assert.ok(screen.getByText('Duelo 1v1'))
  assert.ok(screen.getByText('Nv. 6 · 4×4'))
  await waitFor(() => assert.ok(screen.getByText('RECUPERE O PADRÃO')), { timeout: 5000 })

  const tiles = tileButtons()
  assert.equal(tiles.length, round.totalCells)
  for (const cell of round.sequence) {
    fireEvent.click(tiles[cell])
  }

  await waitFor(() => assert.equal(progressEvents.length, 1))
  assert.equal(progressEvents[0].solved, 1)
  assert.equal(progressEvents[0].mistakes, 0)
  assert.ok([90, 180].includes(progressEvents[0].score))
})

test('duel grid memory reports a mistake when clicking a cell outside the pattern', async () => {
  const seed = 482913
  const round = generateGridMemoryRound(DUEL_LEVEL, createSeededRandom(seed))
  const wrongCell = Array.from({ length: round.totalCells }, (_, index) => index).find(
    (index) => !round.sequence.includes(index),
  )
  assert.ok(wrongCell !== undefined)
  const progressEvents: Array<{ solved: number; mistakes: number; score: number }> = []

  render(
    <GridMemory
      difficulty="NORMAL"
      initialAdaptiveLevel={2}
      duelSeed={seed}
      onFinish={() => {}}
      onDuelProgress={(progress) => progressEvents.push(progress)}
    />,
  )

  await waitFor(() => assert.ok(screen.getByText('RECUPERE O PADRÃO')), { timeout: 5000 })
  fireEvent.click(tileButtons()[wrongCell])

  await waitFor(() => assert.equal(progressEvents.length, 1))
  assert.deepEqual(progressEvents[0], { solved: 0, mistakes: 1, score: 0 })
  assert.ok(screen.getByText('Nv. 6 · 4×4'))
})
