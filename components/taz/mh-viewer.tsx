"use client"

/** Plays a baked MakeHuman clip (body and equipment in one GLB) and colours the worked muscles. */
import * as React from "react"
import * as THREE from "three"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { asset } from "@/lib/site"
import { CAMERA_PRESETS, clipForExercise, type CameraPreset } from "@/lib/taz/anatomy-rig"
import type { MuscleLayer } from "@/lib/taz/muscles"

/** clip slug -> baked file. A movement is 3D only if it is listed here. */
export const MH_CLIPS: Record<string, string> = { "goblet-squat": "/anatomy/athlete-goblet-squat.glb" }

const LAYERS = "abs adductors anterior-deltoid biceps calves chest forearms glutes hamstrings hip-flexors lateral-deltoid lats lower-back neck obliques posterior-deltoid quads rhomboids serratus shins traps triceps".split(" ")

type Props = {
  exerciseId: string; view: CameraPreset; primary: MuscleLayer[]; secondary: MuscleLayer[]
  playing: boolean; slow?: boolean; zoom?: number; startAt?: number; className?: string
  onError: (message: string) => void
  onClip?: (info: { slug: string; approximate: boolean; substitute?: string; substituteId?: string; duration: number } | null) => void
}

/** The box the whole rep occupies, in world space, and the share of the frame it should fill. */
type Envelope = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number; fill: number }

/**
 * The box the clip occupies over its whole duration, from the deformed mesh and not the bind pose.
 *
 * A fit that covers only the frame on screen crops the moment the movement extends, so the clip is
 * sampled across its duration and the skinned vertices are unioned at every sample. The equipment
 * rides its own animation, so the plain meshes are unioned in too. Same fills and same sample count
 * as the AnatomyViewer's own envelope, so the two figures frame alike.
 */
function measureEnvelope(root: THREE.Object3D, mixer: THREE.AnimationMixer, duration: number): Envelope | null {
  const box = new THREE.Box3()
  const point = new THREE.Vector3()
  const samples = 16
  const restore = mixer.time
  for (let i = 0; i < samples; i += 1) {
    mixer.setTime((duration * i) / samples)
    root.updateMatrixWorld(true)
    root.traverse((object) => {
      const skinned = object as THREE.SkinnedMesh
      if (skinned.isSkinnedMesh && skinned.skeleton) {
        const position = skinned.geometry.getAttribute("position")
        for (let v = 0; v < position.count; v += 1) {
          point.fromBufferAttribute(position, v)
          skinned.applyBoneTransform(v, point)
          skinned.localToWorld(point)
          box.expandByPoint(point)
        }
        return
      }
      if ((object as THREE.Mesh).isMesh) box.union(new THREE.Box3().setFromObject(object))
    })
  }
  mixer.setTime(restore)
  if (box.isEmpty()) return null
  // the same rule the AnatomyViewer uses: a standing lift fills 95 per cent of the frame, floor and
  // seated work 78 per cent
  const height = box.max.y - box.min.y
  return {
    minX: box.min.x, maxX: box.max.x, minY: box.min.y, maxY: box.max.y, minZ: box.min.z, maxZ: box.max.z,
    fill: height >= 1.2 ? 0.95 : 0.78,
  }
}

function Camera({ view, zoom, envelope }: { view: CameraPreset; zoom: number; envelope: Envelope | null }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  React.useLayoutEffect(() => {
    const preset = CAMERA_PRESETS[view]
    const presetTarget = new THREE.Vector3(...preset.target)
    // the preset decides where the camera looks from; the envelope decides what it looks at, so the
    // body stays centred through the whole rep instead of sliding down the frame as it folds
    const target = envelope
      ? new THREE.Vector3(
          (envelope.minX + envelope.maxX) / 2,
          (envelope.minY + envelope.maxY) / 2,
          (envelope.minZ + envelope.maxZ) / 2,
        )
      : presetTarget.clone()
    const direction = new THREE.Vector3(...preset.position).sub(presetTarget).normalize()
    const perspective = camera as THREE.PerspectiveCamera
    if (Math.abs(perspective.fov - 32) > 0.01) {
      perspective.fov = 32
      perspective.updateProjectionMatrix()
    }
    // the preset distance, with the 1.1 that kept the feet on the card, is the fallback until the
    // envelope has been measured
    let distance = new THREE.Vector3(...preset.position).distanceTo(target) * 1.1

    if (envelope) {
      const halfVertical = THREE.MathUtils.degToRad(32 / 2)
      const aspect = size.height > 0 ? size.width / size.height : perspective.aspect || 1
      const halfHorizontal = Math.atan(Math.tan(halfVertical) * Math.max(aspect, 0.2))
      const fill = envelope.fill
      const height = Math.max(envelope.maxY - envelope.minY, 0.3)
      const halfWidth = Math.max(envelope.maxX - envelope.minX, envelope.maxZ - envelope.minZ) / 2
      const corners: THREE.Vector3[] = []
      for (const x of [envelope.minX, envelope.maxX]) for (const y of [envelope.minY, envelope.maxY]) for (const z of [envelope.minZ, envelope.maxZ]) corners.push(new THREE.Vector3(x, y, z))
      const place = (d: number) => {
        camera.position.copy(target).addScaledVector(direction, d)
        camera.lookAt(target)
        camera.updateMatrixWorld(true)
      }
      // the box has depth, so the fit is solved against the corners as they actually project
      const overflowAt = (d: number) => {
        place(d)
        let overflow = 0
        for (const corner of corners) {
          const projected = corner.clone().project(perspective)
          overflow = Math.max(overflow, Math.abs(projected.x) / fill, Math.abs(projected.y) / fill)
        }
        return overflow
      }
      const visibleHeight = height / fill
      let near = Math.max(visibleHeight / (2 * Math.tan(halfVertical)), halfWidth / Math.tan(halfHorizontal)) * 0.6
      let far = near * 5
      for (let pass = 0; pass < 12; pass += 1) {
        const mid = (near + far) / 2
        if (overflowAt(mid) > 1) near = mid
        else far = mid
      }
      distance = far
    }

    camera.position.copy(target).addScaledVector(direction, distance / Math.max(zoom, 0.2))
    camera.lookAt(target)
  }, [camera, size.width, size.height, view, zoom, envelope])
  return null
}

/** Averages a vertex mask with its neighbours so highlight edges are smooth. Welds UV-seam copies by position. */
function soften(geometry: THREE.BufferGeometry, mask: Float32Array, passes = 3): Float32Array {
  const position = geometry.getAttribute("position"), index = geometry.getIndex()!
  const ids = new Map<string, number>()
  const weld = Array.from({ length: position.count }, (_, i) => {
    const key = `${position.getX(i).toFixed(4)},${position.getY(i).toFixed(4)},${position.getZ(i).toFixed(4)}`
    if (!ids.has(key)) ids.set(key, ids.size)
    return ids.get(key)!
  })
  let value = new Float32Array(ids.size)
  weld.forEach((w, i) => { value[w] = mask[i] })
  for (let pass = 0; pass < passes; pass++) {
    const sum = Float32Array.from(value), n = new Float32Array(ids.size).fill(1)
    for (let t = 0; t < index.count; t += 3) {
      for (let k = 0; k < 3; k++) {
        const a = weld[index.getX(t + k)], b = weld[index.getX(t + ((k + 1) % 3))]
        sum[a] += value[b]; n[a]++; sum[b] += value[a]; n[b]++
      }
    }
    value = sum.map((v, i) => v / n[i])
  }
  return Float32Array.from(weld, (w) => value[w])
}

function Athlete({ url, primary, secondary, playing, slow, startAt, onError, onReady, onEnvelope }: {
  url: string; primary: string[]; secondary: string[]; playing: boolean; slow?: boolean; startAt?: number
  onError: (m: string) => void; onReady: (duration: number) => void; onEnvelope: (envelope: Envelope | null) => void
}) {
  const [rig, setRig] = React.useState<{ scene: THREE.Group; mixer: THREE.AnimationMixer; duration: number } | null>(null)

  // Held in refs, not in the dependency list. onError is rebuilt by the stage on every render and
  // onReady sets parent state, so as dependencies they tore this effect down and reloaded the
  // model on every render - seven loads a second, each one restarting the mixer at 0.
  const errorRef = React.useRef(onError)
  const readyRef = React.useRef(onReady)
  const envelopeRef = React.useRef(onEnvelope)
  errorRef.current = onError
  readyRef.current = onReady
  envelopeRef.current = onEnvelope

  React.useEffect(() => {
    let live = true
    new GLTFLoader().load(url, (gltf) => {
      if (!live) return
      const mixer = new THREE.AnimationMixer(gltf.scene)
      gltf.animations.forEach((clip) => mixer.clipAction(clip).play())
      gltf.scene.traverse((o) => { o.frustumCulled = false })
      const duration = Math.max(...gltf.animations.map((c) => c.duration))
      mixer.setTime(startAt ?? 0)
      const envelope = measureEnvelope(gltf.scene, mixer, duration)
      mixer.setTime(startAt ?? 0)
      setRig({ scene: gltf.scene, mixer, duration })
      envelopeRef.current(envelope)
      readyRef.current(duration)
    }, undefined, (e) => live && errorRef.current(e instanceof Error ? e.message : "load failed"))
    return () => { live = false }
  }, [url, startAt])

  React.useEffect(() => {
    if (!rig) return
    const read = (name: string, fallback: string) =>
      new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback)
    const hi = read("--muscle-primary", "#e0231c"), lo = read("--muscle-secondary", "#2e7bdd")
    rig.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      const layer = mesh.isMesh ? mesh.geometry.getAttribute("_layer") : undefined
      if (!layer) return
      const color = mesh.geometry.getAttribute("color") as THREE.BufferAttribute
      const base: THREE.BufferAttribute = (mesh.userData.base ??= color.clone())
      const mask = (wanted: string[]) => soften(mesh.geometry, Float32Array.from({ length: layer.count }, (_, i) =>
        wanted.includes(LAYERS[Math.round(layer.getX(i))]) ? 1 : 0))
      const first = mask(primary), second = mask(secondary)
      const c = new THREE.Color()
      for (let i = 0; i < layer.count; i++) {
        c.fromBufferAttribute(base, i)
        c.lerp(lo, 0.7 * second[i] * (1 - first[i])).lerp(hi, 0.85 * first[i])
        color.setXYZ(i, c.r, c.g, c.b)
      }
      color.needsUpdate = true
    })
  }, [rig, primary, secondary])

  useFrame((_, delta) => {
    if (!rig) return
    if (playing) rig.mixer.update(Math.min(delta, 0.1) * (slow ? 0.5 : 1))
    document.body.dataset.anatomyTime = (rig.mixer.time % rig.duration).toFixed(2)
  })

  return rig ? <primitive object={rig.scene} /> : null
}

export function MhViewer({ exerciseId, view, primary, secondary, playing, slow, zoom = 1, startAt, className, onError, onClip }: Props) {
  const entry = clipForExercise(exerciseId)
  const slug = entry?.slug ?? ""
  const [envelope, setEnvelope] = React.useState<Envelope | null>(null)
  const onReady = React.useCallback((duration: number) => {
    const found = clipForExercise(exerciseId)
    onClip?.(found ? { ...found, duration } : null)
  }, [exerciseId, onClip])
  if (!MH_CLIPS[slug]) return null
  return (
    <div className={className}>
      <Canvas dpr={[1, 2]} camera={{ fov: 32, near: 0.05, far: 30 }}>
        <hemisphereLight args={["#fff1e0", "#2a2119", 0.9]} />
        <directionalLight position={[2.4, 3.2, 3]} intensity={1.6} color="#fff0dc" />
        <directionalLight position={[-2.6, 1.4, -2.4]} intensity={0.6} />
        <Camera view={view} zoom={zoom} envelope={envelope} />
        <Athlete url={asset(MH_CLIPS[slug])} primary={primary} secondary={secondary} playing={playing} slow={slow}
          startAt={startAt} onError={onError} onReady={onReady} onEnvelope={setEnvelope} />
      </Canvas>
    </div>
  )
}
