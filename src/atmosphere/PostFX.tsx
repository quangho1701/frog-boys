import { useMemo, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { EffectComposer } from '@react-three/postprocessing'
import {
  DepthOfFieldEffect,
  BloomEffect,
  BrightnessContrastEffect,
  HueSaturationEffect,
  ChromaticAberrationEffect,
  VignetteEffect,
  NoiseEffect,
  SMAAEffect,
  BlendFunction,
} from 'postprocessing'
// @ts-expect-error n8ao ships no type declarations
import { N8AOPostPass } from 'n8ao'
import * as THREE from 'three'
import { useNarrative } from '../state/narrativeStore'
import { useQuality } from '../state/qualityStore'

/**
 * The film look. Order matters: N8AO grounds the geometry, DoF blurs,
 * Bloom must run BEFORE the grade/desaturation so the glowing mist
 * survives the B&W arc on the mountain, then CA → vignette → grain,
 * SMAA last. Saturation and vignette are driven each frame from the
 * narrative store (desaturation animates to full B&W during the
 * mountain walk; the vignette deepens in the hesitation zone).
 */
export function PostFX() {
  const camera = useThree((s) => s.camera)
  const scene = useThree((s) => s.scene)
  const size = useThree((s) => s.size)
  const quality = useQuality((s) => s.level)

  const n8ao = useMemo(() => {
    const pass = new N8AOPostPass(scene, camera, size.width, size.height)
    pass.configuration.aoRadius = 1.8
    pass.configuration.distanceFalloff = 3.0
    pass.configuration.intensity = 2.5
    pass.configuration.halfRes = quality === 'medium'
    return pass
    // size is applied by the composer via setSize on resize
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, camera, quality])

  useEffect(() => () => n8ao.dispose?.(), [n8ao])

  const effects = useMemo(() => {
    const dof = new DepthOfFieldEffect(camera, {
      focusDistance: 0.012,
      focalLength: 0.06,
      bokehScale: 2.2,
      height: 720,
    })
    const bloom = new BloomEffect({
      luminanceThreshold: 0.72,
      luminanceSmoothing: 0.2,
      intensity: 0.35,
      mipmapBlur: true,
    })
    const grade = new BrightnessContrastEffect({ brightness: -0.02, contrast: 0.06 })
    const hueSat = new HueSaturationEffect({ saturation: -0.35, hue: 0 })
    const ca = new ChromaticAberrationEffect({
      offset: new THREE.Vector2(0.0006, 0.0004),
      radialModulation: true,
      modulationOffset: 0.4,
    })
    const vignette = new VignetteEffect({ eskil: false, offset: 0.28, darkness: 0.55 })
    const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: true })
    grain.blendMode.opacity.value = 0.55
    const smaa = new SMAAEffect()
    return { dof, bloom, grade, hueSat, ca, vignette, grain, smaa }
  }, [camera])

  useFrame((_, dt) => {
    const { desaturation, vignetteBoost, phase } = useNarrative.getState()
    effects.hueSat.saturation = THREE.MathUtils.lerp(effects.hueSat.saturation, -desaturation, dt * 1.2)
    const vTarget = 0.55 + vignetteBoost * 0.3
    effects.vignette.darkness = THREE.MathUtils.lerp(effects.vignette.darkness, vTarget, dt * 1.5)
    const bTarget = phase === 'fadeout' ? -0.25 : -0.02
    effects.grade.brightness = THREE.MathUtils.lerp(effects.grade.brightness, bTarget, dt * 0.5)
  })

  return (
    <EffectComposer multisampling={0}>
      {/* TEMP-DIAG no n8ao */}
      <primitive object={effects.dof} />
      <primitive object={effects.bloom} />
      <primitive object={effects.grade} />
      <primitive object={effects.hueSat} />
      <primitive object={effects.ca} />
      <primitive object={effects.vignette} />
      <primitive object={effects.grain} />
      <primitive object={effects.smaa} />
    </EffectComposer>
  )
}
