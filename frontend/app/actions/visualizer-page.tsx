import type { Handle } from 'remix/component'

import { Document } from './document.tsx'
import { Player } from './public/player.tsx'

export function VisualizerPage(handle: Handle<{ apiBase: string }>) {
  return () => (
    <Document title="Audio Visualizer">
      <Player apiBase={handle.props.apiBase} />
    </Document>
  )
}
