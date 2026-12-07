'use client';

import {
  Box,
  Button,
  Divider,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Stack,
  Switch,
  Tooltip,
  Typography,
} from '@mui/material';
import ViewColumnRoundedIcon from '@mui/icons-material/ViewColumnRounded';
import { useState, type ReactNode } from 'react';

import type { DataColumn } from './data-list';
import type { DataTableColumnVisibility, DataTableErrorState } from './data-table-types';

export function DataListToolbar<T>({
  caption,
  searchSlot,
  filterSlot,
  bulkActions,
  columns,
  columnVisibility,
  onColumnVisibilityChange,
  loading,
  hasRows,
  errorState,
}: {
  caption?: ReactNode;
  searchSlot?: ReactNode;
  filterSlot?: ReactNode;
  bulkActions?: ReactNode;
  columns: DataColumn<T>[];
  columnVisibility?: DataTableColumnVisibility;
  onColumnVisibilityChange?: (visibility: DataTableColumnVisibility) => void;
  loading: boolean;
  hasRows: boolean;
  errorState?: DataTableErrorState;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const hasToolbar = Boolean(
    caption || searchSlot || filterSlot || bulkActions || onColumnVisibilityChange,
  );
  return (
    <>
      {hasToolbar ? (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ px: 1.5, py: 1 }}
        >
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            gap={1}
            alignItems={{ md: 'center' }}
            sx={{ minWidth: 0, flex: 1 }}
          >
            {caption ? (
              <Typography variant="caption" color="text.secondary">
                {caption}
              </Typography>
            ) : null}
            {searchSlot}
            {filterSlot}
            {bulkActions}
          </Stack>
          {onColumnVisibilityChange ? (
            <>
              <Tooltip title="نمایش ستون‌ها">
                <IconButton
                  size="small"
                  aria-label="نمایش ستون‌ها"
                  aria-haspopup="menu"
                  aria-expanded={Boolean(anchor)}
                  onClick={(event) => setAnchor(event.currentTarget)}
                >
                  <ViewColumnRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Menu
                anchorEl={anchor}
                open={Boolean(anchor)}
                onClose={() => setAnchor(null)}
                slotProps={{ paper: { role: 'menu' } }}
              >
                <Typography variant="caption" sx={{ display: 'block', px: 2, py: 0.75 }}>
                  ستون‌های قابل نمایش
                </Typography>
                <Divider />
                {columns
                  .filter((column) => column.role !== 'actions')
                  .map((column) => {
                    const checked = columnVisibility?.[column.key] !== false;
                    return (
                      <MenuItem
                        key={column.key}
                        dense
                        onClick={() =>
                          onColumnVisibilityChange({
                            ...(columnVisibility ?? {}),
                            [column.key]: !checked,
                          })
                        }
                      >
                        <Switch size="small" checked={checked} tabIndex={-1} />
                        <Typography variant="body2">{column.header}</Typography>
                      </MenuItem>
                    );
                  })}
              </Menu>
            </>
          ) : null}
        </Stack>
      ) : null}
      {loading && hasRows ? <LinearProgress sx={{ height: 2 }} /> : null}
      {errorState && hasRows ? (
        <Box role="alert" aria-live="polite" sx={{ px: 1.5, py: 1, bgcolor: 'error.50' }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} gap={1}>
            <Box sx={{ flex: 1 }}>
              <Typography variant="body2" fontWeight={700}>
                {errorState.title}
              </Typography>
              {errorState.description ? (
                <Typography variant="caption" color="text.secondary">
                  {errorState.description}
                </Typography>
              ) : null}
            </Box>
            {errorState.retry ? (
              <Button size="small" onClick={errorState.retry}>
                تلاش دوباره
              </Button>
            ) : null}
          </Stack>
        </Box>
      ) : null}
    </>
  );
}
