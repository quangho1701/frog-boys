import { useMemo } from 'react'
import * as THREE from 'three'
import { MeshReflectorMaterial } from '@react-three/drei'
import { usePBR } from './pbr'
import { useRippleTexture } from './ripples'
import { useQuality, QUALITY } from '../state/qualityStore'

/**
 * Ground: rain-soaked asphalt street with real planar reflections
 * (MeshReflectorMaterial renders the scene once more from below),
 * mud shoulders, near-mirror puddles, and the rising dirt slope
 * toward the mountain.
 */
export function Ground() {
  const street = usePBR('asphalt_02', [3, 44])
  const mud = usePBR('brown_mud_03', [12, 26])
  const slopeMud = usePBR('muddy_tracks', [8, 12])
  const ripple = useRippleTexture()
  const level = useQuality((s) => s.level)
  const reflectorRes = QUALITY[level].reflectorResolution

  // mountain approach: a plane deformed to match groundHeight()
  const slopeGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(70, 110, 24, 40)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i) - 128 // geometry centered at z=-128
      const worldZ = z
      const t = Math.min(1, Math.max(0, (-worldZ - 75) / 83))
      const bump = Math.sin(pos.getX(i) * 0.35) * Math.cos(worldZ * 0.2) * 0.4 * t
      pos.setY(i, t * t * 9 + bump)
    }
    g.computeVertexNormals()
    return g
  }, [])

  return (
    <group>
      {/* main street: wet asphalt with live reflections */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 5]} receiveShadow>
        <planeGeometry args={[11, 160]} />
        <MeshReflectorMaterial
          map={street.map}
          normalMap={street.normalMap}
          normalScale={new THREE.Vector2(0.35, 0.35)}
          aoMap={street.aoMap}
          roughnessMap={street.roughnessMap}
          roughness={0.5}
          resolution={reflectorRes}
          mirror={0.45}
          mixBlur={6}
          blur={[400, 100]}
          mixStrength={2.2}
          mixContrast={1.1}
          depthScale={0.6}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          distortion={0.25}
          distortionMap={ripple}
          color="#6a6d70"
          envMapIntensity={0.9}
        />
      </mesh>
      {/* dirt ground everywhere else in the village */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[90, 190]} />
        <meshStandardMaterial
          map={mud.map}
          normalMap={mud.normalMap}
          aoMap={mud.aoMap}
          roughnessMap={mud.roughnessMap}
          color="#8a827a"
          roughness={0.9}
        />
      </mesh>
      {/* puddles: two big near-mirror pools + smaller glossy discs */}
      {[
        [1.8, 60, 1.6],
        [-2.2, 30, 2.1],
      ].map(([x, z, r], i) => (
        <mesh key={`m${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.006, z]}>
          <circleGeometry args={[r, 28]} />
          <MeshReflectorMaterial
            resolution={256}
            mirror={0.9}
            mixBlur={1.5}
            blur={[80, 40]}
            mixStrength={3}
            depthScale={0.2}
            minDepthThreshold={0.6}
            maxDepthThreshold={1.6}
            distortion={0.18}
            distortionMap={ripple}
            roughness={0.08}
            color="#565e66"
            transparent
            opacity={0.9}
          />
        </mesh>
      ))}
      {[
        [0.8, -4, 1.3],
        [-1.5, -38, 1.8],
      ].map(([x, z, r], i) => (
        <mesh key={`p${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.005, z]}>
          <circleGeometry args={[r, 24]} />
          <meshStandardMaterial color="#5e6a74" roughness={0.02} metalness={0.1} envMapIntensity={2.0} transparent opacity={0.85} />
        </mesh>
      ))}
      {/* rising slope toward the mountain */}
      <mesh geometry={slopeGeo} position={[0, -0.01, -128]} receiveShadow>
        <meshStandardMaterial
          map={slopeMud.map}
          normalMap={slopeMud.normalMap}
          aoMap={slopeMud.aoMap}
          roughnessMap={slopeMud.roughnessMap}
          color="#7c746b"
          roughness={1}
        />
      </mesh>
    </group>
  )
}
