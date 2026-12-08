'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatToman } from '../constants';
import { FilterText } from '@/utils/text';

export interface InvoiceLineView {
  id: string;
  productId: string;
  productSlug?: string;
  variantId?: string;
  title: string;
  sku: string;
  variantSummary?: string;
  quantity?: number;
  requestedQty?: number;
  requestedUnit?: string;
  unitPriceBase: number;
  unitPriceEffective: number;
  lineTotal: number;
  offerAmount?: number;
  priceModel: 'fixed' | 'per_unit';
  unitOfMeasure?: string;
  mediaId?: string;
  weightGrams?: number;
}

interface InvoiceLinesTableProps {
  lines: InvoiceLineView[];
  /** Retained for the loader contract; external marketplace UI is disabled. */
  presence?: Record<string, unknown>;
}

const FALLBACK_IMAGE =
  'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22 viewBox=%220 0 96 96%22%3E%3Crect width=%2296%22 height=%2296%22 rx=%2212%22 fill=%22%23f0f0f0%22/%3E%3Cpath d=%22M24 68h48a4 4 0 0 0 3.2-6.4l-16-21.333a4 4 0 0 0-6.4 0L36 60l-6.4-8.533a4 4 0 0 0-6.4 0L20 62a4 4 0 0 0 4 6Z%22 fill=%22%23d0d0d0%22/%3E%3Ccircle cx=%2236%22 cy=%2230%22 r=%228%22 fill=%22%23d0d0d0%22/%3E%3C/svg%3E';

function renderQuantity(line: InvoiceLineView): string {
  if (line.priceModel === 'per_unit' && line.requestedQty) {
    const unit = line.requestedUnit ?? line.unitOfMeasure ?? '';
    return `${line.requestedQty.toLocaleString('fa-IR')} ${unit}`;
  }
  if (line.quantity) {
    return `${line.quantity.toLocaleString('fa-IR')} عدد`;
  }
  return '—';
}

export default function InvoiceLinesTable({ lines }: InvoiceLinesTableProps) {
  return (
    <Card className="overflow-hidden rounded-lg p-0">
      <Table className="min-w-[700px]">
        <TableHeader>
          <TableRow className="bg-muted/40">
            <TableHead className="w-[300px]">محصول</TableHead>
            <TableHead>شناسه</TableHead>
            <TableHead className="text-center">تعداد</TableHead>
            <TableHead className="text-end">قیمت واحد</TableHead>
            <TableHead className="text-end">تخفیف</TableHead>
            <TableHead className="text-end">مبلغ نهایی</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.map((line) => (
            <TableRow key={line.id}>
              <TableCell>
                <div className="flex items-start gap-3">
                  <Image
                    src={line.mediaId ? `/api/media/${line.mediaId}` : FALLBACK_IMAGE}
                    alt={line.title}
                    width={72}
                    height={72}
                    unoptimized
                    className="size-[72px] shrink-0 rounded-lg border object-cover"
                  />
                  <div className="min-w-0 space-y-1">
                    {line.productSlug ? (
                      <Link
                        href={
                          line.variantId
                            ? `/product/${line.productSlug}?variantId=${line.variantId}`
                            : `/product/${line.productSlug}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-bold text-foreground hover:underline"
                      >
                        {line.title}
                      </Link>
                    ) : (
                      <p className="text-sm font-bold">{line.title}</p>
                    )}
                    {line.variantSummary ? (
                      <p className="text-xs text-muted-foreground">
                        {line.variantSummary.replace(/\/ weightGrams: [0-9]+/g, '')}
                      </p>
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      {line.priceModel === 'per_unit' ? 'بر اساس واحد' : 'قیمت ثابت'}
                    </p>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <div className="space-y-1">
                  <span className="text-sm tabular-nums">{FilterText(line.sku)}</span>
                  {line.variantId ? (
                    <p className="text-xs text-muted-foreground" dir="ltr">
                      واریانت: {line.variantId.slice(-8)}
                    </p>
                  ) : null}
                </div>
              </TableCell>
              <TableCell className="text-center">{renderQuantity(line)}</TableCell>
              <TableCell className="text-end text-sm text-muted-foreground">
                {formatToman(line.unitPriceBase)}
              </TableCell>
              <TableCell
                className={`text-end text-sm ${line.offerAmount ? 'text-destructive' : 'text-muted-foreground'}`}
              >
                {line.offerAmount ? `-${formatToman(line.offerAmount)}` : '—'}
              </TableCell>
              <TableCell className="text-end font-bold">{formatToman(line.lineTotal)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
