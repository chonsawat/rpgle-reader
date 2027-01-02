import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'

/** สร้าง TanStack Router instance ใหม่สำหรับแต่ละ request (SSR) และ client */
export function getRouter() {
  const router = createRouter({
    routeTree,
    scrollRestoration: true,
  })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
