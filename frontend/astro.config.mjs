import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  output: 'static',
  image: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        pathname: '/**',
      },
    ],
  },
  vite: {
    optimizeDeps: {
      include: ['three'],
    },
    build: {
      chunkSizeWarningLimit: 600,
    },
  },
  server: {
    port: 4321,
    host: true
  }
});
