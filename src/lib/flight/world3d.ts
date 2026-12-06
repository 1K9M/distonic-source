/**
 * Chord flight, part 4: the 3D world — a curved tunnel of luminous ribs,
 * star trails, wall beacons, and a glass gate for each chord ahead.
 *
 * Loaded on demand (three.js is ~130 KB gzip and only this view needs it).
 * One instance draws for a whole page: the song view's stage, or every
 * cover and the one live preview in the gallery. It renders into its own
 * canvas, which the caller copies into a 2D canvas and draws the note clock
 * over — so a page holds one WebGL context however many pictures it shows.
 *
 * Gates live in camera space: centred on the view axis, facing the lens,
 * rolled with the camera. Steering and bank move the tunnel around you but
 * can never turn a gate's C away from the clock's twelve o'clock. A gate
 * reaches `arrivalDepth` exactly when its chord starts; at that depth its
 * 4.5-unit radius projects onto the clock's radius.
 */

import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  FogExp2,
  Group,
  HemisphereLight,
  InstancedMesh,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  Quaternion,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { angleOf, arrivalDepth, FOV, GATE_R, hueOf, type FrameState } from './geometry'
import type { FlightChord } from './timeline'

const FAR = 230
const RIB_GAP = 3.6
const RIBS = 55
const STARS = 1800
const STAR_BLOCK = 190
const TRAILS = 300
const BEACONS = 110
const BG = 0x060a13

const path = (z: number, out = new Vector3()) => out.set(Math.sin(z * 0.025) * 2.5, Math.sin(z * 0.017) * 1.4, -z)

/** World-space gate vertex: the clock's angle with y flipped (world y is up, screen y is down). */
const gatePoint = (pc: number) => new Vector3(Math.cos(angleOf(pc)) * GATE_R, -Math.sin(angleOf(pc)) * GATE_R, 0)

export interface WorldRender {
  frame: FrameState
  w: number
  h: number
  /** Camera distance travelled: decoration only, the gates read the frame. */
  travel: number
  /** Song time, for the beacons' pulse. */
  pulse: number
  speed: number
  reduced: boolean
  /** Distinguishes songs in the gate cache (covers render many songs through one world). */
  songId: string
}

export class FlightWorld {
  readonly canvas: HTMLCanvasElement
  lost = false
  #renderer: WebGLRenderer
  #scene = new Scene()
  #camera = new PerspectiveCamera(FOV, 1, 0.1, 260)
  #light = new PointLight(0xe4eaff, 90, 45, 2)
  #ribs: InstancedMesh
  #bars: InstancedMesh
  #stars: Points[]
  #trails: LineSegments
  #trailBuf = new Float32Array(TRAILS * 6)
  #beacons: InstancedMesh
  #gates = new Map<string, Group>()
  #glass = new MeshPhysicalMaterial({ vertexColors: true, metalness: 0.12, roughness: 0.16, transparent: true, opacity: 0.3, side: DoubleSide, clearcoat: 1, clearcoatRoughness: 0.08, depthWrite: false })
  #edge = new LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 })
  #unknown = new LineBasicMaterial({ color: 0x8796b0, transparent: true, opacity: 0.5 })
  #node = new MeshBasicMaterial({ color: 0xffffff })
  #nodeGeo = new SphereGeometry(0.075, 12, 8)
  #size = { w: 0, h: 0, ratio: 0 }
  #disposables: { dispose(): void }[] = []
  // Scratch objects, reused every frame.
  #v = new Vector3()
  #v2 = new Vector3()
  #m = new Matrix4()
  #m2 = new Matrix4()
  #q = new Quaternion()
  #o = new Object3D()

  constructor() {
    const canvas = document.createElement('canvas')
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.lost = true
    })
    // Throws where WebGL is unavailable; the caller falls back to the 2D tunnel.
    this.#renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' })
    this.canvas = canvas
    const r = this.#renderer
    r.setClearColor(BG)
    r.outputColorSpace = SRGBColorSpace
    r.toneMapping = ACESFilmicToneMapping
    r.toneMappingExposure = 1.3
    const scene = this.#scene
    scene.fog = new FogExp2(BG, 0.012)
    scene.add(new HemisphereLight(0xbddcff, 0x19172d, 2.4))
    scene.add(this.#light)

    const ribMat = new MeshStandardMaterial({ color: 0x4d6884, metalness: 0.65, roughness: 0.3, emissive: 0x2a4762, emissiveIntensity: 1.9 })
    const torus = new TorusGeometry(6, 0.026, 5, 72)
    const bar = new CylinderGeometry(0.015, 0.015, RIB_GAP, 4)
    this.#ribs = new InstancedMesh(torus, ribMat, RIBS)
    this.#bars = new InstancedMesh(bar, ribMat, RIBS * 12)
    scene.add(this.#ribs, this.#bars)

    const pos = new Float32Array(STARS * 3)
    for (let i = 0; i < STARS; i++) {
      const a = i * 2.399963
      const rr = 6.4 + (i % 19) * 0.19
      pos[i * 3] = Math.cos(a) * rr
      pos[i * 3 + 1] = Math.sin(a) * rr
      pos[i * 3 + 2] = -((i * 1.773) % STAR_BLOCK)
    }
    const starGeo = new BufferGeometry()
    starGeo.setAttribute('position', new Float32BufferAttribute(pos, 3))
    const starMat = new PointsMaterial({ color: 0xc5d7ef, size: 0.065, sizeAttenuation: true })
    // Two blocks leapfrog, so there are always stars ahead of the camera.
    this.#stars = [new Points(starGeo, starMat), new Points(starGeo, starMat)]
    scene.add(...this.#stars)

    const trailGeo = new BufferGeometry()
    trailGeo.setAttribute('position', new Float32BufferAttribute(this.#trailBuf, 3))
    this.#trails = new LineSegments(trailGeo, new LineBasicMaterial({ color: 0xb8dafa, transparent: true, opacity: 0.7, blending: AdditiveBlending, depthWrite: false }))
    this.#trails.frustumCulled = false
    scene.add(this.#trails)

    this.#beacons = new InstancedMesh(new SphereGeometry(0.055, 6, 4), new MeshBasicMaterial({ color: 0xffffff }), BEACONS)
    const cool = new Color(0x81b9dd)
    const pale = new Color(0xe8e8fb)
    for (let i = 0; i < BEACONS; i++) this.#beacons.setColorAt(i, i % 3 === 0 ? pale : cool)
    this.#beacons.frustumCulled = false
    this.#ribs.frustumCulled = false
    this.#bars.frustumCulled = false
    scene.add(this.#beacons)

    this.#disposables.push(ribMat, torus, bar, starGeo, starMat, trailGeo, this.#trails.material as LineBasicMaterial, this.#beacons.geometry, this.#beacons.material as MeshBasicMaterial, this.#glass, this.#edge, this.#unknown, this.#node, this.#nodeGeo)
  }

  #resize(w: number, h: number, ratio: number) {
    const s = this.#size
    if (s.w === w && s.h === h && s.ratio === ratio) return
    s.w = w
    s.h = h
    s.ratio = ratio
    this.#renderer.setPixelRatio(ratio)
    this.#renderer.setSize(w, h, false)
    this.#camera.aspect = w / h
    this.#camera.updateProjectionMatrix()
  }

  /** One gate: a glass fan from the centre, coloured edges, a bead at each note. A chord with no notes is a faint ring. */
  #buildGate(chord: FlightChord): Group {
    const g = new Group()
    const pcs = chord.pitchClasses
    if (pcs.length === 0) {
      const ring = new BufferGeometry().setFromPoints(Array.from({ length: 48 }, (_, k) => new Vector3(Math.cos((k / 48) * Math.PI * 2) * GATE_R, Math.sin((k / 48) * Math.PI * 2) * GATE_R, 0)))
      g.add(new LineLoop(ring, this.#unknown))
      return g
    }
    const pts = pcs.map(gatePoint)
    const tri: number[] = []
    const triCol: number[] = []
    const edge: number[] = []
    const edgeCol: number[] = []
    const c = new Color()
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k]
      const b = pts[(k + 1) % pts.length]
      c.setHSL(hueOf(pcs[k]) / 360, 0.78, 0.68)
      tri.push(0, 0, 0, a.x, a.y, 0, b.x, b.y, 0)
      for (let v = 0; v < 3; v++) triCol.push(c.r, c.g, c.b)
      if (pts.length > 1) {
        edge.push(a.x, a.y, 0, b.x, b.y, 0)
        edgeCol.push(c.r, c.g, c.b, c.r, c.g, c.b)
      }
    }
    if (pts.length > 2) {
      const glass = new BufferGeometry()
      glass.setAttribute('position', new Float32BufferAttribute(tri, 3))
      glass.setAttribute('color', new Float32BufferAttribute(triCol, 3))
      glass.computeVertexNormals()
      g.add(new Mesh(glass, this.#glass))
    }
    if (edge.length) {
      const lines = new BufferGeometry()
      lines.setAttribute('position', new Float32BufferAttribute(edge, 3))
      lines.setAttribute('color', new Float32BufferAttribute(edgeCol, 3))
      g.add(new LineSegments(lines, this.#edge))
    }
    const beads = new InstancedMesh(this.#nodeGeo, this.#node, pts.length)
    pts.forEach((p, k) => {
      this.#m.makeTranslation(p.x, p.y, 0)
      beads.setMatrixAt(k, this.#m)
      beads.setColorAt(k, c.setHSL(hueOf(pcs[k]) / 360, 0.78, 0.68))
    })
    g.add(beads)
    return g
  }

  #dropGate(key: string) {
    const g = this.#gates.get(key)
    if (!g) return
    this.#scene.remove(g)
    g.traverse((o) => {
      // Shared materials and the bead sphere stay; each gate's own buffers go.
      const geo = (o as Mesh).geometry
      if (geo && geo !== this.#nodeGeo) geo.dispose()
      if (o instanceof InstancedMesh) o.dispose()
    })
    this.#gates.delete(key)
  }

  /** Draw one frame into `canvas`. False when the context is gone (the caller switches to 2D). */
  render(p: WorldRender, pixelRatio: number): boolean {
    if (this.lost) return false
    const { w, h, frame, speed, reduced } = p
    this.#resize(w, h, pixelRatio)
    const cam = this.#camera
    const D = arrivalDepth(w, h)
    const travel = p.travel
    path(travel, cam.position)
    cam.up.set(0, 1, 0)
    cam.lookAt(path(travel + D, this.#v))
    cam.rotateZ(reduced ? 0 : Math.sin(travel * 0.016) * 0.045)
    cam.updateMatrixWorld()
    this.#light.position.copy(cam.position).add(this.#v.set(0, 1, -4))

    // Ribs: a fixed lattice along the path, the nearest 55 placed each frame.
    const base = Math.floor(travel / RIB_GAP)
    for (let i = 0; i < RIBS; i++) {
      const z = (base + i + 1) * RIB_GAP
      this.#o.position.copy(path(z, this.#v))
      this.#o.lookAt(path(z + 1, this.#v2))
      this.#o.updateMatrix()
      this.#ribs.setMatrixAt(i, this.#o.matrix)
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6
        this.#m2.makeRotationX(Math.PI / 2).setPosition(Math.cos(a) * 6, Math.sin(a) * 6, -RIB_GAP / 2)
        this.#bars.setMatrixAt(i * 12 + k, this.#m.multiplyMatrices(this.#o.matrix, this.#m2))
      }
    }
    this.#ribs.instanceMatrix.needsUpdate = true
    this.#bars.instanceMatrix.needsUpdate = true

    const block = Math.floor(travel / STAR_BLOCK)
    this.#stars[0].position.z = -block * STAR_BLOCK
    this.#stars[1].position.z = -(block + 1) * STAR_BLOCK

    const tail = reduced ? 0.05 : Math.min(2.4, 0.11 * speed + 0.3)
    const buf = this.#trailBuf
    for (let i = 0; i < TRAILS; i++) {
      const a = i * 2.399963
      const r = 5.6 + (i % 11) * 0.16
      const z = ((((i * 3.17 - travel) % 150) + 150) % 150) + 1
      const c = path(travel + z, this.#v)
      buf[i * 6] = c.x + Math.cos(a) * r
      buf[i * 6 + 1] = c.y + Math.sin(a) * r
      buf[i * 6 + 2] = c.z
      buf[i * 6 + 3] = buf[i * 6]
      buf[i * 6 + 4] = buf[i * 6 + 1]
      buf[i * 6 + 5] = c.z - tail
    }
    ;(this.#trails.geometry.getAttribute('position') as Float32BufferAttribute).needsUpdate = true

    for (let i = 0; i < BEACONS; i++) {
      const z = ((((i * 2.71 - travel) % 155) + 155) % 155) + 1
      const a = ((i % 12) * Math.PI) / 6
      path(travel + z, this.#v).add(this.#v2.set(Math.cos(a) * 5.95, Math.sin(a) * 5.95, 0))
      const s = reduced ? 1 : 0.7 + 0.8 * (0.5 + 0.5 * Math.sin(p.pulse * 2 - i * 0.4))
      this.#m.compose(this.#v, this.#q.identity(), this.#v2.set(s, s, s))
      this.#beacons.setMatrixAt(i, this.#m)
    }
    this.#beacons.instanceMatrix.needsUpdate = true

    // Gates: the chords ahead, nearest last so the glass blends front to back.
    const wanted = new Map<string, { chord: FlightChord; depth: number }>()
    const ahead = reduced ? frame.upcoming.slice(0, 1) : frame.upcoming
    for (const u of ahead) {
      const depth = reduced ? D * 2.6 : (u.at - frame.t) * speed + D
      if (!(depth > D + 1e-6) || depth > FAR) continue
      wanted.set(`${p.songId}:${u.index}:${u.at.toFixed(3)}`, { chord: u.chord, depth })
    }
    for (const key of [...this.#gates.keys()]) if (!wanted.has(key)) this.#dropGate(key)
    for (const [key, { chord, depth }] of wanted) {
      let g = this.#gates.get(key)
      if (!g) {
        g = this.#buildGate(chord)
        this.#gates.set(key, g)
        this.#scene.add(g)
      }
      g.position.set(0, 0, -depth).applyQuaternion(cam.quaternion).add(cam.position)
      g.quaternion.copy(cam.quaternion)
      g.renderOrder = -Math.round(depth)
    }

    this.#renderer.render(this.#scene, cam)
    return true
  }

  dispose(): void {
    for (const key of [...this.#gates.keys()]) this.#dropGate(key)
    this.#ribs.dispose()
    this.#bars.dispose()
    this.#beacons.dispose()
    for (const d of this.#disposables) d.dispose()
    this.#renderer.dispose()
    this.#renderer.forceContextLoss()
    this.lost = true
  }
}
