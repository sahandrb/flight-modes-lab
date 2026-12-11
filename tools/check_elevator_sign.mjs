// Checks that +δe (TE down) rotates the elevator trailing edge downward in the glTF model (used for the phase-2 sign check).
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const buf = readFileSync('public/models/gtm_t2.glb');
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
new GLTFLoader().parse(ab, '', (g) => {
  const scene = g.scene; scene.updateMatrixWorld(true);
  for (const name of ['elevator_hinge_L', 'elevator_hinge_R']) {
    const h = scene.getObjectByName(name);
    const measure = () => { scene.updateMatrixWorld(true); let best = null; h.traverse((o) => { if (o.isMesh) { const p = o.geometry.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (!best || v.x > best.x) best = v.clone(); } } }); return best; };
    const q0 = h.quaternion.clone();
    const te0 = measure();
    h.quaternion.copy(q0).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, -1), 25 * Math.PI / 180));
    const te1 = measure();
    h.quaternion.copy(q0);
    console.log(name, 'aft-most vertex (glTF +X aft, +Y up) before', te0.toArray().map((x) => x.toFixed(3)), 'after +25deg', te1.toArray().map((x) => x.toFixed(3)), te1.y < te0.y ? '=> TE DOWN (correct)' : '=> TE UP (WRONG)');
  }
}, (e) => console.error('ERR', e));
