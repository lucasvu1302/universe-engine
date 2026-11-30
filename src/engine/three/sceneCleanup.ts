import type * as THREE from 'three';

/**
 * Shared no-op raycast handler for decorative Three.js meshes/points/lines
 * that should never participate in BVH or pointer picking.
 */
export const NOOP_RAYCAST: THREE.Object3D['raycast'] = () => {};

/**
 * Safely disposes every locally created BufferGeometry, Material, and localOwned CanvasTexture inside a tree.
 * Never touches AssetManager shared textures, cached geometries, or shared template geometries/materials.
 */
export function disposeObjectTree(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTex = new Set<THREE.Texture>();

  const isSharedAsset = (asset: { userData?: Record<string, unknown> } | null | undefined): boolean =>
    Boolean(asset?.userData?.sharedTemplate === true || asset?.userData?.localOwned === false);

  const maybeDisposeTex = (tex: THREE.Texture | null | undefined) => {
    if (tex && tex.userData?.localOwned === true && !disposedTex.has(tex)) {
      disposedTex.add(tex);
      tex.dispose();
    }
  };

  root.traverse((obj) => {
    const meshLike = obj as THREE.Mesh;
    if (meshLike.geometry && !isSharedAsset(meshLike.geometry) && !disposedGeos.has(meshLike.geometry)) {
      disposedGeos.add(meshLike.geometry);
      meshLike.geometry.dispose();
    }
    if (meshLike.material) {
      const mats = Array.isArray(meshLike.material) ? meshLike.material : [meshLike.material];
      for (const m of mats) {
        if (m && !isSharedAsset(m) && !disposedMats.has(m)) {
          disposedMats.add(m);
          const std = m as THREE.MeshStandardMaterial;
          maybeDisposeTex(std.map);
          maybeDisposeTex(std.bumpMap);
          maybeDisposeTex(std.roughnessMap);
          maybeDisposeTex(std.emissiveMap);
          m.dispose();
        }
      }
    }
  });
}
