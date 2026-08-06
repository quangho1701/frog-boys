import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useNarrative } from '../state/narrativeStore'
import { WORLD } from '../world/paths'
import { audio } from '../audio/AudioManager'

/**
 * The narrative director: trigger volumes and timed sequences.
 * Runs every frame against camera position; no physics engine.
 *
 * exploring → (village edge) → callMoment (scripted, ~10s)
 *   → choice → (walk back into village) → walkVillage → fadeout → ending
 *            → (walk 15m up the path)  → walkMountain (point of no return
 *              at ~30m; boys dissolve; path dissolves) → fadeout → ending
 */
export function Triggers() {
  const timers = useRef({ phaseT: 0, subtitleShown: false, warmthPlayed: false, luckyShown: false })

  useFrame(({ camera }, dt) => {
    const s = useNarrative.getState()
    const p = camera.position
    const t = timers.current
    t.phaseT += dt

    switch (s.phase) {
      case 'exploring': {
        // village edge: the call moment
        if (p.distanceTo(new THREE.Vector3(WORLD.villageEdge.x, p.y, WORLD.villageEdge.z)) < 5) {
          s.setPhase('callMoment')
          s.setMovementLocked(true)
          s.setLetterbox(true)
          t.phaseT = 0
          t.subtitleShown = false
          const hasVoice = audio.playMotherCall()
          // subtitle regardless — it's the fallback voice and the record of what was said
          s.setSubtitle({
            ko: '"태룡아 — 아침 먹고 가!"',
            en: '"Tae-ryong — come eat breakfast first!"',
          })
          void hasVoice
        }
        break
      }

      case 'callMoment': {
        if (t.phaseT > 4.5 && !t.subtitleShown) {
          t.subtitleShown = true
          s.setSubtitle(null)
        }
        // scripted beat runs ~10s (SixthBoy walks past), then hand back control
        if (t.phaseT > 10) {
          s.setPhase('choice')
          s.setMovementLocked(false)
          s.setLetterbox(false)
          t.phaseT = 0
          t.subtitleShown = false
        }
        break
      }

      case 'choice': {
        // hesitation-zone hint, shown once after a few seconds of standing
        if (t.phaseT > 5 && !t.subtitleShown) {
          t.subtitleShown = true
          s.setSubtitle({ ko: '산으로 갈까, 집으로 갈까', en: 'To the mountain, or home?' })
          setTimeout(() => useNarrative.getState().setSubtitle(null), 6000)
        }
        // vignette deepens the farther the player steps toward the mountain
        const towardMountain = THREE.MathUtils.clamp((-p.z - 60) / 28, 0, 1)
        s.setVignetteBoost(towardMountain)
        audio.rainVolume(0.5 + towardMountain * 0.25, 400)

        // CHOICE: back into the village
        if (p.z > WORLD.villageChoice.z) {
          s.setChoice('village')
          s.setPhase('walkVillage')
          s.setSubtitle(null)
          s.setVignetteBoost(0)
          t.phaseT = 0
          t.warmthPlayed = false
          t.luckyShown = false
        }
        // CHOICE: up the mountain path
        if (p.z < WORLD.mountainChoice.z) {
          s.setChoice('mountain')
          s.setPhase('walkMountain')
          s.setSubtitle(null)
          t.phaseT = 0
        }
        break
      }

      case 'walkMountain': {
        // point of no return: village audio cut dead
        if (!s.pastNoReturn && p.z < WORLD.noReturn.z) {
          s.setPastNoReturn(true)
          audio.cutVillage()
        }
        // walk slows as the world drains: 1 → 0.45 over the sequence
        const k = Math.min(1, t.phaseT / 50)
        s.setSpeedFactor(1 - k * 0.55)
        // color drains with the dissolving boys
        s.setDesaturation(0.35 + (s.boysDissolved / 5) * 0.65)
        // when all five are gone, hold a few seconds, then fade
        if (s.boysDissolved >= 5 && t.phaseT > 55) {
          s.setPhase('fadeout')
          t.phaseT = 0
        }
        break
      }

      case 'walkVillage': {
        if (!t.warmthPlayed && t.phaseT > 2) {
          t.warmthPlayed = true
          audio.playWarmth()
          // a little color returns on the way home
          s.setDesaturation(0.22)
        }
        // when the player reaches the gate area (or after 35s), close it out
        const nearGate = p.distanceTo(new THREE.Vector3(WORLD.taeryongGate.x, p.y, WORLD.taeryongGate.z)) < 7
        if ((nearGate && t.phaseT > 8) || t.phaseT > 35) {
          if (!t.luckyShown) {
            t.luckyShown = true
            s.setMovementLocked(true)
            s.setSubtitle({
              ko: '모두가 그렇게 운이 좋았던 것은 아닙니다.',
              en: 'Not everyone was so lucky.',
            })
            setTimeout(() => {
              const st = useNarrative.getState()
              st.setSubtitle(null)
              st.setPhase('fadeout')
            }, 5000)
          }
        }
        break
      }

      case 'fadeout': {
        s.setMovementLocked(true)
        s.setSpeedFactor(0)
        s.setFadeOpacity(Math.min(1, s.fadeOpacity + dt * 0.25))
        if (s.fadeOpacity >= 1 && t.phaseT > 5) {
          s.setPhase('ending')
          s.setLetterbox(true)
          document.exitPointerLock?.()
          t.phaseT = 0
        }
        break
      }
    }
  })

  return null
}
