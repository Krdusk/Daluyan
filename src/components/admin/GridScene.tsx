import { useRef, type ElementRef, type RefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line, OrbitControls } from '@react-three/drei';
import type { Group } from 'three';
import type { AdminMeter } from '../../services/adminApi';

type V3 = [number, number, number];
const colors = { verified: '#34C77B', insufficient_evidence: '#FFB020', integrity_failure: '#E5484D' };
const homePos = (i: number): V3 => [-3 + (i % 4) * 2, 0.3, i < 4 ? -1.7 : 1.7];
const polePos = (col: number): V3 => [-3 + col * 2, 1.2, 0];

interface Props { meters: AdminMeter[]; selected: string | null; onSelect: (id: string) => void; reduced: boolean; mobile: boolean; autoRotate: boolean; controls: RefObject<ElementRef<typeof OrbitControls>> }

function Particles({ segs, per, reduced }: { segs: [V3, V3][]; per: number; reduced: boolean }) {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (reduced || !g.current) return;
    g.current.children.forEach((m, i) => {
      const [a, b] = segs[Math.floor(i / per)]!;
      const t = (clock.elapsedTime * 0.35 + (i % per) / per) % 1;
      m.position.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
    });
  });
  return <group ref={g}>{segs.flatMap((_, s) => Array.from({ length: per }, (_2, k) => <mesh key={`${s}-${k}`}><sphereGeometry args={[0.05, 6, 6]} /><meshBasicMaterial color="#FF700B" /></mesh>))}</group>;
}

function Home({ meter, i, selected, onSelect, reduced }: { meter: AdminMeter; i: number; selected: boolean; onSelect: (id: string) => void; reduced: boolean }) {
  const marker = useRef<Group>(null);
  useFrame(({ clock }) => { if (!reduced && marker.current) marker.current.position.y = 1.35 + Math.sin(clock.elapsedTime * 2 + i) * 0.06; });
  return (
    <group position={homePos(i)} scale={selected ? 1.12 : 1} onClick={(e) => { e.stopPropagation(); onSelect(meter.id); }} onPointerOver={() => { document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}>
      <mesh><boxGeometry args={[0.9, 0.6, 0.9]} /><meshStandardMaterial color="#FFEAD9" flatShading /></mesh>
      <mesh position={[0, 0.6, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[0.8, 0.5, 4]} /><meshStandardMaterial color="#FF700B" flatShading /></mesh>
      <group ref={marker} position={[0, 1.35, 0]}><mesh><sphereGeometry args={[0.16, 12, 12]} /><meshStandardMaterial color={colors[meter.integrity]} emissive={colors[meter.integrity]} emissiveIntensity={selected ? 0.8 : 0.3} /></mesh></group>
    </group>
  );
}

export default function GridScene({ meters, selected, onSelect, reduced, mobile, autoRotate, controls }: Props) {
  const homes = meters.slice(0, 8);
  const segs: [V3, V3][] = [
    ...[0, 1, 2].map((c): [V3, V3] => [polePos(c), polePos(c + 1)]),
    ...homes.map((_, i): [V3, V3] => [polePos(i % 4), [homePos(i)[0], 0.9, homePos(i)[2]]]),
  ];
  return (
    <Canvas dpr={mobile ? 1 : [1, 1.5]} frameloop={reduced ? 'demand' : 'always'} camera={{ position: [0, 5, 8], fov: 42 }} aria-label="Interactive 3D neighborhood electricity network">
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 6, 3]} intensity={1} />
      <mesh position={[0, -0.05, 0]}><boxGeometry args={[9, 0.1, 6]} /><meshStandardMaterial color="#E3F6EC" /></mesh>
      {[0, 1, 2, 3].map((c) => <mesh key={c} position={[polePos(c)[0], 0.6, 0]}><cylinderGeometry args={[0.05, 0.07, 1.2, 6]} /><meshStandardMaterial color="#23262D" /></mesh>)}
      {segs.map(([a, b], i) => <Line key={i} points={[a, b]} color="#4C7DFF" lineWidth={1.5} />)}
      {homes.map((m, i) => <Home key={m.id} meter={m} i={i} selected={selected === m.id} onSelect={onSelect} reduced={reduced} />)}
      <Particles segs={segs} per={mobile ? 1 : 3} reduced={reduced} />
      <OrbitControls ref={controls} enablePan={false} enableZoom={false} maxPolarAngle={1.4} autoRotate={autoRotate && !reduced} autoRotateSpeed={1} />
    </Canvas>
  );
}
