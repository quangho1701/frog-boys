import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * Animated rain-ripple texture fed to MeshReflectorMaterial's
 * distortionMap (red channel = displacement). Faint expanding rings are
 * drawn on a small canvas, redrawn every 3rd frame — cheap, and sells
 * drizzle hitting the wet street.
 */

interface Ripple {
  x: number
  y: number
  age: number
  life: number
}

const SIZE = 256
const SPAWN_PER_SEC = 22

export function useRippleTexture(): THREE.CanvasTexture {
  const ripples = useRef<Ripple[]>([])
  const frame = useRef(0)
  const spawnCarry = useRef(0)

  const { tex, ctx } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = SIZE
    const ctx = c.getContext('2d')!
    // mid-gray = no distortion offset
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, SIZE, SIZE)
    const tex = new THREE.CanvasTexture(c)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    return { tex, ctx }
  }, [])

  useFrame((_, dt) => {
    frame.current++
    if (frame.current % 3 !== 0) return
    const step = Math.min(dt * 3, 0.12)

    spawnCarry.current += SPAWN_PER_SEC * step
    while (spawnCarry.current >= 1) {
      spawnCarry.current -= 1
      ripples.current.push({
        x: Math.random() * SIZE,
        y: Math.random() * SIZE,
        age: 0,
        life: 0.7 + Math.random() * 0.5,
      })
    }

    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, SIZE, SIZE)
    ctx.lineWidth = 1.5
    const alive: Ripple[] = []
    for (const r of ripples.current) {
      r.age += step
      if (r.age >= r.life) continue
      alive.push(r)
      const t = r.age / r.life
      const radius = 2 + t * 14
      const a = (1 - t) * 0.45
      ctx.strokeStyle = `rgba(200,200,200,${a})`
      ctx.beginPath()
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = `rgba(60,60,60,${a * 0.7})`
      ctx.beginPath()
      ctx.arc(r.x, r.y, Math.max(0.5, radius - 2), 0, Math.PI * 2)
      ctx.stroke()
    }
    ripples.current = alive
    tex.needsUpdate = true
  })

  return tex
}
