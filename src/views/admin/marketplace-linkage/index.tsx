'use client';

import useRequestCache from '@/hooks/use-request-cache';
import { axiosRequest } from '@/utils/axios-request';
import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';
import {
  Alert,
  Box,
  Chip,
  Container,
  Grid,
  IconButton,
  LinearProgress,
  Pagination,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  ContentCopyRounded,
  EditRounded,
  Inventory2Rounded,
  LinkOffRounded,
  OpenInNewRounded,
  SellRounded,
  SyncProblemRounded,
} from '@mui/icons-material';
import LinkageDriftPanel from './LinkageDriftPanel';
import MissingSellerCodesPanel from './MissingSellerCodesPanel';
import { adminCardSx } from '@/components/admin/admin-tokens';

type IssueRow = {
  id: string;
  service: 'digikala' | 'basalaam' | 'snapp';
  issue:
    | 'missing_seller_code'
    | 'unlinked_to_site'
    | 'basalaam_without_digikala'
    | 'snapp_without_digikala';
  vendorId: string;
  displayName: string;
  barcode?: string;
  sku?: string;
  productId?: string;
  variantId?: string;
  serviceProductId?: string;
  serviceVariantId?: string;
  quantity?: number;
  updatedAt?: string;
  siteProductTitle?: string;
  siteProductSlug?: string;
  linkageIssue?: string;
};

type ResponseShape = {
  data: IssueRow[];
  byService: Record<string, IssueRow[]>;
  stats: {
    total: number;
    digikala: number;
    basalaam: number;
    snapp: number;
    missingSellerCode: number;
    unlinkedToSite: number;
    withoutDigikala: number;
  };
  generatedAt: string;
};

const serviceLabel: Record<IssueRow['service'], string> = {
  digikala: 'دیجی‌کالا',
  basalaam: 'باسلام',
  snapp: 'اسنپ‌شاپ',
};

const issueLabel: Record<IssueRow['issue'], string> = {
  missing_seller_code: 'کد فروشنده ندارد',
  unlinked_to_site: 'به واریانت سایت وصل نیست',
  basalaam_without_digikala: 'باسلام وصل است ولی دیجی‌کالا ندارد',
  snapp_without_digikala: 'اسنپ وصل است ولی دیجی‌کالا ندارد',
};

const linkageIssueLabel: Record<string, string> = {
  missing_sku: 'SKU این تنوع خالی است',
  code_not_found: 'این کد در سایت یا دیجی‌کالا پیدا نشد',
  ambiguous_site_code: 'این کد به چند تنوع سایت می‌رسد',
  ambiguous_digikala_code: 'کد فروشنده در دیجی‌کالا چند اتصال متفاوت دارد',
  ambiguous_digikala_variant: 'شناسه تنوع دیجی‌کالا چند اتصال متفاوت دارد',
};

const fetcher = async (url: string): Promise<ResponseShape> => {
  const res = await axiosRequest(url, { credentials: 'include' });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || 'بارگیری گزارش اتصال مارکت‌پلیس ناموفق بود.');
  return json;
};

const TABLE_PAGE_SIZE = 30;
type DeskTab = 'missing-codes' | 'drift' | 'all';

function StatCard({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  return (
    <Paper elevation={0} sx={{ p: 2, borderRadius: 1, border: 1, borderColor: 'divider' }}>
      <Stack direction="row" spacing={1.25} alignItems="center">
        <Box
          sx={{
            width: 42,
            height: 42,
            borderRadius: 2,
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'rgba(var(--mui-palette-warning-mainChannel) / 0.12)',
            color: 'warning.dark',
          }}
        >
          {icon}
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary">
            {label}
          </Typography>
          <Typography variant="h6" fontWeight={950}>
            {value.toLocaleString('fa-IR')}
          </Typography>
        </Box>
      </Stack>
    </Paper>
  );
}

export default function MarketplaceLinkageView() {
  const [tab, setTab] = useState<DeskTab>('missing-codes');
  const [tablePage, setTablePage] = useState(1);
  const { data, error, isLoading, isValidating } = useRequestCache<ResponseShape>(
    tab === 'all' ? '/api/admin/marketplace-linkage' : null,
    fetcher,
    { refreshInterval: 60_000, keepPreviousData: true },
  );

  const rows = data?.data ?? [];
  const tablePages = Math.max(1, Math.ceil(rows.length / TABLE_PAGE_SIZE));
  const visibleRows = useMemo(() => {
    const safePage = Math.min(tablePage, tablePages);
    return rows.slice((safePage - 1) * TABLE_PAGE_SIZE, safePage * TABLE_PAGE_SIZE);
  }, [rows, tablePage, tablePages]);

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Paper
          elevation={0}
          sx={{
            ...adminCardSx,
            p: { xs: 2.5, md: 3.5 },
            borderColor: 'warning.main',
          }}
        >
          <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2}>
            <Box>
              <Typography variant="overline" color="warning.main" sx={{ letterSpacing: 1 }}>
                Marketplace Linkage Desk
              </Typography>
              <Typography variant="h4" fontWeight={950} sx={{ mt: 0.5 }}>
                کنترل اتصال مارکت‌پلیس‌ها
              </Typography>
              <Typography
                variant="body2"
                sx={{ mt: 1, maxWidth: 760, color: 'text.secondary', lineHeight: 1.9 }}
              >
                این بخش برای ادمین‌ها کالاهایی را نشان می‌دهد که کد فروشنده ندارند، به واریانت سایت
                وصل نیستند، یا در باسلام/اسنپ ثبت شده‌اند ولی معادل دیجی‌کالا ندارند.
              </Typography>
            </Box>
            <Typography
              variant="caption"
              sx={{ color: 'text.secondary', alignSelf: { xs: 'flex-start', md: 'flex-end' } }}
            >
              آخرین تولید:{' '}
              {data?.generatedAt ? new Date(data.generatedAt).toLocaleString('fa-IR') : '—'}
            </Typography>
          </Stack>
        </Paper>

        {isLoading || isValidating ? <LinearProgress /> : null}
        {error ? (
          <Alert severity="error">
            {error instanceof Error ? error.message : 'خطا در بارگیری گزارش'}
          </Alert>
        ) : null}

        {data ? (
          <Grid container spacing={1.5}>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <StatCard
                label="کل موارد نیازمند بررسی"
                value={data.stats.total}
                icon={<SyncProblemRounded />}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <StatCard
                label="بدون کد فروشنده"
                value={data.stats.missingSellerCode}
                icon={<SellRounded />}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <StatCard
                label="بدون اتصال به سایت"
                value={data.stats.unlinkedToSite}
                icon={<LinkOffRounded />}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <StatCard
                label="وصل نیست به دیجی‌کالا"
                value={data.stats.withoutDigikala}
                icon={<Inventory2Rounded />}
              />
            </Grid>
          </Grid>
        ) : null}

        <Alert severity="warning" sx={{ borderRadius: 2 }}>
          اولویت رسیدگی: 1. موارد بدون اتصال به سایت 2. موارد بدون کد فروشنده 3. باسلام/اسنپ بدون
          معادل دیجی‌کالا.
        </Alert>

        <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
          <Tabs
            value={tab}
            onChange={(_, value: DeskTab) => setTab(value)}
            variant="scrollable"
            scrollButtons="auto"
            allowScrollButtonsMobile
            sx={{ px: 1, borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab value="missing-codes" label="کدهای گمشده دیجی‌کالا" />
            <Tab value="drift" label="اختلاف اتصال" />
            <Tab
              value="all"
              label={`همه موارد${data ? ` (${data.stats.total.toLocaleString('fa-IR')})` : ''}`}
            />
          </Tabs>
          <Box sx={{ p: { xs: 1.25, md: 2 } }}>
            {tab === 'missing-codes' ? <MissingSellerCodesPanel /> : null}
            {tab === 'drift' ? <LinkageDriftPanel /> : null}
            {tab === 'all' ? (
              <Stack spacing={1.5}>
                {isLoading ? <LinearProgress /> : null}
                <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}>
                  <Table sx={{ minWidth: 1120 }} size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>پلتفرم</TableCell>
                        <TableCell>مسئله</TableCell>
                        <TableCell>فروشنده</TableCell>
                        <TableCell>نام کالا</TableCell>
                        <TableCell>کدها</TableCell>
                        <TableCell>موجودی</TableCell>
                        <TableCell>اتصال سایت</TableCell>
                        <TableCell align="center">اقدام</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {visibleRows.map((row) => (
                        <TableRow key={`${row.service}:${row.id}:${row.issue}`} hover>
                          <TableCell>
                            <Chip size="small" label={serviceLabel[row.service]} />
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              color={row.issue === 'missing_seller_code' ? 'warning' : 'error'}
                              variant={
                                row.issue.endsWith('without_digikala') ? 'outlined' : 'filled'
                              }
                              label={issueLabel[row.issue]}
                            />
                            {row.linkageIssue ? (
                              <Typography
                                variant="caption"
                                color="error.main"
                                display="block"
                                sx={{ mt: 0.5 }}
                              >
                                {linkageIssueLabel[row.linkageIssue] ?? row.linkageIssue}
                              </Typography>
                            ) : null}
                          </TableCell>
                          <TableCell>{row.vendorId || '—'}</TableCell>
                          <TableCell sx={{ maxWidth: 320 }}>
                            <Typography variant="body2" fontWeight={700}>
                              {row.displayName || row.siteProductTitle || '—'}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Stack spacing={0.35}>
                              <Typography variant="caption" dir="ltr">
                                Barcode: {row.barcode || '—'}
                              </Typography>
                              <Typography variant="caption" dir="ltr">
                                SKU: {row.sku || '—'}
                              </Typography>
                              <Typography variant="caption" dir="ltr">
                                ID: {row.serviceVariantId || row.serviceProductId || '—'}
                              </Typography>
                            </Stack>
                          </TableCell>
                          <TableCell>{Number(row.quantity ?? 0).toLocaleString('fa-IR')}</TableCell>
                          <TableCell>
                            <Stack spacing={0.35}>
                              <Typography variant="caption" dir="ltr">
                                Variant: {row.variantId || '—'}
                              </Typography>
                              <Typography variant="caption">
                                Product: {row.siteProductTitle || '—'}
                              </Typography>
                            </Stack>
                          </TableCell>
                          <TableCell align="center">
                            <Stack direction="row" spacing={0.5} justifyContent="center">
                              {row.barcode ? (
                                <Tooltip title="جست‌وجوی بارکد">
                                  <IconButton
                                    size="small"
                                    LinkComponent={Link}
                                    href={`/admin/catalog/variants?q=${encodeURIComponent(
                                      row.barcode,
                                    )}`}
                                  >
                                    <EditRounded fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              ) : null}
                              {row.barcode || row.sku ? (
                                <Tooltip title="کپی کد">
                                  <IconButton
                                    size="small"
                                    color="primary"
                                    onClick={() =>
                                      navigator.clipboard.writeText(row.barcode || row.sku || '')
                                    }
                                  >
                                    <ContentCopyRounded fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              ) : null}
                              {row.siteProductSlug ? (
                                <Tooltip title="مشاهده کالای سایت">
                                  <IconButton
                                    size="small"
                                    LinkComponent={Link}
                                    href={`/product/${row.siteProductSlug}`}
                                    target="_blank"
                                  >
                                    <OpenInNewRounded fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              ) : null}
                            </Stack>
                          </TableCell>
                        </TableRow>
                      ))}
                      {!rows.length ? (
                        <TableRow>
                          <TableCell colSpan={8}>
                            {data ? (
                              <Alert severity="success">
                                در حال حاضر مورد ناقص اتصالی در این گزارش دیده نشد.
                              </Alert>
                            ) : (
                              <Alert severity="info">
                                برای دیدن گزارش کامل، این تب را باز نگه دارید تا داده‌ها بارگیری
                                شود.
                              </Alert>
                            )}
                          </TableCell>
                        </TableRow>
                      ) : null}
                    </TableBody>
                  </Table>
                </TableContainer>
                {rows.length > TABLE_PAGE_SIZE ? (
                  <Stack direction="row" justifyContent="center">
                    <Pagination
                      page={Math.min(tablePage, tablePages)}
                      count={tablePages}
                      onChange={(_, value) => setTablePage(value)}
                      color="primary"
                    />
                  </Stack>
                ) : null}
              </Stack>
            ) : null}
          </Box>
        </Paper>
      </Stack>
    </Container>
  );
}
