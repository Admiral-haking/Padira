'use client';

import { Box, Chip, type BoxProps, type ChipProps } from '@mui/material';
import { designSurfaceSx, statusColor, type DesignStatus } from '@/theme/design-system';

export function AdminSurface({ sx, ...props }: BoxProps) {
  return <Box {...props} sx={[designSurfaceSx, ...(Array.isArray(sx) ? sx : [sx])]} />;
}

export type AdminStatusProps = Omit<ChipProps, 'color'> & {
  status: DesignStatus;
};

export function AdminStatus({ status, sx, ...props }: AdminStatusProps) {
  return (
    <Chip
      {...props}
      size={props.size ?? 'small'}
      variant={props.variant ?? 'outlined'}
      sx={[
        { borderColor: statusColor(status), color: statusColor(status) },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    />
  );
}
