import { useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { Group } from 'three';

export type HousePart = 'solar' | 'sun' | 'meter' | 'house' | 'flow';
interface Props { reduced: boolean; selected: HousePart | null; onSelect: (p: HousePart) => void }

const PATH: [number, number, number][] = [[0, 1.8, 0.95], [1.3, 0.9, 0.5], [0, 0.6, 1.05]];
const COUNT = 10;

function Part({ id, selected, onSelect, children }: { id: HousePart; selected: HousePart | null; onSelect: (p: HousePart) => void; children: ReactNode }) {
  const [hover, setHover] = useState(false);
  return (
    <group
      scale={hover || selected === id ? 1.06 : 1}
      onClick={(e) => { e.stopPropagation(); onSelect(id); }}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { setHover(false); document.body.style.cursor = ''; }}
    >
      {children}
    </group>
  );
}

function Flow({ reduced }: { reduced: boolean }) {
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (reduced || !group.current) return;
    group.current.children.forEach((m, i) => {
      const t = ((clock.elapsedTime * 0.3 + i / COUNT) % 1) * (PATH.length - 1);
      const k = Math.min(Math.floor(t), PATH.length - 2);
      const f = t - k;
      const a = PATH[k]!;
      const b = PATH[k + 1]!;
      m.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
    });
  });
  return (
    <group ref={group}>
      {Array.from({ length: COUNT }, (_, i) => (
        <mesh key={i} position={PATH[0]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color="#FFB703" /></mesh>
      ))}
    </group>
  );
}

export default function SolarHouseScene({ reduced, selected, onSelect }: Props) {
  const p = { selected, onSelect };
  return (
    <Canvas dpr={[1, 1.5]} frameloop={reduced ? 'demand' : 'always'} camera={{ position: [4.5, 3.2, 5.5], fov: 40 }} aria-label="Interactive 3D house with rooftop solar panels">
      <ambientLight intensity={0.8} />
      <directionalLight position={[4, 6, 3]} intensity={1.1} />
      <mesh position={[0, -0.03, 0]}><cylinderGeometry args={[3.2, 3.2, 0.06, 24]} /><meshStandardMaterial color="#E3F6EC" flatShading /></mesh>
      <Part id="house" {...p}>
        <mesh position={[0, 0.7, 0]}><boxGeometry args={[2.4, 1.4, 2]} /><meshStandardMaterial color="#FFEAD9" flatShading /></mesh>
        <mesh position={[0, 1.9, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[1.9, 1, 4]} /><meshStandardMaterial color="#FF700B" flatShading /></mesh>
        <mesh position={[0, 0.5, 1.01]}><boxGeometry args={[0.5, 0.9, 0.04]} /><meshStandardMaterial color="#23262D" /></mesh>
      </Part>
      <Part id="solar" {...p}>
        {[-0.5, 0.5].map((x) => (
          <mesh key={x} position={[x, 1.78, 0.93]} rotation={[0.64, 0, 0]}><boxGeometry args={[0.8, 0.05, 0.5]} /><meshStandardMaterial color="#2F5BEA" metalness={0.4} roughness={0.3} /></mesh>
        ))}
      </Part>
      <Part id="meter" {...p}>
        <mesh position={[1.25, 0.9, 0.5]}><boxGeometry args={[0.16, 0.45, 0.3]} /><meshStandardMaterial color="#E9F1FF" /></mesh>
        <mesh position={[1.34, 0.95, 0.5]}><boxGeometry args={[0.02, 0.18, 0.18]} /><meshBasicMaterial color="#FF700B" /></mesh>
      </Part>
      <Part id="sun" {...p}>
        <mesh position={[-2.4, 3.2, -1]}><sphereGeometry args={[0.45, 12, 12]} /><meshBasicMaterial color="#FFB703" /></mesh>
      </Part>
      <Part id="flow" {...p}><Flow reduced={reduced} /></Part>
      <OrbitControls enablePan={false} enableZoom={false} minPolarAngle={0.9} maxPolarAngle={1.45} autoRotate={!reduced} autoRotateSpeed={0.8} />
    </Canvas>
  );
}
