import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mock } from 'bun:test'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { computeSessionPbs, createInitialStats } from '../lib/pbs'
import { writeIdentity } from '../lib/rankingsApi'
import type { DuelRoom } from '../lib/duelApi'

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

function DuelGameStub({
  duelSeed,
  onFinish,
}: {
  duelSeed: number
  onFinish: (score: number, accuracy: number, timeSpent: number) => void
}) {
  return (
    <div data-testid="duel-game" data-seed={String(duelSeed)}>
      <button type="button" onClick={() => onFinish(1500, 0.9, 60000)}>
        Finalizar duelo
      </button>
    </div>
  )
}

const { cleanup, fireEvent, render, screen, waitFor } = await import('@testing-library/react')
const { default: DuelView } = await import('./DuelView')

const originalFetch = globalThis.fetch

function makeStats() {
  const stats = createInitialStats()
  stats.profile = {
    ...stats.profile,
    name: 'Matheus',
    calibrated: true,
    publicRanking: true,
  }
  return stats
}

function makeRoom(overrides: Partial<DuelRoom> = {}): DuelRoom {
  return {
    code: 'ABC234',
    gameId: 'math-rush',
    seed: 482913,
    durationSeconds: 60,
    status: 'waiting',
    createdAt: '2026-12-28T22:00:00.000Z',
    expiresAt: '2026-12-29T00:00:00.000Z',
    host: { playerId: 'p_me', name: 'Matheus', finished: false, result: null },
    guest: null,
    winnerPlayerId: null,
    isDraw: false,
    ...overrides,
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

type FetchCall = { url: string; init?: RequestInit }

function mockFetch(handler: (url: string, init?: RequestInit) => Response) {
  const calls: FetchCall[] = []
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    calls.push({ url, init })
    return handler(url, init)
  }) as typeof fetch
  return calls
}

afterEach(() => {
  cleanup()
  globalThis.fetch = originalFetch
  localStorage.clear()
})

test('DuelView lobby creates a room and shows code, share link and waiting guest', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: makeRoom() }, 201)
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })
  let exited = false

  render(<DuelView stats={makeStats()} onExit={() => (exited = true)} renderGame={DuelGameStub} />)
  assert.ok(screen.getByText('Duelo de Cálculo Rápido'))
  assert.ok(screen.getByRole('button', { name: 'Criar sala' }))

  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))

  await waitFor(() => assert.ok(screen.getByText('ABC234')))
  assert.ok(screen.getByText(/Aguardando adversário/))
  assert.ok(screen.getByRole('button', { name: /Copiar convite/ }))
  assert.match(screen.getByText(/\?duelo=ABC234/).textContent ?? '', /\?duelo=ABC234/)
  assert.equal(calls[0].url, '/api/v1/duels')
  assert.equal(calls[0].init?.method, 'POST')
  const headers = calls[0].init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer ns_tok')

  fireEvent.click(screen.getByRole('button', { name: /Voltar ao menu/ }))
  assert.equal(exited, true)
})

test('DuelView joins a room by code and shows both players', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = makeRoom({
    status: 'ready',
    host: { playerId: 'p_lia', name: 'Lia Vega', finished: false, result: null },
    guest: { playerId: 'p_me', name: 'Matheus', finished: false, result: null },
  })
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels/ABC234/join') return jsonResponse({ room: ready })
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  const input = screen.getByLabelText(/Código da sala/)
  fireEvent.change(input, { target: { value: 'abc234' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

  await waitFor(() => assert.ok(screen.getByText('Lia Vega')))
  assert.ok(screen.getByText('Matheus'))
  assert.ok(screen.getByText('VOCÊ'))
  assert.equal(calls[0].url, '/api/v1/duels/ABC234/join')
  const headers = calls[0].init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer ns_tok')
})

test('DuelView shows the server error when joining an unknown room', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  mockFetch(() => jsonResponse({ error: 'sala não encontrada: ZZZZZZ' }, 404))

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.change(screen.getByLabelText(/Código da sala/), { target: { value: 'ZZZZZZ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

  await waitFor(() => assert.ok(screen.getByText(/sala não encontrada: ZZZZZZ/)))
})

test('DuelView prefixes the join code from an invite link', () => {
  render(
    <DuelView
      stats={makeStats()}
      initialCode="abc234"
      onExit={() => {}}
      renderGame={DuelGameStub}
    />,
  )
  const input = screen.getByLabelText(/Código da sala/) as HTMLInputElement
  assert.equal(input.value, 'ABC234')
})

test('DuelView plays the seeded duel, submits the result and celebrates a win', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = makeRoom({
    status: 'ready',
    host: { playerId: 'p_me', name: 'Matheus', finished: false, result: null },
    guest: { playerId: 'p_guest', name: 'Lia Vega', finished: false, result: null },
  })
  const expectedPbs = computeSessionPbs('math-rush', 1500, 0.9, 6, 'NORMAL')
  const finished = {
    ...ready,
    status: 'finished' as const,
    host: {
      ...ready.host,
      finished: true,
      result: {
        score: 1500,
        accuracy: 0.9,
        sessionPbs: expectedPbs,
        timeSpentMs: 60000,
        finishedAt: '2026-12-28T22:01:00.000Z',
      },
    },
    guest: {
      ...ready.guest!,
      finished: true,
      result: {
        score: 1300,
        accuracy: 0.85,
        sessionPbs: expectedPbs - 30,
        timeSpentMs: 60000,
        finishedAt: '2026-12-28T22:01:03.000Z',
      },
    },
    winnerPlayerId: 'p_me',
  }
  const calls = mockFetch((url, init) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: ready }, 201)
    if (url === '/api/v1/duels/ABC234/result') return jsonResponse({ room: finished })
    assert.equal(init?.method, 'POST')
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByText('Lia Vega')))

  fireEvent.click(screen.getByRole('button', { name: /Jogar minha vez/ }))
  const game = screen.getByTestId('duel-game')
  assert.equal(game.getAttribute('data-seed'), '482913')
  assert.ok(screen.getAllByText(/60s/).length >= 1)

  fireEvent.click(screen.getByRole('button', { name: 'Finalizar duelo' }))

  await waitFor(() => assert.ok(screen.getByText('Você venceu!')))
  const resultCall = calls.find((call) => call.url === '/api/v1/duels/ABC234/result')
  assert.ok(resultCall)
  assert.deepEqual(JSON.parse(String(resultCall.init?.body)), {
    score: 1500,
    accuracy: 0.9,
    sessionPbs: expectedPbs,
    timeSpentMs: 60000,
  })
  const headers = resultCall?.init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer ns_tok')
})

test('DuelView waits for the opponent and refreshes to an opponent win', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = makeRoom({
    status: 'ready',
    host: { playerId: 'p_me', name: 'Matheus', finished: false, result: null },
    guest: { playerId: 'p_guest', name: 'Lia Vega', finished: false, result: null },
  })
  const waiting = {
    ...ready,
    host: {
      ...ready.host,
      finished: true,
      result: {
        score: 1500,
        accuracy: 0.9,
        sessionPbs: 620,
        timeSpentMs: 60000,
        finishedAt: '2026-12-28T22:01:00.000Z',
      },
    },
  }
  const finished = {
    ...waiting,
    status: 'finished' as const,
    guest: {
      ...ready.guest!,
      finished: true,
      result: {
        score: 1700,
        accuracy: 0.95,
        sessionPbs: 720,
        timeSpentMs: 60000,
        finishedAt: '2026-12-28T22:02:00.000Z',
      },
    },
    winnerPlayerId: 'p_guest',
  }
  let roomFetches = 0
  mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: ready }, 201)
    if (url === '/api/v1/duels/ABC234/result') return jsonResponse({ room: waiting })
    if (url === '/api/v1/duels/ABC234') {
      roomFetches += 1
      return jsonResponse({ room: finished })
    }
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: /Jogar minha vez/ })))
  fireEvent.click(screen.getByRole('button', { name: /Jogar minha vez/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Finalizar duelo' }))

  await waitFor(() => assert.ok(screen.getByText(/Aguardando adversário terminar/)))
  fireEvent.click(screen.getByRole('button', { name: /Atualizar/ }))
  await waitFor(() => assert.ok(screen.getByRole('heading', { name: 'Adversário venceu' })))
  assert.ok(roomFetches >= 1)
})

test('DuelView shows draw results and rematch action', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const draw = makeRoom({
    status: 'finished',
    guest: { playerId: 'p_guest', name: 'Lia Vega', finished: false, result: null },
    isDraw: true,
  })
  draw.host = {
    ...draw.host,
    finished: true,
    result: {
      score: 1500,
      accuracy: 0.9,
      sessionPbs: 640,
      timeSpentMs: 60000,
      finishedAt: '2026-12-28T22:01:00.000Z',
    },
  }
  draw.guest = {
    ...draw.guest!,
    finished: true,
    result: {
      score: 1500,
      accuracy: 0.9,
      sessionPbs: 640,
      timeSpentMs: 60000,
      finishedAt: '2026-12-28T22:01:02.000Z',
    },
  }
  mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: draw }, 201)
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByRole('heading', { name: 'Empate!' })))
  assert.ok(screen.getByRole('button', { name: 'Revanche' }))
})

test('DuelView keeps the pending result and offers retry when submit fails', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = makeRoom({
    status: 'ready',
    host: { playerId: 'p_me', name: 'Matheus', finished: false, result: null },
    guest: { playerId: 'p_guest', name: 'Lia Vega', finished: false, result: null },
  })
  let submitAttempts = 0
  mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: ready }, 201)
    if (url === '/api/v1/duels/ABC234/result') {
      submitAttempts += 1
      if (submitAttempts === 1) return jsonResponse({ error: 'falha temporária' }, 500)
      return jsonResponse({
        room: {
          ...ready,
          status: 'finished',
          host: {
            ...ready.host,
            finished: true,
            result: {
              score: 1500,
              accuracy: 0.9,
              sessionPbs: 620,
              timeSpentMs: 60000,
              finishedAt: '2026-12-28T22:01:00.000Z',
            },
          },
          guest: {
            ...ready.guest!,
            finished: true,
            result: {
              score: 1000,
              accuracy: 0.7,
              sessionPbs: 500,
              timeSpentMs: 60000,
              finishedAt: '2026-12-28T22:01:05.000Z',
            },
          },
          winnerPlayerId: 'p_me',
        },
      })
    }
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: /Jogar minha vez/ })))
  fireEvent.click(screen.getByRole('button', { name: /Jogar minha vez/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Finalizar duelo' }))

  await waitFor(() => assert.ok(screen.getByText(/Não foi possível enviar seu resultado/)))
  fireEvent.click(screen.getByRole('button', { name: /Reenviar resultado/ }))
  await waitFor(() => assert.ok(screen.getByText('Você venceu!')))
  assert.equal(submitAttempts, 2)
})
