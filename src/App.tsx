import { Suspense, useMemo } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { PlayerControls } from './player/PlayerControls'
import { Triggers } from './player/Triggers'
import { Village } from './world/Village'
import { Ground } from './world/Ground'
import { Mountain } from './world/Mountain'
import { MountainPath } from './world/MountainPath'
import { FogRig, FOG_COLOR } from './atmosphere/FogRig'
import { Rain, RainSplashes, BreathFog } from './atmosphere/Rain'
import { useQuality, QUALITY, createAutoDrop } from './state/qualityStore'
import { OvercastLighting } from './atmosphere/OvercastLighting'
import { PostFX } from './atmosphere/PostFX'
import { FiveBoys } from './figures/FiveBoys'
import { SixthBoy } from './figures/SixthBoy'
import { TitleCard } from './ui/TitleCard'
import { Subtitles, Letterbox, FadeOverlay } from './ui/Overlays'
import { EndingSequence } from './ui/EndingSequence'
import { WORLD } from './world/paths'
import './ui/ui.css'

/** Watches early frame times and drops quality once on weak machines. */
function AutoQuality() {
  const tick = useMemo(() => createAutoDrop(), [])
  useFrame((_, dt) => tick(dt))
  return null
}

export default function App() {
  const level = useQuality((s) => s.level)
  return (
    <>
      <Canvas
        shadows
        dpr={QUALITY[level].dpr}
        camera={{
          position: [WORLD.spawn.x, WORLD.spawn.y, WORLD.spawn.z],
          fov: 62,
          near: 0.1,
          far: 400,
          // default three.js camera looks down -z — straight toward the village and mountain
        }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.9,
        }}
        style={{ background: FOG_COLOR }}
      >
        <Suspense fallback={null}>
          <AutoQuality />
          <OvercastLighting />
          <FogRig />
          <Ground />
          <Village />
          <Mountain />
          <MountainPath />
          <Rain />
          <RainSplashes />
          <BreathFog />
          <FiveBoys />
          <SixthBoy />
          <PlayerControls />
          <Triggers />
          <PostFX />
        </Suspense>
      </Canvas>

      {/* HTML overlay layer */}
      <div className="overlay">
        <Subtitles />
      </div>
      <Letterbox />
      <FadeOverlay />
      <EndingSequence />
      <TitleCard />
    </>
  )
}
