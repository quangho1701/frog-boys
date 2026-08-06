import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useQuality, QUALITY } from '../state/qualityStore'

const MAX_COUNT = 9000
const BOX = { x: 26, y: 14, z: 26 }

/**
 * Drizzle, fully shader-driven: per-instance seeds (x offset, fall phase,
 * z offset, speed) live in an instanced attribute and the vertex shader
 * computes each streak's position from time — zero CPU work per frame
 * beyond two uniform updates. Streak length scales with fall speed
 * (cheap motion-blur illusion) and alpha fades at both ends of the
 * streak so drops read as streaks, not rectangles.
 */

const rainVertex = /* glsl */ `
  uniform float uTime;
  uniform vec3 uCamPos;
  attribute vec4 aSeed; // x offset, fall phase, z offset, speed
  varying vec2 vUv;
  #include <fog_pars_vertex>

  void main() {
    vUv = uv;
    float speed = aSeed.w;
    float y = mod(aSeed.y - uTime * speed, ${BOX.y.toFixed(1)});
    vec3 anchor = vec3(uCamPos.x + aSeed.x, y, uCamPos.z + aSeed.z);

    // billboard around Y so the streak always faces the camera
    vec3 toCam = uCamPos - anchor;
    float ang = atan(toCam.x, toCam.z);
    float c = cos(ang), s = sin(ang);

    // streak length ~ speed; slight wind slant
    vec3 local = position;
    local.y *= 0.28 + speed * 0.045;
    local.x += local.y * 0.12;
    vec3 rotated = vec3(local.x * c + local.z * s, local.y, -local.x * s + local.z * c);

    vec4 worldPos = vec4(anchor + rotated, 1.0);
    vec4 mvPosition = viewMatrix * worldPos;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`

const rainFragment = /* glsl */ `
  varying vec2 vUv;
  #include <fog_pars_fragment>

  void main() {
    // fade both ends of the streak
    float ends = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
    gl_FragColor = vec4(0.788, 0.804, 0.824, 0.26 * ends);
    #include <fog_fragment>
  }
`

export function Rain() {
  const level = useQuality((s) => s.level)
  const count = QUALITY[level].rainCount

  const geometry = useMemo(() => {
    const base = new THREE.PlaneGeometry(0.008, 1)
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    g.attributes.position = base.attributes.position
    g.attributes.uv = base.attributes.uv
    const seeds = new Float32Array(MAX_COUNT * 4)
    for (let i = 0; i < MAX_COUNT; i++) {
      seeds[i * 4 + 0] = (Math.random() - 0.5) * BOX.x
      seeds[i * 4 + 1] = Math.random() * BOX.y * 20 // phase, wraps via mod
      seeds[i * 4 + 2] = (Math.random() - 0.5) * BOX.z
      seeds[i * 4 + 3] = 5.5 + Math.random() * 2.5
    }
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4))
    return g
  }, [])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([
          THREE.UniformsLib.fog,
          { uTime: { value: 0 }, uCamPos: { value: new THREE.Vector3() } },
        ]),
        vertexShader: rainVertex,
        fragmentShader: rainFragment,
        transparent: true,
        depthWrite: false,
        fog: true,
      }),
    [],
  )

  geometry.instanceCount = count

  useFrame(({ camera, clock }) => {
    material.uniforms.uTime.value = clock.elapsedTime
    ;(material.uniforms.uCamPos.value as THREE.Vector3).copy(camera.position)
  })

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={20} />
}

/**
 * Rain splashes: small expanding rings that pop on the wet street around
 * the camera. Entirely shader-driven — each instance cycles through
 * spawn → expand → fade on its own phase, re-hashing to a new street
 * position every cycle.
 */

const SPLASH_COUNT = 150

const splashVertex = /* glsl */ `
  uniform float uTime;
  uniform vec3 uCamPos;
  attribute vec3 aSeed; // phase, hash seed a, hash seed b
  varying float vFade;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  void main() {
    float cyc = uTime / 0.45 + aSeed.x;
    float t = fract(cyc);
    float id = floor(cyc);
    float rx = hash(vec2(aSeed.y, id));
    float rz = hash(vec2(aSeed.z, id));
    // spawn on the street strip, drifting window around the camera z
    vec3 anchor = vec3(
      mix(-5.2, 5.2, rx),
      0.015,
      uCamPos.z + (rz - 0.5) * 26.0
    );
    float scale = t * 0.22;
    vFade = (1.0 - t) * (1.0 - t);
    // ring geometry lies in XY; lay it flat on XZ
    vec3 local = vec3(position.x, 0.0, position.y) * scale;
    gl_Position = projectionMatrix * viewMatrix * vec4(anchor + local, 1.0);
  }
`

const splashFragment = /* glsl */ `
  varying float vFade;
  void main() {
    gl_FragColor = vec4(0.75, 0.78, 0.8, vFade * 0.35);
  }
`

export function RainSplashes() {
  const geometry = useMemo(() => {
    const base = new THREE.RingGeometry(0.75, 1.0, 16)
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    g.attributes.position = base.attributes.position
    const seeds = new Float32Array(SPLASH_COUNT * 3)
    for (let i = 0; i < SPLASH_COUNT; i++) {
      seeds[i * 3 + 0] = Math.random() * 40
      seeds[i * 3 + 1] = Math.random() * 100
      seeds[i * 3 + 2] = Math.random() * 100
    }
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 3))
    g.instanceCount = SPLASH_COUNT
    return g
  }, [])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uCamPos: { value: new THREE.Vector3() } },
        vertexShader: splashVertex,
        fragmentShader: splashFragment,
        transparent: true,
        depthWrite: false,
      }),
    [],
  )

  useFrame(({ camera, clock }) => {
    material.uniforms.uTime.value = clock.elapsedTime
    ;(material.uniforms.uCamPos.value as THREE.Vector3).copy(camera.position)
  })

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={19} />
}

/**
 * Breath fog: a soft sprite that puffs in front of the camera every ~4s,
 * expanding and fading over ~1.5s. Sells the 3°C morning.
 */
export function BreathFog() {
  const ref = useRef<THREE.Sprite>(null)
  const state = useRef({ t: 0, next: 2.5 })
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30)
    g.addColorStop(0, 'rgba(215,218,222,0.5)')
    g.addColorStop(1, 'rgba(215,218,222,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  }, [])
  const dir = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ camera }, dt) => {
    const sp = ref.current
    if (!sp) return
    const st = state.current
    st.t += dt
    const since = st.t - st.next
    if (since >= 0 && since < 1.5) {
      const k = since / 1.5
      camera.getWorldDirection(dir)
      sp.position.copy(camera.position).addScaledVector(dir, 0.55 + k * 0.25)
      sp.position.y -= 0.12
      const scale = 0.05 + k * 0.28
      sp.scale.setScalar(scale)
      const mat = sp.material as THREE.SpriteMaterial
      mat.opacity = 0.5 * (1 - k)
    } else if (since >= 1.5) {
      st.next = st.t + 2.5 + Math.random() * 2
      ;(sp.material as THREE.SpriteMaterial).opacity = 0
    }
  })

  return (
    <sprite ref={ref} renderOrder={30}>
      <spriteMaterial map={tex} transparent opacity={0} depthWrite={false} fog={false} />
    </sprite>
  )
}
