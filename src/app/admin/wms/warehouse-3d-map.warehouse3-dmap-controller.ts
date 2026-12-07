'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import { ThreeDRotationRounded } from '@mui/icons-material';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import WmsBinActions from './wms-bin-actions';
import WmsLabelPrintButton from './wms-label-print';
import {
  WarehouseMapContent,
  WarehouseMapBin,
  WarehouseMapResponse,
  numberFormatter,
  readPalette,
  fillColor,
  structureColor,
  makeLabel,
  makeFloorTexture,
  makeMetalTexture,
  disposeScene,
  addBox,
  LEGEND,
} from './warehouse-3d-map';

export function useWarehouse3DMapController() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const resetViewRef = useRef<(() => void) | null>(null);
  // Bin meshes keyed by binCode so selection/hover highlighting can reach into the
  // scene without rebuilding it.
  const binMeshesRef = useRef<Map<string, THREE.Mesh[]>>(new Map());
  // Currently selected binCode, mirrored into a ref so the hover handler (built once
  // per scene) never clears the persistent selection highlight.
  const selectedCodeRef = useRef<string | null>(null);
  const SELECT_EMISSIVE = 0xf59e0b;
  const [map, setMap] = useState<WarehouseMapResponse | null>(null);
  const [selectedBin, setSelectedBin] = useState<WarehouseMapBin | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadMap() {
    setLoading(true);
    setError(null);
    try {
      const response = await axiosRequest('/api/admin/wms/map', { credentials: 'include' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'خطا در دریافت نقشه');
      setMap(data);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'خطا در دریافت نقشه');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadMap();
    window.addEventListener('wms-map-refresh', loadMap);
    return () => window.removeEventListener('wms-map-refresh', loadMap);
  }, []);

  useEffect(() => {
    const currentHost = hostRef.current;
    if (!currentHost || !map) return;
    const canvasHost = currentHost;
    const { width, depth, height } = map.warehouse.dimensions;
    const palette = readPalette();
    const binMeshes = binMeshesRef.current;
    binMeshes.clear();
    const registerBinMesh = (binCode: string, mesh: THREE.Mesh) => {
      const list = binMeshes.get(binCode);
      if (list) list.push(mesh);
      else binMeshes.set(binCode, [mesh]);
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07111f);
    scene.fog = new THREE.Fog(0x07111f, 42, 110);

    const camera = new THREE.PerspectiveCamera(
      44,
      canvasHost.clientWidth / canvasHost.clientHeight,
      0.1,
      1000,
    );
    camera.position.set(width * 0.48, height * 2.2, depth * 1.35);
    camera.lookAt(0, 2.5, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(canvasHost.clientWidth, canvasHost.clientHeight);
    // Quality: sRGB output + filmic tone mapping for natural contrast, and soft
    // (PCF) shadows so racks cast believable, non-aliased shadows.
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    canvasHost.replaceChildren(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2.05;
    controls.target.set(0, 2.2, 0);
    // Touch gestures: one finger rotate, two fingers dolly + pan (mobile-friendly).
    controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

    const initialCameraPos = camera.position.clone();
    resetViewRef.current = () => {
      camera.position.copy(initialCameraPos);
      controls.target.set(0, 2.2, 0);
      controls.update();
    };

    scene.add(new THREE.HemisphereLight(0xffffff, 0x1e293b, 0.9));
    const directional = new THREE.DirectionalLight(0xffffff, 1.2);
    directional.position.set(18, 24, 14);
    directional.castShadow = true;
    // Tight shadow frustum + higher map resolution = crisp, correctly-bounded
    // shadows that cover the whole floor without peter-panning or banding.
    const shadowSpan = Math.max(width, depth) * 0.75;
    directional.shadow.mapSize.set(2048, 2048);
    directional.shadow.camera.near = 1;
    directional.shadow.camera.far = 120;
    directional.shadow.camera.left = -shadowSpan;
    directional.shadow.camera.right = shadowSpan;
    directional.shadow.camera.top = shadowSpan;
    directional.shadow.camera.bottom = -shadowSpan;
    directional.shadow.bias = -0.0004;
    scene.add(directional);
    // Soft cool fill from the opposite side lifts shadowed rack faces.
    const fill = new THREE.DirectionalLight(0xbcd4ff, 0.35);
    fill.position.set(-16, 14, -12);
    scene.add(fill);

    const floorTexture = makeFloorTexture(Math.max(2, Math.round(Math.max(width, depth) / 6)));
    const metalTexture = makeMetalTexture();
    const floor = addBox(scene, [width, 0.14, depth], [0, -0.08, 0], 0xffffff, {
      roughness: 0.92,
      map: floorTexture,
    });
    floor.receiveShadow = true;
    addBox(scene, [width, height, 0.16], [0, height / 2, -depth / 2], 0x1e293b, { opacity: 0.24 });
    addBox(scene, [width, height, 0.16], [0, height / 2, depth / 2], 0x1e293b, { opacity: 0.14 });
    addBox(scene, [0.16, height, depth], [-width / 2, height / 2, 0], 0x1e293b, { opacity: 0.18 });
    addBox(scene, [0.16, height, depth], [width / 2, height / 2, 0], 0x1e293b, { opacity: 0.18 });

    const grid = new THREE.GridHelper(Math.max(width, depth), 28, 0x64748b, 0x334155);
    grid.position.y = 0.02;
    scene.add(grid);

    // Tinted floor slab + label per warehouse section (zone), so the operator can
    // tell sections apart at a glance.
    const zonePalette = [0x2563eb, 0x7c3aed, 0x0f766e, 0xd97706, 0xdc2626, 0x0891b2];
    (map.zones ?? []).forEach((zone, index) => {
      addBox(
        scene,
        [zone.width, 0.02, zone.depth],
        [zone.x, 0.03, zone.z],
        zonePalette[index % zonePalette.length],
        { opacity: 0.12, roughness: 1 },
      );
      const label = makeLabel(`بخش ${zone.code}`);
      label.position.set(zone.x, 0.9, zone.z - zone.depth / 2 - 0.4);
      scene.add(label);
    });

    map.aisles.forEach((aisle) => {
      addBox(scene, [aisle.width, 0.04, aisle.depth], [aisle.x, 0.04, aisle.z], 0x0f766e, {
        opacity: 0.2,
        roughness: 0.9,
      });
      const label = makeLabel(`${aisle.zoneCode} / راهرو ${aisle.code}`);
      label.position.set(aisle.x, 0.35, aisle.z - aisle.depth / 2 - 0.8);
      scene.add(label);
    });

    map.columns.forEach((column) => {
      addBox(
        scene,
        [column.width, column.height, column.depth],
        [column.x, column.height / 2, column.z],
        0x94a3b8,
        {
          metalness: 0.15,
        },
      );
      const label = makeLabel(column.code);
      label.position.set(column.x, column.height + 0.7, column.z);
      scene.add(label);
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const pickable: THREE.Mesh[] = [];

    map.racks.forEach((rack) => {
      const rackBins = map.bins.filter(
        (bin) =>
          (bin.type === 'rack' || bin.type === 'shelf') &&
          bin.zoneCode === rack.zoneCode &&
          bin.rackCode === rack.code &&
          bin.aisleCode === rack.aisleCode,
      );
      const rackHeight = Math.max(
        ...rackBins.map((bin) => bin.position.y + bin.dimensions.height / 2),
        2,
      );
      const postHeight = rackHeight + 0.6;
      const postX = rack.width / 2 + 0.16;
      const postZ = rack.depth / 2 + 0.16;
      [-postX, postX].forEach((x) => {
        [-postZ, postZ].forEach((z) => {
          addBox(
            scene,
            [0.16, postHeight, 0.16],
            [rack.x + x, postHeight / 2, rack.z + z],
            0x64748b,
            {
              metalness: 0.45,
              roughness: 0.5,
              map: metalTexture,
            },
          );
        });
      });

      rackBins.forEach((bin) => {
        const shelf = addBox(
          scene,
          [bin.dimensions.width + 0.26, 0.08, bin.dimensions.depth + 0.18],
          [bin.position.x, bin.position.y - bin.dimensions.height / 2 - 0.06, bin.position.z],
          0x94a3b8,
          { metalness: 0.4, roughness: 0.5, map: metalTexture },
        );
        shelf.rotation.y = THREE.MathUtils.degToRad(bin.rotationY ?? 0);
        shelf.castShadow = true;

        const binMesh = addBox(
          scene,
          [bin.dimensions.width * 0.88, bin.dimensions.height * 0.72, bin.dimensions.depth * 0.82],
          [bin.position.x, bin.position.y, bin.position.z],
          fillColor(bin.fillRate, palette),
          { opacity: 0.86, userData: { bin } },
        );
        binMesh.rotation.y = THREE.MathUtils.degToRad(bin.rotationY ?? 0);
        binMesh.castShadow = true;
        pickable.push(binMesh);
        registerBinMesh(bin.binCode, binMesh);

        const loadHeight = Math.max(bin.dimensions.height * Math.min(bin.fillRate, 1), 0.08);
        const load = addBox(
          scene,
          [bin.dimensions.width * 0.66, loadHeight, bin.dimensions.depth * 0.58],
          [
            bin.position.x,
            bin.position.y - bin.dimensions.height * 0.36 + loadHeight / 2,
            bin.position.z,
          ],
          0xf8fafc,
          { opacity: 0.58, userData: { bin } },
        );
        load.rotation.y = THREE.MathUtils.degToRad(bin.rotationY ?? 0);
        pickable.push(load);
      });

      const label = makeLabel(`قفسه ${rack.code}`);
      label.position.set(rack.x, postHeight + 0.55, rack.z);
      scene.add(label);
    });

    map.bins
      .filter((bin) => bin.type !== 'rack' && bin.type !== 'shelf')
      .forEach((bin) => {
        const object = addBox(
          scene,
          [bin.dimensions.width, bin.dimensions.height, bin.dimensions.depth],
          [bin.position.x, bin.position.y, bin.position.z],
          structureColor(bin.type),
          { opacity: bin.type === 'aisle' || bin.type === 'row' ? 0.38 : 0.82, userData: { bin } },
        );
        object.rotation.y = THREE.MathUtils.degToRad(bin.rotationY ?? 0);
        object.castShadow = bin.type !== 'aisle' && bin.type !== 'row';
        pickable.push(object);
        registerBinMesh(bin.binCode, object);
      });

    function pickBinAt(event: PointerEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(pickable)[0];
      return hit?.object?.userData?.bin as WarehouseMapBin | undefined;
    }

    function handlePointerDown(event: PointerEvent) {
      const bin = pickBinAt(event);
      if (bin) setSelectedBin(bin);
    }

    let hovered: THREE.Mesh | null = null;
    function handlePointerMove(event: PointerEvent) {
      const bin = pickBinAt(event);
      const next = bin ? (binMeshes.get(bin.binCode)?.[0] ?? null) : null;
      renderer.domElement.style.cursor = bin ? 'pointer' : 'default';
      if (next === hovered) return;
      const isSelected = (code?: string) => code != null && code === selectedCodeRef.current;
      const setEmissive = (mesh: THREE.Mesh | null, hex: number) => {
        const material = mesh?.material;
        if (material instanceof THREE.MeshStandardMaterial) material.emissive.setHex(hex);
      };
      // Restore the previous hover unless it's the persistently selected bin.
      if (hovered && !isSelected((hovered.userData?.bin as WarehouseMapBin | undefined)?.binCode)) {
        setEmissive(hovered, 0x000000);
      }
      hovered = next;
      if (hovered && !isSelected(bin?.binCode)) setEmissive(hovered, 0x1d4ed8);
    }

    function resize() {
      if (!canvasHost.clientWidth || !canvasHost.clientHeight) return;
      camera.aspect = canvasHost.clientWidth / canvasHost.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(canvasHost.clientWidth, canvasHost.clientHeight);
    }

    let frame = 0;
    function animate() {
      frame = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('resize', resize);
    animate();

    return () => {
      cancelAnimationFrame(frame);
      binMeshes.clear();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', resize);
      controls.dispose();
      disposeScene(scene);
      renderer.dispose();
    };
  }, [map]);

  // Paint the selected bin with a persistent emissive glow, clearing the previous
  // one. Runs whenever the selection changes or the scene is rebuilt.
  useEffect(() => {
    const previous = selectedCodeRef.current;
    const nextCode = selectedBin?.binCode ?? null;
    const paint = (code: string | null, hex: number) => {
      if (!code) return;
      binMeshesRef.current.get(code)?.forEach((mesh) => {
        if (mesh.material instanceof THREE.MeshStandardMaterial) mesh.material.emissive.setHex(hex);
      });
    };
    if (previous && previous !== nextCode) paint(previous, 0x000000);
    selectedCodeRef.current = nextCode;
    paint(nextCode, SELECT_EMISSIVE);
  }, [selectedBin, map]);

  return {
    hostRef,
    resetViewRef,
    map,
    setMap,
    selectedBin,
    setSelectedBin,
    loading,
    setLoading,
    error,
    setError,
    loadMap,
  };
}
