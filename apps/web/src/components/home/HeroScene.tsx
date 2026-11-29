'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { Group } from 'three';

/**
 * 3D-hero (TASKS 18.2): пять low-poly вещей из примитивов — без загрузки моделей,
 * поэтому сцена весит 0 КБ ассетов (D-38). Цвета берутся из токенов темы.
 */

type Palette = { accent: string; ink: string; soft: string; line: string };

function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    accent: v('--accent', '#ff4f9a'),
    ink: v('--text', '#1d1d1f'),
    soft: v('--surface-2', '#f2f2f2'),
    line: v('--text-2', '#888888'),
  };
}

function Mat({ color }: { color: string }) {
  return <meshStandardMaterial color={color} flatShading roughness={0.55} metalness={0.05} />;
}

/** Плавное покачивание; фаза разная, чтобы вещи не двигались хором. */
function Float({
  children,
  position,
  phase,
}: {
  children: ReactNode;
  position: [number, number, number];
  phase: number;
}) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.elapsedTime + phase;
    g.position.y = position[1] + Math.sin(t * 0.8) * 0.12;
    g.rotation.y = Math.sin(t * 0.35) * 0.5;
    g.rotation.z = Math.sin(t * 0.5) * 0.06;
  });
  return (
    <group ref={ref} position={position}>
      {children}
    </group>
  );
}

function Drill({ p }: { p: Palette }) {
  return (
    <group rotation={[0, 0, -0.2]} scale={0.9}>
      <mesh position={[0, 0.25, 0]}>
        <boxGeometry args={[0.9, 0.36, 0.34]} />
        <Mat color={p.accent} />
      </mesh>
      <mesh position={[-0.15, -0.2, 0]} rotation={[0, 0, 0.15]}>
        <boxGeometry args={[0.26, 0.62, 0.28]} />
        <Mat color={p.ink} />
      </mesh>
      <mesh position={[0.62, 0.25, 0]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.07, 0.42, 6]} />
        <Mat color={p.line} />
      </mesh>
    </group>
  );
}

function Tent({ p }: { p: Palette }) {
  return (
    <group scale={0.85}>
      <mesh rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.75, 0.85, 4]} />
        <Mat color={p.ink} />
      </mesh>
      <mesh position={[0, -0.12, 0.36]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.22, 0.55, 3]} />
        <Mat color={p.accent} />
      </mesh>
    </group>
  );
}

function Camera({ p }: { p: Palette }) {
  return (
    <group scale={0.8}>
      <mesh>
        <boxGeometry args={[0.95, 0.62, 0.38]} />
        <Mat color={p.soft} />
      </mesh>
      <mesh position={[0, 0, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.24, 0.26, 0.3, 10]} />
        <Mat color={p.ink} />
      </mesh>
      <mesh position={[0.3, 0.37, 0]}>
        <boxGeometry args={[0.2, 0.12, 0.2]} />
        <Mat color={p.accent} />
      </mesh>
    </group>
  );
}

function Wheel({ p }: { p: Palette }) {
  return (
    <group scale={0.75}>
      <mesh>
        <torusGeometry args={[0.55, 0.09, 6, 14]} />
        <Mat color={p.ink} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.18, 8]} />
        <Mat color={p.accent} />
      </mesh>
    </group>
  );
}

function Projector({ p }: { p: Palette }) {
  return (
    <group scale={0.8}>
      <mesh>
        <boxGeometry args={[0.85, 0.36, 0.7]} />
        <Mat color={p.accent} />
      </mesh>
      <mesh position={[0.22, 0, 0.38]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.13, 0.13, 0.1, 10]} />
        <Mat color={p.ink} />
      </mesh>
    </group>
  );
}

/** Параллакс от курсора (по всему окну: канвас не ловит события) или наклона телефона. */
function Rig({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null);
  const tilt = useRef({ x: 0, y: 0 });
  const pointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current = {
        x: (e.clientX / window.innerWidth) * 2 - 1,
        y: -((e.clientY / window.innerHeight) * 2 - 1),
      };
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  useEffect(() => {
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      tilt.current = {
        x: Math.max(-1, Math.min(1, e.gamma / 30)),
        y: Math.max(-1, Math.min(1, (e.beta - 45) / 30)),
      };
    };
    window.addEventListener('deviceorientation', onTilt);
    return () => window.removeEventListener('deviceorientation', onTilt);
  }, []);

  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const x = pointer.current.x || tilt.current.x;
    const y = pointer.current.y || -tilt.current.y;
    const k = Math.min(1, dt * 3);
    g.rotation.y += (x * 0.25 - g.rotation.y) * k;
    g.rotation.x += (-y * 0.15 - g.rotation.x) * k;
  });
  return <group ref={ref}>{children}</group>;
}

/**
 * TASKS 18.7: падение FPS → статичный режим. Первую секунду (компиляция шейдеров) не считаем,
 * затем 3 с: меньше 30 кадров в секунду — сцена убирается. Скрытая вкладка не считается.
 */
function FpsGuard({ onSlow }: { onSlow: () => void }) {
  const stat = useRef({ warm: 0, frames: 0, time: 0, done: false });
  useFrame((_, dt) => {
    const s = stat.current;
    if (s.done || document.hidden) return;
    if (s.warm < 1) {
      s.warm += dt;
      return;
    }
    s.frames += 1;
    s.time += Math.min(dt, 0.25);
    if (s.time >= 3) {
      s.done = true;
      if (s.frames / s.time < 30) onSlow();
    }
  });
  return null;
}

export default function HeroScene({ onSlow }: { onSlow: () => void }) {
  const p = useMemo(() => readPalette(), []);
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 7], fov: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      aria-hidden
    >
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 4, 5]} intensity={1.6} />
      <directionalLight position={[-4, -2, 2]} intensity={0.4} />
      <Rig>
        <Float position={[-1.1, 0.9, 0]} phase={0}>
          <Drill p={p} />
        </Float>
        <Float position={[1.1, 1.1, -0.6]} phase={1.3}>
          <Camera p={p} />
        </Float>
        <Float position={[0, -0.1, 0.4]} phase={2.1}>
          <Tent p={p} />
        </Float>
        <Float position={[-1.3, -1.2, -0.3]} phase={3.4}>
          <Projector p={p} />
        </Float>
        <Float position={[1.3, -1.0, 0]} phase={4.2}>
          <Wheel p={p} />
        </Float>
      </Rig>
      <FpsGuard onSlow={onSlow} />
    </Canvas>
  );
}
