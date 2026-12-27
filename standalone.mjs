// Package the Vite entry point for file:// use with no network requests.
import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'

// Preserve the source art, but ship only this season's replacement models.
const retired = new Set([join('public', 'a525.glb'), join('public', 'vcarb01.glb')])
cpSync('public', 'dist', {recursive: true, filter: src => !retired.has(src)})
const licenses = ['three', '@fontsource/orbitron', '@fontsource/rajdhani', '@supabase/supabase-js'].map(
  (pkg) => pkg + '\n' + readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'),
)
licenses.push('Meshoptimizer\n' + readFileSync('node_modules/meshoptimizer/LICENSE.md', 'utf8'))
licenses.push('Rapier 3D\n' + readFileSync('Apache-2.0.txt', 'utf8'))
licenses.push(readFileSync('circuits-LICENSE.txt', 'utf8'))
licenses.push(readFileSync('cover-LICENSE.txt', 'utf8'))
const notice = '<!--\n' + licenses.join('\n\n').replaceAll('--', '- -') + '\n-->'
const html = readFileSync('dist/index.html', 'utf8') + '\n' + notice
writeFileSync('dist/index.html', html)

// When Vite produces code-split vendor chunks for web/Vercel deployment,
// keep dist/ multi-chunked and skip single-file inlining unless STANDALONE=1.
if (html.includes('rel="modulepreload"')) {
  console.log('Code-split web build ready in dist/ (run npm run build:offline for single-file NeonRush.html)')
  process.exit(0)
}

const single = html
  .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/, (_, url) => {
    const path = join('dist', url)
    const css = readFileSync(path, 'utf8').replace(
      /url\(["']?([^"')]+\.(woff2?))["']?\)/g,
      (_, name, format) => {
        const font = readFileSync(join(dirname(path), name)).toString('base64')
        return 'url(data:font/' + format + ';base64,' + font + ')'
      },
    )
    return '<style>' + css + '</style>'
  })
  .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, (_, url) => {
    const js = readFileSync(join('dist', url), 'utf8').replace(/<\/script/gi, '<\\/script')
    return '<script type="module">' + js + '\n</script>'
  })
if (
  !single.includes('<style>') ||
  !single.includes('<script type="module">') ||
  single.includes('./assets/')
) {
  throw new Error('Check the generated asset paths before distributing the offline game.')
}
writeFileSync('dist/NeonRush.html', single)
console.log('Offline game ready in dist/NeonRush.html')
