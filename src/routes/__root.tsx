import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import Shell from '../components/Shell'
import appCss from '../index.css?url'
import { SessionProvider } from '../lib/session'

// Runs before first paint so the theme never flashes.
const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem('prepbench-theme')}catch(e){}if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t})()`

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
