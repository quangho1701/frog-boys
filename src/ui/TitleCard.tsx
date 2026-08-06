import { useState } from 'react'
import { useNarrative } from '../state/narrativeStore'
import { audio } from '../audio/AudioManager'

/**
 * Opening: black screen, date/place context, click to enter (which also
 * grants pointer lock via the #enter-button selector and unlocks audio).
 */
export function TitleCard() {
  const phase = useNarrative((s) => s.phase)
  const setPhase = useNarrative((s) => s.setPhase)
  const setFadeOpacity = useNarrative((s) => s.setFadeOpacity)
  const [entering, setEntering] = useState(false)

  if (phase !== 'title' && !entering) return null

  const enter = () => {
    if (entering) return
    setEntering(true)
    audio.startAmbience()
    setPhase('exploring')
    setFadeOpacity(0)
    // keep the black screen fading out for a moment
    setTimeout(() => setEntering(false), 3200)
  }

  return (
    <div className={`title-screen ${phase !== 'title' ? 'hidden' : ''}`}>
      <div className="title-date">1991년 3월 26일 · 대구 성서</div>
      <div className="title-main">그날 아침</div>
      <div className="title-sub">
        The Last Morning
        <br />
        개구리 소년 사건 — 다섯 아이들이 걸었던 길
      </div>
      <div className="title-note">
        이 작품은 실제 사건을 바탕으로 한 추모 공간입니다.
        <br />
        This is a memorial based on real events. Five boys of Seongseo Elementary School
        <br />
        left for Mt. Waryong on the morning of the 1991 local elections.
      </div>
      <button id="enter-button" onClick={enter}>
        들어가기
      </button>
      <div className="title-controls">W A S D — 걷기 · 마우스 — 둘러보기 / walk slowly, look around</div>
    </div>
  )
}
