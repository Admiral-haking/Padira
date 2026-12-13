'use client';
import { useWarehouse3DMapController } from './warehouse-3d-map.warehouse3-dmap-controller';
import { renderWarehouse3DMap } from './warehouse-3d-map.warehouse3-dmap-view';
import * as THREE from 'three';

export type WarehouseMapContent = {
  title?: string;
  sku?: string;
  barcode?: string;
  lotNo?: string;
  serialNo?: string;
  ownerCode?: string;
  status: string;
  quantity: number;
  reservedQuantity: number;
  expiresAt?: string;
};

export type WarehouseMapBin = {
  binCode: string;
  zoneCode: string;
  aisleCode: string;
  rackCode: string;
  bayCode: string;
  tierCode: string;
  type: string;
  position: { x: number; y: number; z: number };
  rotationY: number;
  dimensions: { width: number; height: number; depth: number };
  quantity: number;
  capacity: number;
  fillRate: number;
  contents: WarehouseMapContent[];
};

export type WarehouseMapResponse = {
  warehouse: {
    code: string;
    name: string;
    dimensions: { width: number; depth: number; height: number };
  };
  halls: Array<{
    code: string;
    name: string;
    dimensions: { width: number; depth: number; height: number };
  }>;
  zones?: Array<{
    code: string;
    x: number;
    z: number;
    width: number;
    depth: number;
  }>;
  aisles: Array<{
    code: string;
    zoneCode: string;
    x: number;
    z: number;
    width: number;
    depth: number;
  }>;
  racks: Array<{
    code: string;
    zoneCode: string;
    aisleCode: string;
    x: number;
    z: number;
    width: number;
    depth: number;
    tiers: number;
  }>;
  columns: Array<{
    code: string;
    x: number;
    z: number;
    width: number;
    depth: number;
    height: number;
  }>;
  bins: WarehouseMapBin[];
  empty?: boolean;
  generatedAt: string;
};

export const numberFormatter = new Intl.NumberFormat('fa-IR');

/**
 * Read the shadcn semantic color tokens and convert them to numeric colors for
 * Three.js, which can't consume CSS vars directly.
 */
export function readPalette() {
  const fallback = { error: 0x8f2638, warning: 0xe5b94f, success: 0x8fa477, muted: 0x6e5148 };
  if (typeof window === 'undefined') return fallback;
  const styles = getComputedStyle(document.documentElement);
  const toHex = (varName: string, def: number) => {
    const raw = styles.getPropertyValue(varName).trim();
    if (!raw) return def;
    try {
      return new THREE.Color(raw).getHex();
    } catch {
      return def;
    }
  };
  return {
    error: toHex('--destructive', fallback.error),
    warning: toHex('--warning', fallback.warning),
    success: toHex('--success', fallback.success),
    muted: toHex('--muted-foreground', fallback.muted),
  };
}

export function fillColor(fillRate: number, palette: ReturnType<typeof readPalette>) {
  if (fillRate >= 0.85) return palette.error;
  if (fillRate >= 0.55) return palette.warning;
  if (fillRate > 0.05) return palette.success;
  return palette.muted;
}

export function structureColor(type: string) {
  if (type === 'wall') return 0x64748b;
  if (type === 'column') return 0x94a3b8;
  if (type === 'aisle' || type === 'row') return 0x0f766e;
  if (type === 'dock') return 0x2563eb;
  if (type === 'cold-room') return 0x06b6d4;
  if (type === 'qc-hold') return 0xdc2626;
  return 0x8b5cf6;
}

export function makeLabel(text: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.8)';
    ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(4.8, 1.5, 1);
  return sprite;
}

/**
 * Procedural concrete-floor texture drawn on a canvas so the scene reads as a real
 * warehouse environment without shipping any image assets. Returns a tiling texture
 * with subtle noise speckle and painted lane lines.
 */
export function makeFloorTexture(repeat: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#243044';
    ctx.fillRect(0, 0, 512, 512);
    // Speckle for a poured-concrete look.
    for (let i = 0; i < 2600; i += 1) {
      const shade = 30 + Math.floor(Math.random() * 40);
      ctx.fillStyle = `rgba(${shade},${shade + 8},${shade + 18},0.5)`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    // Expansion-joint seams.
    ctx.strokeStyle = 'rgba(15,20,30,0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, 512, 512);
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 4;
  return texture;
}

/**
 * Brushed-metal texture for racking uprights/shelves — vertical streaks give the
 * standard-material a believable galvanised-steel feel.
 */
export function makeMetalTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#9aa6b6';
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 1) {
      const shade = 150 + Math.floor(Math.random() * 50);
      ctx.fillStyle = `rgba(${shade},${shade},${shade + 6},0.35)`;
      ctx.fillRect(x, 0, 1, 128);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function disposeScene(scene: THREE.Scene) {
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        if (material instanceof THREE.MeshStandardMaterial) material.map?.dispose();
        material.dispose();
      });
    }
    if (object instanceof THREE.Sprite) {
      object.material.map?.dispose();
      object.material.dispose();
    }
  });
}

export function addBox(
  scene: THREE.Scene,
  size: [number, number, number],
  position: [number, number, number],
  color: number,
  options: {
    opacity?: number;
    metalness?: number;
    roughness?: number;
    map?: THREE.Texture;
    userData?: Record<string, unknown>;
  } = {},
) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(size[0], size[1], size[2]),
    new THREE.MeshStandardMaterial({
      color,
      map: options.map,
      transparent: options.opacity !== undefined,
      opacity: options.opacity ?? 1,
      metalness: options.metalness ?? 0.08,
      roughness: options.roughness ?? 0.55,
    }),
  );
  mesh.position.set(position[0], position[1], position[2]);
  if (options.userData) mesh.userData = options.userData;
  scene.add(mesh);
  return mesh;
}

export const LEGEND = [
  { color: '#8f2638', label: 'پُری بالای ۸۵٪' },
  { color: '#e5b94f', label: 'پُری ۵۵–۸۵٪' },
  { color: '#8fa477', label: 'پُری تا ۵۵٪' },
  { color: '#6e5148', label: 'خالی' },
];

export default function Warehouse3DMap() {
  const model = useWarehouse3DMapController();
  return renderWarehouse3DMap(model);
}
