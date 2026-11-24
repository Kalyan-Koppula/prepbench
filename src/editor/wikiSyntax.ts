// The plain-text side of [[wikilinks]]: no editor code, so the notes index and
// backlinks can use it without pulling TipTap into the page or the Worker.

export interface LinkTarget {
  target: string // what goes inside [[ ]]
  title: string
  kind: string // "Note", "DSA", …
}

// Targets of every [[link]] in a Markdown string.
export function linksIn(markdown: string): string[] {
  const out: string[] = []
  for (const m of markdown.matchAll(/\[\[([^\]|\n]+)(?:\|[^\]\n]+)?\]\]/g)) out.push(m[1].trim())
  return out
}
