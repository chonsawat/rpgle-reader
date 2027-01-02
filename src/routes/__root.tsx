import { useEffect } from 'react'
import type { ReactNode } from 'react'
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import indexCss from '../index.css?url'
import appCss from '../App.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'theme-color', content: '#20305a' },
      { name: 'description', content: 'An RPGLE source code reader' },
      { title: 'RPGLE Reader' },
    ],
    links: [
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'apple-touch-icon', href: '/icons/icon-512.png' },
      { rel: 'manifest', href: '/manifest.webmanifest' },
      { rel: 'stylesheet', href: indexCss },
      { rel: 'stylesheet', href: appCss },
    ],
  }),
  component: RootComponent,
})

function RootComponent() {
  // ลงทะเบียน Service Worker ฝั่ง client เท่านั้นเพื่อไม่ให้กระทบ SSR
  useEffect(() => {
    let active = true
    import('virtual:pwa-register')
      .then(({ registerSW }) => {
        if (!active) return
        registerSW({ immediate: true })
      })
      .catch(() => {
        // ข้ามเงียบ ๆ หาก environment ไม่รองรับ service worker
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  )
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
