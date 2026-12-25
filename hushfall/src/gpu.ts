import type { InstancedMesh } from 'three';

export function upload(mesh: InstancedMesh, count: number) {
  mesh.count = count;
  mesh.instanceMatrix.clearUpdateRanges();
  mesh.instanceMatrix.addUpdateRange(0, count * 16);
  mesh.instanceMatrix.needsUpdate = count > 0;
}
