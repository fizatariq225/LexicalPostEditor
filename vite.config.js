import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
    server: {
    host: true,
    allowedHosts: [
      '3c3c76d07285.ngrok-free.app'
    ]}
})