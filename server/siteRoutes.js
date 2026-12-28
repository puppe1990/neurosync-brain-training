import express from 'express'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { normalizeDuelCode } from './duelRules.js'
import { renderDuelOgPng, renderInviteHtml } from './invitePreview.js'

function requestOrigin(req) {
  return `${req.protocol}://${req.get('host')}`
}

export function registerSiteRoutes(app, { distDir, store }) {
  if (!existsSync(distDir)) return
  const indexTemplate = readFileSync(join(distDir, 'index.html'), 'utf8')
  const ogCache = new Map()

  app.get('/og/duel/:file', async (req, res) => {
    const match = /^([A-Za-z0-9]{6})\.png$/.exec(req.params.file)
    const code = match ? normalizeDuelCode(match[1]) : null
    if (!code) {
      res.status(404).json({ error: `og inválido: ${req.params.file}` })
      return
    }
    try {
      const room = await store.getDuel(code)
      if (!room) {
        res.status(404).json({ error: `sala não encontrada: ${match[1]}` })
        return
      }
      const cacheKey = `${room.code}:${room.host?.name ?? ''}:${room.status}`
      let image = ogCache.get(cacheKey)
      if (!image) {
        image = Buffer.from(renderDuelOgPng(room))
        if (ogCache.size > 200) ogCache.clear()
        ogCache.set(cacheKey, image)
      }
      res.set('Content-Type', 'image/png')
      res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
      res.send(image)
    } catch {
      res.status(500).json({ error: 'falha ao gerar a imagem do convite' })
    }
  })

  app.get(['/', '/index.html'], async (req, res) => {
    const rawCode = typeof req.query.duelo === 'string' ? req.query.duelo : ''
    const code = normalizeDuelCode(rawCode)
    let html = indexTemplate
    if (code) {
      try {
        const room = await store.getDuel(code)
        if (room) html = renderInviteHtml(indexTemplate, room, requestOrigin(req))
      } catch {
        html = indexTemplate
      }
    }
    res.set('Cache-Control', 'no-cache')
    res.type('html').send(html)
  })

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

  app.get(/^(?!\/api\/|\/og\/|\/assets\/).*/, (_req, res) => {
    res.set('Cache-Control', 'no-cache')
    res.type('html').send(indexTemplate)
  })
}
