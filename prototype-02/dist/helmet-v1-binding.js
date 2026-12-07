/** Bind an already-loaded CORA Helmet V1 GLB. No timers, renderer or scroll state. */
export function bindHelmetV1(gltf, { environmentMap } = {}) {
  const root = gltf.scene.getObjectByName('CORA_HELMET_V1');
  const pivot = root?.getObjectByName('VISOR_PIVOT');
  if (!root || !pivot) throw new Error('Expected CORA Helmet V1 hierarchy');
  const materials = new Set();
  const geometries = new Set();
  root.traverse(object => {
    if (!object.isMesh) return;
    geometries.add(object.geometry);
    // Isolate the visor from the chrome shared with hinge details. The GLB and
    // all non-visor materials remain untouched; the runtime clone is disposed.
    if (object.name === 'VISOR') {
      const authored = object.material;
      materials.add(authored);
      object.material = authored.clone();
      object.material.color.set('#3b4654');
      object.material.roughness = .115;
      object.material.metalness = 1;
    }
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      if (environmentMap && ['REFERENCE_BLUE', 'REFERENCE_CHROME'].includes(material.name)) {
        // Explicit envMap is required for per-material reflection intensity.
        material.envMap = environmentMap;
        material.envMapIntensity = material.name === 'REFERENCE_BLUE' ? 1.5 : object.name === 'VISOR' ? 1.15 : 0.85;
        material.needsUpdate = true;
      }
    }
  });
  const openRadians = -48 * Math.PI / 180;
  function setVisorProgress(progress) {
    if (!Number.isFinite(progress)) throw new TypeError('Visor progress must be finite');
    pivot.rotation.set(openRadians * Math.min(1, Math.max(0, progress)), 0, 0);
  }
  setVisorProgress(0);
  return {
    root,
    pivot,
    visor: root.getObjectByName('VISOR'),
    openClip: gltf.animations.find(clip => clip.name === 'Visor_Open'),
    setVisorProgress,
    dispose() {
      root.removeFromParent();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      // The caller owns the shared environment map; do not dispose it here.
    }
  };
}
