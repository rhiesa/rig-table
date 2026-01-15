import React, { useMemo, useRef, useState, useEffect } from 'react'
import { useControls, button } from 'leva'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'

// Models
const AngleGeometry = ({ width = 0.3, height = 0.3, thickness = 0.05, length = 0.5, color = 'orange', position, rotation }) => {
    const shape = useMemo(() => {
        const s = new THREE.Shape()
        s.moveTo(0, 0)
        s.lineTo(width, 0)
        s.lineTo(width, thickness)
        s.lineTo(thickness, thickness)
        s.lineTo(thickness, height)
        s.lineTo(0, height)
        s.lineTo(0, 0)
        return s
    }, [width, height, thickness])

    const extrudeSettings = useMemo(() => ({
        depth: length,
        bevelEnabled: false
    }), [length])

    return (
        <mesh position={position} rotation={rotation} castShadow receiveShadow>
            <extrudeGeometry args={[shape, extrudeSettings]} />
            <meshStandardMaterial color={color} roughness={0.5} />
        </mesh>
    )
}

const JigPair = ({ i, count, visualState }) => {
    // Refs for moving parts
    const groupRef = useRef()
    const topJigRef = useRef()
    const bottomJigRef = useRef()
    const topServoRef = useRef()
    const bottomServoRef = useRef()
    const topScrewRef = useRef()
    const bottomScrewRef = useRef()

    // Static X position
    const span = 68
    const startX = -span / 2
    const step = span / (count - 1)
    const x = startX + i * step
    const normX = (x / (span / 2))

    useFrame(() => {
        if (!visualState.current) return

        const { depth, camber } = visualState.current
        const depthFeet = depth / 12
        const camberFeet = camber / 12

        // Calculate positions
        const camberOffset = camberFeet * (1 - normX * normX)
        const zCenter = camberOffset
        const zTop = zCenter - depthFeet / 2
        const zBottom = zCenter + depthFeet / 2

        // Update Positions Directy
        if (topJigRef.current) topJigRef.current.position.z = zTop
        if (bottomJigRef.current) bottomJigRef.current.position.z = zBottom

        if (topServoRef.current) topServoRef.current.position.z = zCenter - 0.2
        if (bottomServoRef.current) bottomServoRef.current.position.z = zCenter + 0.2

        // Update Screws (Scale/Position)
        // Top Screw: from (Center-0.2) to zTop
        if (topScrewRef.current) {
            const startZ = zCenter - 0.2
            const endZ = zTop
            const len = Math.abs(endZ - startZ)
            const mid = (startZ + endZ) / 2
            topScrewRef.current.position.z = mid
            topScrewRef.current.scale.y = len // Cylinder default height is 1. Scale Y is length.
            // Cylinder geom is usually Y-up. If we rotated it to Z?
            // Existing LeadScrew uses some complex logic. Let's simplify for raw perf.
            // Re-implement simpler screw here.
        }
        if (bottomScrewRef.current) {
            const startZ = zCenter + 0.2
            const endZ = zBottom
            const len = Math.abs(endZ - startZ)
            const mid = (startZ + endZ) / 2
            bottomScrewRef.current.position.z = mid
            bottomScrewRef.current.scale.y = len
        }
    })

    return (
        <group ref={groupRef} position={[x, 0, 0]}>
            <group ref={topServoRef}>
                <MeshServo />
            </group>
            <group ref={bottomServoRef} rotation={[0, Math.PI, 0]}>
                <MeshServo />
            </group>

            {/* Angles */}
            <group ref={topJigRef}>
                <AngleGeometry rotation={[0, Math.PI / 2, 0]} length={0.5} color="#ff8800" position={[-0.25, 0, 0]} />
            </group>
            <group ref={bottomJigRef}>
                <AngleGeometry rotation={[0, -Math.PI / 2, 0]} length={0.5} color="#ff8800" position={[0.25, 0, 0]} />
            </group>

            {/* Screws - Simplified as scaled cylinders along Z */}
            {/* Cylinder default is Y axis. Rotate X=90 to align Z. */}
            <mesh ref={topScrewRef} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.15, 0]}>
                <cylinderGeometry args={[0.03, 0.03, 1]} />
                <meshStandardMaterial color="#aaa" metalness={0.8} />
            </mesh>
            <mesh ref={bottomScrewRef} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.15, 0]}>
                <cylinderGeometry args={[0.03, 0.03, 1]} />
                <meshStandardMaterial color="#aaa" metalness={0.8} />
            </mesh>
        </group>
    )
}

// Reusable Mesh Components to save memory
const MeshServo = () => (
    <group>
        <mesh position={[0, 0.15, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.3, 0.3, 0.4]} />
            <meshStandardMaterial color="#222" />
        </mesh>
        <mesh position={[0, 0.15, 0.25]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 0.15]} />
            <meshStandardMaterial color="#888" />
        </mesh>
    </group>
)

export default function JigSystem() {
    const visualState = useRef({ depth: 12, camber: 0 })
    const targetState = useRef({ depth: 12, camber: 0, mode: 'HOME' })
    const animation = useRef({ active: false, startTime: 0, startDepth: 12, startCamber: 0, duration: 5 })
    // Controls Ref to avoid stale closures in Leva buttons
    const controlsRef = useRef({ depth: 24, camber: 0 })

    // Leva Controls
    const { depth, camber, jigCount } = useControls({
        depth: { value: 24, min: 12, max: 48, step: 1, label: 'Target Depth (in)' },
        camber: { value: 0, min: -6, max: 6, step: 0.25, label: 'Target Camber (in)' },
        jigCount: { value: 18, min: 5, max: 35, step: 1, label: 'Jig Pairs' },
        'Home Position': button(() => triggerAnimation('HOME')),
        'Start Position': button(() => triggerAnimation('ACTIVE'))
    })

    // Keep controlsRef updated
    useEffect(() => {
        controlsRef.current = { depth, camber }
    }, [depth, camber])

    // Trigger Animation Logic
    const triggerAnimation = (mode) => {
        // Actually useFrame clock is better, but for trigger we can just flag it
        // We'll reset start time in useFrame if needed or just sync clocks.
        // Easiest is to set flag and let useFrame pick up start time.
        animation.current.triggerMode = mode
        animation.current.active = true
        animation.current.needsStart = true

        targetState.current.mode = mode
        if (mode === 'HOME') {
            targetState.current.depth = 12
            targetState.current.camber = 0
        } else {
            // Use Ref to get latest values!
            targetState.current.depth = controlsRef.current.depth
            targetState.current.camber = controlsRef.current.camber
        }

        // console.log("Triggered", mode, targetState.current)
    }

    // Handle Control Updates while Active (Live Edit)
    useEffect(() => {
        if (targetState.current.mode === 'ACTIVE' && !animation.current.active) {
            // Immediate update target if not animating transition
            targetState.current.depth = depth
            targetState.current.camber = camber
            // Let the 'drift' logic handle the visual update
        }
    }, [depth, camber])

    // Animation Loop
    useFrame((state) => {
        const now = state.clock.elapsedTime

        if (animation.current.needsStart) {
            animation.current.startTime = now
            animation.current.startDepth = visualState.current.depth
            animation.current.startCamber = visualState.current.camber
            animation.current.needsStart = false
        }

        if (animation.current.active) {
            const elapsed = now - animation.current.startTime
            const t = Math.min(elapsed / animation.current.duration, 1)
            const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // Cubic ease in-out

            visualState.current.depth = THREE.MathUtils.lerp(animation.current.startDepth, targetState.current.depth, ease)
            visualState.current.camber = THREE.MathUtils.lerp(animation.current.startCamber, targetState.current.camber, ease)

            if (t >= 1) {
                animation.current.active = false
            }
        } else {
            // Live Drift for sliders
            // If controls changed (target) and we are not in long-animation, smoothly drift
            const d = visualState.current.depth
            const c = visualState.current.camber
            const td = targetState.current.depth
            const tc = targetState.current.camber

            if (Math.abs(d - td) > 0.01 || Math.abs(c - tc) > 0.01) {
                visualState.current.depth = THREE.MathUtils.lerp(d, td, 0.1)
                visualState.current.camber = THREE.MathUtils.lerp(c, tc, 0.1)
            }
        }
    })

    // Create array of indices to render
    const jigIndices = useMemo(() => Array.from({ length: jigCount }, (_, i) => i), [jigCount])

    return (
        <group>
            {jigIndices.map(i => (
                <JigPair key={i} i={i} count={jigCount} visualState={visualState} />
            ))}
            {/* Ghost line needs similar refractive update or use line ref */}
            <GhostLine count={jigCount} visualState={visualState} />
        </group>
    )
}

const GhostLine = ({ count, visualState }) => {
    const lineRef = useRef()

    useFrame(() => {
        if (!lineRef.current || !visualState.current) return

        const { depth, camber } = visualState.current
        const depthFeet = depth / 12
        const camberFeet = camber / 12
        const span = 68
        const startX = -span / 2
        const step = span / (count - 1)

        const positions = lineRef.current.geometry.attributes.position.array

        for (let i = 0; i < count; i++) {
            const x = startX + i * step
            const normX = (x / (span / 2))
            const camberOffset = camberFeet * (1 - normX * normX)
            const zCenter = camberOffset
            const zTop = zCenter - depthFeet / 2

            // X, Y, Z for point i
            positions[i * 3] = x
            positions[i * 3 + 1] = 0.1
            positions[i * 3 + 2] = zTop
        }
        lineRef.current.geometry.attributes.position.needsUpdate = true
    })

    return (
        <line ref={lineRef}>
            <bufferGeometry>
                <bufferAttribute
                    attach="attributes-position"
                    count={count}
                    array={new Float32Array(count * 3)}
                    itemSize={3}
                />
            </bufferGeometry>
            <lineBasicMaterial color="cyan" opacity={0.5} transparent />
        </line>
    )
}
