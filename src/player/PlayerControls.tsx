import { useRef, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { PointerLockControls } from '@react-three/drei'
import type { PointerLockControls as PointerLockControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import { useNarrative } from '../state/narrativeStore'
import { resolveCollision, groundHeight } from '../world/layout'
import { audio } from '../audio/AudioManager'

const WALK_SPEED = 1.35 // m/s — deliberate, unhurried
const EYE_HEIGHT = 1.6

/**
 * Pointer-lock first person: slow WASD walk, gentle head bob, AABB
 * collision, footstep audio. Movement (not look) can be locked by the
 * narrative; speedFactor lets endings slow the walk down.
 */
export function PlayerControls() {
  const controlsRef = useRef<PointerLockControlsImpl>(null)
  const { camera } = useThree()
  const keys = useRef<Record<string, boolean>>({})
  const bobT = useRef(0)
  const stepT = useRef(0)
  const vel = useRef(new THREE.Vector3())

  useEffect(() => {
    const down = (e: KeyboardEvent) => (keys.current[e.code] = true)
    const up = (e: KeyboardEvent) => (keys.current[e.code] = false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  // relock pointer when re-entering from title
  useEffect(() => {
    const unsub = useNarrative.subscribe((s, prev) => {
      if (prev.phase === 'title' && s.phase === 'exploring') {
        controlsRef.current?.lock()
      }
    })
    return unsub
  }, [])

  // dev-only test hooks: teleport + store access from the console
  useEffect(() => {
    if (import.meta.env.DEV) {
      ;(window as unknown as Record<string, unknown>).__game = {
        camera,
        narrative: useNarrative,
        teleport: (x: number, z: number) => camera.position.set(x, 1.6, z),
      }
    }
  }, [camera])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const { phase, movementLocked, speedFactor } = useNarrative.getState()
    if (phase === 'title' || phase === 'ending' || phase === 'credits') return

    const k = keys.current
    const fwd = (k['KeyW'] || k['ArrowUp'] ? 1 : 0) - (k['KeyS'] || k['ArrowDown'] ? 1 : 0)
    const strafe = (k['KeyD'] || k['ArrowRight'] ? 1 : 0) - (k['KeyA'] || k['ArrowLeft'] ? 1 : 0)

    const moving = !movementLocked && (fwd !== 0 || strafe !== 0)
    const speed = WALK_SPEED * speedFactor

    // camera-relative planar movement
    const dir = new THREE.Vector3()
    camera.getWorldDirection(dir)
    dir.y = 0
    dir.normalize()
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0))

    const target = new THREE.Vector3()
    if (moving) {
      target.addScaledVector(dir, fwd).addScaledVector(right, strafe)
      if (target.lengthSq() > 0) target.normalize().multiplyScalar(speed)
    }
    // smooth accel/decel — heavy, wet-morning feel
    vel.current.lerp(target, 1 - Math.exp(-dt * 6))

    const next = camera.position.clone().addScaledVector(vel.current, dt)
    resolveCollision(next)
    const gh = groundHeight(next.x, next.z)

    // head bob only while actually moving
    const speedNow = vel.current.length()
    if (speedNow > 0.15) {
      bobT.current += dt * speedNow * 4.4
      stepT.current += dt * speedNow
      if (stepT.current > 0.62) {
        stepT.current = 0
        audio.playFootstep()
      }
    }
    const bob = Math.sin(bobT.current) * 0.028 * Math.min(1, speedNow / WALK_SPEED)

    camera.position.set(next.x, gh + EYE_HEIGHT + bob, next.z)
  })

  return <PointerLockControls ref={controlsRef} selector="#enter-button" />
}
