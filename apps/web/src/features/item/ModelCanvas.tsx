'use client';

import { Canvas, useLoader, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo } from 'react';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

function Model({ url }: { url: string }) {
  const gltf = useLoader(GLTFLoader, url);
  // Центрируем и приводим к размеру ~2 единицы, чтобы любая модель влезала в кадр.
  const { offset, scale } = useMemo(() => {
    const box = new Box3().setFromObject(gltf.scene);
    const size = box.getSize(new Vector3()).length() || 1;
    return { offset: box.getCenter(new Vector3()).negate(), scale: 2 / size };
  }, [gltf.scene]);
  return (
    <group scale={scale}>
      <primitive object={gltf.scene} position={offset} />
    </group>
  );
}

function Controls() {
  const { camera, gl, invalidate } = useThree();
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableDamping = true;
    c.minDistance = 1.5;
    c.maxDistance = 8;
    c.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    c.autoRotateSpeed = 1.2;
    let raf = 0;
    const tick = () => {
      c.update();
      invalidate();
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      c.dispose();
    };
  }, [camera, gl, invalidate]);
  return null;
}

export default function ModelCanvas({ url }: { url: string }) {
  return (
    <Canvas camera={{ position: [0, 0.6, 3.2], fov: 40 }} dpr={[1, 2]} frameloop="demand">
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 4, 5]} intensity={1.6} />
      <directionalLight position={[-4, -2, 2]} intensity={0.4} />
      <Suspense fallback={null}>
        <Model url={url} />
      </Suspense>
      <Controls />
    </Canvas>
  );
}
