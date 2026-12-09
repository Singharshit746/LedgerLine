import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const policy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "connect-src 'self' https:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')
const headers = {
  'Content-Security-Policy': policy + "; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

export default defineConfig({
  envPrefix: [],
  envDir: false,
  build: { sourcemap: false },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'ledgerline-production-security',
      apply: 'build',
      transformIndexHtml: {
        order: 'pre',
        handler: () => [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
            injectTo: 'head-prepend',
          },
        ],
      },
      generateBundle() {
        const lines = Object.entries(headers).map(([name, value]) => '  ' + name + ': ' + value)
        this.emitFile({
          type: 'asset',
          fileName: '_headers',
          source: ['/*', ...lines, ''].join('\n'),
        })
      },
    },
  ],
  server: {
    port: 5173,
    cors: false,
  },
  preview: {
    port: 4173,
    cors: false,
    headers,
  },
})
