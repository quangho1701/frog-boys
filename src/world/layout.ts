import * as THREE from 'three'

/**
 * Static village layout data. The main street runs along z (spawn at +z,
 * mountain at -z), roughly x ∈ [-4, 4]. Houses line both sides with
 * walled yards; alleys branch off and dead-end.
 *
 * All collision in the game is done against `colliders` (XZ AABBs).
 */

export interface HouseDef {
  x: number
  z: number
  w: number // width along x
  d: number // depth along z
  h: number // eave height
  rotY: number
  variant: 0 | 1 | 2 // brick tone / roof type
}

export interface WallDef {
  x: number
  z: number
  len: number
  rotY: number // 0 = wall runs along x, PI/2 = along z
}

export interface AABB {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

const houses: HouseDef[] = []
const walls: WallDef[] = []

// deterministic pseudo-random so the layout is stable
let seed = 1991
function rand() {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

// Houses along both sides of the main street, z from 75 down to -45
for (let z = 72; z > -48; z -= 14) {
  for (const side of [-1, 1]) {
    if (rand() < 0.15) continue // occasional gap → field
    const setback = 8 + rand() * 4
    const x = side * setback
    const w = 7 + rand() * 3
    const d = 6 + rand() * 3
    houses.push({
      x: x + side * (w / 2),
      z: z + (rand() - 0.5) * 3,
      w,
      d,
      h: 2.8 + rand() * 0.5,
      rotY: (rand() - 0.5) * 0.12,
      variant: Math.floor(rand() * 3) as 0 | 1 | 2,
    })
    // yard wall in front of the house, with a gate gap
    walls.push({ x: x - side * 2.2, z: z + (rand() - 0.5) * 2, len: w + 2, rotY: Math.PI / 2 })
  }
}

// Second row of houses behind the first (silhouettes in fog, no walls needed)
for (let z = 66; z > -40; z -= 17) {
  for (const side of [-1, 1]) {
    if (rand() < 0.3) continue
    const x = side * (22 + rand() * 8)
    houses.push({
      x,
      z,
      w: 8 + rand() * 3,
      d: 7 + rand() * 2,
      h: 2.9 + rand() * 0.6,
      rotY: (rand() - 0.5) * 0.3,
      variant: Math.floor(rand() * 3) as 0 | 1 | 2,
    })
  }
}

// Alley walls funneling the spawn (z ~ 78-84)
walls.push({ x: -3.2, z: 81, len: 10, rotY: 0 })
walls.push({ x: 4.2, z: 81, len: 10, rotY: 0 })

// Village edge: low walls pinching the street toward the gate at z ~ -52
walls.push({ x: -6, z: -50, len: 9, rotY: Math.PI / 2 })
walls.push({ x: 6.5, z: -50, len: 9, rotY: Math.PI / 2 })

export const HOUSES = houses
export const WALLS = walls

/** School / polling station block, east side of the street near z = 0. */
export const SCHOOL = { x: 16, z: -2, w: 18, d: 10, h: 4.2 }

/** Vegetable field patches (visual only, no collision). */
export const FIELDS: { x: number; z: number; w: number; d: number }[] = [
  { x: -18, z: 30, w: 14, d: 18 },
  { x: 20, z: 48, w: 12, d: 14 },
  { x: -16, z: -20, w: 12, d: 16 },
  { x: 18, z: -34, w: 10, d: 12 },
]

/** Banner spans across the main street. */
export const BANNERS: { z: number; y: number; text: string; subtext?: string }[] = [
  { z: 52, y: 4.2, text: '3월 26일은 구·시·군의회의원 선거일', subtext: '꼭 투표합시다' },
  { z: 14, y: 4.5, text: '깨끗한 한 표, 밝은 우리 고장' },
  { z: -24, y: 4.3, text: '기초의회의원 선거 투표소 안내', subtext: '성서국민학교' },
]

/** Poster rows pasted on walls facing the street. */
export const POSTER_WALLS: { x: number; z: number; rotY: number; count: number }[] = [
  { x: -5.7, z: 40, rotY: Math.PI / 2, count: 6 },
  { x: 6.2, z: 20, rotY: -Math.PI / 2, count: 5 },
  { x: -5.9, z: -8, rotY: Math.PI / 2, count: 6 },
]

// ---- Collision ----

function houseAABB(h: HouseDef): AABB {
  // ignore rotation (small), pad slightly
  return {
    minX: h.x - h.w / 2 - 0.3,
    maxX: h.x + h.w / 2 + 0.3,
    minZ: h.z - h.d / 2 - 0.3,
    maxZ: h.z + h.d / 2 + 0.3,
  }
}

function wallAABB(w: WallDef): AABB {
  const half = w.len / 2
  const t = 0.35
  if (Math.abs(Math.sin(w.rotY)) > 0.5) {
    // runs along x
    return { minX: w.x - half, maxX: w.x + half, minZ: w.z - t, maxZ: w.z + t }
  }
  return { minX: w.x - t, maxX: w.x + t, minZ: w.z - half, maxZ: w.z + half }
}

export const COLLIDERS: AABB[] = [
  ...houses.map(houseAABB),
  ...walls.map(wallAABB),
  {
    minX: SCHOOL.x - SCHOOL.w / 2,
    maxX: SCHOOL.x + SCHOOL.w / 2,
    minZ: SCHOOL.z - SCHOOL.d / 2,
    maxZ: SCHOOL.z + SCHOOL.d / 2,
  },
]

/** Outer bounds of the walkable world. */
export const BOUNDS = { minX: -34, maxX: 34, minZ: -170, maxZ: 88 }

const PLAYER_RADIUS = 0.45

/** Slide-resolve a proposed XZ move against all AABBs. Mutates and returns `next`. */
export function resolveCollision(next: THREE.Vector3): THREE.Vector3 {
  next.x = THREE.MathUtils.clamp(next.x, BOUNDS.minX, BOUNDS.maxX)
  next.z = THREE.MathUtils.clamp(next.z, BOUNDS.minZ, BOUNDS.maxZ)
  for (const b of COLLIDERS) {
    if (
      next.x > b.minX - PLAYER_RADIUS &&
      next.x < b.maxX + PLAYER_RADIUS &&
      next.z > b.minZ - PLAYER_RADIUS &&
      next.z < b.maxZ + PLAYER_RADIUS
    ) {
      // push out along the axis of least penetration
      const dxMin = next.x - (b.minX - PLAYER_RADIUS)
      const dxMax = b.maxX + PLAYER_RADIUS - next.x
      const dzMin = next.z - (b.minZ - PLAYER_RADIUS)
      const dzMax = b.maxZ + PLAYER_RADIUS - next.z
      const m = Math.min(dxMin, dxMax, dzMin, dzMax)
      if (m === dxMin) next.x = b.minX - PLAYER_RADIUS
      else if (m === dxMax) next.x = b.maxX + PLAYER_RADIUS
      else if (m === dzMin) next.z = b.minZ - PLAYER_RADIUS
      else next.z = b.maxZ + PLAYER_RADIUS
    }
  }
  return next
}

/** Ground height — flat in the village, rising on the mountain path. */
export function groundHeight(x: number, z: number): number {
  if (z > -75) return 0
  // gentle rise beyond the fork, matching mountainPath's climb
  const t = Math.min(1, (-z - 75) / 83)
  return t * t * 9
}
