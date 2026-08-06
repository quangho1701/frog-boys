import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BoySilhouette, type BoyHandle } from './BoySilhouette'
import { mainPath, nearestProgress, WORLD } from '../world/paths'
import { groundHeight } from '../world/layout'
import { useNarrative } from '../state/narrativeStore'

/**
 * Kim Tae-ryong — the sixth boy. Walks with the group during exploring
 * (slightly trailing), then at the call moment: stops, hesitates, turns,
 * and walks back past the player into the village, disappearing through
 * a house gate. On the village path he leads the player home.
 */

type Beat = 'withGroup' | 'hesitate' | 'walkBack' | 'atGate' | 'gone'

export function SixthBoy() {
  const ref = useRef<BoyHandle | null>(null)
  const beat = useRef<Beat>('withGroup')
  const beatT = useRef(0)
  const pos = useMemo(() => new THREE.Vector3(), [])
  const target = useMemo(() => new THREE.Vector3(), [])
  const facing = useRef(0)

  useFrame(({ camera }, dt) => {
    const boy = ref.current
    if (!boy?.group) return
    const state = useNarrative.getState()
    const { phase } = state

    if (phase === 'title') return

    beatT.current += dt

    if (phase === 'exploring') {
      // trail the five slightly — he's the youngest of the walkers here,
      // position him just behind the group's fog line spot
      beat.current = 'withGroup'
      const fivePos = new THREE.Vector3()
      mainPath.getPoint(0.985, fivePos) // approx — actual group handled in FiveBoys
      // simpler: keep him near the player's forward path, 20m ahead
      const camDir = new THREE.Vector3()
      camera.getWorldDirection(camDir)
      // he walks with the group; approximate by sampling the path ahead of the player
      // (visual cohesion matters more than exactness in fog)
      const p = mainPath.getPoint(Math.min(0.97, Math.max(0.1, progressAhead(camera.position))))
      pos.lerp(new THREE.Vector3(p.x - 2.2, 0, p.z + 1.5), dt * 2)
      boy.setWalking(1)
      boy.setOpacity(0.5)
      facing.current = Math.PI // walking away from spawn (toward -z)
    } else if (phase === 'callMoment') {
      // scripted: stand → hesitate (two beats) → turn → walk back past player
      if (beat.current === 'withGroup') {
        beat.current = 'hesitate'
        beatT.current = 0
        pos.set(WORLD.villageEdge.x - 2, 0, WORLD.villageEdge.z - 4)
      }
      if (beat.current === 'hesitate') {
        boy.setWalking(0)
        boy.setOpacity(0.6)
        // two small turns of the head/body: toward home, toward the five
        if (beatT.current < 1.6) facing.current = Math.PI
        else if (beatT.current < 3.2) facing.current = 0 // toward the village (home)
        else if (beatT.current < 4.4) facing.current = Math.PI // one last look at the five
        else {
          beat.current = 'walkBack'
          facing.current = 0
        }
      }
      if (beat.current === 'walkBack') {
        // walk toward the gate, passing near the player
        target.set(WORLD.taeryongGate.x, 0, WORLD.taeryongGate.z)
        stepToward(pos, target, dt * 1.1)
        boy.setWalking(1)
        // closest pass of any figure in the piece — allow more presence
        const d = pos.distanceTo(camera.position)
        boy.setOpacity(d < 6 ? 0.68 : 0.55)
        facing.current = Math.atan2(target.x - pos.x, target.z - pos.z)
        if (pos.distanceTo(target) < 1.2) {
          beat.current = 'atGate'
          beatT.current = 0
        }
      }
      if (beat.current === 'atGate') {
        boy.setWalking(0)
        boy.setOpacity(Math.max(0, 0.6 - beatT.current * 0.4))
        if (beatT.current > 2) beat.current = 'gone'
      }
      if (beat.current === 'gone') boy.setOpacity(0)
    } else if (phase === 'choice') {
      // if he hasn't finished walking home yet, keep going
      if (beat.current === 'walkBack' || beat.current === 'hesitate') {
        target.set(WORLD.taeryongGate.x, 0, WORLD.taeryongGate.z)
        stepToward(pos, target, dt * 1.1)
        boy.setWalking(1)
        facing.current = Math.atan2(target.x - pos.x, target.z - pos.z)
        if (pos.distanceTo(target) < 1.2) {
          beat.current = 'atGate'
          beatT.current = 0
        }
      } else if (beat.current === 'atGate') {
        boy.setWalking(0)
        boy.setOpacity(Math.max(0, 0.6 - beatT.current * 0.4))
        if (beatT.current > 2) beat.current = 'gone'
      } else if (beat.current !== 'gone') {
        boy.setOpacity(0)
        beat.current = 'gone'
      }
    } else if (phase === 'walkVillage') {
      // he reappears ahead of the player, leading them home
      if (beat.current === 'gone' || beat.current === 'atGate') {
        beat.current = 'walkBack'
        pos.set(camera.position.x + 1, 0, camera.position.z + 8)
      }
      target.set(WORLD.taeryongGate.x, 0, WORLD.taeryongGate.z)
      // stay ~8m ahead of the player on the way back
      const d = pos.distanceTo(camera.position)
      if (d < 10) stepToward(pos, target, dt * 1.2)
      boy.setWalking(d < 10 ? 1 : 0)
      boy.setOpacity(0.6)
      facing.current = Math.atan2(target.x - pos.x, target.z - pos.z)
      if (pos.distanceTo(target) < 1.0) {
        boy.setOpacity(0) // through the gate, gone
      }
    } else {
      boy.setOpacity(0)
    }

    boy.group.position.set(pos.x, groundHeight(pos.x, pos.z), pos.z)
    boy.group.rotation.y = THREE.MathUtils.lerp(boy.group.rotation.y, facing.current, dt * 4)
  })

  return <BoySilhouette ref={ref} height={1.32} baseOpacity={0.5} />
}

// helpers

function progressAhead(playerPos: THREE.Vector3): number {
  return nearestProgress(mainPath, playerPos) + 20 / 260
}

function stepToward(pos: THREE.Vector3, target: THREE.Vector3, step: number) {
  const dir = new THREE.Vector3().subVectors(target, pos)
  dir.y = 0
  const len = dir.length()
  if (len > 0.001) pos.addScaledVector(dir.normalize(), Math.min(step, len))
}
