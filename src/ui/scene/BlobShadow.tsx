import { blobShadowTexture } from './textures';

export function BlobShadow({ r, opacity = 0.45, y = 0.0015 }: { r: number; opacity?: number; y?: number }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, y, 0]} renderOrder={-2}>
      <planeGeometry args={[r * 2, r * 2]} />
      <meshBasicMaterial map={blobShadowTexture()} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
