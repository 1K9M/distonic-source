/**
 * jsdom has no `matchMedia`, so App reads every size query as absent and lays
 * itself out for a desktop — where the chord explanation is a rail that is
 * always open (D395). This stands in for an 820px screen: the phone layout,
 * where the explanation is a sheet opened by a tap and closed again, but wide
 * enough (≥768) that the first chord is still preselected. Returns the undo.
 */
export function atPhoneWidth(): () => void {
  const had = window.matchMedia
  window.matchMedia = ((media: string) => ({
    matches: false,
    media,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia
  return () => {
    window.matchMedia = had
  }
}
