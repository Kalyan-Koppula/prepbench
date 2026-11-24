// Search-engine basics: the public address, page descriptions and the
// noindex marker for pages that only make sense signed in.
export const SITE_URL = 'https://prepbench.testkalyan007.workers.dev'

// Plain text from rendered HTML, cut at a word boundary for a meta description.
export function describe(html: string | undefined, max = 160): string {
  const text = (html ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : cut.length)}…`
}

type Meta = { title: string } | { name: string; content: string } | { property: string; content: string }

export function pageMeta(title: string, descriptionHtml?: string): Meta[] {
  const full = `${title} · PrepBench`
  const description = describe(descriptionHtml)
  return [
    { title: full },
    { property: 'og:title', content: full },
    { property: 'og:type', content: 'website' },
    ...(description ? [{ name: 'description', content: description }, { property: 'og:description', content: description }] : []),
  ]
}

// Personal or app-only pages: keep them out of search results.
export function privateMeta(title: string): Meta[] {
  return [{ title: `${title} · PrepBench` }, { name: 'robots', content: 'noindex' }]
}
