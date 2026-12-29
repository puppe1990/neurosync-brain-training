import { Resvg } from '@resvg/resvg-js'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolveDuelGame } from './duelGames.js'

const ACTIVE_DUEL_STATUSES = ['waiting', 'ready', 'starting', 'playing']
const FONT_FILES = [
  fileURLToPath(new URL('./fonts/Inter-Bold.ttf', import.meta.url)),
  fileURLToPath(new URL('./fonts/SpaceGrotesk-Bold.ttf', import.meta.url)),
]
let cachedIconHref = null

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function isActiveDuel(room) {
  return ACTIVE_DUEL_STATUSES.includes(room.status)
}

function truncateName(name, maxLength) {
  const clean = String(name ?? '').trim()
  if (clean.length <= maxLength) return clean
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`
}

function normalizeOrigin(origin) {
  return String(origin ?? '').replace(/\/+$/, '')
}

export function buildInviteMeta(room, origin) {
  const base = normalizeOrigin(origin)
  const active = isActiveDuel(room)
  const game = resolveDuelGame(room.gameId)
  const hostName = String(room.host?.name ?? 'Alguém')
  const title = active
    ? `${hostName} te desafiou no NeuroSync`
    : `Duelo de ${game.name} no NeuroSync · ${room.code}`
  const description = active
    ? `Duelo 1v1 em tempo real de ${game.name} (60s). Entre na sala ${room.code} e jogue agora.`
    : `Sala ${room.code} do duelo 1v1 em tempo real do NeuroSync.`
  const imageAlt = active
    ? `${hostName} te desafiou para um duelo de ${game.name} no NeuroSync`
    : `Duelo de ${game.name} no NeuroSync`
  return {
    title,
    description,
    url: `${base}/?duelo=${room.code}`,
    image: `${base}/og/duel/${room.code}.png`,
    imageAlt,
  }
}

function replaceMetaTag(html, attrName, attrValue, content) {
  const pattern = new RegExp(
    `<meta\\s+${attrName}="${escapeRegExp(attrValue)}"\\s+content="[^"]*"\\s*/?>`,
    'i',
  )
  return html.replace(
    pattern,
    `<meta ${attrName}="${attrValue}" content="${escapeHtml(content)}" />`,
  )
}

export function renderInviteHtml(template, room, origin) {
  if (!room) return template
  const meta = buildInviteMeta(room, origin)
  let html = template.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(meta.title)}</title>`,
  )
  const metaTags = [
    ['name', 'description', meta.description],
    ['property', 'og:title', meta.title],
    ['property', 'og:description', meta.description],
    ['property', 'og:url', meta.url],
    ['property', 'og:image', meta.image],
    ['property', 'og:image:alt', meta.imageAlt],
    ['name', 'twitter:title', meta.title],
    ['name', 'twitter:description', meta.description],
    ['name', 'twitter:image', meta.image],
  ]
  const missing = []
  for (const [attrName, attrValue, content] of metaTags) {
    const pattern = new RegExp(
      `<meta\\s+${attrName}="${escapeRegExp(attrValue)}"\\s+content="[^"]*"\\s*/?>`,
      'i',
    )
    if (pattern.test(html)) {
      html = replaceMetaTag(html, attrName, attrValue, content)
    } else {
      missing.push(`<meta ${attrName}="${attrValue}" content="${escapeHtml(content)}" />`)
    }
  }
  if (missing.length > 0) {
    html = html.replace(/<\/head>/i, `${missing.join('\n    ')}\n  </head>`)
  }
  return html
}

function defaultIconHref() {
  if (!cachedIconHref) {
    const icon = readFileSync(new URL('../public/icon-192.png', import.meta.url))
    cachedIconHref = `data:image/png;base64,${icon.toString('base64')}`
  }
  return cachedIconHref
}

export function buildDuelOgSvg(room, { iconHref } = {}) {
  const icon = iconHref ?? defaultIconHref()
  const active = isActiveDuel(room)
  const game = resolveDuelGame(room.gameId)
  const gameUpper = escapeXml(game.name.toUpperCase())
  const badgeText = `1V1 · ${gameUpper} · 60S`
  const badgeWidth = Math.max(338, Math.round(30 + badgeText.length * 11))
  const hostName = escapeXml(truncateName(room.host?.name ?? 'Alguém', 14).toUpperCase())
  const headlineTop = active ? hostName : 'DUELO 1V1'
  const headlineBottom =
    room.status === 'finished' ? 'SALA ENCERRADA' : active ? 'TE DESAFIOU' : 'SALA EXPIRADA'
  const headlineBottomSize = active ? 66 : 54
  const code = escapeXml(room.code)
  const statusText = active ? 'CONVITE DE DUELO' : 'DUELO FINALIZADO'

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <pattern id="grid" width="34" height="34" patternUnits="userSpaceOnUse">
      <path d="M 34 0 L 0 0 0 34" fill="none" stroke="#000000" stroke-opacity="0.055" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="1200" height="630" fill="#fbf5e4"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <circle cx="1125" cy="35" r="355" fill="#2563eb" stroke="#000000" stroke-width="5"/>
  <circle cx="-25" cy="665" r="185" fill="#facc15" stroke="#000000" stroke-width="5"/>
  <rect x="585" y="-72" width="142" height="142" rx="30" fill="#f87171" stroke="#000000" stroke-width="5" transform="rotate(18 656 0)"/>

  <image href="${escapeXml(icon)}" x="70" y="46" width="68" height="68"/>
  <text x="154" y="92" font-family="Space Grotesk" font-weight="700" font-size="34" fill="#111827" letter-spacing="-0.5">NEUROSYNC</text>
  <text x="155" y="115" font-family="Inter" font-weight="700" font-size="12.5" fill="#2563eb" letter-spacing="2.1">BRAIN TRAINING · DUELO 1V1</text>

  <rect x="70" y="148" width="${badgeWidth}" height="36" rx="10" fill="#111827"/>
  <text x="88" y="172" font-family="Inter" font-weight="700" font-size="13.5" fill="#facc15" letter-spacing="1.5">${escapeXml(badgeText)}</text>

  <text x="70" y="286" font-family="Space Grotesk" font-weight="700" font-size="76" fill="#111827" letter-spacing="-1.5">${headlineTop}</text>

  <rect x="80" y="316" width="${active ? 540 : 520}" height="98" rx="16" fill="#000000"/>
  <rect x="70" y="306" width="${active ? 540 : 520}" height="98" rx="16" fill="#2563eb" stroke="#000000" stroke-width="5"/>
  <text x="92" y="${active ? 375 : 369}" font-family="Space Grotesk" font-weight="700" font-size="${headlineBottomSize}" fill="#ffffff">${headlineBottom}</text>

  <text x="70" y="455" font-family="Inter" font-weight="700" font-size="24" fill="#1f2937">${escapeXml(game.description)}</text>
  <text x="70" y="490" font-family="Inter" font-weight="700" font-size="16" fill="#4b5563">${escapeXml(game.ruleLine)}</text>

  <rect x="78" y="526" width="330" height="86" rx="16" fill="#000000"/>
  <rect x="70" y="518" width="330" height="86" rx="16" fill="#ffffff" stroke="#000000" stroke-width="5"/>
  <text x="90" y="545" font-family="Inter" font-weight="700" font-size="11.5" fill="#4b5563" letter-spacing="1.8">CÓDIGO DA SALA</text>
  <text x="90" y="589" font-family="Space Grotesk" font-weight="700" font-size="44" fill="#2563eb" letter-spacing="7">${code}</text>

  <text x="432" y="548" font-family="Space Grotesk" font-weight="700" font-size="23" fill="#111827">ENTRE PELO LINK</text>
  <text x="432" y="574" font-family="Inter" font-weight="700" font-size="14" fill="#4b5563">e jogue agora na mesma sala</text>
  <text x="432" y="598" font-family="Inter" font-weight="700" font-size="12.5" fill="#2563eb">neurosync-brain-training.sites.gestaobem.com</text>

  <g transform="rotate(4 993 332)">
    <rect x="846" y="136" width="310" height="408" rx="32" fill="#000000"/>
    <rect x="838" y="128" width="310" height="408" rx="32" fill="#2563eb" stroke="#000000" stroke-width="5"/>
    <text x="993" y="174" text-anchor="middle" font-family="Inter" font-weight="700" font-size="13" fill="#facc15" letter-spacing="2.4">${statusText}</text>
    <text x="993" y="308" text-anchor="middle" font-family="Space Grotesk" font-weight="700" font-size="126" fill="#ffffff" letter-spacing="-4">1v1</text>
    <line x1="878" y1="334" x2="1108" y2="334" stroke="#ffffff" stroke-opacity="0.35" stroke-width="3"/>
    <text x="993" y="368" text-anchor="middle" font-family="Inter" font-weight="700" font-size="15" fill="#dbeafe">VOCÊ VS ${hostName}</text>
    <rect x="874" y="404" width="238" height="78" rx="16" fill="#fefce8" stroke="#000000" stroke-width="4"/>
    <text x="993" y="432" text-anchor="middle" font-family="Inter" font-weight="700" font-size="11" fill="#4b5563" letter-spacing="1.6">CÓDIGO</text>
    <text x="993" y="470" text-anchor="middle" font-family="Space Grotesk" font-weight="700" font-size="36" fill="#111827" letter-spacing="5">${code}</text>
    <text x="993" y="516" text-anchor="middle" font-family="Inter" font-weight="700" font-size="11.5" fill="#facc15" letter-spacing="1.4">60 SEGUNDOS · PBS DECIDE</text>
  </g>
</svg>`
}

export function renderDuelOgPng(room) {
  const resvg = new Resvg(buildDuelOgSvg(room), {
    fitTo: { mode: 'width', value: 1200 },
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: false,
      defaultFontFamily: 'Inter',
    },
  })
  return resvg.render().asPng()
}
