import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import type { PublicRankingsResponse } from '../lib/rankingsApi'

if (!GlobalRegistrator.isRegistered) {
  GlobalRegistrator.register()
}
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const { act, cleanup, fireEvent, render, screen, waitFor } = await import('@testing-library/react')
const { default: PublicRankingPanel } = await import('./PublicRankingPanel')
const { writeIdentity } = await import('../lib/rankingsApi')

const originalFetch = globalThis.fetch

function makeEntry(overrides: Partial<PublicRankingsResponse['entries'][number]> = {}) {
  return {
    rank: 1,
    playerId: 'p_lia',
    name: 'Lia Vega',
    ageGroup: '25-34' as const,
    pbs: 812,
    gamesPlayed: 18,
    updatedAt: '2026-12-28T22:00:00.000Z',
    ...overrides,
  }
}

function makeResponse(overrides: Partial<PublicRankingsResponse> = {}): PublicRankingsResponse {
  return {
    board: 'overall',
    ageGroup: null,
    limit: 25,
    total: 2,
    entries: [
      makeEntry(),
      makeEntry({
        rank: 2,
        playerId: 'p_rafa',
        name: 'Rafa Mendes',
        pbs: 776,
        gamesPlayed: 14,
      }),
    ],
    me: null,
    ...overrides,
  }
}

function mockFetch(handler: (url: string, init?: RequestInit) => Promise<Response> | Response) {
  const calls: Array<{ url: string; init?: RequestInit }> = []
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    calls.push({ url, init })
    return handler(url, init)
  }) as typeof fetch
  return calls
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

afterEach(() => {
  cleanup()
  globalThis.fetch = originalFetch
  localStorage.clear()
})

test('PublicRankingPanel loads the public ranking and highlights the local player', async () => {
  writeIdentity({ id: 'p_rafa', token: 'ns_token' })
  const calls = mockFetch(() =>
    jsonResponse(
      makeResponse({
        me: makeEntry({
          rank: 2,
          playerId: 'p_rafa',
          name: 'Rafa Mendes',
          pbs: 776,
          gamesPlayed: 14,
        }),
      }),
    ),
  )

  await act(async () => {
    render(<PublicRankingPanel />)
  })

  await waitFor(() => assert.ok(screen.getByText('Lia Vega')))
  assert.ok(screen.getByText('Rafa Mendes'))
  assert.ok(screen.getByText('VOCÊ'))
  assert.ok(screen.getByText('2 jogadores no ranking'))
  assert.match(calls[0].url, /limit=25/)
  assert.match(calls[0].url, /playerId=p_rafa/)
})

test('PublicRankingPanel switches boards and requests the selected game board', async () => {
  const calls = mockFetch((url) =>
    url.includes('board=math-rush')
      ? jsonResponse(
          makeResponse({
            board: 'math-rush',
            total: 1,
            entries: [makeEntry({ name: 'Caio Nunes', pbs: 853, gamesPlayed: 4 })],
          }),
        )
      : jsonResponse(makeResponse()),
  )

  await act(async () => {
    render(<PublicRankingPanel />)
  })
  await waitFor(() => assert.ok(screen.getByText('Lia Vega')))

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Cálculo Rápido' }))
  })

  await waitFor(() => assert.ok(screen.getByText('Caio Nunes')))
  assert.equal(calls.length, 2)
  assert.match(calls[1].url, /board=math-rush/)
  assert.ok(screen.getByText(/4 partidas/))
})

test('PublicRankingPanel filters by age group', async () => {
  const calls = mockFetch(() => jsonResponse(makeResponse()))
  await act(async () => {
    render(<PublicRankingPanel />)
  })
  await waitFor(() => assert.ok(screen.getByText('Lia Vega')))

  await act(async () => {
    fireEvent.change(screen.getByLabelText(/Faixa etária/), { target: { value: '25-34' } })
  })

  await waitFor(() => assert.equal(calls.length, 2))
  assert.match(calls[1].url, /ageGroup=25-34/)
})

test('PublicRankingPanel pins the local player when outside the top list', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_token' })
  mockFetch(() =>
    jsonResponse(
      makeResponse({
        me: makeEntry({ rank: 42, playerId: 'p_me', name: 'Matheus', pbs: 670, gamesPlayed: 13 }),
      }),
    ),
  )
  await act(async () => {
    render(<PublicRankingPanel />)
  })
  await waitFor(() => assert.ok(screen.getByText('Sua posição')))
  assert.ok(screen.getByText('42º'))
  assert.ok(screen.getByText('Matheus'))
})

test('PublicRankingPanel shows an honest empty state before anyone plays', async () => {
  mockFetch(() => jsonResponse(makeResponse({ total: 0, entries: [], me: null })))
  await act(async () => {
    render(<PublicRankingPanel />)
  })
  await waitFor(() => assert.ok(screen.getByText('Ninguém no ranking ainda')))
  assert.ok(screen.getByText(/Jogue uma partida para ser o primeiro/))
})

test('PublicRankingPanel shows an offline-friendly error and retries', async () => {
  let attempts = 0
  mockFetch(() => {
    attempts++
    if (attempts === 1) return jsonResponse({ error: 'falha' }, 500)
    return jsonResponse(makeResponse())
  })
  await act(async () => {
    render(<PublicRankingPanel />)
  })
  await waitFor(() => assert.ok(screen.getByText('Ranking público indisponível')))
  assert.ok(screen.getByText(/continua jogando normalmente/))

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Tentar Novamente' }))
  })
  await waitFor(() => assert.ok(screen.getByText('Lia Vega')))
  assert.equal(attempts, 2)
})

test('PublicRankingPanel explains how to enter when the player has no public row yet', async () => {
  mockFetch(() => jsonResponse(makeResponse({ total: 2, entries: [makeEntry()], me: null })))
  await act(async () => {
    render(<PublicRankingPanel />)
  })
  await waitFor(() => assert.ok(screen.getByText(/mantenha “Aparecer no ranking público” ligado/)))
})
