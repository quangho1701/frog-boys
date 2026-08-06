import { useNarrative } from '../state/narrativeStore'

export function Subtitles() {
  const subtitle = useNarrative((s) => s.subtitle)
  return (
    <div className={`subtitle ${subtitle ? 'visible' : ''}`}>
      {subtitle && (
        <>
          <div className="ko">{subtitle.ko}</div>
          <div className="en">{subtitle.en}</div>
        </>
      )}
    </div>
  )
}

export function Letterbox() {
  const letterbox = useNarrative((s) => s.letterbox)
  return (
    <>
      <div className={`letterbox-bar top ${letterbox ? 'visible' : ''}`} />
      <div className={`letterbox-bar bottom ${letterbox ? 'visible' : ''}`} />
    </>
  )
}

export function FadeOverlay() {
  const fadeOpacity = useNarrative((s) => s.fadeOpacity)
  const phase = useNarrative((s) => s.phase)
  // the ending screens render their own black; hide this to avoid stacking
  if (phase === 'ending' || phase === 'credits') return null
  return <div className="fade-overlay" style={{ opacity: fadeOpacity }} />
}
