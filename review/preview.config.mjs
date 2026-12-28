const base = '/vancouver-tonight/'
export default {
  base,
  appType: 'mpa',
  envDir: false,
  build: { outDir: '.local/pages-site' },
  // Varying responses by Origin can make precached scripts unavailable offline.
  preview: { host: '127.0.0.1', port: 8799, strictPort: true, cors: false },
  plugins: [
    {
      name: 'pages-directory-links',
      configurePreviewServer(server) {
        // GitHub Pages redirects a directory request before serving index.html.
        server.middlewares.use((request, response, next) => {
          const { pathname, search } = new URL(request.url, 'http://127.0.0.1')
          if (pathname.startsWith(base) && /[a-z0-9-]$/.test(pathname) && !pathname.includes('.')) {
            response.writeHead(301, { Location: pathname + '/' + search }).end()
            return
          }
          next()
        })
      },
    },
  ],
}
