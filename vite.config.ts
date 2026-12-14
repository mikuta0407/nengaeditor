import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

// GitHub Pages ではリポジトリ名のサブパス (/nengaeditor/) で配信するため、BASE_PATH で切り替える
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [svelte()],
})
