import * as THREE from 'three'

/**
 * Rain-soaked surface treatment for standard materials: darkens the
 * diffuse and drops roughness in a band near the ground (rising damp /
 * splash-back) and just under the eaves (drip line), with a few vertical
 * runoff streaks. Injected via onBeforeCompile so it composes with any
 * map/normalMap/roughnessMap already on the material.
 */
export function applyWetness(
  mat: THREE.MeshStandardMaterial,
  opts: { groundBand?: number; eaveY?: number; streaks?: number } = {},
) {
  const groundBand = opts.groundBand ?? 0.7
  const eaveY = opts.eaveY ?? 0
  const streakAmt = opts.streaks ?? 0.35

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.wetGroundBand = { value: groundBand }
    shader.uniforms.wetEaveY = { value: eaveY }
    shader.uniforms.wetStreaks = { value: streakAmt }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWetWorldPos;',
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vWetWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWetWorldPos;
        uniform float wetGroundBand;
        uniform float wetEaveY;
        uniform float wetStreaks;
        float wetHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          // rising damp near the ground
          float damp = 1.0 - smoothstep(0.0, wetGroundBand, vWetWorldPos.y);
          // drip line under the eaves
          if (wetEaveY > 0.0) {
            damp = max(damp, smoothstep(wetEaveY - 0.5, wetEaveY, vWetWorldPos.y) * 0.6);
          }
          // sparse vertical runoff streaks
          float col = wetHash(vec2(floor((vWetWorldPos.x + vWetWorldPos.z) * 6.0), 0.0));
          float streak = step(1.0 - wetStreaks * 0.25, col) * (0.35 + 0.3 * wetHash(vec2(col, floor(vWetWorldPos.y * 3.0))));
          float wet = clamp(damp * 0.75 + streak * (1.0 - damp) * 0.5, 0.0, 0.85);
          diffuseColor.rgb *= (1.0 - wet * 0.4);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        {
          float dampR = 1.0 - smoothstep(0.0, wetGroundBand, vWetWorldPos.y);
          roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.45, dampR);
        }`,
      )
  }
  // materials with the same base type but different injections must not share programs
  mat.customProgramCacheKey = () => `wet:${groundBand}:${eaveY}:${streakAmt}`
}
