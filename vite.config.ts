import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { test: /node_modules\/(?:react|react-dom|scheduler)\//, name: 'react-vendor', priority: 20 },
            { test: /node_modules\/@supabase\//, name: 'supabase-vendor', priority: 15 },
            { test: /node_modules\/@tanstack\//, name: 'query-vendor', priority: 10 },
          ],
        },
      },
    },
  },
})
