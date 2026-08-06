import { create } from 'zustand'

/**
 * Render quality knobs. Starts at `high`; an auto-drop watches the first
 * seconds of real frames and switches to `medium` on weak machines —
 * no settings UI, the memorial should just play.
 *
 * medium = reflector 512, N8AO half-res, shadow 2048, dpr [1, 1.5],
 * rain 5000.
 */

export type QualityLevel = 'high' | 'medium'

interface QualityState {
  level: QualityLevel
  /** true once the auto-drop window has been evaluated */
  settled: boolean
  setLevel: (l: QualityLevel) => void
  settle: () => void
}

export const useQuality = create<QualityState>((set) => ({
  level: 'high',
  settled: false,
  setLevel: (level) => set({ level }),
  settle: () => set({ settled: true }),
}))

export const QUALITY = {
  high: {
    reflectorResolution: 1024,
    shadowMapSize: 2048 * 2,
    dpr: [1, 2] as [number, number],
    rainCount: 9000,
  },
  medium: {
    reflectorResolution: 512,
    shadowMapSize: 2048,
    dpr: [1, 1.5] as [number, number],
    rainCount: 5000,
  },
} as const

/**
 * Frame-time watchdog: average the first ~5s of frames (skipping the
 * first second of shader-compile spikes); if the mean exceeds 40ms,
 * drop to medium once and stop measuring.
 */
export function createAutoDrop() {
  let elapsed = 0
  let samples = 0
  let total = 0
  return (dt: number) => {
    const st = useQuality.getState()
    if (st.settled) return
    elapsed += dt
    if (elapsed < 1) return // ignore warm-up spikes
    total += dt
    samples++
    if (elapsed >= 6) {
      const avg = total / Math.max(1, samples)
      if (avg > 0.04) st.setLevel('medium')
      st.settle()
    }
  }
}
