import { Link } from "@tanstack/react-router";
import { manifest, tracksById } from "../lib/content";
import type { ArticleData } from "../lib/contentTypes";
import { ClientOnly } from "@tanstack/react-router";
import { feKey, markRead, useFeProgress } from "../fe/progress";

function ReadToggleInner({ slug }: { slug: string }) {
  const done = !!useFeProgress()[feKey("read", slug)];
  return (
    <label className="mt-12 flex max-w-[72ch] items-center gap-2 text-sm text-graphite">
      <input type="checkbox" checked={done} onChange={(e) => markRead(slug, e.target.checked)} className="size-4 accent-accent" />
      I've read this (counts toward study plans)
    </label>
  );
}

function ReadToggle({ slug }: { slug: string }) {
  return (
    <ClientOnly fallback={null}>
      <ReadToggleInner slug={slug} />
    </ClientOnly>
  );
}

export function ReadIndex() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-20">
      <header className="pt-10 pb-8">
        <h1 className="text-3xl font-extrabold tracking-tight">Read</h1>
        <p className="mt-1 max-w-2xl text-graphite">
          Cheat sheets for the questions interviewers actually ask, and worked
          frontend system designs. The Java modules live under{" "}
          <Link to="/java" className="text-accent underline underline-offset-4">
            Java
          </Link>
          .
        </p>
      </header>
      {(
        [
          ["frontend", "Frontend"],
          ["ai", "AI for engineers"],
        ] as const
      ).map(([section, label]) => {
        const tracks = manifest.tracks.filter((t) => t.section === section);
        if (!tracks.length) return null;
        return (
          <div key={section} className="mb-14">
            {section === "ai" && (
              <div className="mb-6 border-b border-rule-strong pb-2">
                <h2 className="text-xl font-bold tracking-tight">{label}</h2>
                <p className="text-sm text-graphite">
                  What teams now expect any engineer to know about building with
                  models: tools, MCP, retrieval, evals. Read when there's time;
                  nothing here is on the four-week clock.
                </p>
              </div>
            )}
            <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
              {tracks.map((track) => (
                <section key={track.id} aria-labelledby={`t-${track.id}`} className="min-w-0">
                  <h2
                    id={`t-${track.id}`}
                    className="text-lg font-bold tracking-tight"
                  >
                    {track.title}
                  </h2>
                  <p className="text-sm text-graphite">{track.summary}</p>
                  {manifest.quizDecks
                    .filter((d) => d.module === track.id)
                    .map((d) => (
                      <Link key={d.id} to="/quiz/$deck" params={{ deck: d.id }} className="mt-1 inline-block text-sm text-accent underline underline-offset-4">
                        Quiz deck · {d.cardCount} cards
                      </Link>
                    ))}
                  <ul className="mt-3 border-t border-rule">
                    {manifest.articles
                      .filter((a) => a.track === track.id)
                      .map((a) => (
                        <li key={a.slug} className="border-b border-rule">
                          <Link
                            to="/read/$slug"
                            params={{ slug: a.slug }}
                            className="group flex items-baseline gap-3 py-2.5"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block font-medium group-hover:text-accent">
                                {a.title}
                              </span>
                              <span className="block truncate text-sm text-graphite">
                                {a.summary}
                              </span>
                            </span>
                            <span className="shrink-0 text-xs text-faint">
                              {a.readMinutes} min
                            </span>
                          </Link>
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        );
      })}
      {manifest.tracks.length === 0 && (
        <p className="text-graphite">No articles yet.</p>
      )}
    </div>
  );
}

export function ArticlePage({ article: a }: { article: ArticleData }) {
  const siblings = manifest.articles.filter((x) => x.track === a.track);
  const i = siblings.findIndex((x) => x.slug === a.slug);
  const prev = siblings[i - 1];
  const next = siblings[i + 1];
  const track = tracksById.get(a.track);

  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-4 pb-24 lg:grid-cols-[200px_minmax(0,1fr)]">
      <aside className="hidden pt-12 lg:block">
        <nav className="sticky top-20 text-sm" aria-label="On this page">
          <p className="mb-2 font-semibold">On this page</p>
          <ul className="space-y-1.5 border-l border-rule">
            {a.toc.map((h) => (
              <li key={h.id}>
                <a
                  href={`#${h.id}`}
                  className="-ml-px block border-l border-transparent pl-3 text-graphite hover:border-accent hover:text-ink"
                >
                  {h.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <article className="min-w-0 pt-10">
        <Link
          to={track?.section === "java" ? "/java" : "/read"}
          className="text-sm text-graphite hover:text-ink"
        >
          {track?.title ?? "Read"}
        </Link>
        <h1 className="mt-1 max-w-[22ch] text-3xl font-extrabold tracking-tight sm:text-4xl">
          {a.title}
        </h1>
        <p className="mt-2 max-w-2xl text-lg text-graphite">{a.summary}</p>
        <div
          className="prose mt-8"
          dangerouslySetInnerHTML={{ __html: a.html }}
        />
        <ReadToggle slug={a.slug} />
        <nav
          className="mt-14 flex max-w-[72ch] justify-between gap-4 border-t border-rule pt-5 text-sm"
          aria-label="Articles in this track"
        >
          {prev ? (
            <Link
              to="/read/$slug"
              params={{ slug: prev.slug }}
              className="text-graphite hover:text-accent"
            >
              Previous: {prev.title}
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link
              to="/read/$slug"
              params={{ slug: next.slug }}
              className="text-right text-graphite hover:text-accent"
            >
              Next: {next.title}
            </Link>
          )}
        </nav>
      </article>
    </div>
  );
}
