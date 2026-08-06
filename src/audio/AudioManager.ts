import { Howl, Howler } from 'howler'

/**
 * Audio layers. Every file is optional — a missing file logs one warning
 * and the layer is silently skipped. The whole experience must work in
 * total silence.
 *
 * Files expected under /public/audio/:
 *   ambient-village.mp3        distant town, crows, wet street (loop)
 *   rain-loop.mp3              soft drizzle (loop)
 *   footsteps-wet.mp3          a single wet footstep (played with rate/volume variance)
 *   children-distant.mp3       faint children's voices/laughter (loop, tied to the five)
 *   mother-call.mp3            the mother's call (optional — subtitle fallback)
 *   village-warmth.mp3         door, breakfast sounds (village ending)
 *   ending-this-bitter-earth.mp3   user-provided ending music
 */

type LayerName =
  | 'ambient'
  | 'rain'
  | 'footstep'
  | 'children'
  | 'motherCall'
  | 'warmth'
  | 'ending'

const FILES: Record<LayerName, { src: string; loop: boolean; volume: number }> = {
  ambient: { src: '/audio/ambient-village.mp3', loop: true, volume: 0.4 },
  rain: { src: '/audio/rain-loop.mp3', loop: true, volume: 0.5 },
  footstep: { src: '/audio/footsteps-wet.mp3', loop: false, volume: 0.35 },
  children: { src: '/audio/children-distant.mp3', loop: true, volume: 0 },
  motherCall: { src: '/audio/mother-call.mp3', loop: false, volume: 0.8 },
  warmth: { src: '/audio/village-warmth.mp3', loop: false, volume: 0.5 },
  ending: { src: '/audio/ending-this-bitter-earth.mp3', loop: false, volume: 0 },
}

class AudioManager {
  private layers = new Map<LayerName, Howl>()
  private available = new Map<LayerName, boolean>()
  private started = false

  constructor() {
    for (const [name, def] of Object.entries(FILES) as [LayerName, (typeof FILES)[LayerName]][]) {
      const howl = new Howl({
        src: [def.src],
        loop: def.loop,
        volume: def.volume,
        preload: true,
        onloaderror: () => {
          this.available.set(name, false)
          console.warn(
            `[audio] Missing ${def.src} — layer "${name}" disabled. ` +
              `Drop the file into public/audio/ to enable it.`,
          )
        },
        onload: () => this.available.set(name, true),
      })
      this.layers.set(name, howl)
    }
  }

  private get(name: LayerName): Howl | null {
    if (this.available.get(name) === false) return null
    return this.layers.get(name) ?? null
  }

  /** Call once on the user's entry click (satisfies autoplay policy). */
  startAmbience() {
    if (this.started) return
    this.started = true
    Howler.volume(1)
    this.get('ambient')?.play()
    this.get('rain')?.play()
    const children = this.get('children')
    if (children) {
      children.play()
      children.volume(0)
    }
  }

  playFootstep() {
    const h = this.get('footstep')
    if (!h) return
    const id = h.play()
    h.rate(0.9 + Math.random() * 0.25, id)
    h.volume(0.25 + Math.random() * 0.15, id)
  }

  /** Distance-based volume for the five boys' distant voices. */
  setChildrenDistance(distance: number) {
    const h = this.get('children')
    if (!h) return
    // audible from ~60m, never louder than 0.35 even up close
    const v = Math.max(0, Math.min(0.35, ((60 - distance) / 60) * 0.35))
    h.volume(v)
  }

  fadeChildren(to: number, ms: number) {
    const h = this.get('children')
    if (h) h.fade(h.volume() as number, to, ms)
  }

  /** The mother's call. Returns true if a real voice file played. */
  playMotherCall(): boolean {
    // world reacts either way: rain dips for a moment
    const rain = this.get('rain')
    if (rain) {
      rain.fade(rain.volume() as number, 0.15, 1200)
      setTimeout(() => rain.fade(0.15, 0.5, 2500), 3500)
    }
    const h = this.get('motherCall')
    if (!h) return false
    h.play()
    return true
  }

  playWarmth() {
    this.get('warmth')?.play()
  }

  /** Cut the village dead at the point of no return — rain and wind remain. */
  cutVillage() {
    const amb = this.get('ambient')
    if (amb) amb.fade(amb.volume() as number, 0, 900)
    this.fadeChildren(0, 900)
  }

  rainVolume(v: number, ms = 1500) {
    const rain = this.get('rain')
    if (rain) rain.fade(rain.volume() as number, v, ms)
  }

  /** Fade in the ending music. Returns false if the file is missing (silent ending). */
  startEndingMusic(): boolean {
    // silence everything else
    for (const name of ['ambient', 'rain', 'children', 'warmth'] as LayerName[]) {
      const h = this.get(name)
      if (h) h.fade(h.volume() as number, 0, 2500)
    }
    const h = this.get('ending')
    if (!h) {
      console.warn(
        '[audio] No ending music found. Place your mp3 at public/audio/ending-this-bitter-earth.mp3. ' +
          'The ending will play in silence.',
      )
      return false
    }
    h.play()
    h.fade(0, 0.75, 4000)
    return true
  }

  fadeOutEndingMusic(ms = 6000) {
    const h = this.get('ending')
    if (h) h.fade(h.volume() as number, 0, ms)
  }
}

export const audio = new AudioManager()
