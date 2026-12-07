'use client';

import { useState } from 'react';

import type { DataTableColumnVisibility } from './data-table-types';

/** Keeps optional table columns local to the table feature that owns them. */
export function useAdminColumnVisibility() {
  return useState<DataTableColumnVisibility>({});
}
