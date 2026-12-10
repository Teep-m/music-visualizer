import { createController } from 'remix/router'

import { assets } from '../assets.ts'
import { routes } from '../routes.ts'
import { VisualizerPage } from './visualizer-page.tsx'

const apiBase = process.env.PUBLIC_API_URL ?? 'http://localhost:8000'

export default createController(routes, {
  actions: {
    async assets(context) {
      return (await assets.fetch(context.request)) ?? new Response('Not Found', { status: 404 })
    },
    home(context) {
      return context.render(<VisualizerPage apiBase={apiBase} />)
    },
  },
})
