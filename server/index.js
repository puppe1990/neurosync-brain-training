import express from 'express'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createApp } from './app.js'
import { createRankingsStore, resolveDatabasePath } from './rankingsStore.js'

const port = Number(process.env.PORT || 8787)
const host = process.env.HOST || '0.0.0.0'
const databasePath = resolveDatabasePath()
const distDir = resolve(process.cwd(), 'dist')

const store = createRankingsStore({ databasePath })
await store.init()
const app = createApp({ store })

if (existsSync(distDir)) {
  app.use(
    express.static(distDir, {
      index: false,
      maxAge: '1h',
      setHeaders(res, filePath) {
        if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache')
        }
      },
    }),
  )
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.sendFile(join(distDir, 'index.html'))
  })
}

const server = app.listen(port, host, () => {
  console.log(`[neurosync] listening on http://${host}:${port} · sqlite ${databasePath}`)
})

function shutdown() {
  server.close(async () => {
    await store.close()
    process.exit(0)
  })
  setTimeout(() => process.exit(1), 5000).unref()
}

process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
