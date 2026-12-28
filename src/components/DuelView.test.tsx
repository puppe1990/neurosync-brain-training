import test, { afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { mock } from 'bun:test'
import { act, createElement } from 'react'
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

const { cleanup, fireEvent, render, screen, waitFor } = await import('@testing-library/react')
const { default: DuelView } = await import('./DuelView')

const originalFetch = globalThis.fetch
const originalEventSource = globalThis.EventSource
const originalShare = Object.getOwnPropertyDescriptor(navigator, 'share')
const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')

class FakeEventSource {
  static instances: FakeEventSource[] = []
  url: string
  listeners: Record<string, Array<(event: MessageEvent) => void>> = {}
  onerror: (() => void) | null = null
  closed = false

  constructor(url: string) {
    this.url = url
    FakeEventSource.instances.push(this)
  }

  addEventListener(type: string, listener: (event: MessageEvent) => void) {
    this.listeners[type] = [...(this.listeners[type] ?? []), listener]
  }

  close() {
    this.closed = true
  }

  emitRoom(room: DuelRoom) {
    for (const listener of this.listeners.room ?? []) {
      listener({ data: JSON.stringify({ room }) } as MessageEvent)
    }
  }
}

function DuelGameStub({
  duelSeed,
  onFinish,
  onDuelProgress,
}: {
  duelSeed: number
  onFinish: (score: number, accuracy: number, timeSpent: number) => void
  onDuelProgress?: (progress: { solved: number; mistakes: number; score: number }) => void
}) {
  return (
    <div data-testid="duel-game" data-seed={String(duelSeed)}>
      <button type="button" onClick={() => onFinish(1500, 0.9, 60000)}>
        Finalizar duelo
      </button>
      <button
        type="button"
        onClick={() => onDuelProgress?.({ solved: 3, mistakes: 0, score: 450 })}
      >
        Progresso do duelo
      </button>
    </div>
  )
}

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

function makePlayer(
  playerId: string,
  name: string,
  overrides: Partial<DuelRoom['host']> = {},
): DuelRoom['host'] {
  return {
    playerId,
    name,
    finished: false,
    result: null,
    progress: null,
    ...overrides,
  }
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
    startedAt: null,
    serverNow: '2026-12-28T22:00:00.000Z',
    host: makePlayer('p_me', 'Matheus'),
    guest: null,
    winnerPlayerId: null,
    isDraw: false,
    ...overrides,
  }
}

function readyRoom(): DuelRoom {
  return makeRoom({
    status: 'ready',
    host: makePlayer('p_me', 'Matheus'),
    guest: makePlayer('p_guest', 'Lia Vega'),
  })
}

function startingNowRoom(room = readyRoom()): DuelRoom {
  return {
    ...room,
    status: 'starting',
    startedAt: '2026-12-28T22:00:00.000Z',
    serverNow: '2026-12-28T22:00:00.000Z',
  }
}

const finishedHostResult = {
  score: 1500,
  accuracy: 0.9,
  sessionPbs: computeSessionPbs('math-rush', 1500, 0.9, 6, 'NORMAL'),
  timeSpentMs: 60000,
  finishedAt: '2026-12-28T22:01:00.000Z',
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

beforeEach(() => {
  FakeEventSource.instances = []
  globalThis.EventSource = FakeEventSource as unknown as typeof EventSource
})

afterEach(() => {
  cleanup()
  globalThis.fetch = originalFetch
  if (originalEventSource === undefined) {
    delete (globalThis as { EventSource?: typeof EventSource }).EventSource
  } else {
    globalThis.EventSource = originalEventSource
  }
  localStorage.clear()
  if (originalShare) Object.defineProperty(navigator, 'share', originalShare)
  else delete (navigator as unknown as { share?: unknown }).share
  if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard)
})

test('DuelView lobby creates a room, shows code/link and waits for the guest', async () => {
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
  assert.equal(screen.queryByRole('button', { name: 'Iniciar duelo' }), null)
  assert.equal(screen.queryByRole('button', { name: 'Jogar minha vez' }), null)
  assert.equal(calls[0].url, '/api/v1/duels')
  assert.equal(calls[0].init?.method, 'POST')
  const headers = calls[0].init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer ns_tok')
  assert.ok(FakeEventSource.instances.some((source) => source.url.endsWith('/ABC234/events')))

  fireEvent.click(screen.getByRole('button', { name: /Voltar ao menu/ }))
  assert.equal(exited, true)
})

test('DuelView joins a room by code and shows both players with Iniciar duelo', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = makeRoom({
    status: 'ready',
    host: makePlayer('p_lia', 'Lia Vega'),
    guest: makePlayer('p_me', 'Matheus'),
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
  assert.ok(screen.getByRole('button', { name: 'Iniciar duelo' }))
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

test('DuelView starts a synchronized countdown from the server clock', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = readyRoom()
  const starting = {
    ...ready,
    status: 'starting' as const,
    serverNow: '2026-12-28T22:00:00.000Z',
    startedAt: '2026-12-28T22:00:03.000Z',
  }
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: ready }, 201)
    if (url === '/api/v1/duels/ABC234/start') return jsonResponse({ room: starting })
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Iniciar duelo' })))

  fireEvent.click(screen.getByRole('button', { name: 'Iniciar duelo' }))

  await waitFor(() => assert.ok(screen.getByText('3')))
  assert.equal(screen.queryByTestId('duel-game'), null)
  const startCall = calls.find((call) => call.url === '/api/v1/duels/ABC234/start')
  assert.ok(startCall)
  assert.equal(startCall.init?.method, 'POST')
  const headers = startCall.init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer ns_tok')
})

test('DuelView starts playing, submits the result and celebrates a win', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = readyRoom()
  const finished = {
    ...ready,
    status: 'finished' as const,
    host: { ...ready.host, finished: true, result: finishedHostResult },
    guest: {
      ...ready.guest!,
      finished: true,
      result: {
        score: 1300,
        accuracy: 0.85,
        sessionPbs: finishedHostResult.sessionPbs - 30,
        timeSpentMs: 60000,
        finishedAt: '2026-12-28T22:01:03.000Z',
      },
    },
    winnerPlayerId: 'p_me',
  }
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: ready }, 201)
    if (url === '/api/v1/duels/ABC234/start') return jsonResponse({ room: startingNowRoom(ready) })
    if (url === '/api/v1/duels/ABC234/result') return jsonResponse({ room: finished })
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Iniciar duelo' })))
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar duelo' }))

  await waitFor(() => assert.ok(screen.getByTestId('duel-game')))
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
    sessionPbs: finishedHostResult.sessionPbs,
    timeSpentMs: 60000,
  })
  const headers = resultCall.init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer ns_tok')
})

test('DuelView sends live progress and receives opponent progress and finish via SSE', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = readyRoom()
  const hostLive = {
    ...ready,
    status: 'playing' as const,
    startedAt: '2026-12-28T21:59:52.000Z',
    host: {
      ...ready.host,
      progress: { solved: 3, mistakes: 0, score: 450, updatedAt: '2026-12-28T22:00:20.000Z' },
    },
  }
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: ready }, 201)
    if (url === '/api/v1/duels/ABC234/start') return jsonResponse({ room: startingNowRoom(ready) })
    if (url === '/api/v1/duels/ABC234/progress') return jsonResponse({ room: hostLive })
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Iniciar duelo' })))
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar duelo' }))
  await waitFor(() => assert.ok(screen.getByTestId('duel-game')))

  fireEvent.click(screen.getByRole('button', { name: 'Progresso do duelo' }))
  await waitFor(() => assert.ok(screen.getByText('3 acertos')))
  assert.ok(screen.getByText('450 pts'))
  const progressCall = calls.find((call) => call.url === '/api/v1/duels/ABC234/progress')
  assert.ok(progressCall)
  assert.deepEqual(JSON.parse(String(progressCall.init?.body)), {
    solved: 3,
    mistakes: 0,
    score: 450,
  })

  const source = FakeEventSource.instances.find((instance) =>
    instance.url.endsWith('/ABC234/events'),
  )
  assert.ok(source)
  await act(async () => {
    source.emitRoom({
      ...ready,
      status: 'playing',
      startedAt: '2026-12-28T21:59:52.000Z',
      host: hostLive.host,
      guest: {
        ...ready.guest!,
        progress: { solved: 5, mistakes: 1, score: 750, updatedAt: '2026-12-28T22:00:22.000Z' },
      },
    })
  })
  await waitFor(() => assert.ok(screen.getByText('5 acertos')))
  assert.ok(screen.getByText('750 pts'))

  await act(async () => {
    source.emitRoom({
      ...ready,
      status: 'finished',
      startedAt: '2026-12-28T21:59:52.000Z',
      host: { ...hostLive.host, finished: true, result: finishedHostResult },
      guest: {
        ...ready.guest!,
        finished: true,
        result: {
          score: 1700,
          accuracy: 0.95,
          sessionPbs: 720,
          timeSpentMs: 60000,
          finishedAt: '2026-12-28T22:01:03.000Z',
        },
      },
      winnerPlayerId: 'p_guest',
    })
  })
  await waitFor(() => assert.ok(screen.getByRole('heading', { name: 'Adversário venceu' })))
})

test('DuelView waits for the opponent and refreshes to an opponent win', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = readyRoom()
  const waiting = {
    ...ready,
    status: 'playing' as const,
    startedAt: '2026-12-28T21:59:52.000Z',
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
      progress: { solved: 8, mistakes: 1, score: 1200, updatedAt: '2026-12-28T22:00:50.000Z' },
    },
    guest: {
      ...ready.guest!,
      progress: { solved: 4, mistakes: 0, score: 600, updatedAt: '2026-12-28T22:00:40.000Z' },
    },
  }
  const finished = {
    ...waiting,
    status: 'finished' as const,
    guest: {
      ...waiting.guest,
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
    if (url === '/api/v1/duels/ABC234/start') return jsonResponse({ room: startingNowRoom(ready) })
    if (url === '/api/v1/duels/ABC234/result') return jsonResponse({ room: waiting })
    if (url === '/api/v1/duels/ABC234') {
      roomFetches += 1
      return jsonResponse({ room: finished })
    }
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Iniciar duelo' })))
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar duelo' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Finalizar duelo' })))
  fireEvent.click(screen.getByRole('button', { name: 'Finalizar duelo' }))

  await waitFor(() => assert.ok(screen.getByText(/Aguardando adversário terminar/)))
  assert.ok(screen.getByText('4 acertos'))
  fireEvent.click(screen.getByRole('button', { name: /Atualizar/ }))
  await waitFor(() => assert.ok(screen.getByRole('heading', { name: 'Adversário venceu' })))
  assert.ok(roomFetches >= 1)
})

test('DuelView shows draw results and rematch action', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const draw = makeRoom({
    status: 'finished',
    guest: makePlayer('p_guest', 'Lia Vega'),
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
  const ready = readyRoom()
  let submitAttempts = 0
  mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: ready }, 201)
    if (url === '/api/v1/duels/ABC234/start') return jsonResponse({ room: startingNowRoom(ready) })
    if (url === '/api/v1/duels/ABC234/result') {
      submitAttempts += 1
      if (submitAttempts === 1) return jsonResponse({ error: 'falha temporária' }, 500)
      return jsonResponse({
        room: {
          ...ready,
          status: 'finished',
          host: { ...ready.host, finished: true, result: finishedHostResult },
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
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Iniciar duelo' })))
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar duelo' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Finalizar duelo' })))
  fireEvent.click(screen.getByRole('button', { name: 'Finalizar duelo' }))

  await waitFor(() => assert.ok(screen.getByText(/Não foi possível enviar seu resultado/)))
  fireEvent.click(screen.getByRole('button', { name: /Reenviar resultado/ }))
  await waitFor(() => assert.ok(screen.getByText('Você venceu!')))
  assert.equal(submitAttempts, 2)
})

test('DuelView shares the invite through navigator.share when available', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: makeRoom() }, 201)
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })
  const shareCalls: Array<{ title?: string; text?: string; url?: string }> = []
  Object.defineProperty(navigator, 'share', {
    configurable: true,
    value: async (data: { title?: string; text?: string; url?: string }) => {
      shareCalls.push(data)
    },
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByText('ABC234')))

  fireEvent.click(screen.getByRole('button', { name: /Compartilhar convite/ }))

  await waitFor(() => assert.equal(shareCalls.length, 1))
  assert.equal(shareCalls[0].title, 'Matheus te desafiou no NeuroSync')
  assert.match(shareCalls[0].text ?? '', /sala ABC234/)
  assert.equal(shareCalls[0].url, `${window.location.origin}/?duelo=ABC234`)
})

test('DuelView falls back to copying the invite when Web Share is unavailable', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: makeRoom() }, 201)
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })
  Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })
  const copied: string[] = []
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (text: string) => {
        copied.push(text)
      },
    },
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByText('ABC234')))

  fireEvent.click(screen.getByRole('button', { name: /Compartilhar convite/ }))

  await waitFor(() => assert.equal(copied.length, 1))
  assert.equal(copied[0], `${window.location.origin}/?duelo=ABC234`)
  await waitFor(() => assert.ok(screen.getAllByText('Link copiado!').length >= 1))
})
