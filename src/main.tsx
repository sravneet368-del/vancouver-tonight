import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'
import './theme.css'
import './layout.css'
import './forms.css'

const base = import.meta.env.BASE_URL
// Pages adds a trailing slash to directory requests. Keep in-app return paths canonical.
if (
  base !== '/' &&
  location.pathname.startsWith(base) &&
  location.pathname !== base &&
  location.pathname.endsWith('/')
) {
  history.replaceState(
    history.state,
    '',
    location.pathname.slice(0, -1) + location.search + location.hash,
  )
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter basename={base}>
    <App />
  </BrowserRouter>,
)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(base + 'sw.js').catch(() => {
      // Some private browsing modes disable offline storage. Online browsing still works.
    })
  })
}
