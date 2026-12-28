import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'
import { defineConfig } from 'vite'

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Rewrites the service worker precache list with the hashed files actually
      // emitted to dist/, so a first visit is enough for the app to work offline.
      {
        name: 'pwa-precache-manifest',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return
          }
          const distDir = path.resolve(__dirname, 'dist')
          const swPath = path.join(distDir, 'sw.js')
          if (!fs.existsSync(swPath)) {
            return
          }
          const listFiles = (dir: string): string[] =>
            fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
              const full = path.join(dir, entry.name)
              return entry.isDirectory() ? listFiles(full) : [full]
            })
          const files = listFiles(distDir)
            .map((file) => `/${path.relative(distDir, file).split(path.sep).join('/')}`)
            .filter((file) => file !== '/sw.js' && file !== '/og.jpg')
          const source = fs.readFileSync(swPath, 'utf8')
          fs.writeFileSync(
            swPath,
            source.replace(`'__PRECACHE__'`, JSON.stringify(['/', ...files])),
          )
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react', 'motion'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/api': {
          target: `http://127.0.0.1:${process.env.API_PORT || 8787}`,
          changeOrigin: false,
        },
      },
    },
  }
})
