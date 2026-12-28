export function createDuelBroadcaster() {
  const rooms = new Map()

  function subscribe(code, listener) {
    let listeners = rooms.get(code)
    if (!listeners) {
      listeners = new Set()
      rooms.set(code, listeners)
    }
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) rooms.delete(code)
    }
  }

  function publish(code, payload) {
    const listeners = rooms.get(code)
    if (!listeners) return
    const message = `event: room\ndata: ${JSON.stringify(payload)}\n\n`
    for (const listener of [...listeners]) {
      try {
        listener(message)
      } catch {
        // A dead SSE connection is cleaned up by its own close handler.
      }
    }
  }

  return { subscribe, publish }
}
