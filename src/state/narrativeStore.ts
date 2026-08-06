import { create } from 'zustand'

export type Phase =
  | 'title'
  | 'exploring'
  | 'callMoment'
  | 'choice'
  | 'walkMountain'
  | 'walkVillage'
  | 'fadeout'
  | 'ending'
  | 'credits'

export type Choice = 'mountain' | 'village' | null

interface SubtitleLine {
  ko: string
  en: string
}

interface NarrativeState {
  phase: Phase
  choice: Choice
  /** 0..1 progress along the main street spline (player) */
  pathProgress: number
  /** movement input disabled (mouse-look stays free) */
  movementLocked: boolean
  /** 0..1 black overlay */
  fadeOpacity: number
  /** 0 = normal grade, 1 = fully desaturated black-and-white */
  desaturation: number
  /** extra vignette weight added during the choice moment, 0..1 */
  vignetteBoost: number
  /** letterbox bars visible */
  letterbox: boolean
  subtitle: SubtitleLine | null
  /** how many of the five silhouettes have dissolved (mountain path) */
  boysDissolved: number
  /** point of no return crossed on the mountain path */
  pastNoReturn: boolean
  /** 0..1 multiplier on player walk speed, animated down in endings */
  speedFactor: number

  setPhase: (phase: Phase) => void
  setChoice: (choice: Choice) => void
  setPathProgress: (p: number) => void
  setMovementLocked: (locked: boolean) => void
  setFadeOpacity: (o: number) => void
  setDesaturation: (d: number) => void
  setVignetteBoost: (v: number) => void
  setLetterbox: (on: boolean) => void
  setSubtitle: (line: SubtitleLine | null) => void
  setBoysDissolved: (n: number) => void
  setPastNoReturn: (b: boolean) => void
  setSpeedFactor: (f: number) => void
}

export const useNarrative = create<NarrativeState>((set) => ({
  phase: 'title',
  choice: null,
  pathProgress: 0,
  movementLocked: false,
  fadeOpacity: 1,
  desaturation: 0.35,
  vignetteBoost: 0,
  letterbox: false,
  subtitle: null,
  boysDissolved: 0,
  pastNoReturn: false,
  speedFactor: 1,

  setPhase: (phase) => set({ phase }),
  setChoice: (choice) => set({ choice }),
  setPathProgress: (pathProgress) => set({ pathProgress }),
  setMovementLocked: (movementLocked) => set({ movementLocked }),
  setFadeOpacity: (fadeOpacity) => set({ fadeOpacity }),
  setDesaturation: (desaturation) => set({ desaturation }),
  setVignetteBoost: (vignetteBoost) => set({ vignetteBoost }),
  setLetterbox: (letterbox) => set({ letterbox }),
  setSubtitle: (subtitle) => set({ subtitle }),
  setBoysDissolved: (boysDissolved) => set({ boysDissolved }),
  setPastNoReturn: (pastNoReturn) => set({ pastNoReturn }),
  setSpeedFactor: (speedFactor) => set({ speedFactor }),
}))
