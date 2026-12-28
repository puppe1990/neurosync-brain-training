/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createClient } from '@libsql/client'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDuelStore } from './duelStore.js'
import { createPlayerStore } from './playerStore.js'

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SCHEMA_PATH = join(ROOT_DIR, 'schema.sql')
const DEFAULT_DB_PATH = join(ROOT_DIR, 'data', 'neurosync.sqlite')

export function resolveDatabasePath(raw = process.env.DATABASE_PATH) {
  const configured = String(raw || '').trim()
  if (!configured) return DEFAULT_DB_PATH
  const withoutScheme = configured.startsWith('file:')
    ? configured.slice('file:'.length)
    : configured
  return isAbsolute(withoutScheme) ? withoutScheme : resolve(ROOT_DIR, withoutScheme)
}

export function createRankingsStore({
  databasePath,
  client: providedClient,
  now = () => Date.now(),
} = {}) {
  const dbPath = databasePath || resolveDatabasePath()
  let client = providedClient ?? null
  let initialized = false

  async function db() {
    if (!client) {
      mkdirSync(dirname(dbPath), { recursive: true })
      client = createClient({ url: `file:${dbPath}` })
    }
    return client
  }

  async function init() {
    if (initialized) return
    const connection = await db()
    await connection.execute('PRAGMA journal_mode = WAL')
    await connection.execute('PRAGMA busy_timeout = 5000')
    await connection.execute('PRAGMA foreign_keys = ON')
    await connection.executeMultiple(readFileSync(SCHEMA_PATH, 'utf8'))
    // Older deployments created duel_rooms before realtime start existed.
    const duelColumns = await connection.execute('PRAGMA table_info(duel_rooms)')
    const columnNames = new Set(duelColumns.rows.map((column) => column.name))
    if (!columnNames.has('started_at')) {
      await connection.execute('ALTER TABLE duel_rooms ADD COLUMN started_at TEXT')
    }
    initialized = true
  }

  async function close() {
    if (client) {
      client.close()
      client = null
    }
    initialized = false
  }

  async function query(sql, args = []) {
    const connection = await db()
    return connection.execute({ sql, args })
  }

  const playerStore = createPlayerStore({ query, ensureReady: init })
  const duelStore = createDuelStore({ query, ensureReady: init, now })

  return {
    databasePath: dbPath,
    init,
    close,
    ...playerStore,
    ...duelStore,
  }
}
