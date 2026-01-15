import React, { useMemo } from 'react'

export default function RigTable() {
    const length = 70
    const width = 4
    const plateSpacing = 4
    const plateWidth = 4 / 12 // 4 inches in feet

    const plates = useMemo(() => {
        const items = []
        // Start from left edge (-length/2)
        const startX = -length / 2

        // Calculate how many plates fit
        // If it starts at 0 and goes every 4 feet:
        for (let i = 0; i * plateSpacing < length; i++) {
            items.push(startX + i * plateSpacing)
        }
        return items
    }, [])

    return (
        <group position={[0, -0.25, 0]}>
            {/* Main Table Body */}
            <mesh receiveShadow position={[0, -0.25, 0]}>
                <boxGeometry args={[length, 0.5, width]} />
                <meshStandardMaterial color="#333" roughness={0.7} metalness={0.6} />
            </mesh>

            {/* Cross Plates */}
            {plates.map((x, i) => (
                <mesh key={i} position={[x + plateWidth / 2, 0.025, 0]} receiveShadow castShadow>
                    <boxGeometry args={[plateWidth, 0.05, width]} />
                    <meshStandardMaterial color="#555" roughness={0.5} metalness={0.8} />
                </mesh>
            ))}

            {/* Grid helper for scale reference (optional, maybe remove since scene has grid) */}
            {/* <gridHelper args={[length, length, 0x000000, 0x000000]} position={[0, 0.01, 0]} /> */}
        </group>
    )
}
