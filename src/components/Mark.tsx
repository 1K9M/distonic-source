/**
 * The mark.
 *
 * Three bars, one displaced. A chord is a stack of notes at rest; the whole
 * subject of this tool is the note that has moved out of the stack — the
 * borrowed third, the flattened seventh, the suspension that never lands. So
 * the mark is a triad with one voice pushed off the line, which is also what
 * the name says.
 *
 * Geometry only: no gradients, no text, nothing that stops reading at 16px in
 * a browser tab.
 */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role="img"
      aria-label="Distonic"
    >
      <rect x="3" y="4.5" width="12" height="3" rx="1.5" fill="#3ddc97" />
      {/* the displaced voice */}
      <rect x="9" y="10.5" width="12" height="3" rx="1.5" fill="#ffb020" />
      <rect x="3" y="16.5" width="12" height="3" rx="1.5" fill="#3ddc97" opacity="0.55" />
    </svg>
  )
}
