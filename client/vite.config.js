import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // In development, the browser calls /api on the Vite server, which forwards it to the backend.
  server: { proxy: { '/api': 'http://localhost:5000' } },
});
