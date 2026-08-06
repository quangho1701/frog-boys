import { useEffect, useState, useRef } from 'react'
import { useNarrative } from '../state/narrativeStore'
import { getEndingScript, creditsCard, type EndingCard } from '../state/endingScript'
import { audio } from '../audio/AudioManager'

/**
 * The film ending: black screen, user's music fades in, Korean text cards
 * with English subtitles fade through in sequence, ending on the boys'
 * names and a memorial line — then silence, then credits.
 */
export function EndingSequence() {
  const phase = useNarrative((s) => s.phase)
  const choice = useNarrative((s) => s.choice)
  const setPhase = useNarrative((s) => s.setPhase)
  const [cardIndex, setCardIndex] = useState(-1)
  const [visible, setVisible] = useState(false)
  const started = useRef(false)
  const timeouts = useRef<ReturnType<typeof setTimeout>[]>([])

  useEffect(() => {
    if (phase !== 'ending' || started.current) return
    started.current = true

    const script = getEndingScript(choice)
    const schedule = (fn: () => void, ms: number) => {
      timeouts.current.push(setTimeout(fn, ms))
    }

    // settle in black for a beat, then music, then the cards
    let cursor = 2500
    schedule(() => audio.startEndingMusic(), cursor)
    cursor += 3500

    script.forEach((card, i) => {
      const fadeMs = card.fadeSec * 1000
      const holdMs = card.holdSec * 1000
      schedule(() => {
        setCardIndex(i)
        setVisible(false)
        // next tick: trigger the CSS fade-in
        requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)))
      }, cursor)
      schedule(() => setVisible(false), cursor + fadeMs + holdMs)
      cursor += fadeMs + holdMs + fadeMs + 900 // gap of black between cards
      // start the music fade-out under the final card
      if (i === script.length - 1) {
        schedule(() => audio.fadeOutEndingMusic(fadeMs + holdMs), cursor - (fadeMs + holdMs))
      }
    })

    // silence, then credits
    cursor += 5000
    schedule(() => setPhase('credits'), cursor)

    return () => {
      timeouts.current.forEach(clearTimeout)
    }
  }, [phase, choice, setPhase])

  if (phase !== 'ending' && phase !== 'credits') return null

  const script = getEndingScript(choice)
  const card: EndingCard | undefined = cardIndex >= 0 ? script[cardIndex] : undefined
  const fadeSec = card?.fadeSec ?? 2.5

  return (
    <>
      {phase === 'ending' && (
        <div className="ending-screen">
          {card && (
            <div
              className={`ending-card ${card.style ?? ''} ${visible ? 'visible' : ''}`}
              style={{ transitionDuration: `${fadeSec}s` }}
            >
              <div className="ko">{card.ko}</div>
              <div className="en">{card.en}</div>
            </div>
          )}
        </div>
      )}
      {phase === 'credits' && <Credits />}
    </>
  )
}

function Credits() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 800)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className={`credits ${show ? 'visible' : ''}`}>
      <div className="ko">{creditsCard.ko}</div>
      <div className="en">{creditsCard.en}</div>
    </div>
  )
}
