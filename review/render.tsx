import { renderToStaticMarkup } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import App from '../src/App'
import { host } from './host'

export const guide = host.snapshot!.guide
export function render(path: string) {
  const base = import.meta.env.BASE_URL
  return renderToStaticMarkup(
    <StaticRouter basename={base} location={base + path}>
      <App />
    </StaticRouter>,
  )
}
