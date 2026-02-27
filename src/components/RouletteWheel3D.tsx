import { useRef, useEffect, useMemo } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Text, Environment } from '@react-three/drei'
import * as THREE from 'three'
import { ROULETTE_NUMBERS, getColor } from '../utils/roulette'

const NUM_POCKETS = 37
const WHEEL_RADIUS = 2.8
const POCKET_DEPTH = 0.18

// Color map
const POCKET_COLORS = {
  green: '#1a6b1a',
  red: '#8b0000',
  black: '#111111',
}

function RouletteWheelMesh({ targetAngle, spinning }: { targetAngle: number; spinning: boolean }) {
  const wheelRef = useRef<THREE.Group>(null)
  const ballRef = useRef<THREE.Mesh>(null)
  const currentAngle = useRef(0)
  const startAngle = useRef(0)
  const startTime = useRef(0)
  const SPIN_DURATION = 4.5 // seconds

  useEffect(() => {
    if (spinning) {
      startAngle.current = currentAngle.current
      startTime.current = Date.now() / 1000
    }
  }, [spinning, targetAngle])

  useFrame(() => {
    if (!wheelRef.current || !ballRef.current) return

    if (spinning) {
      const elapsed = Date.now() / 1000 - startTime.current
      const t = Math.min(elapsed / SPIN_DURATION, 1)
      // Ease out cubic
      const eased = 1 - Math.pow(1 - t, 3)
      const angleDiff = (targetAngle * Math.PI) / 180
      currentAngle.current = startAngle.current + angleDiff * eased
    }

    wheelRef.current.rotation.y = currentAngle.current

    // Ball orbits the outer rim while spinning, settles at final pocket
    const elapsed = spinning ? Math.min((Date.now() / 1000 - startTime.current) / SPIN_DURATION, 1) : 1
    const ballSpeed = spinning ? (1 - elapsed) * 8 + 1 : 0
    const ballAngle = -currentAngle.current * 2.5 + (Date.now() / 1000) * ballSpeed
    const ballRadius = WHEEL_RADIUS * 0.82
    const ballY = 0.25 - elapsed * 0.15
    ballRef.current.position.set(
      Math.cos(ballAngle) * ballRadius,
      ballY,
      Math.sin(ballAngle) * ballRadius
    )
  })

  // Build pocket geometry
  const pockets = useMemo(() => {
    return ROULETTE_NUMBERS.map((num, i) => {
      const angle = (i / NUM_POCKETS) * Math.PI * 2
      const color = getColor(num)
      const hexColor = POCKET_COLORS[color]
      return { num, angle, hexColor, i }
    })
  }, [])

  return (
    <group>
      {/* Outer rim */}
      <mesh receiveShadow castShadow>
        <cylinderGeometry args={[WHEEL_RADIUS + 0.3, WHEEL_RADIUS + 0.35, 0.4, 64]} />
        <meshStandardMaterial color="#8B6914" metalness={0.9} roughness={0.2} />
      </mesh>

      {/* Spinning wheel group */}
      <group ref={wheelRef}>
        {/* Wheel base */}
        <mesh receiveShadow>
          <cylinderGeometry args={[WHEEL_RADIUS, WHEEL_RADIUS, 0.3, 64]} />
          <meshStandardMaterial color="#1a1208" metalness={0.3} roughness={0.7} />
        </mesh>

        {/* Pocket dividers and colored sections */}
        {pockets.map(({ num, angle, hexColor }) => {
          const x = Math.cos(angle) * (WHEEL_RADIUS * 0.7)
          const z = Math.sin(angle) * (WHEEL_RADIUS * 0.7)
          return (
            <group key={num}>
              {/* Pocket */}
              <mesh position={[x, 0.18, z]} rotation={[0, -angle, 0]}>
                <boxGeometry args={[0.38, POCKET_DEPTH, 0.42]} />
                <meshStandardMaterial color={hexColor} metalness={0.1} roughness={0.8} />
              </mesh>
              {/* Number label */}
              <Text
                position={[x, 0.32, z]}
                rotation={[-Math.PI / 2, 0, angle + Math.PI / 2]}
                fontSize={0.13}
                color="#ffffff"
                anchorX="center"
                anchorY="middle"
                font={undefined}
              >
                {num.toString()}
              </Text>
            </group>
          )
        })}

        {/* Center hub */}
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.45, 0.5, 0.35, 32]} />
          <meshStandardMaterial color="#d4af37" metalness={0.95} roughness={0.05} />
        </mesh>
        <mesh position={[0, 0.38, 0]}>
          <sphereGeometry args={[0.18, 16, 16]} />
          <meshStandardMaterial color="#f0d060" metalness={1} roughness={0.0} />
        </mesh>

        {/* Spokes */}
        {[0, 60, 120, 180, 240, 300].map(deg => {
          const rad = (deg * Math.PI) / 180
          return (
            <mesh
              key={deg}
              position={[Math.cos(rad) * WHEEL_RADIUS * 0.4, 0.2, Math.sin(rad) * WHEEL_RADIUS * 0.4]}
              rotation={[0, -rad, 0]}
            >
              <boxGeometry args={[WHEEL_RADIUS * 0.8, 0.06, 0.07]} />
              <meshStandardMaterial color="#c9a227" metalness={0.8} roughness={0.2} />
            </mesh>
          )
        })}
      </group>

      {/* Ball */}
      <mesh ref={ballRef} castShadow>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshStandardMaterial color="#ffffff" metalness={0.6} roughness={0.1} emissive="#aaaaaa" emissiveIntensity={0.3} />
      </mesh>

      {/* Table felt base */}
      <mesh position={[0, -0.28, 0]} receiveShadow>
        <cylinderGeometry args={[WHEEL_RADIUS + 0.5, WHEEL_RADIUS + 0.5, 0.06, 64]} />
        <meshStandardMaterial color="#0d2b0d" roughness={1} />
      </mesh>
    </group>
  )
}

interface RouletteWheel3DProps {
  targetAngle: number
  spinning: boolean
  className?: string
}

export default function RouletteWheel3D({ targetAngle, spinning, className }: RouletteWheel3DProps) {
  return (
    <div className={className} style={{ width: '100%', height: '100%' }}>
      <Canvas
        shadows
        camera={{ position: [0, 5, 6], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.4} />
        <directionalLight
          position={[5, 10, 5]}
          intensity={1.5}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
        />
        <pointLight position={[-3, 4, -3]} intensity={0.8} color="#d4af37" />
        <pointLight position={[3, 2, 3]} intensity={0.5} color="#f7931a" />
        <spotLight
          position={[0, 8, 0]}
          intensity={2}
          angle={0.4}
          penumbra={0.5}
          castShadow
          color="#fff8e0"
        />
        <Environment preset="night" />
        <RouletteWheelMesh targetAngle={targetAngle} spinning={spinning} />
        <OrbitControls
          enablePan={false}
          minPolarAngle={Math.PI / 6}
          maxPolarAngle={Math.PI / 2.4}
          minDistance={5}
          maxDistance={12}
          autoRotate={!spinning}
          autoRotateSpeed={0.5}
        />
      </Canvas>
    </div>
  )
}
