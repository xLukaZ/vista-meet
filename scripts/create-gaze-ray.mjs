// Generates public/avatars/gaze-ray.glb — a true 1-pixel line via GLTF LINE_STRIP mode.
// Three.js GLTFLoader maps mode 3 (LINE_STRIP) → THREE.Line, which WebGL renders at 1px.
// Run: node scripts/create-gaze-ray.mjs
import { Document, NodeIO } from '@gltf-transform/core';

const LENGTH = 6; // metres

// Two vertices: origin → 6 m forward along local -Z axis.
const positions = new Float32Array([
  0, 0,       0,  // start (at participant's eye position)
  0, 0, -LENGTH,  // end   (6 m ahead)
]);

// Per-vertex orange colour so no texture needed.
const colors = new Float32Array([
  1.0, 0.4, 0.2, 0.85,  // start vertex — #ff6633, 85% opacity
  1.0, 0.4, 0.2, 0.85,  // end vertex
]);

const doc    = new Document();
const buffer = doc.createBuffer('default');

const posAcc = doc.createAccessor()
  .setBuffer(buffer).setType('VEC3').setArray(positions);

const colAcc = doc.createAccessor()
  .setBuffer(buffer).setType('VEC4').setArray(colors);

const mat = doc.createMaterial('gaze')
  .setBaseColorFactor([1.0, 0.4, 0.2, 0.85])
  .setAlphaMode('BLEND');

const prim = doc.createPrimitive()
  .setAttribute('POSITION', posAcc)
  .setAttribute('COLOR_0',  colAcc)
  .setMode(3)       // LINE_STRIP → THREE.Line → true 1-pixel WebGL line
  .setMaterial(mat);

const mesh  = doc.createMesh('gaze-ray').addPrimitive(prim);
const node  = doc.createNode('gaze-ray').setMesh(mesh);
const scene = doc.createScene('scene').addChild(node);
doc.getRoot().setDefaultScene(scene);

const io = new NodeIO();
await io.write('public/avatars/gaze-ray.glb', doc);
console.log('Created public/avatars/gaze-ray.glb (LINE_STRIP, 2 vertices, no texture)');
