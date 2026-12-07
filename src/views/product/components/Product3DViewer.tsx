'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  CircularProgress,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { FullscreenRounded, RestartAltRounded, ThreeDRotationRounded } from '@mui/icons-material';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type Product3DConfig = {
  url: string;
  filename?: string;
  autoRotate: boolean;
  initialRotation: number;
  backgroundColor: string;
  lightIntensity: number;
};

type Props = { title: string; config: Product3DConfig };

function disposeObject(root: THREE.Object3D) {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    materials.forEach((material) => {
      Object.values(material).forEach((value) => {
        if (value instanceof THREE.Texture) value.dispose();
      });
      material.dispose();
    });
  });
}

export default function Product3DViewer({ title, config }: Props) {
  const { hostRef, resetRef, loading, progress, error, enterFullscreen } = useProduct3DScene({
    title,
    config,
  });
  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: 320,
        bgcolor: config.backgroundColor,
      }}
    >
      <Box
        ref={hostRef}
        sx={{
          position: 'absolute',
          inset: 0,
          touchAction: 'none',
          '& canvas': { display: 'block' },
        }}
      />
      <Stack
        direction="row"
        spacing={0.75}
        sx={{ position: 'absolute', top: 10, insetInlineEnd: 10 }}
      >
        <Tooltip title="بازنشانی نما">
          <IconButton
            aria-label="بازنشانی نمای سه‌بعدی"
            onClick={() => resetRef.current()}
            sx={{
              width: 44,
              height: 44,
              bgcolor: 'rgba(255,255,255,.88)',
              backdropFilter: 'blur(8px)',
              border: '1px solid',
              borderColor: 'divider',
            }}
          >
            <RestartAltRounded />
          </IconButton>
        </Tooltip>
        <Tooltip title="تمام‌صفحه">
          <IconButton
            aria-label="نمایش سه‌بعدی تمام‌صفحه"
            onClick={() => void enterFullscreen()}
            sx={{
              width: 44,
              height: 44,
              bgcolor: 'rgba(255,255,255,.88)',
              backdropFilter: 'blur(8px)',
              border: '1px solid',
              borderColor: 'divider',
            }}
          >
            <FullscreenRounded />
          </IconButton>
        </Tooltip>
      </Stack>
      {loading ? (
        <Stack
          alignItems="center"
          justifyContent="center"
          spacing={1.5}
          sx={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        >
          <CircularProgress />
          <Typography fontWeight={800}>
            در حال آماده‌سازی مدل {progress ? `${progress}٪` : ''}
          </Typography>
        </Stack>
      ) : null}
      {error ? (
        <Alert severity="warning" sx={{ position: 'absolute', insetInline: 12, bottom: 12 }}>
          {error}
        </Alert>
      ) : null}
      {!loading && !error ? (
        <Stack
          direction="row"
          spacing={0.75}
          alignItems="center"
          sx={{
            position: 'absolute',
            insetInlineStart: 12,
            bottom: 12,
            px: 1.25,
            py: 0.75,
            borderRadius: 1.5,
            bgcolor: 'rgba(255,255,255,.82)',
            backdropFilter: 'blur(8px)',
            pointerEvents: 'none',
          }}
        >
          <ThreeDRotationRounded fontSize="small" />
          <Typography variant="caption" fontWeight={800}>
            برای بازبینی، کالا را بچرخانید
          </Typography>
        </Stack>
      ) : null}
    </Box>
  );
}

function useProduct3DScene({ title, config }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const resetRef = useRef<() => void>(() => undefined);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let frame = 0;
    let loadedRoot: THREE.Object3D | null = null;

    setLoading(true);
    setProgress(0);
    setError(null);

    const scene = new THREE.Scene();
    try {
      scene.background = new THREE.Color(config.backgroundColor);
    } catch {
      scene.background = new THREE.Color('#F7F8FA');
    }
    const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 1000);
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.replaceChildren(renderer.domElement);
    renderer.domElement.setAttribute('aria-label', `مدل سه‌بعدی ${title}`);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI - 0.12;
    controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    controls.autoRotate =
      config.autoRotate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    controls.autoRotateSpeed = 1.25;
    controls.addEventListener('start', () => {
      controls.autoRotate = false;
    });

    scene.add(new THREE.HemisphereLight(0xffffff, 0x64748b, config.lightIntensity));
    const keyLight = new THREE.DirectionalLight(0xffffff, config.lightIntensity * 1.65);
    keyLight.position.set(4, 6, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xdbeafe, config.lightIntensity * 0.65);
    fillLight.position.set(-4, 2, -3);
    scene.add(fillLight);

    const resize = () => {
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    resize();

    const loader = new GLTFLoader();
    loader.load(
      config.url,
      (gltf) => {
        if (disposed) {
          disposeObject(gltf.scene);
          return;
        }
        loadedRoot = gltf.scene;
        gltf.scene.rotation.y = THREE.MathUtils.degToRad(config.initialRotation);
        gltf.scene.traverse((object) => {
          const mesh = object as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });
        const bounds = new THREE.Box3().setFromObject(gltf.scene);
        const center = bounds.getCenter(new THREE.Vector3());
        gltf.scene.position.sub(center);
        scene.add(gltf.scene);

        const size = bounds.getSize(new THREE.Vector3());
        const radius = Math.max(size.x, size.y, size.z, 0.1) / 2;
        const distance = (radius / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.35;
        const initialPosition = new THREE.Vector3(distance * 0.72, distance * 0.38, distance);
        camera.near = Math.max(distance / 100, 0.01);
        camera.far = distance * 100;
        camera.position.copy(initialPosition);
        camera.updateProjectionMatrix();
        controls.target.set(0, 0, 0);
        controls.minDistance = radius * 1.15;
        controls.maxDistance = distance * 4;
        controls.update();
        resetRef.current = () => {
          camera.position.copy(initialPosition);
          gltf.scene.rotation.y = THREE.MathUtils.degToRad(config.initialRotation);
          controls.target.set(0, 0, 0);
          controls.update();
        };
        setLoading(false);
      },
      (event) => {
        if (event.total > 0)
          setProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      },
      () => {
        if (!disposed) {
          setLoading(false);
          setError('مدل سه‌بعدی بارگذاری نشد. تصاویر محصول همچنان قابل مشاهده‌اند.');
        }
      },
    );

    const animate = () => {
      controls.update();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      controls.dispose();
      if (loadedRoot) disposeObject(loadedRoot);
      renderer.dispose();
      renderer.forceContextLoss();
      host.replaceChildren();
    };
  }, [config, title]);

  const enterFullscreen = async () => {
    try {
      await hostRef.current?.parentElement?.requestFullscreen();
    } catch {
      // Browsers may reject fullscreen outside a direct user gesture.
    }
  };

  return { hostRef, resetRef, loading, progress, error, enterFullscreen };
}
