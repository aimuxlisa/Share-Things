// Демо-модель для 3D-превью (TASKS 18.4, D-38): low-poly дрель из примитивов → public/models/drill.glb.
// Запуск: node apps/web/scripts/make-demo-model.mjs
import { Buffer } from 'node:buffer';
import console from 'node:console';
import { mkdirSync, writeFileSync } from 'node:fs';
import { URL } from 'node:url';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

// GLTFExporter читает Blob через FileReader, которого нет в Node.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((r) => {
      this.result = r;
      this.onloadend?.();
    });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((r) => {
      this.result = `data:${blob.type};base64,${Buffer.from(r).toString('base64')}`;
      this.onloadend?.();
    });
  }
};

const mat = (color) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.55 });
const drill = new THREE.Group();
const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.36, 0.34), mat('#ff5fa2'));
body.position.y = 0.25;
const grip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.62, 0.28), mat('#141317'));
grip.position.set(-0.15, -0.2, 0);
grip.rotation.z = 0.15;
const battery = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.36), mat('#5e5a63'));
battery.position.set(-0.2, -0.55, 0);
const bit = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 6), mat('#a7a3ae'));
bit.position.set(0.62, 0.25, 0);
bit.rotation.z = -Math.PI / 2;
drill.add(body, grip, battery, bit);

const glb = await new GLTFExporter().parseAsync(drill, { binary: true });
mkdirSync(new URL('../public/models/', import.meta.url), { recursive: true });
const out = new URL('../public/models/drill.glb', import.meta.url);
writeFileSync(out, Buffer.from(glb));
console.log('drill.glb', Buffer.from(glb).length, 'байт');
