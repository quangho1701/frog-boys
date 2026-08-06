import { useRef, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useNarrative } from '../state/narrativeStore'

export const FOG_COLOR = '#b8bcc0'
const BASE_DENSITY = 0.022

/**
 * FogExp2 base + drifting soft-noise fog planes for "volume".
 * Density animates up during the mountain walk.
 */

function fogSpriteTexture(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  // several overlapping soft radial blobs
  for (let i = 0; i < 9; i++) {
    const x = 40 + Math.random() * 176
    const y = 60 + Math.random() * 136
    const r = 50 + Math.random() * 70
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, 'rgba(200,204,208,0.16)')
    g.addColorStop(1, 'rgba(200,204,208,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 256)
  }
  const tex = new THREE.CanvasTexture(c)
  return tex
}

export function FogRig() {
  const { scene } = useThree()
  const fogRef = useRef<THREE.FogExp2 | null>(null)
  const planes = useRef<THREE.Mesh[]>([])
  const tex = useMemo(fogSpriteTexture, [])
  const phase = useNarrative((s) => s.phase)
  const boysDissolved = useNarrative((s) => s.boysDissolved)

  if (!fogRef.current) {
    fogRef.current = new THREE.FogExp2(FOG_COLOR, BASE_DENSITY)
    scene.fog = fogRef.current
    scene.background = new THREE.Color(FOG_COLOR)
  }

  useFrame(({ camera, clock }, dt) => {
    const t = clock.elapsedTime
    // fog thickens as the boys dissolve on the mountain walk
    const target =
      phase === 'walkMountain'
        ? BASE_DENSITY + 0.012 + boysDissolved * 0.01
        : phase === 'fadeout'
          ? 0.08
          : BASE_DENSITY
    const fog = fogRef.current!
    fog.density = THREE.MathUtils.lerp(fog.density, target, dt * 0.4)

    // drift the fog planes slowly, keep them around the camera at depth
    planes.current.forEach((m, i) => {
      if (!m) return
      m.position.x = camera.position.x + Math.sin(t * 0.02 + i * 2.1) * 8
      m.position.z = camera.position.z - 35 - i * 22
      m.position.y = 4 + i * 3 + Math.sin(t * 0.05 + i) * 0.8
      const mat = m.material as THREE.MeshBasicMaterial
      mat.opacity = 0.35 + Math.sin(t * 0.07 + i * 1.7) * 0.08
    })
  })

  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            if (el) planes.current[i] = el
          }}
          renderOrder={10 + i}
        >
          <planeGeometry args={[120 + i * 40, 30 + i * 10]} />
          <meshBasicMaterial
            map={tex}
            transparent
            opacity={0.35}
            depthWrite={false}
            fog={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  )
}
