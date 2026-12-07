'use client';

import type { ReactNode } from 'react';
import { Box } from '@mui/material';

export function DeveloperTabPanel({
  active,
  value,
  children,
}: {
  active: string;
  value: string;
  children: ReactNode;
}) {
  const selected = active === value;
  return (
    <Box role="tabpanel" hidden={!selected} sx={{ display: selected ? 'block' : 'none', pt: 2 }}>
      {selected ? children : null}
    </Box>
  );
}
