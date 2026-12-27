import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Resvg } from '@resvg/resvg-js'
import { site } from './shared/config.ts'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'pilot-shell',
      transformIndexHtml(html) {
        return html.replace('__SITE__', site.name).replace('__DESCRIPTION__', site.description)
      },
      generateBundle(_, bundle) {
        const svg = readFileSync('public/icon.svg')
        // CSS font URLs are outside Vite's JavaScript license inventory.
        const fontLicenses = ['archivo', 'dm-sans'].map((name) =>
          readFileSync('node_modules/@fontsource-variable/' + name + '/LICENSE', 'utf8'),
        )
        this.emitFile({
          type: 'asset',
          fileName: 'font-licenses.txt',
          source: fontLicenses.join('\n\n'),
        })
        const icons = [192, 512].map((width) => {
          const src = `/icon-${width}.png`
          const image = new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng()
          this.emitFile({ type: 'asset', fileName: src.slice(1), source: new Uint8Array(image) })
          return { src, sizes: `${width}x${width}`, type: 'image/png', purpose: 'any' }
        })
        const manifest = JSON.stringify({
          name: site.name,
          short_name: site.name,
          description: site.description,
          id: '/',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          theme_color: '#0d0e10',
          background_color: '#0d0e10',
          icons,
          lang: 'en-CA',
        })
        this.emitFile({ type: 'asset', fileName: 'site.webmanifest', source: manifest })
        const shell = [
          '/',
          '/site.webmanifest',
          '/icon.svg',
          ...icons.map((i) => i.src),
          ...Object.keys(bundle)
            .filter((p) => p.startsWith('assets/'))
            .map((p) => '/' + p),
        ]
        const worker = readFileSync('scripts/service-worker.js', 'utf8')
        const version = createHash('sha256')
          .update(worker + manifest + JSON.stringify(shell) + readFileSync('index.html', 'utf8'))
          .update(svg)
          .digest('hex')
          .slice(0, 12)
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: worker.replace('__VERSION__', version).replace('__SHELL__', JSON.stringify(shell)),
        })
      },
    },
  ],
  build: { target: 'es2022', reportCompressedSize: true, license: { fileName: 'licenses.txt' } },
})
