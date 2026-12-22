import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // In development the browser talks only to Vite, which passes API calls on. That
  // matches production, where one server handles both, so cookies behave the same.
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
