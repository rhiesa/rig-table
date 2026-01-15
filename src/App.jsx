import React, { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, PerspectiveCamera, Environment, Grid } from '@react-three/drei'
import RigTable from './components/RigTable'
import JigSystem from './components/JigSystem'

export default function App() {
  return (
    <>
      <Canvas shadows gl={{ antialias: true }} dpr={[1, 2]}>
        <PerspectiveCamera makeDefault position={[0, 20, 50]} fov={45} />
        <OrbitControls makeDefault minPolarAngle={0} maxPolarAngle={Math.PI / 2.1} />

        <ambientLight intensity={0.5} />
        <directionalLight position={[10, 20, 10]} intensity={1.5} castShadow shadow-mapSize={[2048, 2048]} />
        <Environment preset="city" />

        <Grid infiniteGrid fadeDistance={50} sectionColor="#444" cellColor="#222" />

        <Suspense fallback={null}>
          <RigTable />
          <JigSystem />
        </Suspense>
      </Canvas>

      <div style={{ position: 'absolute', top: 20, left: 20, pointerEvents: 'none' }}>
        <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 600 }}>Rig Table Visualizer</h1>
        <p style={{ margin: 0, opacity: 0.7 }}>70' Fit-Up Table</p>
      </div>
    </>
  )
}
