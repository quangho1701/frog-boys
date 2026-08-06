import { useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF, Instances, Instance } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  HOUSES,
  WALLS,
  SCHOOL,
  FIELDS,
  BANNERS,
  POSTER_WALLS,
  type HouseDef,
} from './layout'
import { usePBR, useNormalOnly } from './pbr'
import { applyWetness } from './wetness'
import {
  bannerTexture,
  posterRowTexture,
  pollingSignTexture,
} from './textures'

const BRICK_TINTS = ['#f5f0eb', '#ede8e3', '#f0ebe5'] as const
const POLE_PATH = '/models/modular_electricity_poles/modular_electricity_poles_2k.gltf'

useGLTF.preload(POLE_PATH)

// ---- merged-geometry helpers ----

const _e = new THREE.Euler()
const _q = new THREE.Quaternion()

function xf(
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
) {
  _e.set(rot[0], rot[1], rot[2])
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    _q.setFromEuler(_e),
    new THREE.Vector3(...scale),
  )
}

function scaleUV(g: THREE.BufferGeometry, su: number, sv: number) {
  const uv = g.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv)
  return g
}

type Buckets = Record<string, THREE.BufferGeometry[]>

function addPart(buckets: Buckets, key: string, g: THREE.BufferGeometry, m: THREE.Matrix4) {
  g.applyMatrix4(m)
  ;(buckets[key] ??= []).push(g)
}

const ROOF_H = 0.9
const FOUND_H = 0.25

/**
 * All static house geometry baked into one mesh per material bucket
 * (~13 draw calls for the whole village instead of ~15 per house).
 * Texture repeat is baked into each house's UVs so a single texture
 * (repeat 1) serves every wall size. Collision is untouched — it lives
 * in layout.ts COLLIDERS, independent of the visual meshes.
 */
function bakeHouse(def: HouseDef, B: Buckets) {
  const { w, d, h } = def
  const house = xf([def.x, 0, def.z], [0, def.rotY, 0])
  const at = (
    pos: [number, number, number],
    rot?: [number, number, number],
    scale?: [number, number, number],
  ) => house.clone().multiply(xf(pos, rot, scale))

  addPart(B, 'foundation', new THREE.BoxGeometry(w + 0.1, FOUND_H, d + 0.1), at([0, FOUND_H / 2, 0]))

  const brickKey = `brick${def.variant}`
  addPart(
    B,
    brickKey,
    scaleUV(new THREE.BoxGeometry(w, h, d), w / 2.2, h / 2.2),
    at([0, h / 2 + FOUND_H, 0]),
  )

  const roofKey = def.variant === 2 ? 'roofRusty' : 'roofIron'
  addPart(
    B,
    roofKey,
    new THREE.CylinderGeometry(1, 1, 2, 3, 1),
    at([0, h + FOUND_H + ROOF_H / 2, 0], [0, 0, Math.PI / 2], [ROOF_H, w / 2 + 0.5, d / 2 + 0.4]),
  )

  // ridge cap + gutter + antenna share one dark-metal bucket
  addPart(
    B,
    'metal',
    new THREE.CylinderGeometry(0.08, 0.08, d / 2 + 0.3, 6),
    at([0, h + FOUND_H + ROOF_H + 0.04, 0], [Math.PI / 2, 0, 0]),
  )
  addPart(
    B,
    'metal',
    new THREE.CylinderGeometry(0.03, 0.03, h, 5),
    at([w / 2 - 0.1, h / 2 + FOUND_H, d / 2 + 0.08]),
  )
  if (def.variant !== 1) {
    const ax = w * 0.25
    const ay = h + FOUND_H + ROOF_H + 0.02
    addPart(B, 'metal', new THREE.CylinderGeometry(0.02, 0.02, 1.4, 4), at([ax, ay + 0.7, 0]))
    addPart(
      B,
      'metal',
      new THREE.CylinderGeometry(0.015, 0.015, 0.8, 4),
      at([ax, ay + 1.3, 0], [0, 0, Math.PI / 2]),
    )
  }

  addPart(B, 'awning', new THREE.BoxGeometry(1.6, 0.06, 0.5), at([0, h * 0.78 + FOUND_H, d / 2 + 0.25]))

  // recessed wooden door + frame
  const dy = 1.0 + FOUND_H
  const dz = d / 2 - 0.04
  addPart(B, 'door', new THREE.BoxGeometry(0.9, 2.0, 0.08), at([0, dy, dz]))
  addPart(B, 'trim', new THREE.BoxGeometry(0.06, 2.1, 0.06), at([-0.5, dy, dz + 0.04]))
  addPart(B, 'trim', new THREE.BoxGeometry(0.06, 2.1, 0.06), at([0.5, dy, dz + 0.04]))
  addPart(B, 'trim', new THREE.BoxGeometry(1.02, 0.06, 0.06), at([0, dy + 1.05, dz + 0.04]))

  // street-facing recessed windows
  const winXs = w > 8 ? [-w * 0.28, w * 0.28] : [w * 0.3]
  for (const wx of winXs) {
    const wy = h * 0.6 + FOUND_H
    const wz = d / 2 + 0.01
    addPart(B, 'glass', new THREE.BoxGeometry(0.7, 0.85, 0.06), at([wx, wy, wz - 0.03]))
    addPart(B, 'winFrame', new THREE.BoxGeometry(0.8, 0.95, 0.04), at([wx, wy, wz]))
    addPart(B, 'trim', new THREE.BoxGeometry(0.03, 0.85, 0.03), at([wx, wy, wz + 0.02]))
    addPart(B, 'trim', new THREE.BoxGeometry(0.7, 0.03, 0.03), at([wx, wy, wz + 0.02]))
  }
}

function MergedVillageGeometry() {
  const brick09 = usePBR('brick_wall_09', [1, 1])
  const brick13 = usePBR('brick_wall_13', [1, 1])
  const roofIron = usePBR('corrugated_iron_02', [3, 1], { rotate: Math.PI / 2 })
  const roofRusty = usePBR('rusty_corrugated_iron', [3, 1], { rotate: Math.PI / 2 })
  const door = usePBR('raw_plank_wall', [1, 1])
  const concrete = usePBR('concrete_wall_007', [3, 1])

  const geos = useMemo(() => {
    const B: Buckets = {}
    for (const def of HOUSES) bakeHouse(def, B)
    // yard walls + caps (concrete texture repeat is uniform, UVs stay)
    for (const wl of WALLS) {
      const wm = xf([wl.x, 0, wl.z], [0, wl.rotY, 0])
      addPart(B, 'wall', new THREE.BoxGeometry(0.3, 1.8, wl.len), wm.clone().multiply(xf([0, 0.9, 0])))
      addPart(B, 'wallCap', new THREE.BoxGeometry(0.42, 0.1, wl.len), wm.clone().multiply(xf([0, 1.85, 0])))
    }
    const merged: Record<string, THREE.BufferGeometry> = {}
    for (const k in B) merged[k] = mergeGeometries(B[k], false)!
    return merged
  }, [])

  const mats = useMemo(() => {
    const brickMat = (pbr: ReturnType<typeof usePBR>, tint: string) => {
      const m = new THREE.MeshStandardMaterial({
        map: pbr.map,
        normalMap: pbr.normalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        aoMap: pbr.aoMap,
        roughnessMap: pbr.roughnessMap,
        color: tint,
        roughness: 0.85,
      })
      applyWetness(m, { groundBand: 0.9, eaveY: 3.3 })
      return m
    }
    const roofMat = (pbr: ReturnType<typeof usePBR>) =>
      new THREE.MeshStandardMaterial({
        map: pbr.map,
        normalMap: pbr.normalMap,
        normalScale: new THREE.Vector2(0.7, 0.7),
        aoMap: pbr.aoMap,
        roughnessMap: pbr.roughnessMap,
        metalnessMap: pbr.arm,
        color: '#c8ccd2',
        roughness: 0.6,
        metalness: 0.25,
        envMapIntensity: 1.2,
      })
    const wallMat = new THREE.MeshStandardMaterial({
      map: concrete.map,
      normalMap: concrete.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      aoMap: concrete.aoMap,
      roughnessMap: concrete.roughnessMap,
      roughness: 0.92,
    })
    applyWetness(wallMat, { groundBand: 0.8, streaks: 0.5 })
    return {
      foundation: new THREE.MeshStandardMaterial({ color: '#7a7672', roughness: 0.95 }),
      brick0: brickMat(brick09, BRICK_TINTS[0]),
      brick1: brickMat(brick13, BRICK_TINTS[1]),
      brick2: brickMat(brick09, BRICK_TINTS[2]),
      roofIron: roofMat(roofIron),
      roofRusty: roofMat(roofRusty),
      metal: new THREE.MeshStandardMaterial({ color: '#5f6266', roughness: 0.65, metalness: 0.4 }),
      awning: new THREE.MeshStandardMaterial({ color: '#5f5854', roughness: 0.8, metalness: 0.2 }),
      door: new THREE.MeshStandardMaterial({
        map: door.map,
        normalMap: door.normalMap,
        normalScale: new THREE.Vector2(0.6, 0.6),
        roughnessMap: door.roughnessMap,
        color: '#4a3e34',
        roughness: 0.85,
      }),
      trim: new THREE.MeshStandardMaterial({ color: '#423c36', roughness: 0.85 }),
      winFrame: new THREE.MeshStandardMaterial({ color: '#5c564e', roughness: 0.85 }),
      glass: new THREE.MeshStandardMaterial({
        color: '#1e2226',
        roughness: 0.15,
        metalness: 0.2,
        envMapIntensity: 1.8,
      }),
      wall: wallMat,
      wallCap: new THREE.MeshStandardMaterial({ color: '#6f6c66', roughness: 0.85 }),
    } as Record<string, THREE.MeshStandardMaterial>
  }, [brick09, brick13, roofIron, roofRusty, door, concrete])

  return (
    <group>
      {Object.keys(geos).map((k) => (
        <mesh key={k} geometry={geos[k]} material={mats[k]} castShadow receiveShadow />
      ))}
    </group>
  )
}

function ElectionBanner({ z, y, text, subtext }: { z: number; y: number; text: string; subtext?: string }) {
  const tex = useMemo(() => bannerTexture(text, subtext), [text, subtext])
  const fabricNormal = useNormalOnly('fabric_pattern_07', [6, 1])
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(11, 1.1, 24, 1)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      pos.setY(i, pos.getY(i) - (1 - (x / 5.5) ** 2) * 0.35)
    }
    g.computeVertexNormals()
    return g
  }, [])
  return (
    <group position={[0, y, z]}>
      <mesh geometry={geo}>
        <meshStandardMaterial
          map={tex}
          normalMap={fabricNormal}
          normalScale={new THREE.Vector2(0.6, 0.6)}
          side={THREE.DoubleSide}
          roughness={0.9}
        />
      </mesh>
      {/* poles */}
      {[-5.8, 5.8].map((x) => (
        <mesh key={x} position={[x, -y / 2 + 0.2, 0]}>
          <cylinderGeometry args={[0.06, 0.08, y + 1, 6]} />
          <meshStandardMaterial color="#4a4a4a" roughness={0.8} metalness={0.15} />
        </mesh>
      ))}
    </group>
  )
}

function PosterRow({ x, z, rotY, count }: { x: number; z: number; rotY: number; count: number }) {
  const tex = useMemo(() => posterRowTexture(count), [count])
  return (
    <mesh position={[x, 1.15, z]} rotation={[0, rotY, 0]}>
      <planeGeometry args={[count * 0.75, 1.1]} />
      <meshStandardMaterial
        map={tex}
        normalScale={new THREE.Vector2(0.25, 0.25)}
        roughness={0.92}
      />
    </mesh>
  )
}

function UmbrellaQueue() {
  const people = useMemo(() => {
    const arr: { x: number; z: number; rot: number; h: number }[] = []
    for (let i = 0; i < 7; i++) {
      arr.push({
        x: SCHOOL.x - SCHOOL.w / 2 - 1.5 - i * 0.9 + (Math.sin(i * 7.3) * 0.2),
        z: SCHOOL.z + 6 + Math.sin(i * 3.1) * 0.3,
        rot: Math.sin(i * 5.7) * 0.4,
        h: 1.55 + Math.sin(i * 9.1) * 0.08,
      })
    }
    return arr
  }, [])
  return (
    <group>
      {people.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]} rotation={[0, p.rot, 0]}>
          <mesh position={[0, p.h / 2, 0]}>
            <capsuleGeometry args={[0.22, p.h - 0.44, 4, 8]} />
            <meshStandardMaterial color="#26282c" roughness={1} transparent opacity={0.85} />
          </mesh>
          <mesh position={[0.1, p.h + 0.35, 0]} rotation={[0.08, 0, 0.06]}>
            <coneGeometry args={[0.65, 0.28, 8]} />
            <meshStandardMaterial color="#1d1f24" roughness={0.6} transparent opacity={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function PollingStation() {
  const plaster = usePBR('plastered_wall_04', [3, 2])
  const sign = useMemo(() => pollingSignTexture(), [])
  const plasterMat = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: plaster.map,
      normalMap: plaster.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      aoMap: plaster.aoMap,
      roughnessMap: plaster.roughnessMap,
      color: '#d4d0c8',
      roughness: 0.9,
    })
    applyWetness(mat, { groundBand: 1.0, eaveY: SCHOOL.h, streaks: 0.45 })
    return mat
  }, [plaster])
  return (
    <group>
      <mesh position={[SCHOOL.x, SCHOOL.h / 2, SCHOOL.z]} castShadow receiveShadow material={plasterMat}>
        <boxGeometry args={[SCHOOL.w, SCHOOL.h, SCHOOL.d]} />
      </mesh>
      {/* flat roof lip */}
      <mesh position={[SCHOOL.x, SCHOOL.h + 0.15, SCHOOL.z]}>
        <boxGeometry args={[SCHOOL.w + 0.6, 0.3, SCHOOL.d + 0.6]} />
        <meshStandardMaterial color="#75726c" roughness={0.88} />
      </mesh>
      {/* dark window band with glass-like reflection */}
      <mesh position={[SCHOOL.x, 2.6, SCHOOL.z + SCHOOL.d / 2 + 0.01]}>
        <planeGeometry args={[SCHOOL.w - 2, 1.2]} />
        <meshStandardMaterial color="#1a1e24" roughness={0.12} metalness={0.2} envMapIntensity={1.6} />
      </mesh>
      {/* 투표소 sign */}
      <mesh position={[SCHOOL.x - SCHOOL.w / 2 - 0.6, 2.2, SCHOOL.z + 2]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[2.4, 0.75]} />
        <meshStandardMaterial map={sign} roughness={0.88} />
      </mesh>
      <UmbrellaQueue />
    </group>
  )
}

function VegetableFields() {
  const field = usePBR('dry_mud_field_001', [6, 6])
  const { fieldGeo, furrowGeo } = useMemo(() => {
    const planes: THREE.BufferGeometry[] = []
    const furrows: THREE.BufferGeometry[] = []
    for (const f of FIELDS) {
      planes.push(
        new THREE.PlaneGeometry(f.w, f.d).applyMatrix4(
          xf([f.x, 0.02, f.z], [-Math.PI / 2, 0, 0]),
        ),
      )
      for (let r = 0; r < Math.floor(f.d / 1.2); r++) {
        furrows.push(
          new THREE.BoxGeometry(f.w - 1, 0.16, 0.5).applyMatrix4(
            xf([f.x, 0.1, f.z - f.d / 2 + 0.8 + r * 1.2]),
          ),
        )
      }
    }
    return { fieldGeo: mergeGeometries(planes, false)!, furrowGeo: mergeGeometries(furrows, false)! }
  }, [])
  return (
    <group>
      <mesh geometry={fieldGeo} receiveShadow>
        <meshStandardMaterial
          map={field.map}
          normalMap={field.normalMap}
          normalScale={new THREE.Vector2(0.6, 0.6)}
          aoMap={field.aoMap}
          roughnessMap={field.roughnessMap}
          roughness={1}
        />
      </mesh>
      <mesh geometry={furrowGeo}>
        <meshStandardMaterial color="#3d352c" roughness={1} />
      </mesh>
    </group>
  )
}

function SaggingWire({ from, to, sag = 0.9 }: { from: THREE.Vector3; to: THREE.Vector3; sag?: number }) {
  const curve = useMemo(() => {
    const mid = new THREE.Vector3().lerpVectors(from, to, 0.5)
    mid.y -= sag
    return new THREE.QuadraticBezierCurve3(from, mid, to)
  }, [from, to, sag])
  const geo = useMemo(() => new THREE.TubeGeometry(curve, 16, 0.012, 4, false), [curve])
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial color="#2a2a2a" roughness={0.7} />
    </mesh>
  )
}

function PowerPoles() {
  const { scene } = useGLTF(POLE_PATH)

  const poles = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => ({
        x: i % 2 ? -5.4 : 5.6,
        z: 70 - i * 16,
      })),
    [],
  )

  const wireHeight = 6.5

  const wires = useMemo(() => {
    const sorted = [...poles].sort((a, b) => b.z - a.z)
    const leftPoles = sorted.filter((_, i) => i % 2 !== 0)
    const rightPoles = sorted.filter((_, i) => i % 2 === 0)

    const pairs: { from: THREE.Vector3; to: THREE.Vector3 }[] = []
    for (const group of [leftPoles, rightPoles]) {
      for (let i = 0; i < group.length - 1; i++) {
        pairs.push({
          from: new THREE.Vector3(group[i].x, wireHeight, group[i].z),
          to: new THREE.Vector3(group[i + 1].x, wireHeight, group[i + 1].z),
        })
      }
    }
    return pairs
  }, [poles])

  return (
    <group>
      {poles.map((p, i) => (
        <primitive
          key={i}
          object={scene.clone()}
          position={[p.x, 0, p.z]}
          scale={[0.014, 0.014, 0.014]}
          castShadow
        />
      ))}
      {wires.map((w, i) => (
        <SaggingWire key={i} from={w.from} to={w.to} sag={0.7 + (i % 3) * 0.15} />
      ))}
    </group>
  )
}

function OilDrums() {
  const positions: [number, number, number][] = [
    [6.8, 0.45, 34],
    [-6.5, 0.45, 6],
    [7.1, 0.45, -18],
  ]
  return (
    <Instances limit={6}>
      <cylinderGeometry args={[0.32, 0.32, 0.9, 10]} />
      <meshStandardMaterial color="#4b5158" roughness={0.7} metalness={0.6} envMapIntensity={1.0} />
      {positions.map(([x, y, z], i) => (
        <Instance key={i} position={[x, y, z]} rotation={[0, i * 1.7, 0]} color={i % 2 ? '#5a4b42' : '#4b5158'} />
      ))}
    </Instances>
  )
}

/**
 * Period clutter, merged into 3 draw calls by material family:
 * metal (LPG canisters, bicycle, laundry rope), wood (crates, seat),
 * plus the laundry cloth pieces kept separate (transparent).
 */
function VillageClutter() {
  const { metalGeo, woodGeo } = useMemo(() => {
    const metal: THREE.BufferGeometry[] = []
    const wood: THREE.BufferGeometry[] = []

    // LPG gas canisters — iconic 1991 Korea
    for (const [x, z] of [
      [-7.2, 42],
      [7.4, 18],
      [-6.8, -12],
      [6.5, 56],
    ]) {
      metal.push(new THREE.CapsuleGeometry(0.18, 0.5, 6, 10).applyMatrix4(xf([x, 0.4, z])))
      metal.push(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 6).applyMatrix4(xf([x, 0.76, z])))
    }

    // wooden crates beside doors
    ;[
      [8.5, 50],
      [-8.0, 28],
      [7.8, -6],
    ].forEach(([x, z], i) => {
      wood.push(new THREE.BoxGeometry(0.6, 0.5, 0.5).applyMatrix4(xf([x, 0.25, z], [0, i * 0.8, 0])))
    })

    // bicycle leaning near a wall — reads as silhouette in fog
    const bike = xf([-7.5, 0, 62], [0, 0.3, 0])
    const bikeAt = (
      pos: [number, number, number],
      rot?: [number, number, number],
    ) => bike.clone().multiply(xf(pos, rot))
    for (const wx of [0, 1.0]) {
      metal.push(
        new THREE.TorusGeometry(0.33, 0.018, 8, 20).applyMatrix4(bikeAt([wx, 0.35, 0], [0, Math.PI / 2, 0])),
      )
    }
    metal.push(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 4).applyMatrix4(bikeAt([0.5, 0.5, 0], [0, 0, 0.3])))
    metal.push(
      new THREE.CylinderGeometry(0.015, 0.015, 0.6, 4).applyMatrix4(bikeAt([0.5, 0.55, 0], [0, 0, Math.PI / 2])),
    )
    wood.push(new THREE.BoxGeometry(0.12, 0.03, 0.1).applyMatrix4(bikeAt([0.25, 0.72, 0])))
    metal.push(
      new THREE.CylinderGeometry(0.012, 0.012, 0.35, 4).applyMatrix4(bikeAt([0.85, 0.7, 0], [Math.PI / 2, 0, 0])),
    )

    // laundry ropes (cloth pieces rendered separately — transparent)
    for (const line of LAUNDRY) {
      metal.push(
        new THREE.CylinderGeometry(0.008, 0.008, line.len, 4).applyMatrix4(
          xf([line.x, 2.2, line.z], [Math.PI / 2, 0, 0]),
        ),
      )
    }

    return { metalGeo: mergeGeometries(metal, false)!, woodGeo: mergeGeometries(wood, false)! }
  }, [])

  return (
    <group>
      <mesh geometry={metalGeo} castShadow>
        <meshStandardMaterial color="#555a5e" roughness={0.55} metalness={0.5} />
      </mesh>
      <mesh geometry={woodGeo} castShadow>
        <meshStandardMaterial color="#5c4a38" roughness={0.92} />
      </mesh>
      {/* hanging cloth pieces */}
      {LAUNDRY.map((line, i) => (
        <group key={i} position={[line.x, 2.2, line.z]}>
          {Array.from({ length: 3 }, (_, j) => (
            <mesh key={j} position={[0, -0.35, -line.len / 3 + j * (line.len / 3)]} rotation={[0.1, j * 0.3, 0]}>
              <planeGeometry args={[0.5, 0.6]} />
              <meshStandardMaterial
                color={['#3a3a42', '#4a4038', '#2e3038'][j]}
                roughness={0.95}
                side={THREE.DoubleSide}
                transparent
                opacity={0.9}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

const LAUNDRY = [
  { x: -8.5, z: 45, len: 5.5 },
  { x: 9.0, z: 22, len: 4.8 },
]

export function Village() {
  return (
    <group>
      <MergedVillageGeometry />
      <PollingStation />
      <VegetableFields />
      <PowerPoles />
      <OilDrums />
      <VillageClutter />
      {BANNERS.map((b, i) => (
        <ElectionBanner key={i} {...b} />
      ))}
      {POSTER_WALLS.map((p, i) => (
        <PosterRow key={i} {...p} />
      ))}
    </group>
  )
}
