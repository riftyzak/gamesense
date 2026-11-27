/**
 * Weapon rigs built from primitives: one builder for the first-person viewmodel and the guns players carry.
 * Rig space: the barrel points down -Z, +Y is up, +X is the shooter's right. Units are roughly real (an AWP is
 * about 48 long); callers scale. Materials are physically based (the renderer lights the scene with an
 * environment map), shared through WeaponMaterials so a dozen carried rifles cost a dozen draw calls, not fifty.
 */
import { BoxGeometry, type BufferGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { WeaponId } from '@/sim/types'

export type WeaponMaterialKey = 'gunmetal' | 'black' | 'green' | 'tan' | 'grey' | 'wood' | 'steel' | 'lens' | 'brass'

export class WeaponMaterials {
  readonly map: Record<WeaponMaterialKey, MeshStandardMaterial>
  constructor() {
    const m = (color: number, roughness: number, metalness: number): MeshStandardMaterial => new MeshStandardMaterial({ color, roughness, metalness })
    this.map = {
      gunmetal: m(0x2a2d31, 0.45, 0.85),
      black: m(0x17181a, 0.7, 0.3),
      green: m(0x4b5a3e, 0.8, 0.1),
      tan: m(0x8a7a5e, 0.8, 0.1),
      grey: m(0x5a5c5e, 0.75, 0.15),
      wood: m(0x6b4426, 0.6, 0.05),
      steel: m(0x8d9298, 0.35, 0.9),
      lens: m(0x1b2a3a, 0.1, 0.9),
      brass: m(0xb08d57, 0.4, 0.9),
    }
  }
  dispose(): void {
    for (const k of Object.keys(this.map) as WeaponMaterialKey[]) this.map[k].dispose()
  }
}

export interface WeaponRig {
  group: Group
  /** Barrel tip (rig space). */
  muzzle: { x: number; y: number; z: number }
  /** Where the trigger hand and the support hand sit (rig space), for viewmodel hands. */
  gripR: { x: number; y: number; z: number }
  gripL: { x: number; y: number; z: number }
  dispose(): void
}

type Part = { key: WeaponMaterialKey; geo: BufferGeometry }

class RigBuilder {
  readonly parts: Part[] = []
  box(key: WeaponMaterialKey, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void {
    const g = new BoxGeometry(w, h, d)
    if (rx) g.rotateX(rx)
    if (ry) g.rotateY(ry)
    if (rz) g.rotateZ(rz)
    g.translate(x, y, z)
    this.parts.push({ key, geo: g })
  }
  /** Cylinder along -Z (barrel axis). */
  tube(key: WeaponMaterialKey, r1: number, r2: number, len: number, x: number, y: number, z: number, seg = 10): void {
    const g = new CylinderGeometry(r1, r2, len, seg)
    g.rotateX(Math.PI / 2)
    g.translate(x, y, z)
    this.parts.push({ key, geo: g })
  }
  /** Cylinder along +Y. */
  post(key: WeaponMaterialKey, r1: number, r2: number, len: number, x: number, y: number, z: number, seg = 8, rz = 0): void {
    const g = new CylinderGeometry(r1, r2, len, seg)
    if (rz) g.rotateZ(rz)
    g.translate(x, y, z)
    this.parts.push({ key, geo: g })
  }
  sphere(key: WeaponMaterialKey, r: number, x: number, y: number, z: number): void {
    const g = new SphereGeometry(r, 10, 7)
    g.translate(x, y, z)
    this.parts.push({ key, geo: g })
  }
  ring(key: WeaponMaterialKey, r: number, tube: number, x: number, y: number, z: number): void {
    const g = new TorusGeometry(r, tube, 6, 14)
    g.translate(x, y, z)
    this.parts.push({ key, geo: g })
  }
  build(mats: WeaponMaterials, name: string): { group: Group; geometries: BufferGeometry[] } {
    const group = new Group()
    group.name = name
    const byKey = new Map<WeaponMaterialKey, BufferGeometry[]>()
    for (const p of this.parts) {
      const list = byKey.get(p.key) ?? []
      list.push(p.geo)
      byKey.set(p.key, list)
    }
    const geometries: BufferGeometry[] = []
    for (const [key, list] of byKey) {
      const merged = list.length === 1 ? list[0]! : mergeGeometries(list, false)
      if (list.length > 1) for (const g of list) g.dispose()
      geometries.push(merged)
      const mesh = new Mesh(merged, mats.map[key])
      mesh.castShadow = true
      group.add(mesh)
    }
    return { group, geometries }
  }
}

export function buildWeaponRig(id: WeaponId, mats: WeaponMaterials): WeaponRig {
  const b = new RigBuilder()
  let muzzle: { x: number; y: number; z: number }
  let gripR: { x: number; y: number; z: number }
  let gripL: { x: number; y: number; z: number }
  switch (id) {
    case 'awp': {
      // Receiver + stock: the long green body with a cheek riser, butt pad and a thumbhole-style grip.
      b.box('green', 3.0, 4.6, 18, 0, 0, -1)
      b.box('green', 2.8, 3.6, 10, 0, -0.4, 13)
      b.box('green', 2.6, 2.2, 6, 0, 1.8, 11.5) // cheek riser
      b.box('black', 3.0, 4.4, 1.2, 0, -0.6, 18.4) // butt pad
      b.box('green', 2.2, 5.2, 3.0, 0, -4.0, 4.2, 0.35) // pistol grip
      b.box('black', 0.6, 1.6, 4.0, 0, -2.8, 0.8) // trigger guard
      b.box('black', 2.0, 4.0, 3.2, 0, -3.6, -2.0) // magazine
      b.box('gunmetal', 2.4, 1.6, 6, 0, 2.9, -2) // bolt housing
      b.post('steel', 0.4, 0.4, 3.2, 1.9, 2.6, 1.0, 6, -0.9) // bolt handle
      b.sphere('steel', 0.7, 3.0, 1.6, 1.4)
      b.tube('gunmetal', 1.1, 1.1, 10, 0, 1.0, -15) // barrel shroud
      b.tube('gunmetal', 0.75, 0.75, 20, 0, 1.0, -28) // barrel
      b.box('gunmetal', 1.9, 1.9, 4, 0, 1.0, -38.5) // muzzle brake
      b.box('black', 2.4, 0.5, 2.6, 0, 1.0, -38.5)
      // Scope: tube, bells, turrets, mounts.
      b.tube('black', 1.25, 1.25, 11, 0, 4.3, -3)
      b.tube('black', 1.75, 1.35, 3.2, 0, 4.3, -10)
      b.tube('black', 1.5, 1.3, 2.6, 0, 4.3, 3.6)
      b.tube('lens', 1.55, 1.55, 0.4, 0, 4.3, -11.7)
      b.tube('lens', 1.3, 1.3, 0.4, 0, 4.3, 5.0)
      b.post('black', 0.8, 0.8, 1.6, 0, 6.1, -3) // elevation turret
      b.post('black', 0.8, 0.8, 1.6, 1.9, 4.3, -3, 8, Math.PI / 2) // windage turret
      b.box('gunmetal', 1.0, 1.6, 1.4, 0, 3.0, -6) // mounts
      b.box('gunmetal', 1.0, 1.6, 1.4, 0, 3.0, 0.5)
      b.box('gunmetal', 2.6, 0.5, 8, 0, 2.5, -3) // rail
      // Folded bipod under the barrel.
      b.post('gunmetal', 0.25, 0.25, 7, 0.9, -1.6, -17, 6, 0.08)
      b.post('gunmetal', 0.25, 0.25, 7, -0.9, -1.6, -17, 6, -0.08)
      muzzle = { x: 0, y: 1.0, z: -40.5 }
      gripR = { x: 0, y: -4.5, z: 4.2 }
      gripL = { x: 0, y: -1.8, z: -12 }
      break
    }
    case 'ssg08': {
      b.box('grey', 2.8, 4.2, 16, 0, 0, 0)
      b.box('grey', 2.6, 3.2, 10, 0, -0.2, 13)
      b.box('black', 2.8, 4.0, 1.0, 0, -0.4, 18.3)
      b.box('grey', 2.0, 4.6, 2.8, 0, -3.6, 3.6, 0.3)
      b.box('black', 0.5, 1.4, 3.6, 0, -2.6, 0.6)
      b.box('black', 1.8, 3.0, 2.8, 0, -3.3, -2.4)
      b.box('gunmetal', 2.2, 1.4, 5, 0, 2.6, -1)
      b.post('steel', 0.35, 0.35, 3.0, 1.8, 2.3, 0.6, 6, -1.0)
      b.sphere('steel', 0.6, 2.9, 1.4, 1.0)
      b.tube('gunmetal', 0.8, 0.8, 8, 0, 0.9, -12)
      b.tube('gunmetal', 0.55, 0.55, 18, 0, 0.9, -25)
      b.tube('black', 1.05, 1.05, 10, 0, 3.9, -2)
      b.tube('black', 1.5, 1.15, 2.8, 0, 3.9, -8.4)
      b.tube('black', 1.3, 1.1, 2.2, 0, 3.9, 4)
      b.tube('lens', 1.3, 1.3, 0.4, 0, 3.9, -9.9)
      b.post('black', 0.7, 0.7, 1.4, 0, 5.4, -2)
      b.box('gunmetal', 0.9, 1.4, 1.2, 0, 2.8, -5)
      b.box('gunmetal', 0.9, 1.4, 1.2, 0, 2.8, 1)
      muzzle = { x: 0, y: 0.9, z: -34 }
      gripR = { x: 0, y: -4.0, z: 3.6 }
      gripL = { x: 0, y: -1.8, z: -10 }
      break
    }
    case 'scar20': {
      b.box('tan', 3.2, 4.4, 16, 0, 0, -1)
      b.box('tan', 2.8, 3.8, 9, 0, -0.2, 12.5)
      b.box('black', 2.8, 4.2, 1.2, 0, -0.4, 17.4)
      b.box('black', 2.2, 5.0, 3.0, 0, -4.0, 4.0, 0.3)
      b.box('black', 0.6, 1.6, 4.0, 0, -2.8, 0.4)
      b.box('black', 2.2, 6.0, 3.6, 0, -4.6, -2.6, 0.12) // big box magazine
      b.box('gunmetal', 3.0, 0.8, 18, 0, 2.6, -2) // top rail
      b.box('tan', 3.2, 3.2, 12, 0, 0.4, -15) // handguard
      b.box('gunmetal', 3.4, 0.6, 12, 0, 2.2, -15)
      b.tube('gunmetal', 0.8, 0.8, 14, 0, 1.1, -28)
      b.tube('gunmetal', 1.3, 1.0, 3.6, 0, 1.1, -36) // flash hider
      b.box('gunmetal', 0.6, 2.4, 1.2, 2.0, 1.0, 1.0) // charging handle
      b.tube('black', 1.2, 1.2, 10, 0, 4.4, -3)
      b.tube('black', 1.7, 1.3, 3.0, 0, 4.4, -9.5)
      b.tube('black', 1.45, 1.25, 2.4, 0, 4.4, 3.2)
      b.tube('lens', 1.5, 1.5, 0.4, 0, 4.4, -11.1)
      b.post('black', 0.75, 0.75, 1.5, 0, 6.1, -3)
      b.box('gunmetal', 1.0, 1.4, 1.4, 0, 3.4, -6)
      b.box('gunmetal', 1.0, 1.4, 1.4, 0, 3.4, 0)
      muzzle = { x: 0, y: 1.1, z: -38 }
      gripR = { x: 0, y: -4.4, z: 4.0 }
      gripL = { x: 0, y: -1.4, z: -14 }
      break
    }
    case 'deagle': {
      b.box('steel', 2.2, 2.4, 11, 0, 1.3, -4.5) // slide
      b.box('gunmetal', 2.3, 0.6, 3.0, 0, 2.6, -8.5) // slide top vents block
      b.box('black', 1.0, 0.3, 2.8, 0, 2.75, -8.5)
      b.box('gunmetal', 2.2, 1.6, 9, 0, -0.2, -3.0) // frame
      b.box('black', 1.9, 4.8, 2.6, 0, -2.9, 1.8, 0.28) // grip
      b.box('wood', 1.95, 2.6, 0.6, 0, -2.9, 2.9, 0.28) // grip panel back
      b.box('black', 0.5, 1.6, 2.6, 0, -1.8, -1.4) // trigger guard
      b.box('steel', 0.4, 1.2, 0.6, 0, -0.9, -1.6) // trigger
      b.box('gunmetal', 0.9, 1.0, 1.0, 0, 1.6, 1.6, -0.5) // hammer
      b.tube('black', 0.55, 0.55, 1.4, 0, 1.3, -10.4) // muzzle
      b.box('steel', 0.4, 0.9, 0.5, 0, 2.9, -9.6) // front sight
      b.box('steel', 1.4, 0.7, 0.5, 0, 2.8, 0.6) // rear sight
      muzzle = { x: 0, y: 1.3, z: -11.3 }
      gripR = { x: 0, y: -3.2, z: 1.9 }
      gripL = { x: 0, y: -3.6, z: 1.4 }
      break
    }
    case 'r8': {
      b.box('steel', 1.8, 2.0, 7, 0, 0.8, -1.5) // frame
      b.box('steel', 1.6, 1.4, 3.6, 0, -0.6, -0.4)
      const cyl = new CylinderGeometry(1.8, 1.8, 3.0, 6)
      cyl.rotateX(Math.PI / 2)
      cyl.translate(0, 1.0, -2.4)
      b.parts.push({ key: 'gunmetal', geo: cyl })
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        b.tube('brass', 0.32, 0.32, 0.5, Math.cos(a) * 1.15, 1.0 + Math.sin(a) * 1.15, -3.95, 6)
      }
      b.tube('steel', 0.65, 0.65, 11, 0, 1.6, -9.5) // barrel
      b.box('steel', 0.9, 1.1, 9, 0, 0.6, -9) // under-lug
      b.box('steel', 0.4, 0.9, 0.5, 0, 2.5, -14.5) // front sight
      b.box('wood', 1.7, 4.6, 2.0, 0, -2.4, 1.6, 0.4) // wooden grip
      b.box('black', 0.5, 1.6, 2.4, 0, -1.3, -0.6) // trigger guard
      b.box('steel', 0.8, 1.2, 0.9, 0, 1.9, 1.4, -0.6) // hammer
      muzzle = { x: 0, y: 1.6, z: -15.2 }
      gripR = { x: 0, y: -2.8, z: 1.8 }
      gripL = { x: 0, y: -3.2, z: 1.2 }
      break
    }
    case 'knife':
    default: {
      b.box('black', 1.4, 2.0, 6, 0, -1.0, 2.6) // handle
      b.box('black', 1.6, 2.2, 0.5, 0, -1.0, 5.7) // pommel
      b.box('steel', 1.8, 2.6, 0.5, 0, -0.6, -0.4) // guard
      b.box('steel', 0.3, 1.6, 10, 0, -0.3, -5.5) // blade
      b.box('steel', 0.3, 1.1, 3.2, 0, 0.5, -11.5, 0, 0, 0) // tip (raised spine)
      b.box('steel', 0.18, 0.5, 9.5, 0, -1.2, -5.5) // edge bevel
      for (let i = 0; i < 4; i++) b.box('gunmetal', 1.5, 0.3, 0.4, 0, -1.0, 0.8 + i * 1.1) // grip grooves
      muzzle = { x: 0, y: 0, z: -13 }
      gripR = { x: 0, y: -1.0, z: 2.6 }
      gripL = { x: 0, y: -1.0, z: 2.6 }
      break
    }
  }
  const { group, geometries } = b.build(mats, `weapon_${id}`)
  return {
    group,
    muzzle,
    gripR,
    gripL,
    dispose() {
      group.removeFromParent()
      for (const g of geometries) g.dispose()
    },
  }
}
