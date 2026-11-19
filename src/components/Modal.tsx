import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { cx } from './ui'

// A modal built on the native <dialog>. showModal() gives us the top layer, an
// inert page behind it, focus containment, Esc and back-gesture dismissal, and
// focus returning to whatever opened it — so there is no role, aria-modal,
// focus trap or Escape handler here. Mount it to open it; it calls onClose when
// the browser closes it, and closes itself when unmounted.

const supportsClosedBy = typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype

export function Modal({
  onClose,
  labelledBy,
  label,
  lightDismiss = true,
  className,
  children,
}: {
  onClose: () => void
  labelledBy?: string
  label?: string
  /** Close when the backdrop is clicked (Esc always closes a modal). */
  lightDismiss?: boolean
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    // React's autoFocus runs before showModal() moves focus, so honour it here.
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()

    const handleClose = () => onCloseRef.current()
    dialog.addEventListener('close', handleClose)

    // Safari lacks closedby="any": emulate light dismiss by testing the pointer
    // position (the dialog itself is the target for clicks on its own padding).
    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect()
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
    }
    let pressedOutside = false
    const onDown = (e: PointerEvent) => {
      pressedOutside = outside(e)
    }
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) dialog.close()
    }
    const emulate = lightDismiss && !supportsClosedBy
    if (emulate) {
      dialog.addEventListener('pointerdown', onDown)
      dialog.addEventListener('pointerup', onUp)
    }

    return () => {
      dialog.removeEventListener('close', handleClose)
      if (emulate) {
        dialog.removeEventListener('pointerdown', onDown)
        dialog.removeEventListener('pointerup', onUp)
      }
      if (dialog.open) dialog.close() // returns focus to the opener before the node is removed
    }
  }, [lightDismiss])

  return (
    <dialog
      ref={ref}
      closedby={lightDismiss ? 'any' : 'closerequest'}
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : label}
      className={cx('pb-modal', className)}
    >
      {children}
    </dialog>
  )
}
