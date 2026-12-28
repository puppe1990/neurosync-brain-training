import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mock } from 'bun:test'
import { act, createElement } from 'react'
import type { ReactNode } from 'react'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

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

const { cleanup, fireEvent, render, screen, waitFor } = await import('@testing-library/react')
const { default: RankingModal } = await import('./RankingModal')
const { createInitialStats } = await import('../lib/pbs')

const originalFetch = globalThis.fetch

function makeStats() {
  const stats = createInitialStats()
  stats.profile = { ...stats.profile, name: 'Matheus', calibrated: true, publicRanking: true }
  return stats
}

function rankingPayload() {
  return {
    board: 'overall',
    ageGroup: null,
    limit: 25,
    total: 1,
    entries: [
      {
        rank: 1,
        playerId: 'p_lia',
        name: 'Lia Vega',
        ageGroup: '25-34',
        pbs: 812,
        gamesPlayed: 18,
        updatedAt: '2026-12-28T22:00:00.000Z',
      },
    ],
    me: null,
  }
}

afterEach(() => {
  cleanup()
  globalThis.fetch = originalFetch
  localStorage.clear()
})

test('RankingModal opens on the public ranking and switches to cohort comparison', async () => {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify(rankingPayload()), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })) as typeof fetch
  let closed = false

  render(<RankingModal stats={makeStats()} onClose={() => (closed = true)} />)

  const publicTab = screen.getByRole('tab', { name: 'Ranking Público' })
  const cohortTab = screen.getByRole('tab', { name: 'Comparar Faixa' })
  assert.equal(publicTab.getAttribute('aria-selected'), 'true')
  await waitFor(() => assert.ok(screen.getByText('Lia Vega')))
  assert.ok(screen.getByText('Ranking público de jogadores'))

  await act(async () => {
    fireEvent.click(cohortTab)
  })
  assert.equal(cohortTab.getAttribute('aria-selected'), 'true')
  assert.ok(screen.getByText(/Referência populacional/))
  assert.ok(screen.getByText('Escala de Medalhas PBS (0 – 1.000)'))
  assert.equal(screen.queryByText('Lia Vega'), null)

  await act(async () => {
    fireEvent.click(publicTab)
  })
  await waitFor(() => assert.ok(screen.getByText('Lia Vega')))

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
  })
  assert.equal(closed, true)
})

test('RankingModal honors initialTab cohort for the stats shortcut', () => {
  render(<RankingModal stats={makeStats()} initialTab="cohort" onClose={() => {}} />)
  const cohortTab = screen.getByRole('tab', { name: 'Comparar Faixa' })
  assert.equal(cohortTab.getAttribute('aria-selected'), 'true')
  assert.ok(screen.getByText(/Referência populacional/))
})
