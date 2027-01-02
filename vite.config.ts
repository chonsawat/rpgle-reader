import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

process.env.BROWSER = 'brave' // or 'firefox', 'msedge', etc.

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    tanstackStart(),
    nitro(),
    // react's vite plugin must come after start's vite plugin
    viteReact(),
    VitePWA({
      registerType: 'autoUpdate',
      // ใช้ client-side registration ใน __root.tsx แทนการ inject เข้า index.html (SSR)
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/icon-512.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,png,svg,ico,webmanifest}'],
        // แอปเป็น SSR ไม่มี static index.html สำหรับ SPA fallback
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'pages-cache',
              networkTimeoutSeconds: 3,
            },
          },
        ],
      },
      manifest: {
        name: 'RPGLE Reader',
        short_name: 'RPGLEReader',
        description: 'An RPGLE source code reader',
        display: 'standalone',
        start_url: '/',
        theme_color: '#20305a',
        background_color: '#ffffff',
        icons: [
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      devOptions: {
        enabled: true,
        type: 'module',
      },
    }),
  ],
})
