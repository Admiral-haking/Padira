'use client';

import Link from 'next/link';
import { Archive, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';

import type { ProductListItem } from '..';

type ProductActionsCellProps = {
  product: ProductListItem;
  onArchive: (id: string) => void;
};

export function ProductActionsCell({ product, onArchive }: ProductActionsCellProps) {
  const editHref = `/admin/catalog/products/save?id=${product.id}`;

  return (
    <div className="flex justify-end gap-1">
      <Button asChild size="sm" variant="outline" className="flex-1 md:hidden">
        <Link href={editHref}>
          <Pencil />
          ویرایش
        </Link>
      </Button>
      <Button
        asChild
        size="icon"
        variant="ghost"
        className="hidden md:inline-flex"
        aria-label={`ویرایش ${product.title}`}
      >
        <Link href={editHref}>
          <Pencil />
        </Link>
      </Button>
      {product.status !== 'archived' ? (
        <Button
          size="icon"
          variant="ghost"
          className="text-destructive hover:text-destructive"
          onClick={() => onArchive(product.id)}
          aria-label={`آرشیو ${product.title}`}
        >
          <Archive />
        </Button>
      ) : null}
    </div>
  );
}
