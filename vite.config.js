import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  build: {
    rollupOptions: {
      output: {
        banner: '/*! Copyright © 2026 Diana Demianets. All rights reserved. Copying or reuse without written permission is prohibited. Contact: demianets20@gmail.com */',
      },
    },
  },
});
