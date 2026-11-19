import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode, type RefObject } from 'react'
import { cx } from './ui'

// Field validation that waits for the user: errors show via :user-invalid (after
// the field was changed and left, or after a submit attempt), never while typing.
// useUserInvalid keeps aria-invalid and aria-describedby in step with what is
// shown, and announces a newly shown error once through a polite live region.

export const fieldClass =
  'h-10 w-full rounded-md border border-rule bg-raised px-3 outline-none focus:border-accent user-invalid:border-fail user-invalid:bg-fail/5'

export function useUserInvalid(form: RefObject<HTMLFormElement | null>) {
  useEffect(() => {
    const root = form.current
    if (!root) return
    const native = CSS.supports('selector(:user-invalid)')
    const interacted = new WeakSet<Element>()
    const announcer = document.createElement('div')
    announcer.setAttribute('aria-live', 'polite')
    announcer.className = 'sr-only'
    document.body.appendChild(announcer)

    const fields = () => Array.from(root.querySelectorAll<HTMLInputElement>('input[data-error], select[data-error], textarea[data-error]'))
    for (const el of fields()) el.setAttribute('aria-invalid', 'false')

    const shownInvalid = (el: HTMLInputElement) => (native ? el.matches(':user-invalid') : interacted.has(el) && !el.validity.valid)
    const sync = (el: HTMLInputElement, announce: boolean) => {
      const invalid = shownInvalid(el)
      const was = el.getAttribute('aria-invalid') === 'true'
      el.setAttribute('aria-invalid', String(invalid))
      el.classList.toggle('user-invalid-fallback', !native && invalid)
      const errorId = el.dataset.error
      if (!errorId) return
      const ids = (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && id !== errorId)
      if (invalid) ids.push(errorId)
      if (ids.length) el.setAttribute('aria-describedby', ids.join(' '))
      else el.removeAttribute('aria-describedby')
      if (announce && invalid && !was) {
        const text = document.getElementById(errorId)?.textContent ?? ''
        setTimeout(() => (announcer.textContent = text), 300)
      }
    }

    const onBlur = (e: Event) => {
      const el = e.target as HTMLInputElement
      if (!el.dataset?.error) return
      if (!native && el.value !== el.defaultValue) interacted.add(el)
      sync(el, true)
    }
    const onInput = (e: Event) => {
      const el = e.target as HTMLInputElement
      if (el.dataset?.error) sync(el, false) // clears the error as soon as it's fixed
    }
    const onInvalid = (e: Event) => {
      const el = e.target as HTMLInputElement
      interacted.add(el) // a submit attempt counts as interaction
      requestAnimationFrame(() => sync(el, false)) // focus moves to the first invalid field, which reads its error
    }

    root.addEventListener('blur', onBlur, true)
    root.addEventListener('input', onInput)
    root.addEventListener('invalid', onInvalid, true)
    return () => {
      root.removeEventListener('blur', onBlur, true)
      root.removeEventListener('input', onInput)
      root.removeEventListener('invalid', onInvalid, true)
      announcer.remove()
    }
  }, [form])
}

/** Error text for a field: hidden until the field is user-invalid. Link it with data-error on the input. */
export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="pb-field-error mt-1 text-sm text-fail">
      <span aria-hidden>⚠ </span>
      {children}
    </p>
  )
}

/** A password input with a Show/Hide toggle. */
export function PasswordInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const [shown, setShown] = useState(false)
  const toggleId = useId()
  return (
    <span className="relative block">
      <input {...props} type={shown ? 'text' : 'password'} spellCheck={false} className={cx(className, 'pr-16')} />
      <button
        type="button"
        id={toggleId}
        onClick={() => setShown((s) => !s)}
        aria-pressed={shown}
        className="absolute inset-y-0 right-0 my-auto mr-1 h-8 rounded px-2 text-xs font-medium text-graphite hover:bg-sunken"
      >
        {shown ? 'Hide' : 'Show'}
        <span className="sr-only"> password</span>
      </button>
    </span>
  )
}
