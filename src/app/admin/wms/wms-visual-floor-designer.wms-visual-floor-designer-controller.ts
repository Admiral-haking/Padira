'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  AddBusinessRounded,
  DeleteRounded,
  DoorSlidingRounded,
  GridViewRounded,
  SaveRounded,
  ViewColumnRounded,
  ViewWeekRounded,
  WarehouseRounded,
} from '@mui/icons-material';
import {
  FloorItem,
  FLOOR,
  presets,
  labels,
  colors,
  clamp,
  snap,
  findFreeSpot,
} from './wms-visual-floor-designer';

export function useWmsVisualFloorDesignerController() {
  const floorRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: string;
    clientX: number;
    clientY: number;
    x: number;
    z: number;
    currentX: number;
    currentZ: number;
  } | null>(null);
  const [items, setItems] = useState<FloorItem[]>([]);
  const [warehouseCode, setWarehouseCode] = useState('MAIN');
  // The zone (section) new parts are created in. First-class so the operator can
  // actually build named sections instead of everything landing in one bucket.
  const [zoneCode, setZoneCode] = useState('A');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = items.find((item) => item._id === selectedId) ?? null;

  // Optional floor-plan photo shown behind the plan so the operator can trace a
  // real warehouse layout ("build from image"). Kept client-side as an object URL.
  const [planImage, setPlanImage] = useState<string | null>(null);
  const [planOpacity, setPlanOpacity] = useState(0.4);
  function loadPlanImage(file: File | null) {
    setPlanImage((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  }
  useEffect(
    () => () => {
      if (planImage) URL.revokeObjectURL(planImage);
    },
    [],
  );

  // Rebuilding the 3D scene is expensive, so coalesce the refresh events fired by
  // rapid drags/edits into a single rebuild shortly after activity settles.
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  function scheduleMapRefresh() {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      window.dispatchEvent(new Event('wms-map-refresh'));
      refreshTimerRef.current = null;
    }, 400);
  }
  useEffect(
    () => () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    },
    [],
  );

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ warehouseCode, active: 'true', limit: '200' });
      const response = await axiosRequest(`/api/admin/wms/locations?${params}`, {
        credentials: 'include',
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'دریافت پلان انجام نشد.');
      setItems(payload.items ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'دریافت پلان انجام نشد.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [warehouseCode]);

  // Delete/Backspace removes the selected component, but never while the operator
  // is typing in a field (so editing dimensions doesn't nuke the part).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Delete' && event.key !== 'Backspace') return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      if (!selectedId) return;
      event.preventDefault();
      void removeSelected();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId]);

  async function patchItem(id: string, body: Record<string, unknown>) {
    const response = await axiosRequest(`/api/admin/wms/locations/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'ذخیره تغییر انجام نشد.');
    return payload.location as FloorItem;
  }

  async function create(type: string, size: readonly number[]) {
    setSaving(true);
    setError(null);
    const stamp = Date.now().toString(36).toUpperCase();
    const zone = (zoneCode || 'A').trim().toUpperCase();
    const code = `${zone}-${type}-${stamp}`;
    const spot = findFreeSpot(items, Number(size[0]), Number(size[2]));
    try {
      const response = await axiosRequest('/api/admin/wms/locations', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'single',
          location: {
            warehouseCode,
            zoneCode: zone,
            aisleCode: 'PLAN',
            rackCode: code,
            bayCode: '01',
            tierCode: '01',
            binCode: code,
            type,
            rotationY: 0,
            position: { x: spot.x, y: Number(size[1]) / 2, z: spot.z },
            dimensions: { width: size[0], height: size[1], depth: size[2] },
            capacity: { maxUnits: type === 'rack' || type === 'shelf' ? 80 : 0 },
            active: true,
          },
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'ساخت جزء انجام نشد.');
      setItems((current) => [...current, payload.location]);
      setSelectedId(payload.location._id);
      scheduleMapRefresh();
      window.dispatchEvent(new Event('wms-locations-refresh'));
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'ساخت جزء انجام نشد.');
    } finally {
      setSaving(false);
    }
  }

  function pointerDown(event: React.PointerEvent, item: FloorItem) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelectedId(item._id);
    dragRef.current = {
      id: item._id,
      clientX: event.clientX,
      clientY: event.clientY,
      x: item.position.x,
      z: item.position.z,
      currentX: item.position.x,
      currentZ: item.position.z,
    };
  }

  function pointerMove(event: React.PointerEvent) {
    const drag = dragRef.current;
    const floor = floorRef.current;
    if (!drag || !floor) return;
    const rect = floor.getBoundingClientRect();
    // Snap to the plan grid unless a modifier is held (fine positioning).
    const fine = event.shiftKey || event.altKey;
    const apply = (value: number) => (fine ? value : snap(value));
    const x = clamp(
      apply(drag.x + ((event.clientX - drag.clientX) / rect.width) * FLOOR.width),
      -FLOOR.width / 2,
      FLOOR.width / 2,
    );
    const z = clamp(
      apply(drag.z + ((event.clientY - drag.clientY) / rect.height) * FLOOR.depth),
      -FLOOR.depth / 2,
      FLOOR.depth / 2,
    );
    drag.currentX = x;
    drag.currentZ = z;
    setItems((current) =>
      current.map((item) =>
        item._id === drag.id ? { ...item, position: { ...item.position, x, z } } : item,
      ),
    );
  }

  async function pointerUp() {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    const item = items.find((entry) => entry._id === drag.id);
    if (!item) return;
    try {
      await patchItem(item._id, {
        position: { ...item.position, x: drag.currentX, z: drag.currentZ },
      });
      scheduleMapRefresh();
    } catch (moveError) {
      setError(moveError instanceof Error ? moveError.message : 'جابه‌جایی ذخیره نشد.');
      await load();
    }
  }

  function updateSelected(
    path: 'width' | 'depth' | 'height' | 'x' | 'y' | 'z' | 'rotationY',
    value: number,
  ) {
    if (!selectedId) return;
    setItems((current) =>
      current.map((item) => {
        if (item._id !== selectedId) return item;
        if (path === 'rotationY') return { ...item, rotationY: value };
        if (path === 'x' || path === 'y' || path === 'z')
          return { ...item, position: { ...item.position, [path]: value } };
        return { ...item, dimensions: { ...item.dimensions, [path]: Math.max(value, 0.05) } };
      }),
    );
  }

  function updateSelectedZone(value: string) {
    if (!selectedId) return;
    const zone = value.toUpperCase();
    setItems((current) =>
      current.map((item) => (item._id === selectedId ? { ...item, zoneCode: zone } : item)),
    );
  }

  async function saveSelected() {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      await patchItem(selected._id, {
        position: selected.position,
        dimensions: selected.dimensions,
        rotationY: selected.rotationY ?? 0,
        zoneCode: selected.zoneCode,
      });
      scheduleMapRefresh();
      window.dispatchEvent(new Event('wms-locations-refresh'));
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'ذخیره انجام نشد.');
    } finally {
      setSaving(false);
    }
  }

  const [analyzing, setAnalyzing] = useState(false);

  function isSupportedImage(file: File) {
    return ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type);
  }

  async function fileToImagePayload(file: File) {
    const dataUrl: string = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('خواندن فایل ناموفق بود.'));
      reader.readAsDataURL(file);
    });
    return {
      imageBase64: dataUrl.split(',')[1] ?? '',
      mediaType: file.type as 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif',
      name: file.name,
    };
  }

  // Send one or more warehouse photos/floor-plans to the AI analyzer, which
  // merges all views into one WMS layout and persists it as locations.
  async function analyzeImagesFromFiles(filesInput: FileList | File[] | null) {
    const files = Array.from(filesInput ?? [])
      .filter(isSupportedImage)
      .slice(0, 8);
    if (!files.length) return;
    setAnalyzing(true);
    setError(null);
    try {
      const images = await Promise.all(files.map(fileToImagePayload));
      loadPlanImage(files[0]);
      const response = await axiosRequest('/api/admin/wms/analyze-image', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ images, warehouseCode, persist: true }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'تحلیل تصویر ناموفق بود.');
      await load();
      scheduleMapRefresh();
      window.dispatchEvent(new Event('wms-locations-refresh'));
    } catch (analyzeError) {
      setError(analyzeError instanceof Error ? analyzeError.message : 'تحلیل تصویر ناموفق بود.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function removeSelected() {
    if (!selected || !window.confirm('این جزء از پلان حذف شود؟')) return;
    const response = await axiosRequest(`/api/admin/wms/locations/${selected._id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const payload = await response.json();
    if (!response.ok) return setError(payload.error || 'حذف انجام نشد.');
    setItems((current) => current.filter((item) => item._id !== selected._id));
    setSelectedId(null);
    scheduleMapRefresh();
    window.dispatchEvent(new Event('wms-locations-refresh'));
  }

  return {
    floorRef,
    dragRef,
    items,
    setItems,
    warehouseCode,
    setWarehouseCode,
    zoneCode,
    setZoneCode,
    updateSelectedZone,
    planImage,
    planOpacity,
    setPlanOpacity,
    loadPlanImage,
    analyzing,
    analyzeImagesFromFiles,
    selectedId,
    setSelectedId,
    loading,
    setLoading,
    saving,
    setSaving,
    error,
    setError,
    selected,
    load,
    patchItem,
    create,
    pointerDown,
    pointerMove,
    pointerUp,
    updateSelected,
    saveSelected,
    removeSelected,
  };
}
