type DataColumnLayout = {
  role?: 'title' | 'default' | 'wide' | 'meta' | 'actions';
  width?: number | string;
};

export function dataColumnWidth(column: DataColumnLayout): number | string {
  return column.width ?? (column.role === 'title' ? 260 : 128);
}

export function getSelectionRangeIds<T>(
  rows: T[],
  startIndex: number,
  endIndex: number,
  getRowKey: (row: T, index: number) => string,
): string[] {
  const start = Math.min(startIndex, endIndex);
  const end = Math.max(startIndex, endIndex);
  return rows.slice(start, end + 1).map((row, offset) => getRowKey(row, start + offset));
}
