import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mountainPath } from './paths'
import { useNarrative } from '../state/narrativeStore'

/**
 * The dirt trail up the mountain, built as a ribbon along mountainPath.
 * During walkMountain it dissolves with an alpha-noise threshold —
 * the path itself disappearing under the player's feet.
 */
export function MountainPath() {
  const geo = useMemo(() => {
    const segments = 80
    const width = 2.2
    const positions: number[] = []
    const uvs: number[] = []
    const indices: number[] = []
    const p = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    const up = new THREE.Vector3(0, 1, 0)
    for (let i = 0; i <= segments; i++) {
      const t = i / segments
      mountainPath.getPoint(t, p)
      mountainPath.getTangent(t, tangent)
      side.crossVectors(tangent, up).normalize().multiplyScalar(width / 2)
      positions.push(p.x - side.x, p.y + 0.04, p.z - side.z)
      positions.push(p.x + side.x, p.y + 0.04, p.z + side.z)
      uvs.push(0, t * 20, 1, t * 20)
      if (i < segments) {
        const a = i * 2
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }, [])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: {
          dissolve: { value: 0 }, // 0 = intact, 1 = fully gone
          fogColor: { value: new THREE.Color('#b8bcc0') },
          fogDensity: { value: 0.022 },
        },
        vertexShader: `
          varying vec2 vUv;
          varying float vFogDepth;
          void main() {
            vUv = uv;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vFogDepth = -mv.z;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          varying vec2 vUv;
          varying float vFogDepth;
          uniform float dissolve;
          uniform vec3 fogColor;
          uniform float fogDensity;

          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
                       mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
          }

          void main() {
            // dirt path color with subtle variation
            float n = noise(vUv * vec2(6.0, 40.0));
            vec3 dirt = mix(vec3(0.26, 0.23, 0.20), vec3(0.33, 0.29, 0.25), n);
            // soft edges
            float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
            // dissolve: noise threshold, eaten from the far end backward
            float along = vUv.y / 20.0;
            float d = noise(vUv * vec2(8.0, 60.0));
            float threshold = dissolve * 1.3 - along * 0.3;
            float alive = step(threshold, d);
            float alpha = edge * alive;
            if (alpha < 0.01) discard;
            // exp2 fog to match the scene
            float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
            vec3 col = mix(dirt, fogColor, fogFactor);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }),
    [],
  )

  useFrame((_, dt) => {
    const { phase, boysDissolved } = useNarrative.getState()
    const mat = material
    const target = phase === 'walkMountain' ? boysDissolved / 5 : phase === 'fadeout' ? 1 : 0
    mat.uniforms.dissolve.value = THREE.MathUtils.lerp(mat.uniforms.dissolve.value, target, dt * 0.5)
  })

  return <mesh geometry={geo} material={material} />
}
