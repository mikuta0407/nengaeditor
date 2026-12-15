import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig, type Plugin } from 'vite'

/**
 * @fontsource の CSS は woff2 と、その予備の woff を両方指している。
 * 今のブラウザはすべて woff2 に対応しているので woff を外し、配信物を半分ほどにする。
 */
const woff2Only = (): Plugin => ({
  name: 'fontsource-woff2-only',
  enforce: 'pre',
  transform(code, id) {
    if (!/@fontsource[\\/].+\.css$/.test(id)) return
    return code.replace(/,\s*url\([^)]+\.woff\)\s*format\(['"]woff['"]\)/g, '')
  },
})

// GitHub Pages ではリポジトリ名のサブパス (/nengaeditor/) で配信するため、BASE_PATH で切り替える
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [woff2Only(), svelte()],
})
