import {
  mkdirSync,
  writeFileSync,
  copyFileSync,
  readdirSync,
  readFileSync,
  unlinkSync,
} from 'node:fs'
// Pages serves the main branch root. Only replace files with known generated names.
const target = 'studio-assets'
mkdirSync(target, { recursive: true })
const assets = readdirSync('dist/assets')
for (const path of readdirSync(target)) {
  if (
    !assets.includes(path) &&
    (/^(index|Templates|town|main|Landing|Town|three|preload-helper|maplibre-gl-worker|inter-latin-wght-normal|(?:bitter|barlow-condensed|fredoka)-latin-700-normal)-[\w-]+\.(css|woff2|js|png)$/.test(
      path,
    ) ||
      /^coffee-passport-[\w-]+\.(mp4|jpg)$/.test(path))
  )
    unlinkSync(target + '/' + path)
}
for (const path of assets)
  copyFileSync('dist/assets/' + path, target + '/' + path)
const html = readFileSync('dist/index.html', 'utf8')
if (!html.includes('src="./assets/')) throw Error('Unexpected build paths')
writeFileSync('index.html', html.replaceAll('./assets/', './studio-assets/'))
