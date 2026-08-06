import { useMemo } from 'react'
import * as THREE from 'three'

/**
 * Mt. Waryong as layered ink-wash silhouettes: three low rounded ridge
 * meshes, each farther layer closer to the fog color, dissolving into
 * the overcast. No texture — vertex-colored gradients.
 */

function ridgeGeometry(width: number, height: number, seed: number) {
  const g = new THREE.PlaneGeometry(width, height, 64, 12)
  const pos = g.attributes.position
  const colors: number[] = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    // rounded ridge profile with soft undulation
    const n =
      Math.sin(x * 0.018 + seed) * 0.5 +
      Math.sin(x * 0.043 + seed * 2.7) * 0.3 +
      Math.sin(x * 0.11 + seed * 5.1) * 0.12
    const profile = Math.max(0, 1 - (x / (width * 0.48)) ** 2)
    const crest = height * (0.45 + n * 0.25) * profile
    if (y > 0) {
      // top edge follows the crest
      pos.setY(i, crest * (y / (height / 2)))
    }
    // darker at base, lighter (foggier) at top
    const t = THREE.MathUtils.clamp((pos.getY(i) + height / 2) / (height * 1.1), 0, 1)
    colors.push(t, t, t)
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}

interface LayerProps {
  z: number
  width: number
  height: number
  color: string
  fogBlend: number // 0 = solid, 1 = fog color
  seed: number
}

function RidgeLayer({ z, width, height, color, fogBlend, seed }: LayerProps) {
  const geo = useMemo(() => ridgeGeometry(width, height, seed), [width, height, seed])
  const mat = useMemo(() => {
    const base = new THREE.Color(color)
    const fog = new THREE.Color('#b8bcc0')
    base.lerp(fog, fogBlend)
    return new THREE.MeshBasicMaterial({
      color: base,
      vertexColors: false,
      fog: true,
      side: THREE.DoubleSide,
    })
  }, [color, fogBlend])
  return <mesh geometry={geo} material={mat} position={[0, height * 0.1, z]} />
}

export function Mountain() {
  return (
    <group>
      {/* nearest ridge — the one the path climbs into */}
      <RidgeLayer z={-185} width={340} height={60} color="#3f4643" fogBlend={0.45} seed={1.3} />
      <RidgeLayer z={-230} width={430} height={85} color="#495049" fogBlend={0.65} seed={4.8} />
      <RidgeLayer z={-280} width={540} height={110} color="#565c58" fogBlend={0.82} seed={9.2} />
    </group>
  )
}
