'use client';

import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, Maximize, RotateCcw, RotateCw } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { Button } from '@/components/ui/button';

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
    <div
      className="relative h-full min-h-[320px] w-full"
      style={{ backgroundColor: config.backgroundColor }}
    >
      <div ref={hostRef} className="absolute inset-0 touch-none [&_canvas]:block" />
      <div className="absolute end-2.5 top-2.5 flex gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          title="بازنشانی نما"
          aria-label="بازنشانی نمای سه‌بعدی"
          onClick={() => resetRef.current()}
          className="size-11 rounded-full border border-border bg-white/90 text-foreground shadow-sm backdrop-blur-md hover:bg-white"
        >
          <RotateCcw aria-hidden="true" className="size-5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          title="تمام‌صفحه"
          aria-label="نمایش سه‌بعدی تمام‌صفحه"
          onClick={() => void enterFullscreen()}
          className="size-11 rounded-full border border-border bg-white/90 text-foreground shadow-sm backdrop-blur-md hover:bg-white"
        >
          <Maximize aria-hidden="true" className="size-5" />
        </Button>
      </div>
      {loading ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3"
        >
          <LoaderCircle aria-hidden="true" className="size-8 animate-spin" />
          <p className="font-extrabold">در حال آماده‌سازی مدل {progress ? `${progress}٪` : ''}</p>
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="absolute inset-x-3 bottom-3 rounded-lg border border-warning/30 bg-warning/90 p-3 text-sm text-foreground shadow-sm"
        >
          {error}
        </div>
      ) : null}
      {!loading && !error ? (
        <div className="pointer-events-none absolute start-3 bottom-3 flex items-center gap-2 rounded-xl bg-white/85 px-3 py-2 text-foreground shadow-sm backdrop-blur-md">
          <RotateCw aria-hidden="true" className="size-4" />
          <p className="text-xs font-extrabold">برای بازبینی، کالا را بچرخانید</p>
        </div>
      ) : null}
    </div>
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
