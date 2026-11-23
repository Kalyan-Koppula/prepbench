import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import Shell from '../components/Shell'
import appCss from '../index.css?url'
import { APPEARANCE_SCRIPT } from '../lib/appearance'
import { SessionProvider } from '../lib/session'

// Runs before first paint, right after the color-scheme <meta>, so a pinned
// scheme never flashes. Without JS the page simply follows the system.
const THEME_SCRIPT = `try{var t=localStorage.getItem('prepbench-theme');if(t==='light'||t==='dark')document.querySelector('meta[name="color-scheme"]').content=t}catch(e){}`

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'description', content: 'Personal DSA and frontend interview practice.' },
      { title: 'PrepBench' },
      { name: 'theme-color', content: '#f7f8fa', media: '(prefers-color-scheme: light)' },
      { name: 'theme-color', content: '#0f1420', media: '(prefers-color-scheme: dark)' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'manifest', href: '/manifest.webmanifest' },
      { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' },
    ],
  }),
  component: RootComponent,
})

function RootComponent() {
  return (
    // The appearance script sets data-* on <html> before hydration.
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" suppressHydrationWarning />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + APPEARANCE_SCRIPT }} />
        <HeadContent />
      </head>
      <body>
        <SessionProvider>
          <Shell>
            <Outlet />
          </Shell>
        </SessionProvider>
        <Scripts />
      </body>
    </html>
  )
}
