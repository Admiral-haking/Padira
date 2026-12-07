'use client';

import { Button, IconButton, Stack, Tooltip } from '@mui/material';
import ArchiveRoundedIcon from '@mui/icons-material/ArchiveRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import Link from 'next/link';

import type { ProductListItem } from '..';

type ProductActionsCellProps = {
  product: ProductListItem;
  onArchive: (id: string) => void;
};

export function ProductActionsCell({ product, onArchive }: ProductActionsCellProps) {
  const editHref = `/admin/catalog/products/save?id=${product.id}`;
  return (
    <Stack direction="row" sx={{ gap: 0.5, justifyContent: { xs: 'stretch', md: 'flex-end' } }}>
      <Button
        size="small"
        variant="outlined"
        color="inherit"
        startIcon={<EditRoundedIcon fontSize="small" />}
        LinkComponent={Link}
        href={editHref}
        sx={{ flex: { xs: 1, md: 'none' }, display: { xs: 'inline-flex', md: 'none' } }}
      >
        ویرایش
      </Button>
      <Tooltip title="ویرایش محصول">
        <IconButton
          size="small"
          LinkComponent={Link}
          href={editHref}
          aria-label={`ویرایش ${product.title}`}
          sx={{ display: { xs: 'none', md: 'inline-flex' } }}
        >
          <EditRoundedIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      {product.status !== 'archived' ? (
        <Tooltip title="آرشیو محصول">
          <IconButton
            size="small"
            color="error"
            onClick={() => onArchive(product.id)}
            aria-label={`آرشیو ${product.title}`}
          >
            <ArchiveRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ) : null}
    </Stack>
  );
}
