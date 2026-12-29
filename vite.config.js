import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

// The production build is a single file, playable offline even from file://.
export default defineConfig({
  base: './',
  server: { watch: { ignored: ['**/Petalshot.html', '**/tmp/**'] } },
  optimizeDeps: { entries: ['index.html'] },
  build: {
    target: 'es2022',
    assetsInlineLimit: 12_000_000,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 6000,
    rollupOptions: { output: { inlineDynamicImports: true } }
  },
  plugins: [{
    name: 'petalshot-offline',
    apply: 'build',
    transform(code, id) {
      // EZ Tree embeds stock bark and leaves. The grove uses custom materials.
      if (id.endsWith('/@dgreenheck/ez-tree/build/ez-tree.es.js')) {
        return code.replace(/data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+/g,
          'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=')
      }
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const inline = (url) => {
          const key = url.replace(/^\.\//, '')
          const file = bundle[key]
          delete bundle[key]
          return file.type === 'chunk' ? file.code : file.source
        }
        const notices = ['three', '@dgreenheck/ez-tree', '@fontsource/fredoka', '@fontsource/nunito']
          .map(pkg => readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8')).join('\n')
        return html
          .replace(/<script [^>]*src="([^"]+)"[^>]*><\/script>/g, (_, url) =>
            '<script type="module">' + inline(url).replaceAll('</script', '<\\/script') + '</script>')
          .replace(/<link rel="stylesheet" [^>]*href="([^"]+)"[^>]*>/g, (_, url) =>
            '<style>' + inline(url) + '</style>')
          .replace('</body>', () => '<!--\n' + notices + '\n-->\n</body>')
      }
    }
  }]
})
