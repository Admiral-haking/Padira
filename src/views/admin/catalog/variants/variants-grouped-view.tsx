'use client';

import { Package } from 'lucide-react';
import type { ReactNode } from 'react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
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
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <DataListToolbar
          caption="فهرست محصولی تنوع‌ها"
          columns={columns}
          columnVisibility={columnVisibility}
          onColumnVisibilityChange={onColumnVisibilityChange}
          loading={loading}
          hasRows
        />
      </div>
      <div role="region" aria-label="فهرست محصولی تنوع‌ها" className="space-y-3">
        {groups.map((group) => (
          <Accordion
            key={group.productKey}
            type="single"
            collapsible
            defaultValue="expanded"
            className="w-full"
          >
            <AccordionItem value="expanded" className="overflow-hidden rounded-xl border bg-card">
              <AccordionTrigger className="min-h-16 px-3 py-3 text-right hover:no-underline sm:px-4">
                <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5 py-1 sm:flex-row sm:items-center">
                  <Package aria-hidden="true" className="size-4 shrink-0 text-primary" />
                  <span className="break-words font-extrabold">{group.productTitle}</span>
                  <Badge variant="outline" className="font-normal">
                    {faNumber(group.variants.length)} واریانت
                  </Badge>
                  {group.productId ? (
                    <span className="text-xs text-muted-foreground" dir="ltr">
                      {group.productId}
                    </span>
                  ) : null}
                </span>
              </AccordionTrigger>
              <AccordionContent className="px-3 pb-3 sm:px-4">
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
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        ))}
      </div>
      {footer ? <div className="mt-5">{footer}</div> : null}
    </>
  );
}
