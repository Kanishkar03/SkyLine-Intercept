import '@fontsource/anton/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { createRoot } from 'react-dom/client'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow/latin-900-italic.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-800.css'
import './ui/game.css'
import './ui/deck.css'
import './ui/operations.css'
import './ui/strike.css'
import './ui/night.css'
import './ui/arena.css'
import { Game } from './ui/bridge'
import { App } from './ui/App'
// The terrain previews and Canvas share image assets even in the portable build.
for (const id of ['harbor', 'lagoon', 'fjord', 'rift', 'city', 'caldera', 'polar']) {
  const source = document.getElementById(id) as HTMLImageElement
  document.documentElement.style.setProperty('--' + id + '-map', 'url("' + source.src + '")')
}
const game = new Game(document.querySelector<HTMLCanvasElement>('#flight')!)
createRoot(document.getElementById('root')!).render(<App game={game} />)
