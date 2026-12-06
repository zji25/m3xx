import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // served from https://<user>.github.io/m3xx/ via github pages
  base: '/m3xx/',
})
