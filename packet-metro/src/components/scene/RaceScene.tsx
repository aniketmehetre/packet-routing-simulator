// Compact 3D two-track algorithm race canvas (Prompt 7)
import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { useMetro } from '../../store/useMetro';

interface RaceSceneProps {
  dijkstraProgress: number; // 0..1
  dvProgress: number; // 0..1
}

function RaceTracks({ dijkstraProgress, dvProgress }: RaceSceneProps) {
  const trackLen = 10;
  const xStart = -trackLen / 2;
  const dijX = xStart + Math.max(0, Math.min(1, dijkstraProgress)) * trackLen;
  const dvX = xStart + Math.max(0, Math.min(1, dvProgress)) * trackLen;

  return (
    <group position={[0, -0.1, 0]}>
      {/* Track 1: Dijkstra (Red) */}
      <group position={[0, 0, -0.65]}>
        <mesh>
          <boxGeometry args={[trackLen + 0.6, 0.08, 0.24]} />
          <meshStandardMaterial color="#e5e9f0" />
        </mesh>
        <mesh position={[-trackLen / 2 + (dijkstraProgress * trackLen) / 2, 0.05, 0]}>
          <boxGeometry args={[Math.max(0.05, dijkstraProgress * trackLen), 0.06, 0.14]} />
          <meshStandardMaterial color="#e4002b" />
        </mesh>
        {/* Dijkstra Train */}
        <mesh position={[dijX, 0.26, 0]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.16, 0.28, 8, 16]} />
          <meshStandardMaterial color="#e4002b" roughness={0.3} />
        </mesh>
        <Text position={[-trackLen / 2 - 0.9, 0.15, 0]} fontSize={0.26} fontWeight={800} color="#0b1320" anchorX="right">
          DIJ
        </Text>
      </group>

      {/* Track 2: Distance Vector (Blue) */}
      <group position={[0, 0, 0.65]}>
        <mesh>
          <boxGeometry args={[trackLen + 0.6, 0.08, 0.24]} />
          <meshStandardMaterial color="#e5e9f0" />
        </mesh>
        <mesh position={[-trackLen / 2 + (dvProgress * trackLen) / 2, 0.05, 0]}>
          <boxGeometry args={[Math.max(0.05, dvProgress * trackLen), 0.06, 0.14]} />
          <meshStandardMaterial color="#0065bd" />
        </mesh>
        {/* DV Train */}
        <mesh position={[dvX, 0.26, 0]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.16, 0.28, 8, 16]} />
          <meshStandardMaterial color="#0065bd" roughness={0.3} />
        </mesh>
        <Text position={[-trackLen / 2 - 0.9, 0.15, 0]} fontSize={0.26} fontWeight={800} color="#0b1320" anchorX="right">
          DV
        </Text>
      </group>
    </group>
  );
}

export default function RaceScene({ dijkstraProgress, dvProgress }: RaceSceneProps) {
  const reducedMotion = useMetro((s) => s.reducedMotion);
  const hasWebGL = useMemo(() => {
    try {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch {
      return false;
    }
  }, []);

  if (reducedMotion || !hasWebGL) {
    return (
      <div className="my-5 bg-white rounded-[20px] p-4 border border-[#0b1320]/10">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="font-display font-extrabold text-xs w-10 text-[#e4002b]">DIJ</span>
            <div className="flex-1 h-3 bg-[#f3f5f7] rounded-full overflow-hidden">
              <div className="h-full bg-[#e4002b] rounded-full" style={{ width: `${dijkstraProgress * 100}%` }} />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-display font-extrabold text-xs w-10 text-[#0065bd]">DV</span>
            <div className="flex-1 h-3 bg-[#f3f5f7] rounded-full overflow-hidden">
              <div className="h-full bg-[#0065bd] rounded-full" style={{ width: `${dvProgress * 100}%` }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="my-5 h-[136px] bg-white rounded-[22px] border border-[#0b1320]/10 overflow-hidden shadow-[0_12px_30px_rgba(11,19,32,0.06)]"
      aria-label="3D parallel track race visualization"
    >
      <Canvas
        orthographic
        frameloop="always"
        dpr={[1, 1.5]}
        camera={{ position: [0, 5.5, 4.2], zoom: 48, near: 0.1, far: 50 }}
      >
        <ambientLight intensity={1.2} />
        <directionalLight position={[4, 8, 5]} intensity={0.9} />
        <RaceTracks dijkstraProgress={dijkstraProgress} dvProgress={dvProgress} />
      </Canvas>
    </div>
  );
}
