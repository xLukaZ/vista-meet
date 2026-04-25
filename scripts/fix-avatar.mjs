// Prepares a GLB for use with mp.gltfLoader (plain Three.js, no extensions):
//   - Normalizes height to TARGET_HEIGHT and puts bottom at Y=0
//   - Strips animations (not needed for static avatars)
//   - Decodes any existing Draco / WebP / quantization (removes them)
//   - Outputs a plain GLB — no Draco, no WebP
//
// Usage: node scripts/fix-avatar.mjs <input.glb> <output.glb>

import { NodeIO }    from '@gltf-transform/core';
import { EXTTextureWebP, KHRDracoMeshCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dequantize, prune } from '@gltf-transform/functions';
import draco3d       from 'draco3d';
import sharp         from 'sharp';
import fs            from 'fs';
import path          from 'path';

// Head-and-shoulders bust: 1.4m from lower chest to top of head.
const TARGET_HEIGHT = 1.4; // metres

const [,, inFile, outFile] = process.argv;
if (!inFile || !outFile) {
  console.error('Usage: node fix-avatar.mjs <input.glb> <output.glb>');
  process.exit(1);
}

// Register decoder so we can READ Draco-compressed inputs.
// No encoder registered → output will be plain (no Draco).
const decoderModule = await draco3d.createDecoderModule();

const io = new NodeIO()
  .registerExtensions([EXTTextureWebP, KHRDracoMeshCompression, KHRMeshQuantization])
  .registerDependencies({ 'draco3d.decoder': decoderModule });

const doc  = await io.read(inFile);
const root = doc.getRoot();

// ── 0. Unwrap any previous __avatar_root__ wrapper ────────────────
// Prevents double-normalisation when re-processing an already-fixed file.
const scene = root.listScenes()[0];
if (scene) {
  for (const child of [...scene.listChildren()]) {
    if (child.getName() === '__avatar_root__') {
      console.log('Found existing __avatar_root__ wrapper — unwrapping before re-normalising');
      for (const grandchild of [...child.listChildren()]) {
        child.removeChild(grandchild);
        scene.addChild(grandchild);
      }
      scene.removeChild(child);
      child.dispose();
    }
  }
}

// ── 1. Normalize height: center at origin, height = TARGET_HEIGHT ─
let xMin=Infinity, xMax=-Infinity, yMin=Infinity, yMax=-Infinity, zMin=Infinity, zMax=-Infinity;
for (const mesh of root.listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION');
    if (!pos) continue;
    const tmp = [0, 0, 0];
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, tmp);
      if (tmp[0] < xMin) xMin = tmp[0]; if (tmp[0] > xMax) xMax = tmp[0];
      if (tmp[1] < yMin) yMin = tmp[1]; if (tmp[1] > yMax) yMax = tmp[1];
      if (tmp[2] < zMin) zMin = tmp[2]; if (tmp[2] > zMax) zMax = tmp[2];
    }
  }
}

if (yMin < Infinity && yMax > -Infinity) {
  const height  = yMax - yMin;
  const scale   = TARGET_HEIGHT / height;
  console.log(`Avatar bounds: X[${xMin.toFixed(3)},${xMax.toFixed(3)}] Y[${yMin.toFixed(3)},${yMax.toFixed(3)}] Z[${zMin.toFixed(3)},${zMax.toFixed(3)}]`);
  console.log(`Normalising: scale=${scale.toFixed(4)} → ${TARGET_HEIGHT}m tall, centered at origin`);

  if (scene) {
    const wrapper = doc.createNode('__avatar_root__');
    wrapper.setScale([scale, scale, scale]);
    // Center all three axes so the rotation pivot is the model's geometric center.
    const centerX = (xMin + xMax) / 2;
    const centerY = (yMin + yMax) / 2;
    const centerZ = (zMin + zMax) / 2;
    wrapper.setTranslation([-centerX * scale, -centerY * scale, -centerZ * scale]);
    for (const node of [...scene.listChildren()]) {
      scene.removeChild(node);
      wrapper.addChild(node);
    }
    scene.addChild(wrapper);
  }
} else {
  console.log('No mesh geometry found — skipping normalisation');
}

// ── 2. Compress all textures: WebP → JPEG, resize to max 512 px, quality 72 ──
const MAX_TEX_SIZE = 512;
let texProcessed = 0;
for (const texture of root.listTextures()) {
  const data = texture.getImage();
  if (!data) continue;
  const mime = texture.getMimeType();
  const isWebP = mime === 'image/webp';
  const isJpeg = mime === 'image/jpeg';
  const isPng  = mime === 'image/png';
  if (!isWebP && !isJpeg && !isPng) continue;

  const meta = await sharp(Buffer.from(data)).metadata();
  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  const needsResize = w > MAX_TEX_SIZE || h > MAX_TEX_SIZE;

  let pipeline = sharp(Buffer.from(data));
  if (needsResize) pipeline = pipeline.resize(MAX_TEX_SIZE, MAX_TEX_SIZE, { fit: 'inside', withoutEnlargement: true });
  // PNG with alpha (e.g. transparency maps) → keep as PNG but compress; others → JPEG
  const hasAlpha = meta.channels === 4 || meta.hasAlpha;
  let compressed;
  if (isPng && hasAlpha) {
    compressed = await pipeline.png({ compressionLevel: 9, effort: 10 }).toBuffer();
    texture.setMimeType('image/png');
  } else {
    compressed = await pipeline.jpeg({ quality: 72, mozjpeg: true }).toBuffer();
    texture.setMimeType('image/jpeg');
  }
  texture.setImage(new Uint8Array(compressed));
  texProcessed++;
}
if (texProcessed) console.log(`Compressed ${texProcessed} texture(s) → max ${MAX_TEX_SIZE}px, JPEG q72`);

// ── 3. Remove all decode-only extensions (Draco, WebP, quantization) ─
for (const ext of root.listExtensionsUsed()) {
  if (['KHR_draco_mesh_compression', 'KHR_mesh_quantization', 'EXT_texture_webp']
      .includes(ext.extensionName)) {
    ext.dispose();
    console.log(`Removed extension: ${ext.extensionName}`);
  }
}

// ── 4. Dequantize vertex data → Float32 ──────────────────────────
// KHR_mesh_quantization stores vertices as Int8/Int16 to save space.
// Disposing the extension removes the marker but not the integer arrays;
// Three.js WebGLAttributes doesn't support Int16Array vertex buffers.
await doc.transform(dequantize());
console.log('Dequantized vertex data to Float32');

// ── 5. Strip animations ───────────────────────────────────────────
const animations = root.listAnimations();
for (const anim of animations) anim.dispose();
console.log(`Removed ${animations.length} animation(s)`);

// ── 5b. Strip morph targets (ARKit blend shapes) ──────────────────
// Morph targets store per-vertex deltas for facial expressions.
// They are not needed for a static avatar and can be very large.
let morphCount = 0;
for (const mesh of root.listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const targets = prim.listTargets();
    for (const target of targets) target.dispose();
    morphCount += targets.length;
  }
  mesh.setWeights([]);
}
if (morphCount > 0) console.log(`Removed ${morphCount} morph target(s)`);

// ── 5c. Prune orphaned accessors freed by morph/animation removal ─
await doc.transform(prune());
console.log('Pruned orphaned data');

// ── 6. Write plain GLB (no Draco encoder registered → plain output) ─
await io.write(outFile, doc);
const inSize  = fs.statSync(inFile).size;
const outSize = fs.statSync(outFile).size;
const delta   = inSize - outSize;
console.log(`\nDone: ${path.basename(inFile)} (${(inSize/1024).toFixed(0)} KB) → ${path.basename(outFile)} (${(outSize/1024).toFixed(0)} KB, ${delta > 0 ? '-' : '+'}${Math.abs(delta/1024).toFixed(0)} KB)`);

// ── 6. Verify ─────────────────────────────────────────────────────
const doc2  = await io.read(outFile);
const root2 = doc2.getRoot();
const exts  = root2.listExtensionsUsed().map(e => e.extensionName);
console.log('Extensions in output:', exts.length ? exts.join(', ') : 'none (plain GLB ✓)');
console.log('Animations:', root2.listAnimations().length);
