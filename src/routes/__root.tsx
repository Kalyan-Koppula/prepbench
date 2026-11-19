import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import Shell from '../components/Shell'
import appCss from '../index.css?url'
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
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Schibsted+Grotesk:wght@400;500;600;700;800&display=swap',
      },
    ],
  }),
  component: RootComponent,
})

function RootComponent() {
  return (
    <html lang="en">
      <head>
        <meta name="color-scheme" content="light dark" suppressHydrationWarning />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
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
