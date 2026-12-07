'use client';

import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Chip,
  Stack,
  Typography,
} from '@mui/material';
import type { ReactNode } from 'react';

import AdminDataList, {
  type DataColumn,
  type DataListSelection,
} from '@/components/admin/data-list';
import { DataListToolbar } from '@/components/admin/data-list-toolbar';
import { faNumber } from '@/components/admin/admin-tokens';
import type { DataTableColumnVisibility } from '@/components/admin/data-table-types';

import type { VariantResponse } from './type';
import type { VariantProductGroup } from './variant-product-groups';

type Props = {
  groups: VariantProductGroup[];
  columns: DataColumn<VariantResponse>[];
  selection?: DataListSelection;
  loading?: boolean;
  minWidth?: number;
  mobileFieldColumns?: 1 | 2;
  columnVisibility?: DataTableColumnVisibility;
  onColumnVisibilityChange?: (visibility: DataTableColumnVisibility) => void;
  renderRowDetail?: (row: VariantResponse) => ReactNode;
  getRowTone?: (row: VariantResponse) => 'critical' | undefined;
  emptyState?: ReactNode;
  footer?: ReactNode;
};

function groupSelection(
  selection: DataListSelection | undefined,
  variants: VariantResponse[],
): DataListSelection | undefined {
  if (!selection) return undefined;
  const ids = variants.map((variant) => variant._id);
  return {
    ...selection,
    selectableIds: ids,
    onToggleAll: (checked) => {
      for (const id of ids) selection.onToggle(id, checked);
    },
    getLabel: (id) => selection.getLabel?.(id) ?? `انتخاب واریانت ${id}`,
  };
}

export default function VariantsGroupedView({
  groups,
  columns,
  selection,
  loading = false,
  minWidth = 1280,
  mobileFieldColumns = 2,
  columnVisibility,
  onColumnVisibilityChange,
  renderRowDetail,
  getRowTone,
  emptyState,
  footer,
}: Props) {
  if (loading && groups.length === 0) {
    return (
      <AdminDataList
        columns={columns}
        rows={[]}
        getRowKey={(row) => row._id}
        loading
        minWidth={minWidth}
        mobileFieldColumns={mobileFieldColumns}
        columnVisibility={columnVisibility}
        showToolbar={false}
        caption="فهرست محصولی تنوع‌ها"
      />
    );
  }

  if (groups.length === 0) return <>{emptyState}</>;

  return (
    <>
      <Box
        sx={{
          border: 1,
          borderColor: 'divider',
          borderRadius: 2,
          overflow: 'hidden',
        }}
      >
        <DataListToolbar
          caption="فهرست محصولی تنوع‌ها"
          columns={columns}
          columnVisibility={columnVisibility}
          onColumnVisibilityChange={onColumnVisibilityChange}
          loading={loading}
          hasRows
        />
      </Box>
      <Stack spacing={1.25} aria-label="فهرست محصولی تنوع‌ها">
        {groups.map((group) => (
          <Accordion
            key={group.productKey}
            defaultExpanded
            disableGutters
            sx={{
              border: 1,
              borderColor: 'divider',
              borderRadius: 2,
              overflow: 'hidden',
              '&:before': { display: 'none' },
            }}
          >
            <AccordionSummary
              expandIcon={<ExpandMoreRoundedIcon />}
              aria-controls={`product-group-${group.productKey}`}
              id={`product-group-summary-${group.productKey}`}
              sx={{ px: { xs: 1.25, sm: 2 }, minHeight: 64 }}
            >
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={0.75}
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                minWidth={0}
                sx={{ py: 0.75 }}
              >
                <Inventory2RoundedIcon color="primary" fontSize="small" />
                <Typography fontWeight={850} sx={{ overflowWrap: 'anywhere' }}>
                  {group.productTitle}
                </Typography>
                <Chip
                  size="small"
                  variant="outlined"
                  label={`${faNumber(group.variants.length)} واریانت`}
                />
                {group.productId ? (
                  <Typography variant="caption" color="text.secondary" dir="ltr">
                    {group.productId}
                  </Typography>
                ) : null}
              </Stack>
            </AccordionSummary>
            <AccordionDetails
              id={`product-group-${group.productKey}`}
              sx={{ p: { xs: 0.75, md: 1 } }}
            >
              <Box sx={{ minWidth: 0 }}>
                <AdminDataList
                  columns={columns}
                  rows={group.variants}
                  getRowKey={(row) => row._id}
                  getRowTone={getRowTone}
                  selection={groupSelection(selection, group.variants)}
                  minWidth={minWidth}
                  mobileFieldColumns={mobileFieldColumns}
                  columnVisibility={columnVisibility}
                  renderRowDetail={renderRowDetail}
                  showToolbar={false}
                  caption={`${group.productTitle}؛ واریانت‌ها`}
                />
              </Box>
            </AccordionDetails>
          </Accordion>
        ))}
      </Stack>
      {footer ? <Box sx={{ mt: 1.25 }}>{footer}</Box> : null}
    </>
  );
}
