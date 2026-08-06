import * as THREE from 'three'

/**
 * The main route through the village: spawn alley → election street →
 * polling station → village edge → fog line where the mountain path begins.
 * The five boys walk this spline ahead of the player.
 *
 * Layout (top view, +z = south toward spawn, -z = north toward the mountain):
 *   z  80 : spawn, narrow alley
 *   z  40 : alley opens onto the main street
 *   z   0 : polling station / school on the east side
 *   z -55 : village edge gate area (call moment trigger)
 *   z -75 : fork — village gate behind, mountain path ahead
 */
export const mainPath = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(2, 0, 80),
    new THREE.Vector3(-1, 0, 58),
    new THREE.Vector3(3, 0, 36),
    new THREE.Vector3(-2, 0, 12),
    new THREE.Vector3(2, 0, -14),
    new THREE.Vector3(-1, 0, -36),
    new THREE.Vector3(0, 0, -55),
    new THREE.Vector3(1, 0, -75),
  ],
  false,
  'catmullrom',
  0.3,
)

/**
 * Continuation up the mountain, walked only after the choice.
 * Rises gently; the dissolve happens along this stretch.
 */
export const mountainPath = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(1, 0, -75),
    new THREE.Vector3(-3, 1.5, -95),
    new THREE.Vector3(4, 3.5, -115),
    new THREE.Vector3(-2, 6, -135),
    new THREE.Vector3(2, 9, -158),
  ],
  false,
  'catmullrom',
  0.3,
)

const _tmp = new THREE.Vector3()

/** Progress (0..1) of the point on `curve` nearest to `pos`, coarse but stable. */
export function nearestProgress(curve: THREE.CatmullRomCurve3, pos: THREE.Vector3, samples = 200): number {
  let best = 0
  let bestD = Infinity
  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    curve.getPoint(t, _tmp)
    const d = _tmp.distanceToSquared(pos)
    if (d < bestD) {
      bestD = d
      best = t
    }
  }
  return best
}

export const MAIN_PATH_LENGTH = mainPath.getLength()

/** Key world positions used by triggers and figures. */
export const WORLD = {
  spawn: new THREE.Vector3(2, 1.6, 84),
  /** where the mother's call plays and the sixth boy turns back */
  villageEdge: new THREE.Vector3(0, 0, -52),
  /** center of the "hesitation zone" between the two choices */
  fork: new THREE.Vector3(1, 0, -68),
  /** trigger: walking back into the village = choosing home */
  villageChoice: new THREE.Vector3(0, 0, -40),
  /** trigger: this far up the path = choosing the mountain */
  mountainChoice: new THREE.Vector3(0, 0.5, -88),
  /** point of no return on the mountain path */
  noReturn: new THREE.Vector3(0, 2, -105),
  /** the house gate the sixth boy disappears into */
  taeryongGate: new THREE.Vector3(9, 0, -30),
}
