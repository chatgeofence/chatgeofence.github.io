import { copyFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
const target = 'dist/assets'
// Ship the license notices beside the bundled fonts.
for (const family of ['bitter', 'barlow-condensed', 'fredoka', 'inter']) {
  const source = family === 'inter' ? '@fontsource-variable' : '@fontsource'
  copyFileSync(
    'node_modules/' + source + '/' + family + '/LICENSE',
    target + '/' + family + '-LICENSE.txt',
  )
}
copyFileSync('node_modules/three/LICENSE', target + '/three-LICENSE.txt')

// Workers' static assets binding may omit Content-Length, which is needed
// to serve byte ranges. Build the table from the same files that we ship.
const media = '/studio/media/'
const lengths = Object.fromEntries(
  readdirSync('dist' + media)
    .filter((name) => name.endsWith('.mp4'))
    .sort()
    .map((name) => [media + name, statSync('dist' + media + name).size]),
)
writeFileSync(
  'scripts/film-sizes.json',
  JSON.stringify(lengths, null, 2) + '\n',
)
