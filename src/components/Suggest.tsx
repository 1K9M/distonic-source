import { Suspense, lazy } from 'react'
import type { SuggestInputProps } from './SuggestInput'

/**
 * The suggesting field, fetched on first use (phase 82: the first load
 * carries none of it). Until it arrives, a plain field with the same value
 * stands in, so typing is never lost or delayed.
 */
const SuggestInput = lazy(() => import('./SuggestInput'))

export function Suggest(p: SuggestInputProps) {
  const plain = (
    <input
      id={p.id}
      type="text"
      aria-label={p.label}
      autoFocus={p.autoFocus}
      value={p.value}
      placeholder={p.placeholder}
      className={p.className}
      onChange={(e) => p.onChange(e.target.value)}
      onBlur={p.onBlur}
      onKeyDown={(e) => {
        if (e.key === 'Enter') p.onEnter?.()
        if (e.key === 'Escape') {
          e.stopPropagation()
          p.onEscape?.()
        }
      }}
    />
  )
  return (
    <Suspense fallback={plain}>
      <SuggestInput {...p} />
    </Suspense>
  )
}
