'use client';
import { useBslToolsController } from './tools.bsl-tools-controller';
import { renderBslTools } from './tools.bsl-tools-view';

import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { toast } from 'sonner';
import { Get, POST, DELETE } from '@/services/http/client';

export const fa = (n: number) => Number(n || 0).toLocaleString('fa-IR');

export function Section({
  title,
  desc,
  children,
}: {
  title: string;
  desc?: string;
  children: React.ReactNode;
}) {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 2.5 }}>
      <Typography variant="subtitle1" fontWeight={800}>
        {title}
      </Typography>
      {desc ? (
        <Typography variant="caption" color="text.secondary">
          {desc}
        </Typography>
      ) : null}
      <Box sx={{ mt: 1.5 }}>{children}</Box>
    </Paper>
  );
}

export default function BslTools({ vendorId }: { vendorId: string }) {
  const model = useBslToolsController({ vendorId });
  return renderBslTools(model);
}
