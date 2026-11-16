import { Link } from '@tanstack/react-router'

export function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-20">
      <h1 className="text-2xl font-bold">Nothing here.</h1>
      <p className="mt-2 text-graphite">
        That page doesn't exist.{' '}
        <Link to="/" className="text-accent underline underline-offset-4">
          Go to today
        </Link>
      </p>
    </div>
  )
}
