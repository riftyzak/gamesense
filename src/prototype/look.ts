/**
 * PROTOTYPE (throwaway): what should 64tick look like with real assets?
 *
 * One scene, three lighting moods switchable from the bottom bar (?variant=a|b|c), two cameras (first person with a
 * sniper viewmodel, or orbiting third person). Assets are CC0: Quaternius "Ultimate Modular Characters" (Swat,
 * Adventurer, Punk; rigged, 24 animations) and "Animated FPS Guns"; Poly Haven textures and HDRI.
 * Not production code: no tests, no game logic. The verdict goes into the real renderer.
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'

import swatUrl from '@/assets/models/Swat.glb?url'
import adventurerUrl from '@/assets/models/Adventurer.glb?url'
import punkUrl from '@/assets/models/Punk.glb?url'
import sniperUrl from '@/assets/models/SniperRifle.fbx?url'
import rifleUrl from '@/assets/models/Rifle.fbx?url'
import revolverUrl from '@/assets/models/Revolver.fbx?url'
import skyUrl from '@/assets/tex/sky.hdr?url'
import wallD from '@/assets/tex/plastered_wall_04_diff.jpg?url'
import wallN from '@/assets/tex/plastered_wall_04_nor_gl.jpg?url'
import wallR from '@/assets/tex/plastered_wall_04_rough.jpg?url'
import floorD from '@/assets/tex/concrete_floor_worn_001_diff.jpg?url'
import floorN from '@/assets/tex/concrete_floor_worn_001_nor_gl.jpg?url'
import floorR from '@/assets/tex/concrete_floor_worn_001_rough.jpg?url'
import concD from '@/assets/tex/concrete_wall_008_diff.jpg?url'
import concN from '@/assets/tex/concrete_wall_008_nor_gl.jpg?url'
import concR from '@/assets/tex/concrete_wall_008_rough.jpg?url'
import plankD from '@/assets/tex/worn_planks_diff.jpg?url'
import plankN from '@/assets/tex/worn_planks_nor_gl.jpg?url'
import plankR from '@/assets/tex/worn_planks_rough.jpg?url'
import ironD from '@/assets/tex/corrugated_iron_diff.jpg?url'
import ironN from '@/assets/tex/corrugated_iron_nor_gl.jpg?url'
import ironR from '@/assets/tex/corrugated_iron_rough.jpg?url'

THREE.Object3D.DEFAULT_UP.set(0, 0, 1)
type Variant = 'a' | 'b' | 'c'
const VARIANTS: Record<Variant, string> = { a: 'Sunlit', b: 'Overcast', c: 'Night server' }
const params = new URLSearchParams(location.search)
let variant: Variant = (['a', 'b', 'c'] as const).find((v) => v === params.get('variant')) ?? 'a'
let thirdPerson = params.get('cam') === 'tp'

// ───────────────────────── renderer / scene ─────────────────────────
const root = document.getElementById('app')!
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.setSize(innerWidth, innerHeight)
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
root.appendChild(renderer.domElement)

const scene = new THREE.Scene()
;(window as unknown as { scene: THREE.Scene }).scene = scene // Parallax prerequisite
const camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, 1, 20000)
camera.up.set(0, 0, 1)
scene.add(camera)

const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.4)
scene.add(hemi)
const sun = new THREE.DirectionalLight(0xffffff, 3)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -900, right: 900, top: 900, bottom: -900, near: 10, far: 4000 })
sun.shadow.bias = -0.0003
sun.shadow.normalBias = 1.2
scene.add(sun, sun.target)
const lamps: THREE.PointLight[] = []

const composer = new EffectComposer(renderer)
composer.addPass(new RenderPass(scene, camera))
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight)
gtao.updateGtaoMaterial({ radius: 18, distanceExponent: 1.5, thickness: 6, scale: 1 })
composer.addPass(gtao)
composer.addPass(new OutputPass())
composer.addPass(new SMAAPass())

// ───────────────────────── materials ─────────────────────────
const tl = new THREE.TextureLoader()
function pbr(d: string, n: string, r: string, tile: number, tint = 0xffffff): THREE.MeshStandardMaterial {
  const load = (u: string, srgb: boolean): THREE.Texture => {
    const t = tl.load(u)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.userData.tile = tile
    return t
  }
  return new THREE.MeshStandardMaterial({ map: load(d, true), normalMap: load(n, false), roughnessMap: load(r, false), color: tint })
}
// UV scale: one texture repeat per `tile` world units on every face (boxes get per-face world UVs below).
const M = {
  wall: pbr(wallD, wallN, wallR, 160, 0xf3e6d2),
  floor: pbr(floorD, floorN, floorR, 192),
  conc: pbr(concD, concN, concR, 192),
  plank: pbr(plankD, plankN, plankR, 64),
  iron: pbr(ironD, ironN, ironR, 96, 0xb8c4cc),
}
M.iron.metalness = 0.6

/** Box with world-space UVs so a texture keeps its scale on any size of brush. */
function brush(min: [number, number, number], max: [number, number, number], mat: THREE.MeshStandardMaterial): THREE.Mesh {
  const w = max[0] - min[0], d = max[1] - min[1], h = max[2] - min[2]
  const g = new THREE.BoxGeometry(w, d, h)
  const tile = (mat.map?.userData.tile as number) ?? 128
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  const pos = g.getAttribute('position') as THREE.BufferAttribute
  const nrm = g.getAttribute('normal') as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) {
    const x = pos.getX(i) + (min[0] + max[0]) / 2, y = pos.getY(i) + (min[1] + max[1]) / 2, z = pos.getZ(i) + (min[2] + max[2]) / 2
    const ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i))
    if (ax > 0.5) uv.setXY(i, y / tile, z / tile)
    else if (ay > 0.5) uv.setXY(i, x / tile, z / tile)
    else uv.setXY(i, x / tile, y / tile)
  }
  g.translate((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2)
  const m = new THREE.Mesh(g, mat)
  m.castShadow = true
  m.receiveShadow = true
  scene.add(m)
  return m
}

// ───────────────────────── a slice of the arena: the main lane ─────────────────────────
brush([-1100, -650, -16], [1100, 650, 0], M.floor)
brush([-1100, -650, 0], [1100, -630, 220], M.wall) // south wall
brush([-1100, 630, 0], [1100, 650, 220], M.wall) // north wall
brush([1080, -650, 0], [1100, 650, 260], M.wall) // far (CT) wall
brush([-736, 192, 0], [-150, 210, 180], M.wall) // divider to the upper lane, with a gap
brush([150, 192, 0], [736, 210, 180], M.wall)
brush([-736, -210, 0], [-150, -192, 180], M.wall)
brush([150, -210, 0], [736, -192, 180], M.wall)
brush([-150, 192, 150], [150, 210, 180], M.conc) // lintel over the gap
for (const [x, y] of [[-400, 110], [-130, -120], [130, 120], [400, -110]] as const) {
  brush([x - 32, y - 32, 0], [x + 32, y + 32, 64], M.plank)
  brush([x - 24, y - 24, 64], [x + 24, y + 24, 104], M.plank) // stacked smaller crate
}
brush([600, -600, 0], [616, -260, 110], M.iron) // metal sheet in the lower lane
brush([-616, -600, 0], [-600, -260, 110], M.iron)
for (const x of [-736, 736]) {
  brush([x - 24, 180, 0], [x + 24, 230, 220], M.conc) // pillars at the lane mouths
  brush([x - 24, -230, 0], [x + 24, -180, 220], M.conc)
}
brush([-1100, 210, 0], [-736, 630, 64], M.conc) // raised platform ends (upper lane)
brush([736, 210, 0], [1100, 630, 64], M.conc)

// ───────────────────────── assets ─────────────────────────
const gltf = new GLTFLoader()
const fbx = new FBXLoader()
const mixers: THREE.AnimationMixer[] = []
const TARGET_HEIGHT = 72 // Source units

/** The pack's FBX materials are all default grey; colour them by material name (the Blender look). */
const GUN_PALETTE: Array<[RegExp, number, number, number]> = [
  // name, colour, roughness, metalness
  [/green/i, 0x3d5a32, 0.55, 0.1],
  [/lightwood/i, 0x9a6a3c, 0.6, 0.0],
  [/darkwood|wood/i, 0x5a371d, 0.6, 0.0],
  [/darkermetal|black|trigger|muzzle|magazine/i, 0x1d1f22, 0.45, 0.6],
  [/barrel/i, 0x5d6166, 0.35, 0.9],
  [/bullettip|bulletorange/i, 0xb0612f, 0.35, 0.8],
  [/bulletyellow/i, 0xc9a24a, 0.3, 0.9],
  [/metal/i, 0x8a8f96, 0.3, 0.9],
]
function gunMaterial(name: string): THREE.MeshStandardMaterial {
  const hit = GUN_PALETTE.find(([re]) => re.test(name))
  const [, color, roughness, metalness] = hit ?? [/./, 0x2a2c30, 0.5, 0.4]
  return new THREE.MeshStandardMaterial({ color, roughness, metalness })
}

/** The FPS gun pack is skinned (animated bolts and mags); we only need the bind pose as one static model. */
function staticize(obj: THREE.Object3D): THREE.Object3D {
  obj.updateMatrixWorld(true)
  const out = new THREE.Group()
  obj.traverse((o) => {
    const sm = o as THREE.SkinnedMesh
    if (!sm.isMesh) return
    const geo = sm.geometry.clone()
    geo.deleteAttribute('skinIndex')
    geo.deleteAttribute('skinWeight')
    // Bind pose: skinned vertices are in bind space, mapped to the world by the bind matrix.
    geo.applyMatrix4(sm.isSkinnedMesh ? sm.bindMatrix : sm.matrixWorld)
    const mesh = new THREE.Mesh(geo, sm.material)
    mesh.name = sm.name
    out.add(mesh)
  })
  return out
}

function normalizeGun(obj: THREE.Object3D, length: number): THREE.Object3D {
  obj = staticize(obj)
  // The pack's guns point along one horizontal axis; fit the longest bbox side to `length` and centre on the grip.
  const box = new THREE.Box3().setFromObject(obj)
  const size = box.getSize(new THREE.Vector3())
  const s = length / Math.max(size.x, size.y, size.z)
  obj.scale.multiplyScalar(s)
  obj.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) {
      m.castShadow = true
      m.material = Array.isArray(m.material) ? m.material.map((x) => gunMaterial(x.name)) : gunMaterial(m.material.name)
    }
  })
  const wrap = new THREE.Group()
  wrap.add(obj)
  const box2 = new THREE.Box3().setFromObject(obj)
  const c = box2.getCenter(new THREE.Vector3())
  obj.position.sub(c)
  return wrap
}

async function loadGun(url: string, length: number): Promise<THREE.Object3D> {
  const g = await fbx.loadAsync(url)
  return normalizeGun(g, length)
}

async function loadCharacter(url: string, clipName: string, pos: THREE.Vector3, yawDeg: number, gun: THREE.Object3D | null, speed = 0): Promise<void> {
  const g = await gltf.loadAsync(url)
  const model = SkeletonUtils.clone(g.scene)
  // glTF is y-up metres; the game is z-up Source units.
  model.rotation.x = Math.PI / 2
  const holder = new THREE.Group()
  holder.add(model)
  // Height from the SKINNED vertices (precise box), not the raw geometry, which is in a different scale.
  holder.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(model, true)
  const s = TARGET_HEIGHT / (box.max.z - box.min.z)
  model.scale.setScalar(s)
  holder.position.copy(pos)
  holder.rotation.z = THREE.MathUtils.degToRad(yawDeg) - Math.PI / 2
  model.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) {
      m.castShadow = true
      m.receiveShadow = true
      m.frustumCulled = false // skinned bounds were computed before the rescale
    }
  })
  const bundled = model.getObjectByName('Pistol')
  if (bundled) bundled.visible = false // the pack's own pistol: replaced by our weapon
  if (gun) {
    // GLTFLoader sanitizes node names: 'Wrist.R' becomes 'WristR'. The gun lives in world space and copies the
    // wrist's world position and rotation every frame (the bone chain carries the armature's scale, which would
    // inflate any offset given in bone space).
    const wrist = model.getObjectByName('WristR')
    if (wrist) {
      const g2 = gun.clone()
      scene.add(g2)
      followers.push({ gun: g2, bone: wrist })
    }
  }
  scene.add(holder)
  const mixer = new THREE.AnimationMixer(model)
  const clip = THREE.AnimationClip.findByName(g.animations, clipName) ?? g.animations[0]!
  mixer.clipAction(clip).play()
  mixers.push(mixer)
  if (speed) movers.push({ obj: holder, speed, start: pos.clone(), yaw: THREE.MathUtils.degToRad(yawDeg) })
}
/** Hand-local grip: barrel (gun −Z) along the bone's +Y (toward the fingers), scope up, grip in the palm. */
const GRIP_ROT = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))
const GRIP_POS = new THREE.Vector3(0, 3, -1.5) // bone-local, game units
const followers: Array<{ gun: THREE.Object3D; bone: THREE.Object3D }> = []
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _o = new THREE.Vector3()
function updateFollowers(): void {
  for (const f of followers) {
    f.bone.updateWorldMatrix(true, false)
    f.bone.matrixWorld.decompose(_p, _q, _s)
    _o.copy(GRIP_POS).applyQuaternion(_q)
    f.gun.position.copy(_p).add(_o)
    f.gun.quaternion.copy(_q).multiply(GRIP_ROT)
  }
}
const movers: Array<{ obj: THREE.Object3D; speed: number; start: THREE.Vector3; yaw: number }> = []

// ───────────────────────── lighting moods ─────────────────────────
const hdr = await new HDRLoader().loadAsync(skyUrl)
hdr.mapping = THREE.EquirectangularReflectionMapping
const pmrem = new THREE.PMREMGenerator(renderer)
const envDay = pmrem.fromEquirectangular(hdr).texture

function applyVariant(v: Variant): void {
  variant = v
  for (const l of lamps) scene.remove(l)
  lamps.length = 0
  if (v === 'a') {
    scene.background = hdr
    scene.backgroundRotation.set(Math.PI / 2, 0, 0)
    scene.environment = envDay
    scene.environmentRotation.set(Math.PI / 2, 0, 0)
    scene.environmentIntensity = 0.9
    scene.fog = null
    sun.color.set(0xfff0dc)
    sun.intensity = 3.2
    sun.position.set(700, -500, 900)
    hemi.intensity = 0.15
    renderer.toneMappingExposure = 1.0
  } else if (v === 'b') {
    scene.background = new THREE.Color(0xb9bec4)
    scene.environment = envDay
    scene.environmentIntensity = 1.3
    scene.fog = new THREE.Fog(0xb9bec4, 1400, 4200)
    sun.color.set(0xe8eef5)
    sun.intensity = 0.9
    sun.position.set(-300, 200, 1200)
    hemi.color.set(0xdfe6ee)
    hemi.groundColor.set(0x6a6460)
    hemi.intensity = 0.6
    renderer.toneMappingExposure = 1.05
  } else {
    scene.background = new THREE.Color(0x05070c)
    scene.environment = envDay
    scene.environmentIntensity = 0.08
    scene.fog = new THREE.FogExp2(0x05070c, 0.00045)
    sun.color.set(0x8fa6ff)
    sun.intensity = 0.35
    sun.position.set(-400, 600, 1000)
    hemi.intensity = 0.05
    renderer.toneMappingExposure = 1.2
    const spots: Array<[number, number, number, number]> = [
      [-736, 0, 200, 0xffa04a], [0, 0, 200, 0xffb066], [736, 0, 200, 0xffa04a], [-400, -420, 160, 0x60d0ff], [400, 420, 160, 0x9bff6a],
    ]
    for (const [x, y, z, c] of spots) {
      const l = new THREE.PointLight(c, 60000, 900, 2)
      l.position.set(x, y, z)
      l.castShadow = x === 0
      scene.add(l)
      lamps.push(l)
    }
  }
  sun.target.position.set(0, 0, 0)
  document.querySelectorAll<HTMLButtonElement>('.pbar button[data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === v))
  history.replaceState(null, '', `?variant=${v}${thirdPerson ? '&cam=tp' : ''}`)
}

// ───────────────────────── characters and viewmodel ─────────────────────────
const [sniper, rifle, revolver] = await Promise.all([loadGun(sniperUrl, 48), loadGun(rifleUrl, 40), loadGun(revolverUrl, 14)])
await Promise.all([
  loadCharacter(swatUrl, 'Idle_Gun_Pointing', new THREE.Vector3(520, 40, 0), 180, sniper),
  loadCharacter(swatUrl, 'Run', new THREE.Vector3(800, -60, 0), 180, rifle, 230),
  loadCharacter(adventurerUrl, 'Idle_Gun_Shoot', new THREE.Vector3(-300, 300, 64), -30, rifle),
  loadCharacter(punkUrl, 'Run_Shoot', new THREE.Vector3(260, 150, 0), 200, revolver),
])

const viewmodel = sniper.clone()
viewmodel.rotation.set(0, 0, 0)
viewmodel.traverse((o) => (o.castShadow = false))
const vmPivot = new THREE.Group()
vmPivot.add(viewmodel)
// Camera looks down its -Z; aim the barrel there, push right/down/forward.
viewmodel.rotation.set(0, 0, 0)
vmPivot.position.set(8, -7.5, -24)
vmPivot.rotation.set(0.02, -0.06, 0)
camera.add(vmPivot)

// ───────────────────────── cameras ─────────────────────────
const controls = new OrbitControls(camera, renderer.domElement)
controls.target.set(300, 0, 40)
controls.enableDamping = true
function setCamera(tp: boolean): void {
  thirdPerson = tp
  vmPivot.visible = !tp
  controls.enabled = tp
  if (tp) {
    camera.position.set(120, -150, 110)
    controls.target.set(420, 20, 40)
  } else {
    camera.position.set(-700, -20, 64)
    camera.lookAt(800, 20, 52)
  }
  document.querySelectorAll<HTMLButtonElement>('.pbar button[data-c]').forEach((b) => b.classList.toggle('on', (b.dataset.c === 'tp') === tp))
  history.replaceState(null, '', `?variant=${variant}${tp ? '&cam=tp' : ''}`)
}

// ───────────────────────── bottom bar ─────────────────────────
const bar = document.createElement('div')
bar.className = 'pbar'
bar.innerHTML =
  '<span class="t">PROTOTYPE · look</span>' +
  (Object.keys(VARIANTS) as Variant[]).map((v) => `<button data-v="${v}">${v.toUpperCase()} · ${VARIANTS[v]}</button>`).join('') +
  '<span class="sep"></span><button data-c="fp">First person</button><button data-c="tp">Orbit</button>'
const css = document.createElement('style')
css.textContent = `.pbar{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:center;
background:rgba(14,14,16,.88);border:1px solid #000;box-shadow:inset 0 0 0 1px #3a3a3a;padding:6px 8px;font:12px Verdana,Tahoma,sans-serif;color:#cfcfcf;z-index:5;max-width:calc(100vw - 32px)}
.pbar .t{color:#9ac527;font-weight:bold;margin-right:6px;letter-spacing:.5px}.pbar .sep{width:1px;height:18px;background:#3a3a3a;margin:0 4px}
.pbar button{background:#202020;color:#cfcfcf;border:1px solid #0c0c0c;box-shadow:inset 0 0 0 1px #333;padding:5px 10px;font:inherit;cursor:pointer}
.pbar button.on{background:#9ac527;color:#111}`
document.head.appendChild(css)
document.body.appendChild(bar)
bar.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button')
  if (!b) return
  if (b.dataset.v) applyVariant(b.dataset.v as Variant)
  if (b.dataset.c) setCamera(b.dataset.c === 'tp')
})
addEventListener('keydown', (e) => {
  if (e.key === '1') applyVariant('a')
  if (e.key === '2') applyVariant('b')
  if (e.key === '3') applyVariant('c')
  if (e.key.toLowerCase() === 'c') setCamera(!thirdPerson)
})
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
  composer.setSize(innerWidth, innerHeight)
})

applyVariant(variant)
setCamera(thirdPerson)

// ───────────────────────── loop ─────────────────────────
const clock = new THREE.Clock()
let frames = 0
;(window as unknown as { __look: { frames: () => number; ready: boolean } }).__look = { frames: () => frames, ready: true }
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05)
  const t = clock.elapsedTime
  for (const m of mixers) m.update(dt)
  updateFollowers()
  for (const mv of movers) {
    // run back and forth along the lane
    const span = 700
    const p = (t * mv.speed) % (2 * span)
    const d = p < span ? p : 2 * span - p
    mv.obj.position.x = mv.start.x + Math.cos(mv.yaw) * d
    mv.obj.position.y = mv.start.y + Math.sin(mv.yaw) * d
    mv.obj.rotation.z = (p < span ? mv.yaw : mv.yaw + Math.PI) - Math.PI / 2
  }
  if (!thirdPerson) {
    vmPivot.position.y = -8 + Math.sin(t * 1.6) * 0.15 // idle sway
  } else controls.update()
  composer.render()
  frames++
})
