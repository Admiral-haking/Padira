'use client';

import Orderly from '@/components/orderly';
import { isSnappVendorActive, normalizeSnappVendorStatus } from '@/snapp/vendor-status';
import {
  Button,
  Chip,
  CircularProgress,
  Grid,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import Link from 'next/link';

export type SnappVendor = {
  id: string;
  title: string;
  title_en: string;
  status: 'ACTIVE' | string;
};

type Props = {
  vendors: Record<string, SnappVendor[]>;
  vendorNames: string[];
  loading: boolean;
  connectionErrors?: Record<string, { code: string; message: string }>;
  onAuthToken: (vendorId: string) => void;
};

export function SnappVendorTable({
  vendors,
  vendorNames,
  loading,
  connectionErrors = {},
  onAuthToken,
}: Props) {
  return (
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>#</TableCell>
            <TableCell>نام شعبه</TableCell>
            <TableCell align="center">وضعیت</TableCell>
            <TableCell align="center">نام</TableCell>
            <TableCell align="center">ای دی</TableCell>
            <TableCell align="right">عملیات</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {vendorNames.map((item, i) => (
            <TableRow key={item}>
              <TableCell>{i + 1}</TableCell>
              <TableCell>{item}</TableCell>
              <TableCell align="center">
                {vendors[item].length ? (
                  <Stack direction="row" justifyContent="center" flexWrap="wrap" gap={0.5}>
                    {vendors[item].map((x) => (
                      <Chip
                        key={`${x.id}-status`}
                        size="small"
                        color={isSnappVendorActive(x.status) ? 'success' : 'warning'}
                        label={
                          isSnappVendorActive(x.status)
                            ? 'فعال'
                            : `غیرفعال (${normalizeSnappVendorStatus(x.status) || 'نامشخص'})`
                        }
                      />
                    ))}
                  </Stack>
                ) : (
                  <Chip
                    size="small"
                    color={
                      connectionErrors[item]?.code === 'SNAPP_CREDENTIALS_MISSING'
                        ? 'error'
                        : 'warning'
                    }
                    label={
                      connectionErrors[item]?.code === 'SNAPP_CREDENTIALS_MISSING'
                        ? 'توکن ثبت نشده'
                        : connectionErrors[item]?.code === 'SNAPP_AUTH_FAILED'
                          ? 'اعتبارنامه نامعتبر'
                          : connectionErrors[item]
                            ? 'اتصال نیازمند بررسی'
                            : 'توکن ثبت است؛ شعبه‌ای دریافت نشد'
                    }
                  />
                )}
              </TableCell>
              <TableCell align="center">
                {vendors[item].length ? vendors[item].map((x) => x.title).join(', ') : '—'}
              </TableCell>
              <TableCell align="center">
                {vendors[item].length ? vendors[item].map((x) => x.id).join(', ') : '—'}
              </TableCell>
              <TableCell align="right">
                <Orderly
                  buttonProps={{
                    children: 'عملیات',
                    variant: 'contained',
                    size: 'small',
                  }}
                  dialogProps={{ maxWidth: 'sm' }}
                  hideFinish
                  title={item}
                >
                  {({ close }) => (
                    <Stack gap={4}>
                      <Grid container spacing={1}>
                        <Grid size={{ xs: 12 }}>
                          <Button
                            variant="contained"
                            color="warning"
                            disabled={loading}
                            onClick={() => {
                              close();
                              onAuthToken(item);
                            }}
                            startIcon={loading && <CircularProgress size={16} />}
                            fullWidth
                          >
                            ذخیره توکن
                          </Button>
                        </Grid>
                        {vendors[item].map((x) => (
                          <Grid size={{ xs: 12 }} key={x.id}>
                            <Button
                              variant="contained"
                              disabled={!isSnappVendorActive(x.status)}
                              LinkComponent={Link}
                              href={`/admin/snapp/${item}/${x.id}`}
                              fullWidth
                            >
                              ورود به {x.title}
                            </Button>
                          </Grid>
                        ))}
                      </Grid>
                    </Stack>
                  )}
                </Orderly>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
