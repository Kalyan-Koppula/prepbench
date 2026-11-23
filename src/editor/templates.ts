// Starting files for new content, following docs/content-guide.md. They're
// skeletons: fill them in before publishing (CI rejects anything that
// doesn't build, e.g. a JS question whose starter passes its own tests).

export type NewKind = 'dsa' | 'article' | 'quiz' | 'js' | 'output' | 'hook' | 'type' | 'plan'

export const NEW_KINDS: { kind: NewKind; label: string; parent?: { label: string; prefix: string } }[] = [
  { kind: 'dsa', label: 'DSA problem', parent: { label: 'Pattern', prefix: 'dsa/' } },
  { kind: 'article', label: 'Article', parent: { label: 'Track', prefix: 'articles/' } },
  { kind: 'quiz', label: 'Flashcard deck' },
  { kind: 'js', label: 'JS coding question', parent: { label: 'Category', prefix: 'js/' } },
  { kind: 'output', label: 'Output question', parent: { label: 'Category', prefix: 'output/' } },
  { kind: 'hook', label: 'React hook question' },
  { kind: 'type', label: 'TypeScript type challenge' },
  { kind: 'plan', label: 'Plan or list' },
]

const title = (slug: string) => slug.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
const camel = (slug: string) => slug.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())

export function scaffold(kind: NewKind, slug: string, parent: string): Record<string, string> {
  const t = title(slug)
  switch (kind) {
    case 'dsa': {
      const dir = `dsa/${parent}/${slug}`
      return {
        [`${dir}/problem.md`]: `---\ntitle: ${t}\ndifficulty: Medium\norder: 99\nlists: [extra]\ntags: []\nfunction: ${camel(slug)}\nparams:\n  - { name: nums, type: "number[]" }\nreturns: number\nhints:\n  - A nudge toward the idea.\ncomplexity: { time: "O(n)", space: "O(1)" }\n---\n\nYou're given an integer array \`nums\`. Describe what to return.\n\n## Constraints\n\n- \`1 <= nums.length <= 10^4\`\n`,
        [`${dir}/solution.ts`]: `function ${camel(slug)}(nums: number[]): number {\n  return 0\n}\n`,
        [`${dir}/tests.json`]: `{\n  "sample": [\n    { "args": [[1, 2, 3]], "expected": 0 }\n  ],\n  "hidden": [\n    { "args": [[5]] }\n  ]\n}\n`,
        [`${dir}/editorial.md`]: `**Key insight:** the one sentence you'd say to the interviewer.\n\n## Approach\n\n1. First step.\n\n## Complexity\n\n- Time: O(n), one pass.\n- Space: O(1).\n\n## Pitfalls\n\n- Edge case interviewers probe.\n`,
      }
    }
    case 'article':
      return { [`articles/${parent}/${slug}.md`]: `---\ntitle: ${t}\norder: 99\nsummary: One sentence shown on cards.\n---\n\nWhy this comes up in interviews.\n\n## Core idea\n\nThe crisp explanation.\n\n## Common interview questions\n\n**Question?** Short model answer.\n` }
    case 'quiz':
      return { [`quiz/${slug}.md`]: `---\ntitle: ${t}\norder: 99\nmodule: ${slug}\nsummary: What the deck covers.\n---\n\n## First question?\n\nA model answer you could say in 20 seconds.\n` }
    case 'js': {
      const dir = `js/${parent}/${slug}`
      const name = camel(slug)
      return {
        [`${dir}/problem.md`]: `---\ntitle: Implement ${name}\ndifficulty: Medium\norder: 99\ntags: []\nfrequency: medium\nexports: [${name}]\nhints:\n  - A nudge toward the idea.\n---\n\nWhat to build.\n\n\`\`\`js\n${name}()\n\`\`\`\n\n## Notes\n\n- Edge cases and constraints.\n`,
        [`${dir}/starter.ts`]: `function ${name}(): void {\n  // TODO\n}\n`,
        [`${dir}/solution.ts`]: `function ${name}(): void {}\n`,
        [`${dir}/tests.js`]: `test('does the main thing', () => {\n  expect(${name}()).toBe(undefined)\n})\n`,
        [`${dir}/editorial.md`]: `**Key insight:** …\n\n## Approach\n\n…\n\n## Pitfalls\n\n- …\n\n## Follow-ups interviewers add\n\n- …\n`,
      }
    }
    case 'output':
      return { [`output/${parent}/${slug}.md`]: `---\ntitle: ${t}\ndifficulty: Easy\norder: 99\ntags: []\nfrequency: medium\nexpected: |\n  1\n---\n\n\`\`\`js\nconsole.log(1)\n\`\`\`\n\n## Explanation\n\nWalk through the execution in order.\n\nRule to remember: …\n` }
    case 'hook': {
      const dir = `hooks/${slug}`
      const hook = camel(slug.startsWith('use-') ? slug : `use-${slug}`)
      return {
        [`${dir}/problem.md`]: `---\ntitle: ${hook}\ndifficulty: Medium\norder: 99\nhook: ${hook}\n---\n\nImplement \`${hook}\`.\n`,
        [`${dir}/starter.js`]: `export function ${hook}() {\n  // TODO\n}\n`,
        [`${dir}/solution.js`]: `export function ${hook}() {}\n`,
        [`${dir}/tests.js`]: `import { renderHook } from '@testing-library/react'\nimport { ${hook} } from './${hook}'\n\ntest('works', () => {\n  const { result } = renderHook(() => ${hook}())\n  expect(result.current).toBe(undefined)\n})\n`,
        [`${dir}/editorial.md`]: `**Key insight:** …\n\n## Approach\n\n…\n`,
      }
    }
    case 'type': {
      const dir = `types/${slug}`
      const name = slug.split('-').map((s) => s[0].toUpperCase() + s.slice(1)).join('')
      return {
        [`${dir}/problem.md`]: `---\ntitle: ${name}\ndifficulty: Medium\norder: 99\n---\n\nImplement \`${name}<T>\` without using the built-in.\n`,
        [`${dir}/starter.ts`]: `type ${name}<T> = any\n`,
        [`${dir}/solution.ts`]: `type ${name}<T> = T\n`,
        [`${dir}/tests.ts`]: `type cases = [\n  Expect<Equal<${name}<1>, 1>>,\n]\n`,
        [`${dir}/editorial.md`]: `**Key insight:** …\n\n## Approach\n\n…\n`,
      }
    }
    case 'plan':
      return { [`plans/${slug}.md`]: `---\ntitle: ${t}\nsummary: One line.\norder: 99\nkind: list\nsections:\n  - title: Start here\n    items: []\n---\n\nIntro shown above the sections.\n` }
  }
}
