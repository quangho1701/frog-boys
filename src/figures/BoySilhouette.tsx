import { useMemo, useRef, forwardRef, useImperativeHandle } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * A boy as a fog-shrouded silhouette: simple capsule body + head sphere,
 * charcoal translucent material with a fresnel rim that melts the edges
 * into the fog. No face, no likeness. Procedural walk bob + arm/leg swing
 * via limb group rotations — in fog at 25m, this reads as a walking child.
 */

export interface BoyHandle {
  group: THREE.Group
  /** 0..1 walk cycle intensity (0 = standing) */
  setWalking: (w: number) => void
  setOpacity: (o: number) => void
  getOpacity: () => number
}

interface BoyProps {
  /** height in meters (the five range 1.25 → 1.55 by age) */
  height: number
  /** faint clothing hint color; barely visible through the fog material */
  tint?: string
  baseOpacity?: number
}

function fogMaterial(tint: string | undefined, opacity: number) {
  const color = new THREE.Color('#2b2e33')
  if (tint) color.lerp(new THREE.Color(tint), 0.18)
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 1,
    transparent: true,
    opacity,
    depthWrite: false,
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.fogColorRim = { value: new THREE.Color('#b8bcc0') }
    // three r154 renamed output_fragment → opaque_fragment; support both
    const anchor = shader.fragmentShader.includes('#include <opaque_fragment>')
      ? '#include <opaque_fragment>'
      : '#include <output_fragment>'
    shader.fragmentShader = shader.fragmentShader.replace(
      anchor,
      `
      // fresnel rim: edges dissolve toward fog color and fade out
      vec3 viewDir = normalize(vViewPosition);
      float fres = pow(1.0 - abs(dot(normalize(normal), viewDir)), 2.0);
      outgoingLight = mix(outgoingLight, fogColorRim, fres * 0.6);
      diffuseColor.a *= (1.0 - fres * 0.5);
      ${anchor}
      `,
    )
    shader.fragmentShader = 'uniform vec3 fogColorRim;\n' + shader.fragmentShader
  }
  return mat
}

export const BoySilhouette = forwardRef<BoyHandle, BoyProps>(function BoySilhouette(
  { height, tint, baseOpacity = 0.55 },
  ref,
) {
  const group = useRef<THREE.Group>(null!)
  const leftLeg = useRef<THREE.Group>(null!)
  const rightLeg = useRef<THREE.Group>(null!)
  const leftArm = useRef<THREE.Group>(null!)
  const rightArm = useRef<THREE.Group>(null!)
  const body = useRef<THREE.Group>(null!)
  const walking = useRef(1)
  const opacity = useRef(baseOpacity)
  const phase = useMemo(() => Math.random() * Math.PI * 2, [])

  const mat = useMemo(() => fogMaterial(tint, baseOpacity), [tint, baseOpacity])

  useImperativeHandle(ref, () => ({
    group: group.current,
    setWalking: (w) => (walking.current = w),
    setOpacity: (o) => (opacity.current = o),
    getOpacity: () => opacity.current,
  }))

  const s = height / 1.4 // proportions authored at 1.4m
  const legLen = 0.55 * s
  const torsoLen = 0.5 * s
  const headR = 0.11 * s

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime * 4.6 + phase
    const w = walking.current
    const swing = 0.55 * w
    if (leftLeg.current) leftLeg.current.rotation.x = Math.sin(t) * swing
    if (rightLeg.current) rightLeg.current.rotation.x = Math.sin(t + Math.PI) * swing
    if (leftArm.current) leftArm.current.rotation.x = Math.sin(t + Math.PI) * swing * 0.7
    if (rightArm.current) rightArm.current.rotation.x = Math.sin(t) * swing * 0.7
    if (body.current) body.current.position.y = legLen + Math.abs(Math.sin(t)) * 0.03 * w
    // smooth opacity toward target
    mat.opacity = THREE.MathUtils.lerp(mat.opacity, opacity.current, dt * 2.5)
    if (group.current) group.current.visible = mat.opacity > 0.01
  })

  return (
    <group ref={group}>
      <group ref={body} position={[0, legLen, 0]}>
        {/* torso */}
        <mesh position={[0, torsoLen / 2, 0]} material={mat}>
          <capsuleGeometry args={[0.14 * s, torsoLen - 0.2 * s, 4, 8]} />
        </mesh>
        {/* head */}
        <mesh position={[0, torsoLen + headR + 0.02, 0]} material={mat}>
          <sphereGeometry args={[headR, 10, 10]} />
        </mesh>
        {/* arms */}
        <group ref={leftArm} position={[-0.17 * s, torsoLen - 0.05, 0]}>
          <mesh position={[0, -0.18 * s, 0]} material={mat}>
            <capsuleGeometry args={[0.045 * s, 0.3 * s, 3, 6]} />
          </mesh>
        </group>
        <group ref={rightArm} position={[0.17 * s, torsoLen - 0.05, 0]}>
          <mesh position={[0, -0.18 * s, 0]} material={mat}>
            <capsuleGeometry args={[0.045 * s, 0.3 * s, 3, 6]} />
          </mesh>
        </group>
      </group>
      {/* legs pivot at the hip */}
      <group ref={leftLeg} position={[-0.07 * s, legLen, 0]}>
        <mesh position={[0, -legLen / 2, 0]} material={mat}>
          <capsuleGeometry args={[0.055 * s, legLen - 0.1, 3, 6]} />
        </mesh>
      </group>
      <group ref={rightLeg} position={[0.07 * s, legLen, 0]}>
        <mesh position={[0, -legLen / 2, 0]} material={mat}>
          <capsuleGeometry args={[0.055 * s, legLen - 0.1, 3, 6]} />
        </mesh>
      </group>
    </group>
  )
})
