import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BoySilhouette, type BoyHandle } from './BoySilhouette'
import { mainPath, mountainPath, nearestProgress, MAIN_PATH_LENGTH } from '../world/paths'
import { groundHeight } from '../world/layout'
import { useNarrative } from '../state/narrativeStore'
import { audio } from '../audio/AudioManager'

const LEAD_METERS = 25 // the group stays this far ahead of the player
const MIN_VISIBLE_DIST = 18 // closer than this they melt into the fog

/**
 * The five, always ahead through the fog. Heights rise with age
 * (9 → 13). Two carry the only documented clothing hints — a red and a
 * purple tint, nearly invisible through the fog material, deliberately.
 */
const FIVE = [
  { height: 1.55, tint: undefined }, // Woo Chul-won, 13
  { height: 1.5, tint: undefined }, // Jo Ho-yeon, 12
  { height: 1.42, tint: undefined }, // Kim Yeong-gyu, 11
  { height: 1.33, tint: '#8a3030' }, // Park Chan-in, 10 — red shirt
  { height: 1.27, tint: '#5a3a72' }, // Kim Jong-sik, 9 — purple top
]

/** lateral offsets so they walk as a loose cluster, not a line */
const OFFSETS = [
  [-1.1, 0.4],
  [0.9, 0],
  [-0.3, -0.8],
  [1.4, -1.3],
  [0.2, -2.0],
]

export function FiveBoys() {
  const refs = useRef<(BoyHandle | null)[]>([])
  const groupProgress = useRef(0.12) // slightly ahead of spawn
  const onMountain = useRef(false)
  const mountainProgress = useRef(0)
  const dissolveTimer = useRef(0)
  const pos = useMemo(() => new THREE.Vector3(), [])
  const ahead = useMemo(() => new THREE.Vector3(), [])
  const playerPos = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ camera, clock }, dt) => {
    const state = useNarrative.getState()
    const { phase, boysDissolved } = state
    if (phase === 'title' || phase === 'ending' || phase === 'credits') return

    playerPos.copy(camera.position)

    if (phase === 'exploring') {
      // stay LEAD_METERS ahead of the player's progress; never move backward
      const playerProg = nearestProgress(mainPath, playerPos)
      const target = Math.min(0.97, playerProg + LEAD_METERS / MAIN_PATH_LENGTH)
      groupProgress.current = Math.max(groupProgress.current, THREE.MathUtils.lerp(groupProgress.current, target, dt * 1.5))
      mainPath.getPoint(groupProgress.current, pos)
      mainPath.getPoint(Math.min(1, groupProgress.current + 0.01), ahead)
    } else if (phase === 'callMoment' || phase === 'choice') {
      // hold at the fog line where the mountain path begins, waiting
      mainPath.getPoint(0.985, pos)
      mainPath.getPoint(1, ahead)
    } else if (phase === 'walkMountain') {
      // lead the player up the mountain path, dissolving one by one
      onMountain.current = true
      mountainProgress.current = Math.min(1, mountainProgress.current + dt * 0.02)
      const playerProg = nearestProgress(mountainPath, playerPos, 100)
      const target = Math.max(mountainProgress.current, Math.min(0.95, playerProg + 0.18))
      mountainProgress.current = target
      mountainPath.getPoint(target, pos)
      mountainPath.getPoint(Math.min(1, target + 0.02), ahead)

      // dissolve one boy roughly every 9 seconds — smallest last
      dissolveTimer.current += dt
      if (dissolveTimer.current > 9 && boysDissolved < 5) {
        dissolveTimer.current = 0
        state.setBoysDissolved(boysDissolved + 1)
      }
    } else if (phase === 'walkVillage' || phase === 'fadeout') {
      // they stay at the fog line, receding
      mainPath.getPoint(0.985, pos)
      mainPath.getPoint(1, ahead)
    }

    const facing = Math.atan2(ahead.x - pos.x, ahead.z - pos.z)
    const distToPlayer = pos.distanceTo(playerPos)
    audio.setChildrenDistance(distToPlayer)

    const walkingNow = phase === 'exploring' || phase === 'walkMountain' ? 1 : 0

    refs.current.forEach((boy, i) => {
      if (!boy?.group) return
      const [ox, oz] = OFFSETS[i]
      const px = pos.x + ox
      const pz = pos.z + oz
      boy.group.position.set(px, groundHeight(px, pz), pz)
      boy.group.rotation.y = facing + Math.sin(clock.elapsedTime * 0.3 + i * 2) * 0.1

      // dissolved boys (mountain walk): oldest first, youngest last
      const dissolved = phase === 'walkMountain' || phase === 'fadeout' ? i < boysDissolved : false
      // proximity fade: they melt into fog if approached
      const proximity = THREE.MathUtils.clamp((distToPlayer - MIN_VISIBLE_DIST * 0.5) / MIN_VISIBLE_DIST, 0, 1)
      boy.setOpacity(dissolved ? 0 : 0.55 * proximity)
      boy.setWalking(walkingNow)
    })
  })

  return (
    <group>
      {FIVE.map((b, i) => (
        <BoySilhouette
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          height={b.height}
          tint={b.tint}
        />
      ))}
    </group>
  )
}
