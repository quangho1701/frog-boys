import { Environment, SoftShadows } from '@react-three/drei'
import { FOG_COLOR } from './FogRig'
import { useQuality, QUALITY } from '../state/qualityStore'

/**
 * Overcast rig: a real gray-sky HDRI supplies image-based fill and
 * reflections (wet asphalt, corrugated roofs, puddles), a weak
 * directional carries soft PCSS shadows, and a dim hemisphere keeps
 * the shadow sides breathing. Background stays the fog color — the
 * HDRI must never show through the fog or fight the B&W grade arc.
 */
export function OvercastLighting() {
  const level = useQuality((s) => s.level)
  const shadowSize = QUALITY[level].shadowMapSize
  return (
    <>
      <SoftShadows size={22} samples={16} focus={0.6} />
      <Environment files="/hdri/overcast_soil_puresky_2k.hdr" background={false} />
      <hemisphereLight args={['#c4c8cc', '#5c574f', 0.55]} />
      <directionalLight
        position={[18, 30, 24]}
        intensity={0.5}
        color="#cfd3d6"
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={45}
        shadow-camera-bottom={-45}
        shadow-camera-far={120}
        shadow-bias={-0.0015}
      />
      {/* faint cool bounce so shadow sides aren't dead */}
      <ambientLight intensity={0.06} color={FOG_COLOR} />
    </>
  )
}
