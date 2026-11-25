import { confirmDialog } from '../lib/dialog'
import { useOnline } from '../lib/network'
import { offlineSizeLabel, removeOfflineCopy, saveForOffline, useOffline } from '../lib/pwa'
import { useSession } from '../lib/session'
import { Button, ProgressBar } from './ui'

// Opt-in offline use. Nothing is downloaded for it until the user asks here
// (or from the toast after installing the app).
export default function OfflineSettings() {
  const state = useOffline()
  const online = useOnline()
  const { approved } = useSession()
  const incomplete = state.missing > 0 || (approved && state.fullMissing > 0)

  let body
  if (!state.supported) {
    body = <p className="text-graphite">Available in the deployed app, in browsers that support it.</p>
  } else if (!state.known) {
    body = <p className="text-graphite">Checking this device…</p>
  } else if (state.saving) {
    body = (
      <div className="max-w-sm" role="status">
        <p>Saving… {state.total ? `${state.done} of ${state.total} files` : ''}</p>
        <ProgressBar value={state.done} total={state.total} className="mt-2" />
        <p className="mt-2 text-xs text-graphite">You can keep using PrepBench; this continues in the background.</p>
      </div>
    )
  } else if (!state.enabled) {
    body = (
      <>
        <p className="text-graphite">
          Save PrepBench on this device so problems, articles and decks work without a connection. {offlineSizeLabel(state, approved)} Later updates download only what changed.
        </p>
        <Button variant="primary" className="mt-3" disabled={!online} title={online ? undefined : 'Needs an internet connection'} onClick={saveForOffline}>
          Save for offline use
        </Button>
      </>
    )
  } else {
    body = (
      <>
        <p className="text-graphite">
          {incomplete
            ? `Partly saved: ${state.missing + (approved ? state.fullMissing : 0)} files still to download. The rest are fetched the next time you open PrepBench online.`
            : 'Saved on this device. Updates download only what changed.'}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {incomplete && (
            <Button variant="primary" disabled={!online} onClick={saveForOffline}>
              Finish saving
            </Button>
          )}
          <Button onClick={() => void confirmDialog({ title: 'Remove the offline copy from this device?', body: 'Pages you open are still cached as usual.', confirmLabel: 'Remove', danger: true }).then((ok) => ok && removeOfflineCopy())}>Remove offline copy</Button>
        </div>
      </>
    )
  }

  return (
    <section aria-labelledby="offline-h" className="mb-12">
      <h2 id="offline-h" className="font-semibold">
        Offline use
      </h2>
      <div className="mt-1 max-w-xl text-sm">{body}</div>
    </section>
  )
}
