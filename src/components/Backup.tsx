import { useRef, useState } from 'react'
import { exportProgress, importProgress } from '../dsa/progress'

// Progress lives in this browser's localStorage; this is the escape hatch for
// moving it to another device or keeping a copy.
export default function Backup() {
  const input = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')

  const download = () => {
    const blob = new Blob([exportProgress()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `prepbench-progress-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setMessage('Exported.')
  }

  return (
    <section>
      <h2 className="font-semibold">Your progress</h2>
      <p className="mt-1 text-sm text-graphite">Saved in this browser only. Export a copy to move it to another device.</p>
      <div className="mt-2 flex gap-3 text-sm">
        <button type="button" onClick={download} className="text-accent underline underline-offset-4">
          Export
        </button>
        <button type="button" onClick={() => input.current?.click()} className="text-accent underline underline-offset-4">
          Import
        </button>
        <input
          ref={input}
          type="file"
          accept="application/json"
          className="sr-only"
          aria-label="Import progress file"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            try {
              importProgress(await file.text())
              setMessage('Imported. Existing problems were merged.')
            } catch (err) {
              setMessage(`Couldn't import: ${(err as Error).message}`)
            }
            e.target.value = ''
          }}
        />
      </div>
      {message && (
        <p className="mt-1 text-xs text-graphite" role="status">
          {message}
        </p>
      )}
    </section>
  )
}
