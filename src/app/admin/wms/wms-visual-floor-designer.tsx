'use client';
import { useWmsVisualFloorDesignerController } from './wms-visual-floor-designer.wms-visual-floor-designer-controller';
import { renderWmsVisualFloorDesigner } from './wms-visual-floor-designer.wms-visual-floor-designer-view';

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

export type FloorItem = {
  _id: string;
  warehouseCode: string;
  zoneCode: string;
  aisleCode: string;
  rackCode: string;
  bayCode: string;
  tierCode: string;
  binCode: string;
  type: string;
  rotationY?: number;
  position: { x: number; y: number; z: number };
  dimensions: { width: number; height: number; depth: number };
  capacity?: { maxUnits?: number };
};

export const FLOOR = { width: 42, depth: 28 };
export const presets = [
  { type: 'rack', label: 'رگال', icon: <ViewWeekRounded />, size: [4, 2, 1.2], color: '#2563eb' },
  { type: 'shelf', label: 'طبقه', icon: <GridViewRounded />, size: [3, 0.5, 1], color: '#7c3aed' },
  {
    type: 'row',
    label: 'ردیف',
    icon: <ViewColumnRounded />,
    size: [8, 0.08, 1.2],
    color: '#0f766e',
  },
  {
    type: 'aisle',
    label: 'راهرو',
    icon: <DoorSlidingRounded />,
    size: [8, 0.05, 2.5],
    color: '#0891b2',
  },
  {
    type: 'column',
    label: 'ستون',
    icon: <ViewColumnRounded />,
    size: [0.6, 3, 0.6],
    color: '#64748b',
  },
  {
    type: 'wall',
    label: 'دیوار',
    icon: <WarehouseRounded />,
    size: [8, 3, 0.25],
    color: '#475569',
  },
  {
    type: 'pallet',
    label: 'پالت',
    icon: <AddBusinessRounded />,
    size: [1.2, 0.2, 1],
    color: '#d97706',
  },
  {
    type: 'dock',
    label: 'بارگیری',
    icon: <AddBusinessRounded />,
    size: [4, 0.2, 3],
    color: '#16a34a',
  },
] as const;

export const labels = Object.fromEntries(presets.map((item) => [item.type, item.label]));
export const colors = Object.fromEntries(presets.map((item) => [item.type, item.color]));

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

// Plan grid resolution (meters). Dragging snaps to this so components line up.
export const SNAP = 0.5;
export function snap(value: number) {
  return Math.round(value / SNAP) * SNAP;
}

// Axis-aligned bounding box of a (width × depth) rectangle rotated by rotationY
// degrees around the vertical axis. Used so rotated parts reserve the real space
// they occupy instead of their un-rotated footprint.
export function footprint(width: number, depth: number, rotationY = 0) {
  const rad = (rotationY * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    w: width * cos + depth * sin,
    d: width * sin + depth * cos,
  };
}

// Axis-aligned overlap test (top-down footprint) used to place new components in
// free space instead of stacking them all at the origin. Accounts for each item's
// rotation so a rotated component doesn't visually collide with its neighbours.
export function overlaps(a: FloorItem, b: { x: number; z: number; w: number; d: number }) {
  const fa = footprint(a.dimensions.width, a.dimensions.depth, a.rotationY ?? 0);
  return (
    Math.abs(a.position.x - b.x) * 2 < fa.w + b.w && Math.abs(a.position.z - b.z) * 2 < fa.d + b.d
  );
}

// Spiral outward from the centre to find the first footprint that doesn't collide
// with existing components, so a freshly created part lands somewhere visible.
export function findFreeSpot(items: FloorItem[], width: number, depth: number) {
  const stepX = Math.max(width, SNAP);
  const stepZ = Math.max(depth, SNAP);
  const maxX = FLOOR.width / 2 - width / 2;
  const maxZ = FLOOR.depth / 2 - depth / 2;
  for (let ring = 0; ring < 40; ring += 1) {
    for (let gz = -ring; gz <= ring; gz += 1) {
      for (let gx = -ring; gx <= ring; gx += 1) {
        if (ring > 0 && Math.abs(gx) !== ring && Math.abs(gz) !== ring) continue;
        const x = clamp(snap(gx * stepX), -maxX, maxX);
        const z = clamp(snap(gz * stepZ), -maxZ, maxZ);
        const spot = { x, z, w: width, d: depth };
        if (!items.some((item) => overlaps(item, spot))) return { x, z };
      }
    }
  }
  return { x: 0, z: 0 };
}

export default function WmsVisualFloorDesigner() {
  const model = useWmsVisualFloorDesignerController();
  return renderWmsVisualFloorDesigner(model);
}
