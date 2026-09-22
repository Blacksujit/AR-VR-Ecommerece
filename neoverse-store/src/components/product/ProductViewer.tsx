'use client'

import { useState, useRef, Suspense, useEffect } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, ContactShadows, Environment, Html, useProgress, useGLTF, useEnvironment } from '@react-three/drei'
import { EffectComposer, Bloom, SSAO } from '@react-three/postprocessing'
import { XR, useXR, createXRStore } from '@react-three/xr'
import { setConsoleFunction, type Group } from 'three'
import { Loader2, Minimize2, RotateCcw, Expand, Image as ImageIcon, Ruler, AlertTriangle } from 'lucide-react'

// three.js r185 deprecated THREE.Clock (used internally by @react-three/fiber).
// Intercept three.js warnings so this library-level deprecation doesn't pollute the console.
setConsoleFunction((type, message, ...params) => {
  if (type === 'warn' && typeof message === 'string' && message.includes('Clock: This module has been deprecated')) return
  if (type === 'error') console.error(message, ...params)
  else if (type === 'warn') console.warn(message, ...params)
  else console.log(message, ...params)
})

const xrStore = createXRStore({ controller: true, hand: true })

// Preload the HDR environment map so useLoader doesn't suspend during render
// (avoids "Cannot update a component while rendering a different component" in React 19 strict mode)
useEnvironment.preload({ files: '/hdri/potsdamer_platz_1k.hdr' })

function isGlbModel(url?: string | null): url is string {
  if (!url) return false
  return (
    (/^https:\/\//i.test(url) && /\.(glb|gltf)(?:[?#].*)?$/i.test(url)) ||
    /^\/models\/.+\.(glb|gltf)$/i.test(url)
  )
}

function ModelViewer({ modelUrl, autoRotate = true, onError }: { modelUrl: string; autoRotate?: boolean; onError: () => void }) {
  return (
    <XR store={xrStore}>
      <SceneContent modelUrl={modelUrl} autoRotate={autoRotate} onError={onError} />
    </XR>
  )
}

function SceneContent({ modelUrl, autoRotate, onError }: { modelUrl: string; autoRotate: boolean; onError: () => void }) {
  const meshRef = useRef<Group>(null)
  const xr = useXR()
  const inSession = xr.session !== undefined

  useFrame((_, delta) => {
    if (meshRef.current && autoRotate && !inSession) meshRef.current.rotation.y += delta * 0.15
  })

  return (
    <Suspense fallback={<Loader />}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 5, 5]} intensity={0.8} />
      <directionalLight position={[-5, 5, -5]} intensity={0.3} />
      <pointLight position={[0, 5, 0]} intensity={0.5} color="#89a6ff" distance={10} />
      <group ref={meshRef}>
        <GLTFModel url={modelUrl} onError={onError} />
      </group>
      <ContactShadows position={[0, -1.5, 0]} opacity={0.4} scale={5} blur={2} />
      <Environment files="/hdri/potsdamer_platz_1k.hdr" preset="studio" />
      {!inSession && (
        <OrbitControls
          enablePan={false}
          minDistance={2}
          maxDistance={8}
          minPolarAngle={Math.PI / 6}
          maxPolarAngle={Math.PI / 2}
          autoRotate={autoRotate}
          autoRotateSpeed={2}
        />
      )}
      <EffectComposer enableNormalPass={true}>
        <Bloom
          luminanceThreshold={0.5}
          luminanceSmoothing={0.9}
          height={300}
          opacity={0.5}
        />
        <SSAO radius={20} intensity={0.5} luminanceInfluence={0.5} />
      </EffectComposer>
    </Suspense>
  )
}

function WebXRButton({ onSessionStart }: { onSessionStart: () => void }) {
  const [supported, setSupported] = useState(false)
  const [inSession, setInSession] = useState(false)

  useEffect(() => {
    if (navigator.xr) {
      navigator.xr.isSessionSupported('immersive-vr').then(setSupported)
    }
  }, [])

  const enterXR = async () => {
    if (!navigator.xr) return
    try {
      const session = await navigator.xr.requestSession('immersive-vr', {
        requiredFeatures: ['local-floor'],
        optionalFeatures: ['hand-tracking', 'dom-overlay'],
      })
      setInSession(true)
      onSessionStart()
      session.addEventListener('sessionend', () => setInSession(false))
    } catch (err) {
      console.error('Failed to start XR session:', err)
    }
  }

  if (!supported) return null

  return (
    <button
      onClick={enterXR}
      aria-label={inSession ? 'Exit VR' : 'Enter VR'}
      className="flex items-center justify-center gap-1.5 rounded-lg bg-panel/60 px-3 py-1.5 text-xs text-paper backdrop-blur-sm transition-colors hover:bg-panel/80 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {inSession ? <Minimize2 className="h-3 w-3" /> : <Expand className="h-3 w-3" />}
      <span>{inSession ? 'Exit VR' : 'Enter VR'}</span>
    </button>
  )
}

function GLTFModel({ url, onError }: { url: string; onError: () => void }) {
  const { scene } = useGLTF(url)
  return <primitive object={scene} scale={1} />
}

function Loader() {
  const { progress } = useProgress()
  return (
    <Html center>
      <div className="flex flex-col items-center gap-2">
        <Loader2 className="h-6 w-6 animate-spin text-electric" />
        <span className="text-xs text-muted">Loading verified model · {progress.toFixed(0)}%</span>
      </div>
    </Html>
  )
}

interface ProductViewerProps {
  modelUrl?: string | null
  modelUsdzUrl?: string | null
  isARSupported?: boolean
  isVRSupported?: boolean
  productName: string
  imageUrl?: string
  specifications?: { key: string; value: string }[]
}

export default function ProductViewer({ modelUrl, modelUsdzUrl, isARSupported = false, isVRSupported = false, productName, imageUrl, specifications = [] }: ProductViewerProps) {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [modelError, setModelError] = useState(false)
  const [autoRotate, setAutoRotate] = useState(true)
  const [mounted, setMounted] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const hasModel = isGlbModel(modelUrl)
  const hasArAsset = Boolean(
    isARSupported && hasModel && modelUsdzUrl &&
    ((/^https:\/\//i.test(modelUsdzUrl) && /\.usdz(?:[?#].*)?$/i.test(modelUsdzUrl)) ||
      /^\/models\/.+\.usdz$/i.test(modelUsdzUrl))
  )
  const inspectionModes = [hasModel && '3D', hasArAsset && 'AR', hasModel && isVRSupported && 'VR'].filter(Boolean)

  const toggleFullscreen = async () => {
    if (!containerRef.current) return
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen()
      setIsFullscreen(true)
    } else {
      await document.exitFullscreen()
      setIsFullscreen(false)
    }
  }

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handler)
    return () => document.removeEventListener('fullscreenchange', handler)
  }, [])

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted || !hasModel || modelError) {
    return (
      <div className="overflow-hidden rounded-2xl border border-line bg-panel/50">
        <div className="relative aspect-[4/3] overflow-hidden bg-panel-soft">
          {imageUrl ? (
            <img src={imageUrl} alt={productName} className="h-full w-full object-contain p-8" />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-muted">
              <ImageIcon className="h-8 w-8" />
              <span className="text-sm">No product media available</span>
            </div>
          )}
          <div className="absolute left-4 top-4 rounded-full border border-line bg-ink/70 px-3 py-1 text-xs text-muted/80 backdrop-blur">
            {modelError ? '3D asset unavailable' : 'Image inspection'}
          </div>
        </div>
        <div className="space-y-4 p-5">
          <div>
            <div className="flex items-center gap-2">
              {modelError && <AlertTriangle className="h-4 w-4 text-warning" />}
              <h4 className="text-sm font-medium text-paper">Verified 3D inspection is not available</h4>
            </div>
            <p className="mt-1 text-xs leading-5 text-muted">
                {modelError ? 'The verified model could not be loaded. The product image and specifications remain available.' : 'We only enable 3D and AR when this product has a verified model asset. Nothing here is a generic substitute for the real product.'}
              </p>
          </div>
          {specifications.length > 0 && (
            <div className="rounded-xl border border-line bg-ink/10 p-3">
              <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted">
                <Ruler className="h-3.5 w-3.5" /> Available inspection details
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {specifications.slice(0, 4).map((spec) => (
                  <div key={spec.key} className="text-xs">
                    <span className="text-faint">{spec.key}</span>
                    <span className="ml-2 text-paper">{spec.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className="group relative overflow-hidden rounded-2xl bg-ink"
      style={{ height: isFullscreen ? '100vh' : '500px' }}
    >
      <Canvas
        camera={{ position: [0, 0, 5], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0)
          gl.xr.enabled = true
        }}
      >
        <ModelViewer modelUrl={modelUrl} autoRotate={autoRotate} onError={() => setModelError(true)} />
      </Canvas>
      <div className="absolute left-4 top-4 rounded-full border border-line bg-ink/70 px-3 py-1 text-xs text-muted/80 backdrop-blur">
        Verified inspection: {inspectionModes.join(' · ')}
      </div>
      <div className="absolute bottom-4 left-4 flex gap-2">
        <button onClick={() => setAutoRotate(!autoRotate)} className="flex items-center gap-1.5 rounded-lg bg-panel/60 px-3 py-1.5 text-xs text-paper backdrop-blur-sm transition-colors hover:bg-panel/80">
          <RotateCcw className={`h-3 w-3 ${autoRotate ? 'text-electric' : ''}`} />
          {autoRotate ? 'Auto' : 'Manual'}
        </button>
        {hasModel && isVRSupported && (
          <Suspense fallback={null}>
            <WebXRButton onSessionStart={() => setAutoRotate(false)} />
          </Suspense>
        )}
        <div className="rounded-lg bg-panel/60 px-3 py-1.5 text-xs text-muted backdrop-blur-sm">Drag to rotate · Scroll to zoom · Enter VR for full immersion</div>
      </div>
      <button onClick={toggleFullscreen} className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg bg-panel/60 text-paper backdrop-blur-sm transition-colors hover:bg-panel/80" aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
        {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
      </button>
    </div>
  )
}
