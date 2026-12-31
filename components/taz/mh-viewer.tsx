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

function Camera({ view, zoom }: { view: CameraPreset; zoom: number }) {
  const camera = useThree((s) => s.camera)
  React.useLayoutEffect(() => {
    const { position, target } = CAMERA_PRESETS[view]
    const t = new THREE.Vector3(...target)
    camera.position.set(...position).sub(t).multiplyScalar(1.1 / zoom).add(t) // 1.1: keeps the feet on the card
    camera.lookAt(t)
  }, [camera, view, zoom])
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

function Athlete({ url, primary, secondary, playing, slow, startAt, onError, onReady }: {
  url: string; primary: string[]; secondary: string[]; playing: boolean; slow?: boolean; startAt?: number
  onError: (m: string) => void; onReady: (duration: number) => void
}) {
  const [rig, setRig] = React.useState<{ scene: THREE.Group; mixer: THREE.AnimationMixer; duration: number } | null>(null)

  // Held in refs, not in the dependency list. onError is rebuilt by the stage on every render and
  // onReady sets parent state, so as dependencies they tore this effect down and reloaded the
  // model on every render - seven loads a second, each one restarting the mixer at 0.
  const errorRef = React.useRef(onError)
  const readyRef = React.useRef(onReady)
  errorRef.current = onError
  readyRef.current = onReady

  React.useEffect(() => {
    let live = true
    new GLTFLoader().load(url, (gltf) => {
      if (!live) return
      const mixer = new THREE.AnimationMixer(gltf.scene)
      gltf.animations.forEach((clip) => mixer.clipAction(clip).play())
      gltf.scene.traverse((o) => { o.frustumCulled = false })
      const duration = Math.max(...gltf.animations.map((c) => c.duration))
      mixer.setTime(startAt ?? 0)
      setRig({ scene: gltf.scene, mixer, duration })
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
        <Camera view={view} zoom={zoom} />
        <Athlete url={asset(MH_CLIPS[slug])} primary={primary} secondary={secondary} playing={playing} slow={slow}
          startAt={startAt} onError={onError} onReady={onReady} />
      </Canvas>
    </div>
  )
}
