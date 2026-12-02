import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { RoundedBox, Text } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import { EDGES, STATIONS } from '../../data/network';
import { useMetro } from '../../store/useMetro';
import { MetroSvgFallback } from './MetroSvgFallback';

interface MetroSceneProps {
  scrollProgress: number;
}

// Reusable shared geometries (disposed cleanly or memoized across stations/links)
const SHARED_CORE_GEO = new THREE.CylinderGeometry(0.19, 0.19, 0.14, 28);
const SHARED_STATION_GEO = new THREE.CylinderGeometry(0.38, 0.4, 0.1, 32);
const SHARED_RING_GEO = new THREE.TorusGeometry(0.41, 0.095, 16, 40);
const SHARED_PULSE_GEO = new THREE.TorusGeometry(0.46, 0.05, 12, 40);
const SHARED_TRAIN_GEO = new THREE.CapsuleGeometry(0.18, 0.24, 10, 20);
const SHARED_TRAIN_RING_GEO = new THREE.TorusGeometry(0.24, 0.045, 12, 32);
const SHARED_ENVELOPE_GEO = new THREE.BoxGeometry(0.22, 0.05, 0.15);

/**
 * Keeps R3F in frameloop="demand" at 0% idle GPU, invalidating only when
 * store state or playback progresses.
 */
function DemandDriver({
  pointerTilt,
  scrollProgress,
}: {
  pointerTilt: React.MutableRefObject<{ x: number; y: number }>;
  scrollProgress: number;
}) {
  const { invalidate, camera } = useThree();
  const busy = useMetro((s) => s.busy);
  const trainProgress = useMetro((s) => s.trainProgress);
  const pathDrawProgress = useMetro((s) => s.pathDrawProgress);
  const pulseNode = useMetro((s) => s.pulseNode);
  const source = useMetro((s) => s.source);
  const target = useMetro((s) => s.target);
  const cutEdges = useMetro((s) => s.cutEdges);
  const activePath = useMetro((s) => s.activePath);

  useEffect(() => {
    invalidate();
  }, [
    invalidate,
    busy,
    trainProgress,
    pathDrawProgress,
    pulseNode,
    source,
    target,
    cutEdges,
    activePath,
    scrollProgress,
  ]);

  useFrame(() => {
    // Scroll pullback: smoothly pull camera slightly back as user scrolls past hero
    const targetZ = 5.4 + scrollProgress * 4.5;
    const targetY = 11.2 + scrollProgress * 3.2;
    if (Math.abs(camera.position.z - targetZ) > 0.01 || Math.abs(camera.position.y - targetY) > 0.01) {
      camera.position.z += (targetZ - camera.position.z) * 0.12;
      camera.position.y += (targetY - camera.position.y) * 0.12;
      camera.lookAt(0, 0, 0);
      invalidate();
    }
    void pointerTilt;
  });

  return null;
}

function GridGround() {
  const grid = useMemo(() => {
    const helper = new THREE.GridHelper(22, 22, 0xd8dee8, 0xe7ecf2);
    helper.position.y = -0.06;
    return helper;
  }, []);

  useEffect(() => {
    return () => {
      grid.geometry.dispose();
      if (Array.isArray(grid.material)) grid.material.forEach((m) => m.dispose());
      else grid.material.dispose();
    };
  }, [grid]);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, 0]} receiveShadow>
        <planeGeometry args={[26, 18]} />
        <meshStandardMaterial color="#f3f5f7" roughness={0.95} />
      </mesh>
      <primitive object={grid} />
    </group>
  );
}

function LinkMesh({
  edgeId,
  uIdx,
  vIdx,
  cost,
  isCut,
  dvPulse,
  busy,
  onToggle,
}: {
  edgeId: number;
  uIdx: number;
  vIdx: number;
  cost: number;
  isCut: boolean;
  dvPulse: boolean;
  busy: boolean;
  onToggle: (id: number) => void;
}) {
  const [hovered, setHovered] = useState(false);

  const { mid, length, angleY } = useMemo(() => {
    const p1 = new THREE.Vector3(...STATIONS[uIdx].position3d);
    const p2 = new THREE.Vector3(...STATIONS[vIdx].position3d);
    const midpoint = p1.clone().add(p2).multiplyScalar(0.5);
    const delta = p2.clone().sub(p1);
    const len = delta.length();
    const ang = Math.atan2(delta.x, delta.z);
    return { mid: midpoint, length: len, angleY: ang };
  }, [uIdx, vIdx]);

  // Dashed segment positions when cut
  const dashOffsets = useMemo(() => {
    const count = Math.max(3, Math.floor(length * 2.2));
    return Array.from({ length: count }, (_, idx) => -length / 2 + ((idx + 0.5) / count) * length);
  }, [length]);

  useEffect(() => {
    document.body.style.cursor = hovered && !busy ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered, busy]);

  return (
    <group>
      <group position={[mid.x, 0, mid.z]} rotation={[0, angleY, 0]}>
        {/* Outer white transit casing */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.26, 0.045, length]} />
          <meshStandardMaterial color="#ffffff" roughness={0.7} />
        </mesh>

        {/* Inner track: solid when active, dashed segments when cut */}
        {!isCut ? (
          <mesh position={[0, 0.03, 0]}>
            <boxGeometry args={[0.14, 0.04, length]} />
            <meshStandardMaterial
              color={dvPulse ? '#6da9e8' : '#c9cfd6'}
              emissive={dvPulse ? '#0065bd' : '#000000'}
              emissiveIntensity={dvPulse ? 0.35 : 0}
              roughness={0.5}
            />
          </mesh>
        ) : (
          dashOffsets.map((zPos, i) => (
            <mesh key={i} position={[0, 0.03, zPos]}>
              <boxGeometry args={[0.1, 0.03, 0.18]} />
              <meshStandardMaterial color="#dfe3ea" transparent opacity={0.65} />
            </mesh>
          ))
        )}
      </group>

      {/* Clickable Weight Plate at midpoint */}
      <group
        position={[mid.x, hovered ? 0.36 : 0.28, mid.z]}
        onClick={(e) => {
          e.stopPropagation();
          if (!busy) onToggle(edgeId);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          setHovered(false);
        }}
      >
        <RoundedBox args={[0.62, 0.14, 0.44]} radius={0.07} smoothness={3}>
          <meshStandardMaterial
            color={hovered ? '#ffd100' : '#ffffff'}
            roughness={0.4}
          />
        </RoundedBox>
        {/* Dark border ring */}
        <RoundedBox args={[0.67, 0.1, 0.49]} radius={0.08} smoothness={3} position={[0, -0.025, 0]}>
          <meshStandardMaterial color={isCut ? '#aab2bf' : '#0b1320'} roughness={0.6} />
        </RoundedBox>
        <Text
          position={[0, 0.085, 0.01]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.24}
          fontWeight={800}
          color={isCut ? '#aab2bf' : '#0b1320'}
          anchorX="center"
          anchorY="middle"
        >
          {String(cost)}
        </Text>
      </group>
    </group>
  );
}

function StationNode({
  id,
  name,
  position,
  y2d,
  isSource,
  isTarget,
  busy,
  onPick,
}: {
  id: number;
  name: string;
  position: [number, number, number];
  y2d: number;
  isSource: boolean;
  isTarget: boolean;
  busy: boolean;
  onPick: (id: number) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);
  const { invalidate } = useThree();

  useEffect(() => {
    document.body.style.cursor = hovered && !busy ? 'pointer' : 'auto';
    invalidate();
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered, busy, invalidate]);

  useFrame(() => {
    if (!groupRef.current) return;
    const targetY = hovered ? 0.14 : 0;
    const targetScale = hovered ? 1.12 : 1;
    if (
      Math.abs(groupRef.current.position.y - targetY) > 0.004 ||
      Math.abs(groupRef.current.scale.x - targetScale) > 0.004
    ) {
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * 0.22;
      groupRef.current.scale.x += (targetScale - groupRef.current.scale.x) * 0.22;
      groupRef.current.scale.z = groupRef.current.scale.x;
      invalidate();
    }
  });

  const ringColor = isSource ? '#00a651' : isTarget ? '#e4002b' : '#0b1320';
  const labelOffsetZ = y2d > 200 ? 0.85 : -0.75;

  return (
    <group
      ref={groupRef}
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        if (!busy) onPick(id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHovered(false);
      }}
    >
      {/* White cylindrical body */}
      <mesh geometry={SHARED_STATION_GEO} position={[0, 0.08, 0]} castShadow>
        <meshStandardMaterial color="#ffffff" roughness={0.35} />
      </mesh>

      {/* Thick outer ink/status ring */}
      <mesh geometry={SHARED_RING_GEO} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.11, 0]}>
        <meshStandardMaterial color={ringColor} roughness={0.4} />
      </mesh>

      {/* Source / Destination inner core */}
      {(isSource || isTarget) && (
        <mesh geometry={SHARED_CORE_GEO} position={[0, 0.13, 0]}>
          <meshStandardMaterial color={isSource ? '#00a651' : '#e4002b'} roughness={0.3} />
        </mesh>
      )}

      {/* Station label */}
      <Text
        position={[0, 0.24, labelOffsetZ]}
        rotation={[-0.42, 0, 0]}
        fontSize={0.28}
        fontWeight={800}
        color="#0b1320"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.025}
        outlineColor="#f3f5f7"
      >
        {name}
      </Text>

      {/* FROM / TO status tag */}
      {(isSource || isTarget) && (
        <Text
          position={[0, 0.28, labelOffsetZ + (y2d > 200 ? 0.32 : -0.32)]}
          rotation={[-0.42, 0, 0]}
          fontSize={0.21}
          fontWeight={900}
          color={isSource ? '#00a651' : '#e4002b'}
          anchorX="center"
          anchorY="middle"
        >
          {isSource ? 'FROM' : 'TO'}
        </Text>
      )}
    </group>
  );
}

function PulseRing() {
  const pulseNode = useMetro((s) => s.pulseNode);
  const meshRef = useRef<THREE.Mesh>(null);
  const { invalidate } = useThree();
  const stateRef = useRef<{ seq: number; start: number }>({ seq: -1, start: 0 });

  useFrame((state) => {
    if (!pulseNode || !meshRef.current) return;
    if (stateRef.current.seq !== pulseNode.seq) {
      stateRef.current = { seq: pulseNode.seq, start: state.clock.elapsedTime };
      meshRef.current.visible = true;
    }
    const elapsed = state.clock.elapsedTime - stateRef.current.start;
    const t = Math.min(1, elapsed / 0.85);
    const scale = 1 + t * 1.4;
    meshRef.current.scale.set(scale, scale, 1);
    const mat = meshRef.current.material as THREE.MeshBasicMaterial;
    mat.opacity = 1 - t;
    if (t < 1) {
      invalidate();
    } else {
      meshRef.current.visible = false;
    }
  });

  if (!pulseNode) return null;
  const pos = STATIONS[pulseNode.nodeId].position3d;

  return (
    <mesh
      ref={meshRef}
      geometry={SHARED_PULSE_GEO}
      position={[pos[0], 0.18, pos[2]]}
      rotation={[Math.PI / 2, 0, 0]}
    >
      <meshBasicMaterial color={pulseNode.color} transparent opacity={0.9} />
    </mesh>
  );
}

function ActiveRouteAndTrain() {
  const activePath = useMetro((s) => s.activePath);
  const activePathColor = useMetro((s) => s.activePathColor);
  const pathDrawProgress = useMetro((s) => s.pathDrawProgress);
  const trainVisible = useMetro((s) => s.trainVisible);
  const trainProgress = useMetro((s) => s.trainProgress);

  const curve = useMemo(() => {
    if (activePath.length < 2) return null;
    const pts = activePath.map((idx) => {
      const [x, , z] = STATIONS[idx].position3d;
      return new THREE.Vector3(x, 0.14, z);
    });
    // CurvePath of LineCurve3 keeps lines strictly aligned along straight metro tracks
    const cp = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < pts.length - 1; i++) {
      cp.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    }
    return cp;
  }, [activePath]);

  const tubeGeo = useMemo(() => {
    if (!curve) return null;
    return new THREE.TubeGeometry(curve, Math.max(24, activePath.length * 16), 0.11, 12, false);
  }, [curve, activePath.length]);

  useEffect(() => {
    return () => {
      tubeGeo?.dispose();
    };
  }, [tubeGeo]);

  useEffect(() => {
    if (!tubeGeo) return;
    const totalCount = tubeGeo.index ? tubeGeo.index.count : tubeGeo.attributes.position.count;
    tubeGeo.setDrawRange(0, Math.floor(totalCount * Math.max(0, Math.min(1, pathDrawProgress))));
  }, [tubeGeo, pathDrawProgress]);

  const trainPos = useMemo(() => {
    if (!curve || !trainVisible) return null;
    const t = Math.max(0, Math.min(1, trainProgress));
    const pt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(Math.min(0.99, t));
    const angle = Math.atan2(tangent.x, tangent.z);
    return { pt, angle };
  }, [curve, trainVisible, trainProgress]);

  if (!curve || !tubeGeo) return null;

  return (
    <group>
      {/* Glowing active route tube (selective bloom via emissiveIntensity > 1) */}
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial
          color={activePathColor}
          emissive={activePathColor}
          emissiveIntensity={1.25}
          toneMapped={false}
          roughness={0.3}
        />
      </mesh>

      {/* Yellow Train Capsule with Envelope Badge */}
      {trainPos && (
        <group position={[trainPos.pt.x, 0.34, trainPos.pt.z]} rotation={[0, trainPos.angle, 0]}>
          <mesh geometry={SHARED_TRAIN_GEO} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <meshStandardMaterial
              color="#ffd100"
              emissive="#ffd100"
              emissiveIntensity={1.15}
              toneMapped={false}
              roughness={0.25}
            />
          </mesh>
          <mesh geometry={SHARED_TRAIN_RING_GEO} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
            <meshStandardMaterial color="#0b1320" roughness={0.5} />
          </mesh>
          {/* Envelope decal on top of train */}
          <mesh geometry={SHARED_ENVELOPE_GEO} position={[0, 0.21, 0]}>
            <meshStandardMaterial color="#ffffff" roughness={0.3} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function ParallaxSceneGroup({
  pointerTilt,
  isTouch,
  children,
}: {
  pointerTilt: React.MutableRefObject<{ x: number; y: number }>;
  isTouch: boolean;
  children: React.ReactNode;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const { invalidate } = useThree();

  useFrame(() => {
    if (!groupRef.current || isTouch) return;
    const rx = pointerTilt.current.y * 0.05;
    const rz = -pointerTilt.current.x * 0.05;
    if (Math.abs(groupRef.current.rotation.x - rx) > 0.001 || Math.abs(groupRef.current.rotation.z - rz) > 0.001) {
      groupRef.current.rotation.x += (rx - groupRef.current.rotation.x) * 0.1;
      groupRef.current.rotation.z += (rz - groupRef.current.rotation.z) * 0.1;
      invalidate();
    }
  });

  return <group ref={groupRef}>{children}</group>;
}

function MetroSceneInner({ scrollProgress }: MetroSceneProps) {
  const source = useMetro((s) => s.source);
  const target = useMetro((s) => s.target);
  const cutEdges = useMetro((s) => s.cutEdges);
  const busy = useMetro((s) => s.busy);
  const dvPulseSeq = useMetro((s) => s.dvPulseSeq);
  const pickStation = useMetro((s) => s.pickStation);
  const toggleEdge = useMetro((s) => s.toggleEdge);

  const [isMobile, setIsMobile] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const pointerTilt = useRef({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const check = () => {
      setIsMobile(window.innerWidth < 768);
      setIsTouch(window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isTouch || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    pointerTilt.current = {
      x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
      y: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
    };
  };

  const handlePointerLeave = () => {
    pointerTilt.current = { x: 0, y: 0 };
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="w-full aspect-[640/410] rounded-[18px] overflow-hidden bg-[#f3f5f7] relative"
      role="img"
      aria-label="Interactive 3D transit map of the 7-router network"
    >
      <Canvas
        orthographic
        frameloop="demand"
        dpr={isMobile ? [1, 1.5] : [1, 2]}
        camera={{ position: [0, 11.2, 5.4], zoom: isMobile ? 28 : 42, near: 0.1, far: 100 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={1.15} />
        <directionalLight position={[6, 14, 8]} intensity={1.05} />
        <DemandDriver pointerTilt={pointerTilt} scrollProgress={scrollProgress} />

        <ParallaxSceneGroup pointerTilt={pointerTilt} isTouch={isTouch}>
          <GridGround />

          {EDGES.map((edge) => (
            <LinkMesh
              key={edge.id}
              edgeId={edge.id}
              uIdx={edge.u}
              vIdx={edge.v}
              cost={edge.cost}
              isCut={cutEdges.has(edge.id)}
              dvPulse={dvPulseSeq > 0 && busy}
              busy={busy}
              onToggle={(id) => void toggleEdge(id)}
            />
          ))}

          {STATIONS.map((st) => (
            <StationNode
              key={st.id}
              id={st.id}
              name={st.name}
              position={st.position3d}
              y2d={st.y2d}
              isSource={st.id === source}
              isTarget={st.id === target}
              busy={busy}
              onPick={pickStation}
            />
          ))}

          <PulseRing />
          <ActiveRouteAndTrain />
        </ParallaxSceneGroup>

        {/* Subtle selective bloom on desktop only */}
        {!isMobile && (
          <EffectComposer multisampling={0}>
            <Bloom luminanceThreshold={1.05} mipmapBlur intensity={0.35} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}

class WebGLErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export default function MetroScene({ scrollProgress }: MetroSceneProps) {
  return (
    <WebGLErrorBoundary fallback={<MetroSvgFallback />}>
      <MetroSceneInner scrollProgress={scrollProgress} />
    </WebGLErrorBoundary>
  );
}
