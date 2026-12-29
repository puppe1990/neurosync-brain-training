import test, { afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import DuelGameStub from './DuelGameStub'
import {
  makePlayer,
  DuelView,
  FakeEventSource,
  fireEvent,
  jsonResponse,
  makeRoom,
  makeStats,
  mockFetch,
  render,
  resetDuelTestEnv,
  restoreDuelTestEnv,
  screen,
  waitFor,
  writeIdentity,
} from './duelViewTestKit'

beforeEach(() => {
  resetDuelTestEnv()
})

afterEach(() => {
  restoreDuelTestEnv()
})

test('DuelView lobby creates a room, shows code/link and waits for the guest', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: makeRoom() }, 201)
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })
  let exited = false

  render(<DuelView stats={makeStats()} onExit={() => (exited = true)} renderGame={DuelGameStub} />)
  assert.ok(screen.getByRole('heading', { name: 'Duelo 1v1' }))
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

test('DuelView picks Conflito de Cores in the lobby and creates a stroop room', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const shareCalls: Array<{ title?: string; text?: string; url?: string }> = []
  Object.defineProperty(navigator, 'share', {
    configurable: true,
    value: async (data: { title?: string; text?: string; url?: string }) => {
      shareCalls.push(data)
    },
  })
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels')
      return jsonResponse({ room: makeRoom({ gameId: 'stroop-test' }) }, 201)
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  assert.ok(screen.getByRole('button', { name: /Cálculo Rápido/ }))
  fireEvent.click(screen.getByRole('button', { name: /Conflito de Cores/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))

  await waitFor(() => assert.ok(screen.getByText('ABC234')))
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { gameId: 'stroop-test' })
  assert.ok(screen.getAllByText(/Conflito de Cores/).length >= 1)

  fireEvent.click(screen.getByRole('button', { name: /Compartilhar convite/ }))
  await waitFor(() => assert.equal(shareCalls.length, 1))
  assert.match(shareCalls[0].text ?? '', /Conflito de Cores/)
})

test('DuelView picks Memória Visual in the lobby and creates a grid-memory room', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels')
      return jsonResponse({ room: makeRoom({ gameId: 'grid-memory' }) }, 201)
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: /Memória Visual/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))

  await waitFor(() => assert.ok(screen.getByText('ABC234')))
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { gameId: 'grid-memory' })
  assert.ok(screen.getAllByText(/Memória Visual/).length >= 1)
})

test('DuelView picks Rotação Mental in the lobby and creates a shape-stack room', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels')
      return jsonResponse({ room: makeRoom({ gameId: 'shape-stack' }) }, 201)
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: /Rotação Mental/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))

  await waitFor(() => assert.ok(screen.getByText('ABC234')))
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { gameId: 'shape-stack' })
  assert.ok(screen.getAllByText(/Rotação Mental/).length >= 1)
})

test('DuelView picks Pattern Pursuit in the lobby and creates a pattern-pursuit room', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels')
      return jsonResponse({ room: makeRoom({ gameId: 'pattern-pursuit' }) }, 201)
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: /Pattern Pursuit/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))

  await waitFor(() => assert.ok(screen.getByText('ABC234')))
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { gameId: 'pattern-pursuit' })
  assert.ok(screen.getAllByText(/Pattern Pursuit/).length >= 1)
})

test('DuelView picks Neural React in the lobby and creates a neural-react room', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels')
      return jsonResponse({ room: makeRoom({ gameId: 'neural-react' }) }, 201)
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: /Neural React/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))

  await waitFor(() => assert.ok(screen.getByText('ABC234')))
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { gameId: 'neural-react' })
  assert.ok(screen.getAllByText(/Neural React/).length >= 1)
})

test('DuelView picks Time Attack in the lobby and creates a time-attack room', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels')
      return jsonResponse({ room: makeRoom({ gameId: 'time-attack' }) }, 201)
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: /Time Attack/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))

  await waitFor(() => assert.ok(screen.getByText('ABC234')))
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { gameId: 'time-attack' })
  assert.ok(screen.getAllByText(/Time Attack/).length >= 1)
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
