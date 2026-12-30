import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const isDemo = mode === 'demo' || process.env.VITE_DEMO_MODE === 'true';
  return {
    base: isDemo ? './' : '/',
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:4000',
          changeOrigin: true,
        },
      },
    },
    define: isDemo ? { 'import.meta.env.VITE_DEMO_MODE': JSON.stringify('true') } : {},
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/__tests__/setup.ts'],
      css: true,
    },
  };
});

