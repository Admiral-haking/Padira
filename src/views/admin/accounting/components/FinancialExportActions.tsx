import { Download } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { buildOperationsUrl } from '../financial-operations-utils';

type FinancialExportActionsProps = { from?: string; to?: string };

const exports = [
  ['trial-balance-csv', 'CSV تراز'],
  ['journal-csv', 'CSV روزنامه'],
  ['general-ledger-csv', 'CSV کل'],
  ['settlements-csv', 'CSV تسویه'],
  ['tax-report-csv', 'CSV مالیات'],
] as const;

export function FinancialExportActions({ from, to }: FinancialExportActionsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {exports.map(([format, label]) => (
        <Button key={format} asChild variant="outline" size="sm">
          <a href={buildOperationsUrl(format, from, to)}>
            <Download className="size-4" aria-hidden="true" />
            {label}
          </a>
        </Button>
      ))}
    </div>
  );
}
