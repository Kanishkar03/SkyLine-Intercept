// Turn this Vite build into a portable, network-independent local game.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve, extname } from 'node:path'
import { spawnSync } from 'node:child_process'

const types = {
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
}
const read = (path) => readFileSync(path, 'utf8')
function inline(path) {
  const type = types[extname(path)]
  if (!type) throw new Error('Unknown file type ' + path)
  return 'data:' + type + ';base64,' + readFileSync(path).toString('base64')
}
const root = resolve('dist')
let html = read(resolve(root, 'index.html'))
const js = / <script type="module"[^>]*src="([^"]+)"><\/script>/
const css = /<link rel="stylesheet"[^>]*href="([^"]+)">/
const entry = resolve(root, html.match(js)[1])
const style = resolve(root, html.match(css)[1])
const source = read(entry).replace(/<\/script/gi, '<\\/script')
const checked = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: source })
if (checked.status !== 0) throw new Error(String(checked.stderr))
const sheet = read(style).replace(/url\(([^)]+)\)/g, (_, url) => {
  const path = resolve(dirname(style), url.replace(/["']/g, ''))
  return path.endsWith('specter-photo.webp') ? 'var(--cover-photo)' : 'url(' + inline(path) + ')'
})
const art = inline(resolve(root, 'specter-photo.webp'))
const notices = read(resolve(root, 'THIRD-PARTY-NOTICES.txt')).replace(/<\/script/gi, '<\\/script')
html = html
  .replace(js, () => '<script type="module">' + source + '</script>')
  .replace(css, () => '<style>:root{--cover-photo:url(' + art + ')}' + sheet + '</style>')
  .replace(/<link rel="preload"[^>]*>/, '')
  .replace(
    /src="\.\/(lagoon|harbor|fjord|rift|city|caldera|polar)\.webp"/g,
    (_, id) => 'src="' + inline(resolve(root, id + '.webp')) + '"',
  )
  .replace('./wing.svg', () => inline(resolve(root, 'wing.svg')))
  .replace('</body>', () => '<script type="text/plain" id="notices">' + notices + '</script></body>')
if (
  /<(script|link|img) [^>]*(?:src|href)="(?!data:)/.test(html) ||
  !sheet.includes('var(--cover-photo)')
)
  throw new Error('Incomplete offline export')
writeFileSync('Play.html', html)
console.log('Built Play.html', Buffer.byteLength(html), 'bytes')
