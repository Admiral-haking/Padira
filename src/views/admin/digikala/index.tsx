'use client';
import { useDigikalaHomeViewController } from './index.digikala-home-view-controller';
import { renderDigikalaHomeView } from './index.digikala-home-view-view';

import {
  Box,
  Button,
  CircularProgress,
  Container,
  Grid,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import digikala from '@/layout/assets/digikala.jpeg';
import Image from 'next/image';
import { SaveDigikalaVendor } from './components/save-vendor';
import { CheckBox, Error as ErrorIcon } from '@mui/icons-material';
import Orderly from '@/components/orderly';
import { SaveDigikalaKeys } from './components/pairs-dialog';
import Link from 'next/link';

export type Vendor = {
  keys: boolean;
  validated: boolean;
  expires: string;
  authStatus?: {
    status?: string;
    message?: string;
    updatedAt?: string;
  } | null;
};

export const dateFormatter = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export default function DigikalaHomeView() {
  const model = useDigikalaHomeViewController();
  return renderDigikalaHomeView(model);
}
