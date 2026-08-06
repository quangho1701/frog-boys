import { useMemo } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'

/**
 * Poly Haven PBR set loader. Each set is diff + nor_gl + arm where the
 * packed arm map holds AO (R), roughness (G), metalness (B) — three.js
 * samples the correct channel for aoMap/roughnessMap/metalnessMap, so
 * one texture serves all three slots.
 *
 * useTexture caches per URL; repeats differ per mesh, so we clone the
 * cached textures (clone shares the GPU image, it's cheap).
 */

export interface PBRSet {
  map: THREE.Texture
  normalMap: THREE.Texture
  aoMap: THREE.Texture
  roughnessMap: THREE.Texture
  /** same packed arm texture — pass as metalnessMap for metals */
  arm: THREE.Texture
}

function configure(t: THREE.Texture, repeat: [number, number], rotate: number) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat[0], repeat[1])
  t.rotation = rotate
  t.anisotropy = 16
  t.needsUpdate = true
}

export function usePBR(
  slug: string,
  repeat: [number, number] = [1, 1],
  opts: { rotate?: number } = {},
): PBRSet {
  const rotate = opts.rotate ?? 0
  const [diff, nor, arm] = useTexture([
    `/textures/${slug}/${slug}_diff_2k.jpg`,
    `/textures/${slug}/${slug}_nor_gl_2k.jpg`,
    `/textures/${slug}/${slug}_arm_2k.jpg`,
  ])
  return useMemo(() => {
    const map = diff.clone()
    map.colorSpace = THREE.SRGBColorSpace
    const normalMap = nor.clone()
    const armMap = arm.clone()
    for (const t of [map, normalMap, armMap]) configure(t, repeat, rotate)
    return { map, normalMap, aoMap: armMap, roughnessMap: armMap, arm: armMap }
  }, [diff, nor, arm, repeat[0], repeat[1], rotate])
}

/** Normal-map-only helper (e.g. fabric weave under the canvas banner text). */
export function useNormalOnly(slug: string, repeat: [number, number] = [1, 1]): THREE.Texture {
  const nor = useTexture(`/textures/${slug}/${slug}_nor_gl_2k.jpg`)
  return useMemo(() => {
    const t = nor.clone()
    configure(t, repeat, 0)
    return t
  }, [nor, repeat[0], repeat[1]])
}
