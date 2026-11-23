import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'
import { NotFound } from './components/NotFound'
import { motionAllowed } from './lib/appearance'

export function getRouter() {
  return createRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: 'intent',
    defaultNotFoundComponent: NotFound,
    // Page changes cross-fade; tab, filter and query changes stay instant.
    defaultViewTransition: { types: ({ pathChanged }) => (pathChanged && motionAllowed() ? ['page'] : false) },
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
