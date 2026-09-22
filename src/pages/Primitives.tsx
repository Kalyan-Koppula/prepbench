import CodeBlock from '../components/CodeBlock'
import { primitives } from '../content/primitives'

export default function Primitives() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">Primitives Refresher</h1>
      <p className="mt-2 text-neutral-500 dark:text-neutral-400">
        The core mental-model concepts every machine-coding question draws on, side by side in React and
        vanilla JavaScript.
      </p>

      <div className="mt-8 flex flex-col gap-10">
        {primitives.map((p) => (
          <section key={p.id} id={p.id} className="scroll-mt-20">
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">{p.name}</h2>
            <p className="mt-1 text-neutral-500 dark:text-neutral-400">{p.definition}</p>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-400">React</p>
                <CodeBlock code={p.reactSnippet} language="jsx" />
              </div>
              <div>
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-400">Vanilla</p>
                <CodeBlock code={p.vanillaSnippet} language="javascript" />
              </div>
            </div>

            <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300">
              <span className="font-medium">Why it matters: </span>
              {p.whyItMatters}
            </p>

            <div className="mt-3">
              <p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">When to use it</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-neutral-600 dark:text-neutral-300">
                {p.whenToUse.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
