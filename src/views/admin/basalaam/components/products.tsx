import SearchBox from '@/components/search';
import { Get } from '@/services/http/client';
import { Button, Container, LinearProgress, Pagination, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { RefreshButton } from '@/components/refresh';
import { PageJumper } from '@/components/search/pagination';
import { useBslArchiveController } from './archive.bsl-archive-controller';
import BslArchiveDialog from './archive.bsl-archive-dialog';
import BslProductsTable, { BslVariants } from './products.bsl-products-table';

export default function BslProducts({ vendorId }: { vendorId: string }) {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const q = searchParams?.get('q') ?? '';
  const [response, setResponse] = useState<{ items: BslVariants[]; pages: number }>();
  const [page, setPage] = useState(1);
  const [tokenError, setTokenError] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([]);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const archive = useBslArchiveController({ vendorId });

  const visibleProductIds = Array.from(
    new Set((response?.items ?? []).map((item) => item.bslProductId).filter(Boolean)),
  );
  const allVisibleSelected =
    visibleProductIds.length > 0 &&
    visibleProductIds.every((id) => selectedProductIds.includes(id));

  function toggleProduct(productId: number) {
    setSelectedProductIds((current) =>
      current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId],
    );
  }

  function openArchive(productIds: number[]) {
    setSelectedProductIds(productIds);
    archive.clearPreview();
    setArchiveOpen(true);
  }

  function handleLoadInventory() {
    setLoading(true);
    setTokenError(false);
    Get(`/api/basalaam/products?vendorId=${vendorId}&page=${page}&q=${q}`)
      .then((res) => {
        setResponse(res);
      })
      .catch((err) => {
        console.error('Basalam products error:', err);
        if (err?.status === 401 || err?.message?.includes?.('توکن')) {
          setTokenError(true);
          toast.error(
            "❌ توکن باسلام یافت نشد! لطفاً از صفحه اصلی باسلام روی دکمه 'ذخیره توکن' کلیک کنید.",
            { duration: 8000 },
          );
        } else {
          toast.error('خطا در بارگیری موجودی باسلام');
        }
      })
      .finally(() => setLoading(false));
  }

  useEffect(handleLoadInventory, [page, q]);

  return (
    <Container maxWidth={false} sx={{ my: { xs: 1.5, md: 2 }, px: { xs: 1, md: 1.5 } }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 3 }}>
        <SearchBox
          onSearchUrl={`/admin/basalaam/${vendorId}?tab=2`}
          alwaysShowSearch
          initialQuery={q}
          preserveQueryParams
        />
        <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
          {selectedProductIds.length ? (
            <Button
              variant="outlined"
              color="warning"
              onClick={() => openArchive(selectedProductIds)}
            >
              بایگانی انتخاب‌شده ({selectedProductIds.length})
            </Button>
          ) : null}
          <RefreshButton onClick={handleLoadInventory} />
        </Stack>
      </Stack>

      {loading && <LinearProgress />}

      {tokenError && (
        <Stack
          direction="row"
          gap={1}
          alignItems="center"
          sx={{
            mb: 2,
            p: 2,
            bgcolor: 'rgba(var(--mui-palette-warning-mainChannel) / 0.12)',
            borderRadius: 1,
          }}
        >
          <Typography color="error" variant="body2">
            ⚠️ توکن باسلام ثبت نشده یا منقضی شده است. برای استفاده از این بخش:
          </Typography>
          <Button
            variant="contained"
            color="warning"
            size="small"
            component={Link}
            href={`/admin/basalaam`}
          >
            رفتن به تنظیمات توکن
          </Button>
        </Stack>
      )}

      <BslProductsTable
        items={response?.items ?? []}
        page={page}
        vendorId={vendorId}
        selectedProductIds={selectedProductIds}
        allVisibleSelected={allVisibleSelected}
        onToggleProduct={toggleProduct}
        onToggleVisible={() => setSelectedProductIds(allVisibleSelected ? [] : visibleProductIds)}
        onOpenArchive={openArchive}
        onReload={handleLoadInventory}
      />
      <Stack direction="row" alignItems="center" gap={2} flexWrap="wrap">
        <Pagination page={page} count={response?.pages} onChange={(_, n) => setPage(n)} />
        <PageJumper pages={response?.pages ?? 1} onJump={setPage} />
      </Stack>

      <BslArchiveDialog
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        selectedProductIds={selectedProductIds}
        controller={archive}
      />
    </Container>
  );
}
